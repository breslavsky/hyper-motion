// Where scenes strike: one field for all of them, said on the beat it was asked for, and a film's scenes laid on
// the places of a cut by it.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const {strikeOf, struck, ruleOf} = require('../source/lib/compiler/strike.cjs');
const {playedScenes, compile} = require('../source/lib/compiler/plan.cjs');
const {problems} = require('../source/lib/film.cjs');
const {onPlaces} = require('../source/lib/places.cjs');
const definitions = require('../source/lib/components/metadata.cjs');
const FILM = {aspect: '16:9', style: 'noir', brand: {name: 'Nook'}};
const film = scene => ({...FILM, scenes: [scene]});

test('every scene that says it strikes was measured there, and the other way round', () => {
  const measured = JSON.parse(fs.readFileSync(new URL('strikes.json', import.meta.url), 'utf8')).scenes;
  assert.deepEqual(Object.keys(measured).sort(), Object.keys(definitions).filter(type => definitions[type].strike).sort());
  for (const [type, rows] of Object.entries(measured)) for (const row of rows) assert.ok(row.good, `${type} ${JSON.stringify(row)}`);
});

test('a strike is the scene\'s own field, on the beat it was asked for', () => {
  const line = {type: 'trash-drop', text: 'The manual', beats: 6};
  assert.deepEqual(struck({...line, strike: 3}), {...line, land: 3});
  // A place stands on a frame: a hair off the beat is the beat.
  assert.equal(struck({...line, strike: 3.004}).land, 3);
  assert.deepEqual(struck({type: 'synth3d', beats: 6, strike: 1.5}).hits, [1.5, 2.5, 3.5]);
  assert.equal(struck({type: 'phone3d', menu: true, beats: 8, strike: 8}).full, 8);
  assert.equal(struck({type: 'phone3d', exit: 'hold', beats: 8, strike: 4}).land, 4);
  assert.deepEqual(playedScenes([{...line, strike: 3}]), [{...line, land: 3}]);
  for (const bpm of [100, 150]) {
    const plan = compile({...film({...line, strike: 3}), music: {track: 'none', bpm}}), ps = plan.scenes[0], beat = plan.beat * ps.speed;
    assert.ok(Math.abs(strikeOf(ps.scene, ps.ldur, beat).at / beat - 3) < .01);
  }
  assert.deepEqual(struck({...line}), line, 'a scene asked for nothing is left alone');
});

test('a strike that cannot stand there is refused, in words', () => {
  const wrong = scene => problems(film(scene)).join();
  assert.equal(wrong({type: 'trash-drop', text: 'The manual', beats: 6, strike: 3}), '');
  assert.match(wrong({type: 'trash-drop', text: 'The manual', beats: 6, strike: 5.4}), /at least a beat before the scene's end/);
  assert.match(wrong({type: 'dock-launch', beats: 5, strike: 4.5}), /strikes nearest on 5, as it ends/);
  assert.match(wrong({type: 'dock-launch', beats: 5, strike: 2}), /strikes as it ends.*give it 2/);
  assert.match(wrong({type: 'lens-wall', beats: 6, strike: 2}), /has no strike/);
  assert.match(wrong({type: 'ipad3d', exit: 'hold', beats: 10, strike: 4}), /has no strike/);
  assert.equal(ruleOf({type: 'title'}), null);
});

const CUT = {bpm: 150, beat: .4, places: [
  {n: 0, start: 0, end: 1.6, strength: null}, {n: 1, start: 1.6, end: 3.2, strength: .8}, {n: 2, start: 3.2, end: 4.8, strength: .9},
  {n: 3, start: 4.8, end: 6.4, strength: null, part: 2}, {n: 4, start: 6.4, end: 8, strength: 1}]};

test('a film is laid by where its scenes strike: what is gone into ends on the louder part', () => {
  const laid = onPlaces(CUT, [{type: 'title', text: 'Hello'}, {type: 'phone3d', menu: true, places: 2}, {type: 'lens-wall'}, {type: 'sentence', text: 'All of it at once'}], FILM);
  assert.deepEqual(laid.map(({start, end}) => [start, end]), [[0, 1.6], [1.6, 4.8], [4.8, 6.4], [6.4, 8]]);
  assert.equal(laid[1].strike, 4.8);
  assert.equal(laid[1].on, 3);
  assert.equal(laid[2].strike, undefined, 'a scene on one place keeps its own timing');
});

test('inside a scene the strike goes to the strongest place, and a louder part is never passed by', () => {
  const laid = onPlaces(CUT, [{type: 'title', text: 'Hello'}, {type: 'trash-drop', text: 'The manual', places: 2}, {type: 'lens-wall'}, {type: 'sentence', text: 'All of it at once'}], FILM);
  assert.equal(laid[1].strike, 3.2);
  assert.ok(Math.abs(laid[1].start + laid[1].scene.strike * 60 / laid[1].bpm - 3.2) < .02, 'said to the scene in its own beats');
  const through = [{type: 'title', text: 'Hello'}, {type: 'title', text: 'Again'}, {type: 'lens-wall', places: 2}, {type: 'sentence', text: 'All of it at once'}];
  assert.throws(() => onPlaces(CUT, through, FILM), /place 3 \(4\.8 s, a part 2 steps louder\) begins in the middle/);
  assert.throws(() => onPlaces(CUT, through.slice(1), FILM), /the scenes take 4 places, the cut has 5/);
});
