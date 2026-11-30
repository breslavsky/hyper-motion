// kinetic-matter-words: a line made of one matter after another. What it takes and refuses, its times, and the
// numbers it is worked out from.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {seeded} from '../source/lib/components/crumple.mjs';
import {cracked, depthOf, softened, strewn, strokeOf} from '../source/lib/components/matter.mjs';

const require = createRequire(import.meta.url);
const scene = require('../source/lib/components/metadata.cjs')['kinetic-matter-words'];
const catalog = require('../source/lib/components/catalog.json');
const film = require('../source/lib/film.cjs');
const problems = extra => film.problems({aspect: '16:9', style: 'noir', brand: {name: 'Nook'}, scenes: [{...scene.sample, ...extra}]});

test('the sample is a film, of the Kinetic Text family, and the words are anybody\'s in any script', () => {
  assert.deepEqual(problems({}), []);
  assert.equal(scene.section, 'Kinetic Text');
  assert.equal(catalog['kinetic-matter-words'].ground, 'kinetic');
  for (const text of ['Aqua', 'Сделай словами', 'اطلبها', 'พิมพ์ได้เลย', '说出来', 'Wünsch dir was']) assert.deepEqual(problems({text}), [], text);
  assert.match(problems({text: 'one two three four'}).join(), /1 to 3/);
});

test('what it cannot be is refused in words', () => {
  assert.match(problems({matters: ['gold']}).join(), /matters/);
  assert.match(problems({matters: ['water', 'water']}).join(), /twice in a row/);
  assert.match(problems({beats: 2}).join(), /at least 3 beats/);
  assert.match(problems({beats: 9}).join(), /2 to 8/);
  assert.match(problems({hits: [1, 2]}).join(), /2 for 3 matters/);
  assert.match(problems({hits: [1, 1.2, 3]}).join(), /half a beat apart/);
  assert.match(problems({hits: [1, 2, 3.8]}).join(), /half a beat before/);
  assert.deepEqual(problems({matters: ['stone'], hits: [0], beats: 2}), []);
});

test('each matter comes on the beat it is given, or on a half beat', () => {
  for (const [beats, bpm] of [[3, 120], [4, 96], [8, 140]]) {
    const beat = 60 / bpm, len = beats * beat, t = scene.times(scene.sample, len, beat);
    assert.equal(t.parts.length, 3);
    for (const [i, part] of t.parts.entries()) {
      assert.ok(Math.abs(part.from / beat * 2 - Math.round(part.from / beat * 2)) < 1e-9 && part.from > 0 && part.from < part.to && part.to <= len, JSON.stringify(part));
      if (i) assert.equal(part.from, t.parts[i - 1].to);
    }
    const cues = [];
    scene.sounds(scene.sample, len, at => cues.push(at), beat);
    assert.deepEqual(cues, t.at);
  }
  assert.deepEqual(scene.times({...scene.sample, hits: [0, 1.3, 2.5]}, 2, .5).at, [0, .65, 1.25]);
});

test('depth is counted from the edge both ways, flowers stand along every part, and every piece of stone is whole', () => {
  const w = 120, h = 60, cover = new Uint8Array(w * h);
  // A bar and, apart from it, a dot.
  for (let y = 20; y < 40; y++) for (let x = 10; x < 80; x++) cover[y * w + x] = 255;
  for (let y = 27; y < 33; y++) for (let x = 100; x < 106; x++) cover[y * w + x] = 255;
  const depth = depthOf(cover, w, h), at = (x, y) => depth[y * w + x];
  assert.ok(Math.abs(at(45, 30) - 10) < 1 && Math.abs(at(45, 45) + 5.5) < 1 && at(10, 30) > 0 && at(9, 30) < 0, `${at(45, 30)} ${at(45, 45)}`);
  assert.ok(strokeOf(depth, w, h) > 2 && strokeOf(depth, w, h) < 11);
  const points = strewn(depth, w, h, 12, seeded(1));
  assert.deepEqual(points, strewn(depth, w, h, 12, seeded(1)), 'the same on every machine');
  assert.ok(points.some(([x]) => x > 95), 'the dot has one too');
  for (const [i, a] of points.entries()) for (const b of points.slice(i + 1)) assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) >= 12);
  const {of, crack, pieces} = cracked(depth, w, h, points, 14);
  for (let i = 0; i < depth.length; i++) if (depth[i] > 0) {
    const x = i % w, y = Math.floor(i / w), p = pieces[of[i]];
    assert.ok(p && x >= p.x0 && x <= p.x1 && y >= p.y0 && y <= p.y1 && crack[i] >= -1e-6, `${x},${y}`);
  }
  const round = softened(depth, w, h, 3);
  assert.ok(round[21 * w + 11] < at(11, 21) && Math.abs(round[30 * w + 45] - at(45, 30)) < 3, 'corners go round, the middle stays');
});
