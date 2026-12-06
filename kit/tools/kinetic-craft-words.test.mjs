// kinetic-craft-words: a line whose every letter is made by a tool of its own
// and turns into plain type. Which tool, and when, follows from the line alone.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {CRAFTS, chance} from '../source/lib/components/kinetic-craft.mjs';

const require = createRequire(import.meta.url);
const scene = require('../source/lib/components/metadata.cjs')['kinetic-craft-words'];
const catalog = require('../source/lib/components/catalog.json');
const film = require('../source/lib/film.cjs');
const problems = extra => film.problems({aspect: '16:9', style: 'noir', brand: {name: 'Nook'}, scenes: [{...scene.sample, ...extra}]});
const LINES = ['Creative tools', 'Hi!', 'Nook', 'Студия роликов', 'مرحبا بكم', '日本語スタジオ', 'illicit', 'We & AI 2026', 'ooo ooo', 'A b c d'];

test('the sample is a film of the Kinetic Text family, on its ground', () => {
  assert.deepEqual(problems({}), []);
  assert.equal(scene.section, 'Kinetic Text');
  assert.equal(catalog['kinetic-craft-words'].ground, 'kinetic');
});

test('the line has one to four words and 24 characters, the scene 2 to 5 beats', () => {
  assert.match(problems({text: 'One two three four five'}).join(), /5 words; the line has 1 to 4/);
  assert.match(problems({text: 'A line that is far too long'}).join(), /text/);
  assert.match(problems({beats: 7}).join(), /beats: 2 to 5/);
  for (const text of LINES) assert.deepEqual(problems({text}), [], text);
});

test('every letter wears a craft that exists, neighbours different ones, and the line always the same', () => {
  assert.deepEqual(scene.crafts.filter(name => !CRAFTS[name]), []);
  for (const text of LINES) {
    const rows = scene.dress(text), letters = rows.filter(row => row.n >= 0);
    assert.equal(rows.map(row => row.unit).join(''), text);
    assert.deepEqual(letters.map(row => row.n), letters.map((_, i) => i));
    for (const row of rows) assert.ok(row.unit === ' ' ? row.craft === null : CRAFTS[row.craft], `${text}: ${row.unit} wears ${row.craft}`);
    letters.forEach((row, i) => assert.ok(!i || row.craft === 'mark' || row.craft !== letters[i - 1].craft, `${text}: two ${row.craft} side by side`));
    assert.deepEqual(scene.dress(text), rows);
  }
  // The three a viewer remembers are in a line of any length that can hold them.
  for (const text of ['Nook', 'Make', 'Creative tools', 'Студия']) for (const name of scene.crafts.slice(0, 3)) assert.ok(scene.dress(text).some(row => row.craft === name), `${text} has no ${name}`);
  // What only one shape of letter can be is worn by that shape alone.
  for (const text of LINES) for (const {unit, craft} of scene.dress(text)) {
    if (craft === 'wheel') assert.match(unit, /^[oO0оО]$/);
    if (craft === 'stick') assert.match(unit, /^[ilIj1|іІ]$/);
    if (craft === 'wave') assert.match(unit, /^[ilIj1|іІtfrтг]$/);
  }
});

test('a letter comes in, lives, and is undressed in that order; the last of them stands plain on a half beat with time to read', () => {
  for (const text of LINES) for (const [beats, bpm] of [[2, 120], [3, 96], [4, 120], [5, 140], [2, 170]]) {
    const beat = 60 / bpm, len = beats * beat, t = scene.times({...scene.sample, text}, len, beat);
    assert.ok(Math.abs(t.land / (beat / 2) - Math.round(t.land / (beat / 2))) < 1e-6 || Math.abs(t.land - (len - .15)) < 1e-6, `${text}: off the beat at ${t.land}`);
    assert.ok(t.land <= len - .15 + 1e-9 && t.undress > 0);
    for (const row of t.letters) assert.ok(row.in < row.dressed && row.dressed <= row.out + 1e-9 && row.out < row.plain && row.plain <= t.land + 1e-9, JSON.stringify(row));
    assert.ok(Math.abs(Math.max(...t.letters.map(row => row.plain)) - t.land) < 1e-6, `${text}: the last letter is plain at the landing`);
    assert.ok(Math.min(...t.letters.map(row => row.in)) < 0, 'something is there on the first frame');
    if (t.letters.length > 5) assert.ok(t.letters.filter(row => row.in < 0).length >= 3 && t.letters.some(row => -row.in / (row.dressed - row.in) > .6), `${text}: letters stand on the first frame`);
    const cues = [];
    scene.sounds({...scene.sample, text}, len, (at, kind) => cues.push([at, kind]), beat);
    assert.deepEqual(cues, [[0, 'whoosh'], [t.land, 'pop']]);
  }
});

test('a film may say the beat it lands on', () => {
  for (const land of [1, 2.5, 3, 4]) assert.ok(Math.abs(scene.times({...scene.sample, beats: 5, land}, 2.5, .5).land - land * .5) < 1e-9);
  assert.deepEqual(problems({beats: 5, land: 3}), []);
  assert.match(problems({land: 1.3}).join(), /land: 1.3; it falls on a beat or a half/);
  assert.match(problems({beats: 3, land: 3}).join(), /at least half a beat before/);
});

test('it is an intro or an outro, and a film is told when it is neither', () => {
  const make = scenes => film.notes({aspect: '16:9', style: 'noir', brand: {name: 'Nook'}, scenes}).filter(note => /intro or (an )?outro|endcard/.test(note)).join('\n');
  const craft = {...scene.sample}, between = {type: 'impact', beats: 3, text: 'NOOK'}, end = {type: 'endcard', beats: 6, cta: 'nook.app'};
  assert.equal(make([craft, between, end]), '');
  assert.equal(make([between, craft]), '');
  assert.equal(make([between, craft, end]), '');
  assert.match(make([between, craft, between, end]), /scenes\[1\] \(kinetic-craft-words\) is an intro or an outro/);
  assert.match(make([craft, between, craft]), /one intro or outro of this kind is enough/);
  assert.match(make([between, between]), /should end on an endcard/);
});

test('chance is a generator with a seed', () => {
  const a = chance(7), b = chance(7), c = chance(8);
  const row = Array.from({length: 5}, a);
  assert.deepEqual(row, Array.from({length: 5}, b));
  assert.notDeepEqual(row, Array.from({length: 5}, c));
  assert.ok(row.every(value => value >= 0 && value < 1));
});
