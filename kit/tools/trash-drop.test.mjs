// trash-drop: a line crumpled and thrown into a bin. What it takes and refuses, its times, and its physics:
// paper that does not stretch, balls that stay in the bin, the same on every machine.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {binInside, crumpleSheet, fillBin} from '../source/lib/components/crumple.mjs';

const require = createRequire(import.meta.url);
const scene = require('../source/lib/components/metadata.cjs')['trash-drop'];
const film = require('../source/lib/film.cjs');
const problems = extra => film.problems({aspect: '16:9', style: 'noir', brand: {name: 'Nook'}, scenes: [{...scene.sample, ...extra}]});

test('the sample is a film, in the UI section, and the words are anybody\'s in any script', () => {
  assert.deepEqual(problems({}), []);
  assert.equal(scene.section, 'UI');
  for (const text of ['Old way', 'Всё в корзину', 'ارمها بعيدًا!', 'ทิ้งไปเลย', '不要了', 'Alles neu machen!']) assert.deepEqual(problems({text}), [], text);
  assert.match(problems({text: 'one two three four five'}).join(), /1 to 4/);
  assert.match(problems({text: undefined}).join(), /text/);
});

test('what it cannot be is refused in words', () => {
  assert.match(problems({beats: 8}).join(), /beats/);
  assert.match(problems({land: 3.5}).join(), /a beat before/);
  assert.match(problems({heap: 20}).join(), /heap/);
  assert.match(problems({heap: 2.5}).join(), /whole number/);
  assert.match(problems({bin: 'gold'}).join(), /bin/);
  assert.match(scene.validate({...scene.sample, heap: 0, images: ['assets/a.png']}).join(), /heap 1 or more/);
  assert.match(scene.validate({...scene.sample, images: ['https://example.com/a.png']}).join(), /project-relative/);
});

test('it stands, is crumpled, held and dropped in that order, on the beat the film says', () => {
  for (const [beats, bpm] of [[3, 120], [4, 96], [5, 140], [6, 170]]) for (const speed of [1, 1.25]) {
    const beat = 60 / bpm * speed, len = beats * beat, t = scene.times(scene.sample, len, beat);
    assert.ok(0 < t.stands && t.stands < t.crumple && t.crumple < t.release && t.release < t.land && t.land < len, JSON.stringify(t));
    const cues = [];
    scene.sounds(scene.sample, len, at => cues.push(at), beat);
    assert.ok(cues.every(at => at >= 0 && at <= len));
  }
  assert.ok(Math.abs(scene.times({...scene.sample, land: 2.3}, 2, .5).land - 1.15) < 1e-9);
});

test('paper keeps its size while it is folded, and ends as a ball', () => {
  for (const [width, height] of [[1, .57], [1, .3]]) {
    const sheet = crumpleSheet({width, height, radius: .15, seed: 7, across: 30}), {cols, rows, frames} = sheet, last = frames.at(-1);
    assert.ok(frames.every(frame => frame.every(Number.isFinite)));
    const far = (frame, a, b) => Math.hypot(frame[a * 3] - frame[b * 3], frame[a * 3 + 1] - frame[b * 3 + 1], frame[a * 3 + 2] - frame[b * 3 + 2]);
    let off = 0, n = 0;
    for (let j = 0; j <= rows; j++) for (let i = 0; i < cols; i++, n++) { const a = j * (cols + 1) + i; off += Math.abs(far(last, a, a + 1) / (width / cols) - 1); }
    assert.ok(off / n < .15, `it hardly stretches: ${(off / n).toFixed(3)}`);
    const reach = []; for (let i = 0; i < last.length; i += 3) reach.push(Math.hypot(last[i], last[i + 1], last[i + 2]));
    reach.sort((a, b) => a - b);
    assert.ok(reach[Math.floor(reach.length * .9)] < width * .3, 'a ball');
    assert.deepEqual(crumpleSheet({width, height, radius: .15, seed: 7, across: 30}).frames.at(-1), last, 'the same from the same seed');
  }
});

test('what falls lands when it should, stays in the bin and comes to rest', () => {
  const inside = binInside({foot: [.33, .18], brim: [.435, .245], height: 1}), r = .17, y = 1.4, fall = .34, drop = y - (.03 + r * .99);
  const balls = [{r, x: 0, y, z: 0, from: 0}, ...Array.from({length: 8}, (_, i) => ({r: .15 + .02 * (i % 3), x: (i % 5 - 2) * .1, y: 3, z: 0, vy: -6, from: fall + .07 * i}))];
  const done = fillBin({balls, inside, floor: .03, gravity: 2 * drop / fall ** 2, seconds: 2.2});
  const first = done.hits.find(hit => hit.ball === 0);
  assert.ok(Math.abs(first.at - fall) < .02, `the first lands on time: ${first.at}`);
  const last = done.frames.at(-1), before = done.frames.at(-7);
  for (let i = 0; i < balls.length; i++) {
    const [X, Z] = inside(last[i * 3 + 1]);
    assert.ok(Math.abs(last[i * 3]) < X && Math.abs(last[i * 3 + 2]) < Z && last[i * 3 + 1] > .03, `ball ${i} is in the bin`);
    assert.ok(Math.hypot(...[0, 1, 2].map(k => last[i * 3 + k] - before[i * 3 + k])) < .03, `ball ${i} lies`);
  }
});
