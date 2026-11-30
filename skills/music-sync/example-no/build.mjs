#!/usr/bin/env node
// Builds the film: the kit's scenes on the places of the cut (cut.js, written by music.py lay). The words and the
// scenes are here, no time is: onPlaces (the kit's places.cjs) stands every scene on whole places, and a scene that
// strikes strikes on the strongest of them. Run it in this folder, with the kit beside it (README.md).
import fs from 'node:fs';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const {buildScene} = require('./lib/scene.cjs');
const {onPlaces} = require('./lib/places.cjs');
const TRACK = 'https://motion-fab-share.b-cdn.net/components/music-sync/clean-hit.mp3';
const FILM = {aspect: '16:9', style: 'noir', brand: {name: 'Nook'}};
const cut = JSON.parse(fs.readFileSync('cut.js', 'utf8').match(/window\.beatCut = (.*);/)[1]);
const END = cut.length;
const SCENES = [
  // Everything it could be runs past, and the drum stops before the music goes quiet.
  {type: 'app-roll', text: 'Too many ideas.', items: [['Stylus', 'pen', '#ff9f0a'], ['Keyboard', 'code', '#5ac8fa'], ['Buttons', 'record', '#ff375f'], ['Manual', 'notes', '#ffd60a'], ['Menus', 'folder', '#34c759'], ['Cables', 'bolt', '#bf5af2'], ['Settings', 'cube', '#64d2ff'], ['Remote', 'image', '#ff2d55']].map(([text, icon, color]) => ({text, icon, color}))},
  {type: 'beatwords', words: ['NO', 'NO', 'NO'], bg: '#ff3b30', fg: '#ffffff'},
  // The one thing that is left. Its app is opened where the scene strikes: as it ends, on the track's main theme.
  {type: 'phone3d', menu: true, icon: 'photo', places: 3},
  {type: 'lens-wall', path: 'wave', tiles: 'landscape'},
  {type: 'trash-drop', text: 'The manual'},
  {type: 'synth3d', words: ['Just', 'your', 'hands']},
  {type: 'laptop3d', exit: 'hold', dock: true, places: 2},
  {type: 'kinetic-comic-words', text: 'Take away everything until only the idea is left.', bg: '#ffd23f', fg: '#1a1330', places: 2},
  {type: 'ipad3d', exit: 'hold', draw: 'compositions/hello.mjs'},
  {type: 'kinetic-burst-words', text: 'One more thing'},
  {type: 'fullbleed', text: 'NO', bg: '#ff3b30', fg: '#ffffff'},
  {type: 'kinetic-craft-words', text: 'Hyper Motion'},
];

fs.mkdirSync('compositions', {recursive: true});
fs.copyFileSync('hello.mjs', 'compositions/hello.mjs');
const heads = new Set(), mounts = [], laid = onPlaces(cut, SCENES, FILM);
laid.forEach(({start, end, bpm, scene, strike, on}, i) => {
  const built = buildScene({...FILM, id: `n${i + 1}`, music: {track: 'none', bpm}, start, track: i + 1, before: laid[i - 1]?.scene, after: laid[i + 1]?.scene, scene}, process.cwd());
  if (built.errors) throw new Error(`${scene.type}: ${built.errors.join('; ')}`);
  built.head.forEach(line => heads.add(line));
  // The kit gives a scene a little more than it asks for, for the next to cover: after the last there is none.
  const mount = i < laid.length - 1 ? built.mount : built.mount.replace(/data-duration="[\d.]+"/, `data-duration="${(end - start).toFixed(4)}"`);
  mounts.push(`<div class="place" style="z-index:${i + 1}">${mount}</div>`);
  console.log(`${start.toFixed(2)}-${end.toFixed(2)} ${scene.type}${strike === undefined ? '' : `, strikes at ${strike.toFixed(2)} on place ${on}`}`);
});
fs.writeFileSync('index.html', `<!doctype html><html lang="en" data-resolution="landscape"><head><meta charset="utf-8">
<title>No: cut to a track by music-sync</title>
${[...heads].join('\n')}
<style>*{margin:0;padding:0;box-sizing:border-box}html,body{width:1920px;height:1080px;overflow:hidden;background:#000}#root{position:relative;width:1920px;height:1080px;overflow:hidden}.place{position:absolute;inset:0}</style>
<script type="importmap">{"imports":{"three":"./lib/vendor/three/three.module.min.js"}}</script><script src="lib/vendor/gsap/gsap.min.js"></script></head><body>
<div id="root" data-composition-id="main" data-width="1920" data-height="1080" data-duration="${END}" data-fps="${cut.fps}">
${mounts.join('\n')}
<audio id="music" src="${TRACK}" data-start="0" data-media-start="${cut.from}" data-duration="${END}" data-fade-out="1.4" data-volume="1" data-track-index="40"></audio>
</div><script>const tl=gsap.timeline({paused:true});tl.set({},{},${END});window.__timelines=window.__timelines||{};window.__timelines.main=tl;</script></body></html>`);
console.log(`${laid.length} scenes on ${cut.places.length} places`);
