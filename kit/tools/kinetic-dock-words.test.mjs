// kinetic-dock-words: a dock of vector icons that launches one and is gone
// into, to a line. Its recipe is refused in words when it cannot be that dock.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {DOCK_ICONS, dockIcon} from '../source/lib/components/dock-icons.mjs';

const require = createRequire(import.meta.url);
const scene = require('../source/lib/components/metadata.cjs')['kinetic-dock-words'];
const catalog = require('../source/lib/components/catalog.json');
const film = require('../source/lib/film.cjs');
const problems = extra => film.problems({aspect: '16:9', style: 'noir', brand: {name: 'Nook'}, scenes: [{...scene.sample, ...extra}]});

test('the sample is a film of the Kinetic Text family, on its ground', () => {
  assert.deepEqual(problems({}), []);
  assert.equal(scene.section, 'Kinetic Text');
  assert.equal(catalog['kinetic-dock-words'].ground, 'kinetic');
});

test('the names of the icons are the icons there are, every one a vector that stays sharp', () => {
  assert.deepEqual([...scene.icons].sort(), Object.keys(DOCK_ICONS).sort());
  assert.deepEqual([...scene.fields.apps.of.values].sort(), Object.keys(DOCK_ICONS).sort());
  for (const name of scene.icons) {
    const svg = dockIcon(name, 'a1');
    assert.match(svg, /^<svg viewBox="0 0 256 256"/);
    assert.ok(!/<image|href|NaN|undefined/.test(svg), name);
    // A flat line has no height for a gradient of its own box: the gradients are in the board's units.
    assert.equal(svg.match(/gradientUnits="userSpaceOnUse"/g).length, 2, name);
    assert.ok(svg.includes('id="a1-b"') && svg.includes('url(#a1-l)'));
  }
});

test('the dock has four to ten apps, every one once, and launches one of them', () => {
  assert.match(problems({apps: ['notes', 'photo', 'cube']}).join(), /apps/);
  assert.match(problems({apps: ['notes', 'photo', 'cube', 'notes']}).join(), /every icon once/);
  assert.match(problems({apps: ['notes', 'photo', 'cube', 'finder']}).join(), /apps/);
  assert.match(problems({apps: ['notes', 'photo', 'cube', 'chat'], open: 4}).join(), /open: 4; the dock has 4 apps/);
  assert.deepEqual(problems({apps: ['notes', 'photo', 'cube', 'chat'], open: 3}), []);
});

test('the launched app may have an icon of its own, and a line or none', () => {
  assert.deepEqual(scene.validate({...scene.sample, image: 'assets/icon.svg', tile: 'full'}), []);
  assert.match(problems({image: 'https://example.com/a.svg'}).join(), /project-relative/);
  assert.match(problems({image: 'assets/icon.mp4'}).join(), /image must be a picture/);
  assert.match(problems({tile: 'full'}).join(), /give image/);
  assert.match(problems({text: 'One two three four five'}).join(), /5 words/);
  assert.match(problems({beats: 4}).join(), /5 to 8 with a line/);
  assert.match(problems({text: undefined, beats: 6}).join(), /3 to 5 without a line/);
  assert.deepEqual(problems({text: undefined, beats: 4}), []);
});

test('a narrow frame shows the icons round the launched one', () => {
  for (const [ratio, most] of [[16 / 9, 10], [1, 7], [9 / 16, 5]]) for (let open = 0; open < 10; open++) {
    const all = scene.row({}, 16 / 9).apps, row = scene.row({open}, ratio);
    assert.equal(row.apps.length, most);
    assert.equal(row.apps[row.open], all[open], `${open} at ${ratio}`);
  }
});

test('it pours, runs along, hops and is gone into in that order, inside on a beat with time to read', () => {
  for (const [beats, bpm, text] of [[5, 120, 'Go.'], [6, 96, 'Go.'], [8, 140, 'Go.'], [3, 120], [5, 100]]) {
    const beat = 60 / bpm, len = beats * beat, s = {...scene.sample, beats, text}, t = scene.times(s, len, beat);
    assert.ok(0 < t.poured && t.poured < t.hover && t.hover < t.launch && t.launch < t.land && t.land < t.through && t.through < len, JSON.stringify(t));
    if (text) { assert.ok(Math.abs(t.through / beat - Math.round(t.through / beat)) < 1e-6, 'inside on a beat'); assert.ok(len - t.through >= beat); }
    assert.ok(Math.abs(t.land / (beat / 2) - Math.round(t.land / (beat / 2))) < 1e-6, 'the hop lands on a half beat');
    const cues = [];
    scene.sounds(s, len, (at, kind) => cues.push([at, kind]), beat);
    assert.deepEqual(cues.map(cue => cue[1]), ['whoosh', 'click', 'pop', 'whoosh', ...(text ? ['chime'] : [])]);
    assert.ok(cues.every(([at], i) => at <= len && (!i || at >= cues[i - 1][0])));
  }
});
