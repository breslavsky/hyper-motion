// app-roll: a drum of names that stops on one line.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const scene = require('../source/lib/components/metadata.cjs')['app-roll'];
const film = require('../source/lib/film.cjs');
const problems = extra => film.problems({aspect: '16:9', style: 'noir', brand: {name: 'Nook'}, scenes: [{...scene.sample, ...extra}]});

test('the sample is a film, in the UI section; names may have nothing but their words', () => {
  assert.deepEqual(problems({}), []);
  assert.equal(scene.section, 'UI');
  assert.deepEqual(problems({text: undefined, items: ['Берлин', 'القاهرة', '東京'].map(text => ({text}))}), []);
});

test('what it cannot be is refused in words', () => {
  assert.match(problems({items: [{text: 'One'}, {text: 'Two'}]}).join(), /items/);
  assert.match(problems({items: scene.sample.items.map(item => ({...item, icon: 'finder'}))}).join(), /icon/);
  assert.match(problems({items: scene.sample.items.map(item => ({...item, color: 'redred!'}))}).join(), /#hex/);
  assert.match(scene.validate({...scene.sample, images: ['assets/a.svg', 'assets/b.svg', 'assets/c.svg']}).join(), /one for each item \(9\)/);
  assert.match(scene.validate({...scene.sample, text: undefined, image: 'assets/a.svg'}).join(), /give text/);
  assert.match(problems({beats: 4, items: Array.from({length: 12}, (_, i) => ({text: `Name ${i}`}))}).join(), /at most 10/);
});

test('it turns one way, starts and stops slowly, stops on the beat, and every name is heard once', () => {
  for (const [beats, bpm] of [[4, 120], [6, 120], [8, 90], [6, 160]]) {
    const beat = 60 / bpm, len = beats * beat, t = scene.times(scene.sample, len, beat);
    let last = -Infinity;
    for (let l = 0; l <= len; l += len / 200) { const at = scene.turnedTo(t, l); assert.ok(at >= last); last = at; }
    assert.equal(scene.turnedTo(t, t.land), t.end);
    assert.ok(Math.abs(t.land / (beat / 2) - Math.round(t.land / (beat / 2))) < 1e-6);
    const cues = [];
    scene.sounds(scene.sample, len, (at, kind) => cues.push([at, kind]), beat);
    assert.equal(cues.length, scene.sample.items.length + 1);
    assert.ok(cues.every(([at], i) => at >= 0 && at <= len && (!i || at >= cues[i - 1][0])));
  }
});
