// dock-launch: a dock of vector icons that launches one and is gone
// into. Its recipe is refused in words when it cannot be that dock.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {DOCK_ICONS, dockIcon} from '../source/lib/components/dock-icons.mjs';

const require = createRequire(import.meta.url);
const scene = require('../source/lib/components/metadata.cjs')['dock-launch'];
const catalog = require('../source/lib/components/catalog.json');
const film = require('../source/lib/film.cjs');
const problems = extra => film.problems({aspect: '16:9', style: 'noir', brand: {name: 'Nook'}, scenes: [{...scene.sample, ...extra}]});

test('the sample is a film, in the UI section, on black', () => {
  assert.deepEqual(problems({}), []);
  assert.equal(scene.section, 'UI');
  assert.equal(catalog['dock-launch'].family, 'ui');
  assert.equal(catalog['dock-launch'].ground, 'kinetic');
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

test('the launched app may have an icon of its own, and there are no words', () => {
  assert.deepEqual(scene.validate({...scene.sample, image: 'assets/icon.svg', tile: 'full'}), []);
  assert.match(problems({image: 'https://example.com/a.svg'}).join(), /project-relative/);
  assert.match(problems({image: 'assets/icon.mp4'}).join(), /image must be a picture/);
  assert.match(problems({tile: 'full'}).join(), /give image/);
  assert.match(problems({text: 'Make it move.'}).join(), /text/);
  assert.match(problems({beats: 8}).join(), /beats: 3 to 6/);
  assert.deepEqual(problems({beats: 6, pointer: false}), []);
});

test('a narrow frame shows the icons round the launched one', () => {
  for (const [ratio, most] of [[16 / 9, 10], [1, 7], [9 / 16, 5]]) for (let open = 0; open < 10; open++) {
    const all = scene.row({}, 16 / 9).apps, row = scene.row({open}, ratio);
    assert.equal(row.apps.length, most);
    assert.equal(row.apps[row.open], all[open], `${open} at ${ratio}`);
  }
});

test('it stands in the middle or at the foot of the frame, and may rise to it', async () => {
  const {dockMeasures} = await import('../source/lib/components/dock.mjs');
  for (const [W, H, n] of [[1920, 1080, 10], [1080, 1080, 7], [1080, 1920, 5]]) {
    const middle = dockMeasures(W, H, n), foot = dockMeasures(W, H, n, 'bottom');
    assert.ok(foot.floor > middle.floor && foot.floor + foot.pad < H / 2, 'the bar stays in the frame');
  }
  assert.deepEqual(problems({stands: 'bottom', enter: 'rise'}), []);
  assert.match(problems({stands: 'top'}).join(), /stands/);
});

test('the film says the beat its icon lands on', () => {
  const t = scene.times({enter: 'stood', land: 1}, 1, .5);
  assert.ok(Math.abs(t.land - .5) < 1e-9 && t.hover < t.launch && t.launch < t.land && t.land < t.through);
  assert.match(scene.validate({...scene.sample, land: 3.8}).join(), /half a beat before/);
});

test('it may stand already, and is then launched at once', () => {
  assert.deepEqual(scene.validate({...scene.sample, enter: 'stood', beats: 2}), []);
  assert.match(scene.validate({...scene.sample, beats: 2}).join(), /3 to 6/);
  for (const [beats, bpm] of [[2, 120], [3, 120], [4, 96], [6, 160]]) {
    const beat = 60 / bpm, len = beats * beat, t = scene.times({enter: 'stood'}, len, beat);
    assert.ok(t.poured === 0 && 0 < t.hover && t.hover < t.launch && t.launch < t.land && t.land < t.through && t.through < len, JSON.stringify(t));
    const cues = [];
    scene.sounds({enter: 'stood'}, len, (at, kind) => cues.push(kind), beat);
    assert.deepEqual(cues, ['click', 'pop', 'whoosh']);
  }
});

test('it pours, runs along, hops and is gone into in that order, inside as the scene ends', () => {
  for (const [beats, bpm] of [[3, 120], [4, 120], [5, 100], [6, 96], [4, 160]]) {
    const beat = 60 / bpm, len = beats * beat, s = {...scene.sample, beats}, t = scene.times(s, len, beat);
    assert.ok(0 < t.poured && t.poured < t.hover && t.hover < t.launch && t.launch < t.land && t.land < t.through && t.through < len, JSON.stringify(t));
    assert.ok(len - t.through <= .1 + 1e-9, 'no black is held');
    assert.ok(Math.abs(t.land / (beat / 2) - Math.round(t.land / (beat / 2))) < 1e-6, 'the hop lands on a half beat');
    const cues = [];
    scene.sounds(s, len, (at, kind) => cues.push([at, kind]), beat);
    assert.deepEqual(cues.map(cue => cue[1]), ['whoosh', 'click', 'pop', 'whoosh']);
    assert.ok(cues.every(([at], i) => at <= len && (!i || at >= cues[i - 1][0])));
  }
});
