#!/usr/bin/env node
// A film that shows the B-Rolls: a host tells what they can do, and every panel comes in on the word that names it.
// The words and their times are the voice's (words.json); no time here is written by hand but how long before its
// word a panel starts. Run it in a folder with the kit in lib/ (README.md).
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const require = createRequire(path.join(process.cwd(), 'build.mjs'));
const {buildScene} = require('./lib/scene.cjs');
const HERE = path.dirname(fileURLToPath(import.meta.url)), option = (name, fallback) => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : fallback);
const NAME = option('--name', 'index'), FILES = option('--files', 'https://motion-fab-share.b-cdn.net/components/b-rolls');
// A page that is only looked at draws its glass smaller: nine panels at once are a film's work, not a player's.
const PREVIEW = process.argv.includes('--preview') ? {previewScale: .5} : {};
const W = 1080, H = 1920, FPS = 24, END = 38.75;
const BEATS = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'lib/beats.json'), 'utf8'));
// Where the host's three takes meet: the picture is a little nearer in the middle one, as an editor cuts a talking head.
const TAKES = [[0, 1], [311 / 24, 1.1], [573 / 24, 1]];

const words = JSON.parse(fs.readFileSync(path.join(HERE, 'words.json'), 'utf8'));
const plain = word => word.toLowerCase().replace(/[^a-z0-9']/g, '');
// When the voice says these words, the nth time they come in a row.
const said = (phrase, nth = 0) => {
  const wanted = phrase.split(' ').map(plain);
  const places = words.map((_, i) => i).filter(i => wanted.every((word, k) => plain(words[i + k]?.[0] ?? '') === word));
  if (!places[nth] && places[nth] !== 0) throw new Error(`nobody says "${phrase}"`);
  return {from: words[places[nth]][1], to: words[places[nth] + wanted.length - 1][2]};
};
const ends = phrase => said(phrase).to, at = (phrase, nth) => said(phrase, nth).from;

// A panel from a moment to another, its own moments pinned to words. A panel needs a moment to open. Its tempo is the
// one at which it has as many beats as a scene of its type takes.
const LEAD = .25, list = [];
const panel = (type, from, to, scene, {material = 'dark-glass', place = 'bottom', size = 'normal', beats: wanted, pins = {}} = {}) => {
  const start = Math.max(0, from - LEAD), seconds = to - start, [least, most] = BEATS[type];
  const bpm = Number(Math.min(180, Math.max(60, 60 * (wanted ?? Math.min(most, Math.max(least, seconds * 2))) / seconds)).toFixed(4)), beats = Number((seconds * bpm / 60).toFixed(3));
  list.push({start, end: to, bpm, material, scene: {type, beats, over: true, background: {clip: 'host'}, place, size, exit: 'collapse', ...scene,
    ...(Object.keys(pins).length ? {timing: Object.fromEntries(Object.entries(pins).map(([key, t]) => [key, Number(((t - start) * bpm / 60).toFixed(3))]))} : {})}});
};
panel('glass-island', at('B-rolls'), at('And it\'s') , {title: 'B-rolls', body: 'Glass over your own video', icon: 'sparkles', camera: 'static'});
panel('glass-island', at('Look'), at('Ask a'), {title: 'It bends', body: 'what is under it', icon: 'check'}, {material: 'glass', place: 'middle', size: 'normal'});
panel('glass-ask', at('question'), at('Search') + .25, {text: 'What is this?', reply: 'Glass over your own video.', exit: 'drop'}, {pins: {reply: at('answer opens')}});
panel('glass-search', at('Search'), at('Get a') + .1, {query: 'B-roll ideas', exit: undefined});
panel('glass-message', at('message'), at('Making'), {name: 'Maya', time: 'now', text: 'Are you filming?'}, {place: 'top'});
panel('glass-call', at('Or a'), at('It ticks') + .3, {name: 'Mum'});
panel('glass-checklist', at('It ticks') + .3, at('Show off') + .2, {title: 'A good reel', items: ['Hook', 'Story', 'Call to action']}, {beats: 9, pins: {collapse: ends('call to action') - .1}});
panel('glass-rating', at('Show off') + .3, at('Put it') + .1, {title: 'How was it?', stars: 5, caption: 'Your own words here', camera: 'static'}, {beats: 7});
const PLACES = ['top-left', 'top', 'top-right', 'left', 'right', 'bottom-left', 'bottom', 'bottom-right'], ICONS = ['like', 'heart', 'star', 'bell', 'save', 'plus', 'check', 'like'];
PLACES.forEach((place, i) => panel('glass-like', at('anywhere') + i * .1, at('two sizes') + .05, {text: ['Like', 'Love', 'Rate', 'Ring', 'Save', 'Add', 'Done', 'Like'][i], icon: ICONS[i], camera: 'static'}, {place, size: 'small'}));
panel('glass-like', at('two sizes'), at('Clear glass') + .1, {text: 'Large', icon: 'check'}, {place: 'middle', size: 'normal'});
panel('glass-like', at('Clear glass'), at('And when') + .7, {text: 'Glass', icon: 'star', camera: 'static', exit: 'hold'}, {material: 'glass', place: 'top', size: 'small'});
panel('glass-like', at('dark glass'), at('And when') + .7, {text: 'Dark glass', icon: 'star', camera: 'static', exit: 'hold'}, {material: 'dark-glass', place: 'middle', size: 'small'});
panel('glass-like', at('metal'), at('And when') + .7, {text: 'Metal', icon: 'star', camera: 'static', exit: 'hold'}, {material: 'metal', place: 'bottom', size: 'small'});
panel('glass-like', at('the like'), at('One prompt'), {text: 'Like', icon: 'like'}, {place: 'top'});
panel('glass-follow', at('the follow'), at('That\'s') + .3, {network: 'instagram', handle: '@yourname'});
panel('glass-island', at('Hyper Motion'), END, {title: 'Hyper Motion', body: 'One prompt', icon: 'sparkles', camera: 'static', exit: 'hold'}, {});

// What the page's buttons go to: the moment a thing is said, its panel open.
const CHAPTERS = [['Over your own video', 'B-rolls', 1.6], ['It bends what is under it', 'Look', 1.4], ['Question and answer', 'answer opens', 1], ['Search', 'Search', 1.6], ['Message', 'message', .9], ['Call', 'phone call', .9],
  ['Checklist', 'call to action', .5], ['Rating', 'star by', .8], ['Nine places', 'nine places', .6], ['Two sizes', 'two sizes', .7], ['Three materials', 'metal', .9], ['Like and follow', 'the follow', 1]].map(([label, phrase, later]) => ({label, at: Number((at(phrase) + later).toFixed(2))}));

const page = (heads, mounts) => `<!doctype html><html lang="en" data-resolution="portrait"><head><meta charset="utf-8"><meta name="viewport" content="width=${W}, height=${H}">
<title>B-Rolls</title>
${heads.join('\n')}
<style>*{margin:0;padding:0;box-sizing:border-box}html,body{width:${W}px;height:${H}px;overflow:hidden;background:#000}#root{position:relative;width:${W}px;height:${H}px;overflow:hidden}
#stand{position:absolute;inset:0;transform-origin:50% 34%}#host{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.place{position:absolute;inset:0}</style>
<script type="importmap">{"imports":{"three":"./lib/vendor/three/three.module.min.js"}}</script><script src="lib/vendor/gsap/gsap.min.js"></script></head><body>
<div id="root" data-composition-id="main" data-width="${W}" data-height="${H}" data-duration="${END}" data-fps="${FPS}">
<div id="stand"><video id="host" class="clip" src="${FILES}/host.mp4" crossorigin="anonymous" muted playsinline data-start="0" data-duration="${END}" data-track-index="0"></video></div>
${mounts.join('\n')}
<audio id="voice" src="${FILES}/sound.m4a" data-start="0" data-duration="${END}" data-volume="1" data-track-index="90"></audio>
</div><script>const tl=gsap.timeline({paused:true});${TAKES.map(([t, scale]) => `tl.set('#stand',{scale:${scale}},${t.toFixed(4)});`).join('')}tl.set({},{},${END});window.__timelines=window.__timelines||{};window.__timelines.main=tl;</script></body></html>`;

fs.mkdirSync('compositions', {recursive: true});
// A scene over footage looks for its clip on the page, which is index.html while it is built.
const kept = fs.existsSync('index.html') ? fs.readFileSync('index.html') : null;
fs.writeFileSync('index.html', page([], []));
const heads = new Set(), mounts = [], cues = [], shown = [], refused = [];
list.forEach(({start, end, bpm, material, scene}, i) => {
  const built = buildScene({...PREVIEW, id: `${NAME === 'index' ? 'b' : NAME.replace(/\W/g, '')}${i + 1}`, aspect: '9:16', style: 'editorial', material, brand: {name: 'Nook'}, music: {track: 'none', bpm}, start, track: i + 1, scene: JSON.parse(JSON.stringify(scene))}, process.cwd());
  if (built.errors) { refused.push(`${i + 1} ${scene.type} ${start.toFixed(2)}-${end.toFixed(2)} (${scene.beats} beats at ${bpm}): ${built.errors.join('; ')}`); return; }
  built.head.forEach(line => heads.add(line));
  mounts.push(`<div class="place" style="z-index:${i + 1}">${built.mount.replace(/data-duration="[\d.]+"/, `data-duration="${(end - start).toFixed(4)}"`)}</div>`);
  cues.push(...built.sounds);
  shown.push({type: scene.type, material, place: scene.place, size: scene.size, start, end});
});
if (kept) fs.writeFileSync('index.html', kept); else fs.unlinkSync('index.html');
if (refused.length) throw new Error(refused.join('\n'));
fs.writeFileSync(`${NAME}.html`, page([...heads], mounts));
fs.writeFileSync(`${NAME}.json`, JSON.stringify({duration: END, chapters: CHAPTERS, panels: shown, cues}));
console.log(`${list.length} panels, ${cues.length} cues`);
