#!/usr/bin/env node
// Builds the film: one scene of the kit on every place of the cut. The words and the scenes are
// here; every time is the cut's (cut.js, written by music.py lay). Run it in this folder, with the
// kit beside it (README.md).
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const {buildScene} = require('./lib/scene.cjs');
const TRACK = 'https://motion-fab-share.b-cdn.net/components/music-sync/nobody.mp3';
const cut = JSON.parse(fs.readFileSync('cut.js', 'utf8').match(/window\.beatCut = (.*);/)[1]);
const beat = cut.beat;

// A scene a place, in order. A scene is asked for at least as many beats as its place is long; the next one covers what is over.
const SCENES = [
  ['terminal', {type: 'impact', text: 'NOBODY', bg: '#45ff86', fg: '#06110a'}],
  ['terminal', {type: 'kinetic-spin-words', text: 'cuts to the grid.'}],
  ['terminal', {type: 'comic', text: 'An agent cannot hear, so it always misses.', bg: '#45ff86', fg: '#06110a'}],
  ['terminal', {type: 'beatwords', words: ['THIS', 'ONE', 'READS', 'HITS']}],
  ['terminal', {type: 'kinetic-swap-words', text: 'Every hit is a place.', move: 'Every hit'}],
  ['terminal', {type: 'cards3d', titles: ['Hits', 'Parts', 'Stops']}],
  ['terminal', {type: 'letterflip', text: 'On the hit', bg: '#45ff86', fg: '#06110a'}],
  ['terminal', {type: 'slam', lines: ['NOT', 'NEAR IT']}],
  ['terminal', {type: 'kinetic-burst-words', text: 'Boom!'}],
  ['terminal', {type: 'gather', word: 'HITS'}],
  ['terminal', {type: 'impact', lead: 'and when it', text: 'STOPS', bg: '#45ff86', fg: '#06110a'}],
];
// The last place is the stop: black, then the line that stays when the music is back.
const LAST = ['terminal', {type: 'title', text: 'Nobody does it by *hand*.'}];

const stop = cut.gaps.at(-1), last = cut.places.at(-1);
if (cut.places.length !== SCENES.length + 1) throw new Error(`the film has ${SCENES.length + 1} places, the cut ${cut.places.length}: run music.py lay --places ${SCENES.length + 1}`);
const spans = [...SCENES.map((scene, i) => [scene, cut.places[i].start, cut.places[i].end]), [LAST, stop.to, cut.length]];
const heads = new Set(), mounts = [];
spans.forEach(([[style, scene], start, end], i) => {
  const built = buildScene({id: `m${i + 1}`, aspect: '16:9', style, brand: {name: 'Nook'}, music: {track: 'none', bpm: cut.bpm}, start, track: i + 1,
    scene: {beats: Math.max({impact: 3, letterflip: 3, title: 3}[scene.type] ?? 2, Math.ceil((end - start) / beat + (scene.type === 'impact' ? .05 : -.05))), ...scene}}, process.cwd());
  if (built.errors) throw new Error(`${scene.type}: ${built.errors.join('; ')}`);
  built.head.forEach(line => heads.add(line));
  mounts.push(`<div class="place" style="z-index:${i + 1}" id="place-${i}">${built.mount}</div>`);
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
<div id="root" data-composition-id="main" data-width="1920" data-height="1080" data-duration="${cut.length}" data-fps="${cut.fps}">
${mounts.join('\n')}
<div id="stop"></div>
<audio id="music" src="${TRACK}" data-start="0" data-duration="${cut.length}" data-volume="1" data-track-index="40"></audio>
</div>
<script>
  // A scene starts on its place and lies over the one before it. In the stop the picture is black.
  const tl = gsap.timeline({paused: true});
  tl.set('#stop', {visibility: 'visible'}, ${stop.from}).set('#stop', {visibility: 'hidden'}, ${stop.to});
  tl.set({}, {}, ${cut.length});
  window.__timelines = window.__timelines || {};
  window.__timelines.main = tl;
</script>
</body>
</html>
`);
console.log(`${spans.length} scenes on ${cut.places.length} places`);
