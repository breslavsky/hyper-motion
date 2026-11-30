#!/usr/bin/env node
// Builds the film: one scene of the kit on every place of the cut. The words and the scenes are
// here; every time is the cut's (cut.js, written by music.py lay). Run it in this folder, with the
// kit beside it (README.md).
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const {buildScene} = require('./lib/scene.cjs');
const definitions = require('./lib/components/metadata.cjs');
const TRACK = 'https://motion-fab-share.b-cdn.net/components/music-sync/nobody.mp3';
const cut = JSON.parse(fs.readFileSync('cut.js', 'utf8').match(/window\.beatCut = (.*);/)[1]);
const beat = cut.beat;

// The tablet's screen is the track itself, playing (screen.js): its hits are the map's.
const map = JSON.parse(fs.readFileSync('map.json', 'utf8'));
// The hand lays the tablet down three beats into the scene: on this clock that is the first hit.
const LAID = cut.places[1].start, TABLET = {bpm: 180 / LAID, beats: 11};
// The two canvases of the film are modules of its own: the tablet's screen, and the clip put between
// the words. Each is given the track and the film's second it starts at.
fs.mkdirSync('compositions', {recursive: true});
const drawn = (source, name, from, bpm) => {
  const file = `compositions/${name}.mjs`;
  fs.writeFileSync(file, fs.readFileSync(source, 'utf8').replace('__TRACK__', () => JSON.stringify({
    seconds: cut.length, bpm: cut.bpm, laid: LAID, from: Number(from.toFixed(4)), beat: Number((60 / bpm).toFixed(6)),
    places: cut.places.map(({n, start, end}) => ({n: n + 1, start, end})),
    // On the frame a hit sounds in, as the places are.
    hits: map.accents.map(({t, strength, key}) => ({t: Number((Math.floor((t - cut.from) * cut.fps + 1e-6) / cut.fps).toFixed(4)), strength, key})),
  })));
  return file;
};
const screen = drawn('screen.js', 'track-screen', 0, TABLET.bpm);
const SWAP = {type: 'kinetic-swap-words', text: 'Every hit is a place.', move: 'Every hit', draw: 'compositions/place-clip.mjs', to: {x: 0, y: 0, w: 1, h: 1}, beats: 7};
// The line opens on the second of the scene's two places.
drawn('place.js', 'place-clip', cut.places[5].start + definitions[SWAP.type].times(SWAP, SWAP.beats * 60 / cut.bpm, 60 / cut.bpm).open, cut.bpm);

// The scenes in order, each with how many places it takes (one unless said; none when it shares the one before's). A scene is asked for at
// least as many beats as its places are long; the next one covers what is over.
const SCENES = [
  [{type: 'ipad3d', draw: screen, beats: TABLET.beats}, {places: 2, bpm: TABLET.bpm}],
  [{type: 'kinetic-comic-words', text: 'An agent cannot hear, so it always misses.', bg: '#ffd23f', fg: '#1a1330'}, {near: 3}],
  [{type: 'lens-wall', path: 'wave', tiles: 'landscape'}],
  [{type: 'beatwords', words: ['THIS', 'ONE', 'READS', 'HITS'], beats: 4, bg: '#2f5bff', fg: '#ffffff'}],
  // The line goes on under the fingers: the machine comes in on the key hit nearest to 8 s and is played on the hits at 8.4, 8.9 and 9.2 s.
  [{type: 'synth3d', words: ['ONE', 'READS', 'HITS'], hits: [1, 2, 2.5], beats: 4}, {places: 0, near: 8}],
  // The words drop on a hit, the clip opens between them on the second place and goes out to the whole frame.
  [SWAP, {places: 2}],
  [{type: 'slam', lines: ['ON THE HIT', 'NOT NEAR IT'], bg: '#6a2bff', fg: '#ffffff'}],
  [{type: 'kinetic-burst-words', text: 'Boom!'}],
  [{type: 'gather', word: 'HITS', bg: '#04353f', fg: '#ffe9a8'}],
  [{type: 'impact', lead: 'and when it', text: 'STOPS', bg: '#ff5a1f', fg: '#1d0700'}],
];
// The last place is the stop: black, then the name, dressed when the music is back, plain as it ends, and a
// moment to read it after the track.
const LAST = {type: 'kinetic-craft-words', text: 'Hyper Motion', beats: 4, land: 2};

const stop = cut.gaps.at(-1), taken = SCENES.reduce((sum, [, {places = 1} = {}]) => sum + places, 0);
if (cut.places.length !== taken + 1) throw new Error(`the film has ${taken + 1} places, the cut ${cut.places.length}: run music.py lay --places ${taken + 1}`);
const spans = [];
let next = 0;
for (const [scene, {places = 1, bpm = cut.bpm, near} = {}] of SCENES) {
  const own = cut.places.slice(next, next += places), before = spans.at(-1);
  if (near !== undefined) {
    // It comes in early, on the hit of the scene before nearest to that second, and keeps its own places after it.
    const hits = map.accents.filter(hit => hit.strength >= .5).map(hit => Math.floor((hit.t - cut.from) * cut.fps + 1e-6) / cut.fps);
    const start = Number(hits.filter(t => t > before.start && t < before.end).reduce((best, t) => (Math.abs(t - near) < Math.abs(best - near) ? t : best)).toFixed(4));
    spans.push({scene, bpm, start, end: own.at(-1)?.end ?? before.end});
    before.end = start;
    continue;
  }
  spans.push({scene, bpm, start: own[0].start, end: own.at(-1).end});
}
const END = Number((stop.to + LAST.beats * 60 / cut.bpm).toFixed(4));
spans.push({scene: LAST, bpm: cut.bpm, start: stop.to, end: END});

const heads = new Set(), mounts = [];
spans.forEach(({scene, bpm, start, end}, i) => {
  const built = buildScene({id: `m${i + 1}`, aspect: '16:9', style: 'terminal', brand: {name: 'Nook'}, music: {track: 'none', bpm}, start, track: i + 1,
    scene: {beats: Math.max({impact: 3}[scene.type] ?? 2, Math.ceil((end - start) / beat + (scene.type === 'impact' ? .05 : -.05))), ...scene}}, process.cwd());
  if (built.errors) throw new Error(`${scene.type}: ${built.errors.join('; ')}`);
  built.head.forEach(line => heads.add(line));
  // The kit gives a scene a little more than it asks for, for the next to cover: after the last there is none.
  const mount = i < spans.length - 1 ? built.mount : built.mount.replace(/data-duration="[\d.]+"/, `data-duration="${(end - start).toFixed(4)}"`);
  mounts.push(`<div class="place" style="z-index:${i + 1}" id="place-${i}">${mount}</div>`);
});
fs.writeFileSync('index.html', `<!doctype html>
<html lang="en" data-resolution="landscape">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=1920, height=1080">
<title>Cut to a track by music-sync</title>
${[...heads].join('\n')}
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body { width: 1920px; height: 1080px; overflow: hidden; background: #000; }
  #root { position: relative; width: 1920px; height: 1080px; overflow: hidden; }
  .place { position: absolute; inset: 0; }
  #stop { position: absolute; inset: 0; z-index: 100; background: #000; visibility: hidden; }
</style>
<script type="importmap">{"imports":{"three":"./lib/vendor/three/three.module.min.js"}}</script>
<script src="lib/vendor/gsap/gsap.min.js"></script>
</head>
<body>
<div id="root" data-composition-id="main" data-width="1920" data-height="1080" data-duration="${END}" data-fps="${cut.fps}">
${mounts.join('\n')}
<div id="stop"></div>
<audio id="music" src="${TRACK}" data-start="0" data-duration="${cut.length}" data-volume="1" data-track-index="40"></audio>
</div>
<script>
  // A scene starts on its place and lies over the one before it. In the stop the picture is black.
  const tl = gsap.timeline({paused: true});
  tl.set('#stop', {visibility: 'visible'}, ${stop.from}).set('#stop', {visibility: 'hidden'}, ${stop.to});
  tl.set({}, {}, ${END});
  window.__timelines = window.__timelines || {};
  window.__timelines.main = tl;
</script>
</body>
</html>
`);
console.log(`${spans.length} scenes on ${cut.places.length} places`);
