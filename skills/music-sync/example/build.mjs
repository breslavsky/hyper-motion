#!/usr/bin/env node
// Builds the film: one scene of the kit on every place of the cut. The words and the scenes are
// here; every time is the cut's (cut.js, written by music.py lay). Run it in this folder, with the
// kit beside it (README.md).
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const require = createRequire(path.join(process.cwd(), 'build.mjs'));
const {buildScene} = require('./lib/scene.cjs');
const definitions = require('./lib/components/metadata.cjs');
// The cut and the pictures are beside this file; the page and its compositions are written where it is run, with the
// kit in lib/ there. Another format is the same film: --aspect 9:16 --name <page>.
const HERE = path.dirname(fileURLToPath(import.meta.url)), option = (name, fallback) => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : fallback);
const ASPECT = option('--aspect', '16:9'), NAME = option('--name', 'index');
const [W, H] = {'16:9': [1920, 1080], '1:1': [1080, 1080], '9:16': [1080, 1920]}[ASPECT], SHAPE = {'16:9': 'landscape', '1:1': 'square', '9:16': 'portrait'}[ASPECT];
const OWN = ASPECT === '16:9' ? '' : `-${SHAPE}`;
const TRACK = 'https://motion-fab-share.b-cdn.net/components/music-sync/nobody.mp3';
const cut = JSON.parse(fs.readFileSync(path.join(HERE, 'cut.js'), 'utf8').match(/window\.beatCut = (.*);/)[1]);
const beat = cut.beat;

const map = JSON.parse(fs.readFileSync(path.join(HERE, 'map.json'), 'utf8'));
// A moment of the film as a beat of a scene that starts at `from`: what a scene's own fields are said in.
const beatOf = (second, from = 0) => Number(((second - from) / beat).toFixed(3));
// The key hits of the track, on the frames they sound in.
const keyHits = map.accents.filter(hit => hit.key).map(hit => Math.floor((hit.t - cut.from) * cut.fps + 1e-6) / cut.fps);
const LAID = cut.places[1].start;
// The key hits after it: the screen is the whole frame on the first, the app is launched on the second.
const [OPENS, CLICKED] = keyHits.filter(t => t > LAID + .1);
// The marks of the agents and the pictures on the sheets that are thrown away.
fs.cpSync(path.join(HERE, 'keyframes'), 'compositions/keyframes', {recursive: true});
fs.cpSync(path.join(HERE, 'marks'), 'compositions/marks', {recursive: true});
const mark = name => `compositions/marks/${name}.svg`;
const AGENTS = [['DeepSeek', 'deepseek', '#6f88ff'], ['Claude', 'claude', '#e58a6b'], ['Cursor', 'cursor', '#c3cbd6'], ['Gemini', 'googlegemini', '#a08bff'], ['Copilot', 'githubcopilot', '#57c7a8'], ['Kimi', 'kimi', '#3fb0ff'], ['Qwen', 'qwen', '#bd6bff'], ['Mistral', 'mistralai', '#ff8f1f']];
// The key hits inside a place.
const keyIn = (place, n = 0) => keyHits.filter(t => t > cut.places[place].start + .5 && t < cut.places[place].end - .1)[n];
// Where the line that is made of everything begins, a hit in the drum's last second, where it turns to stone, and the
// key hit the last line begins on.
const hits = map.accents.filter(hit => hit.strength >= .4).map(hit => Math.floor((hit.t - cut.from) * cut.fps + 1e-6) / cut.fps);
const MADE = hits.findLast(t => t < cut.places[10].start - .1), BURST = keyHits.find(t => t > cut.places[10].start + .5);
const STONE = hits.find(t => t > cut.places[10].start + .3 && t < BURST - .3);
fs.mkdirSync('compositions', {recursive: true});
// The clip between the words: a ballerina seen from above, nearer, and her face, its first cut on a key hit after
// the line opens. The words drop on a hit, the line opens on the next and the clip fills the frame on the one after it.
const BALLERINA = 'https://motion-fab-share.b-cdn.net/components/music-sync/ballerina.mp4';
const [DROPS, , FILLS] = keyHits.filter(t => t > cut.places[5].start + .5);
const SWAP = {type: 'kinetic-swap-words', text: 'HTML in. Video out.', move: 'HTML in.', video: BALLERINA, to: {x: 0, y: 0, w: 1, h: 1}, beats: 7,
  land: beatOf(DROPS, cut.places[5].start), arrive: beatOf(FILLS, cut.places[5].start)};

// The scenes in order, each with how many places it takes (one unless said; none when it shares the one before's). A scene is asked for at
// least as many beats as its places are long; the next one covers what is over.
const SCENES = [
  // The tablet is laid down on a hit with a dock on its screen, the picture goes into the screen until the next
  // key hit, and there the dock is launched: its icon lands on the one after it.
  [{type: 'ipad3d', exit: 'into', land: beatOf(LAID), full: beatOf(OPENS), beats: 4}, {places: 2}],
  [{type: 'dock-launch', open: 4, image: mark('deepseek'), land: beatOf(CLICKED, OPENS), beats: 2}, {places: 0, near: OPENS}],
  [{type: 'kinetic-comic-words', text: 'Meet HTML to video for any agent.', bg: '#ffd23f', fg: '#1a1330'}, {near: 3}],
  [{type: 'lens-wall', path: 'wave', tiles: 'landscape'}],
  [{type: 'beatwords', words: ['CUT', 'TO', 'YOUR', 'MUSIC'], beats: 4, bg: '#2f5bff', fg: '#ffffff'}],
  // The line goes on under the fingers: the machine comes in on the key hit nearest to 8 s and is played on the hits at 8.4, 8.9 and 9.2 s.
  [{type: 'synth3d', words: ['TO', 'YOUR', 'MUSIC'], hits: [1, 2, 2.5], beats: 4}, {places: 0, near: 8}],
  [SWAP, {places: 2}],
  // What is thrown away lands on a key hit, the other sheets after it.
  [{type: 'trash-drop', text: 'Key frames', heap: 7, images: ['key', 'track', 'curve', 'rows'].map(name => `compositions/keyframes/${name}.svg`), land: beatOf(keyIn(7), cut.places[7].start)}],
  // What is chosen comes round after it.
  [{type: 'kinetic-spin-words', text: 'Choose', turns: 1, beats: 3}],
  // The drum of agents stops on a key hit.
  [{type: 'app-roll', text: 'Any agent', items: AGENTS.map(([text, , color]) => ({text, color})), images: AGENTS.map(([, name]) => mark(name)),
    land: beatOf(keyIn(9, 1), cut.places[9].start)}],
  // On a hit the line is of flowers, on the place's own of water, on the next of stone.
  [{type: 'kinetic-matter-words', text: 'Anything', hits: [0, beatOf(cut.places[10].start, MADE), beatOf(STONE, MADE)]}, {near: MADE}],
  // A burst late enough for its last piece to be there as the music stops.
  [{type: 'kinetic-burst-words', text: 'One prompt', beats: 3, land: 1.23}, {places: 0, near: BURST}],
];
// The last place is the stop: black, then the name, dressed when the music is back, plain as it ends, and a
// moment to read it after the track.
const LAST = {type: 'kinetic-craft-words', text: 'Hyper Motion', beats: 4, land: 2};

const stop = cut.gaps.at(-1), taken = SCENES.reduce((sum, [, {places = 1} = {}]) => sum + places, 0);
if (cut.places.length !== taken + 1) throw new Error(`the film has ${taken + 1} places, the cut ${cut.places.length}: run music.py lay --places ${taken + 1}`);
const spans = [];
let next = 0;
for (const [scene, {places = 1, near} = {}] of SCENES) {
  const own = cut.places.slice(next, next += places), before = spans.at(-1);
  if (near !== undefined) {
    // It comes in early, on the hit of the scene before nearest to that second, and keeps its own places after it.
    const hits = map.accents.filter(hit => hit.strength >= .5).map(hit => Math.floor((hit.t - cut.from) * cut.fps + 1e-6) / cut.fps);
    const start = Number(hits.filter(t => t > before.start && t < before.end).reduce((best, t) => (Math.abs(t - near) < Math.abs(best - near) ? t : best)).toFixed(4));
    spans.push({scene, start, end: own.at(-1)?.end ?? before.end});
    before.end = start;
    continue;
  }
  spans.push({scene, start: own[0].start, end: own.at(-1).end});
}
const END = Number((stop.to + LAST.beats * 60 / cut.bpm).toFixed(4));
spans.push({scene: LAST, start: stop.to, end: END});

const heads = new Set(), mounts = [];
spans.forEach(({scene, start, end}, i) => {
  const built = buildScene({id: `m${i + 1}${OWN}`, aspect: ASPECT, style: 'terminal', brand: {name: 'Nook'}, music: {track: 'none', bpm: cut.bpm}, start, track: i + 1,
    before: spans[i - 1]?.scene, after: spans[i + 1]?.scene,
    scene: {beats: Math.max(2, Math.ceil((end - start) / beat - .05)), ...scene}}, process.cwd());
  if (built.errors) throw new Error(`${scene.type}: ${built.errors.join('; ')}`);
  built.head.forEach(line => heads.add(line));
  // The kit gives a scene a little more than it asks for, for the next to cover: after the last there is none.
  const mount = i < spans.length - 1 ? built.mount : built.mount.replace(/data-duration="[\d.]+"/, `data-duration="${(end - start).toFixed(4)}"`);
  mounts.push(`<div class="place" style="z-index:${i + 1}" id="place-${i}">${mount}</div>`);
});
fs.writeFileSync(`${NAME}.html`, `<!doctype html>
<html lang="en" data-resolution="${SHAPE}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=${W}, height=${H}">
<title>Cut to a track by music-sync</title>
${[...heads].join('\n')}
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body { width: ${W}px; height: ${H}px; overflow: hidden; background: #000; }
  #root { position: relative; width: ${W}px; height: ${H}px; overflow: hidden; }
  .place { position: absolute; inset: 0; }
  #stop { position: absolute; inset: 0; z-index: 100; background: #000; visibility: hidden; }
</style>
<script type="importmap">{"imports":{"three":"./lib/vendor/three/three.module.min.js"}}</script>
<script src="lib/vendor/gsap/gsap.min.js"></script>
</head>
<body>
<div id="root" data-composition-id="main" data-width="${W}" data-height="${H}" data-duration="${END}" data-fps="${cut.fps}">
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
