import test from 'node:test';
import assert from 'node:assert/strict';
import {plan, stateAt, sheetAt, bendOf, angleAt, gridFor, cuesOf, smooth, ease, DEFAULTS} from './turn.mjs';

const options = (extra = {}) => ({width: 1080, height: 1920, turns: [{at: 1}, {at: 5, seconds: 2}], ...extra});
const spec = extra => { const {spec, errors} = plan(options(extra)); assert.equal(errors, undefined, String(errors)); return spec; };
const FORMATS = [[1080, 1920], [1080, 1080], [1920, 1080]];
const shapeOf = ([width, height], softness = DEFAULTS.softness, corner = 'bottom') => ({width, height, ...gridFor(width, height), bend: bendOf(softness, width, height), corner});
const at = (points, shape, i, j) => { const n = (j * (shape.nx + 1) + i) * 3; return [points[n], points[n + 1], points[n + 2]]; };

test('a turn is 2.5 seconds and as soft as it goes unless told otherwise', () => {
  const s = spec();
  assert.equal(s.turns[0].seconds, 2.5);
  assert.equal(s.turns[0].end, 3.5);
  assert.equal(s.softness, .7);
  assert.equal(s.material, 'soft');
  assert.equal(s.relief, .5);
  assert.equal(s.duration, 7);
  assert.deepEqual(s.page, {x: 0, y: 0, w: 1080, h: 1920});
});

test('the clocks have no speed at either end', () => {
  for (const curve of [smooth, ease]) {
    assert.ok(Math.abs(curve(0)) < 1e-12 && Math.abs(curve(1) - 1) < 1e-12);
    assert.ok(curve(.001) < 1e-5 && 1 - curve(.999) < 1e-5);
    let last = 0;
    for (let x = 0; x <= 1; x += .01) { assert.ok(curve(x) >= last - 1e-12); last = curve(x); }
  }
});

test('the sheet lies flat where it was before the turn and turned over after it', () => {
  for (const format of FORMATS) {
    const shape = shapeOf(format), [width, height] = format;
    const before = sheetAt(0, shape), after = sheetAt(1, shape);
    for (const [i, j] of [[0, 0], [shape.nx, 0], [shape.nx, shape.ny], [Math.round(shape.nx / 2), Math.round(shape.ny / 3)]]) {
      const [x, y, z] = at(before, shape, i, j);
      assert.ok(Math.abs(x - width * i / shape.nx) < 1e-2 && Math.abs(y - height * j / shape.ny) < 1e-2);
      assert.equal(z, 0);
      const [tx, , tz] = at(after, shape, i, j);
      assert.ok(Math.abs(tx + width * i / shape.nx) < 1e-2, `${tx}`);
      assert.ok(Math.abs(tz) < 1e-2);
    }
  }
});

test('the sheet never stretches across, never goes under the page and never comes far out of it', () => {
  for (const format of FORMATS) for (const softness of [0, .35, .7, 1]) {
    const shape = shapeOf(format, softness), step = shape.width / shape.nx;
    for (let p = 0; p <= 1.0001; p += .05) {
      const points = sheetAt(Math.min(p, 1), shape);
      for (let j = 0; j <= shape.ny; j += 4) for (let i = 1; i <= shape.nx; i++) {
        const [x, , z] = at(points, shape, i, j), [px, , pz] = at(points, shape, i - 1, j);
        assert.ok(Math.abs(Math.hypot(x - px, z - pz) - step) < 1e-3);
        assert.ok(z > -1e-3 && z <= shape.width + 1e-3);
      }
    }
  }
});

test('the free edge and the leading corner go first, the paper by the spine last', () => {
  const bend = bendOf(.7, 1080, 1920);
  for (const p of [.2, .4, .6, .8]) {
    assert.ok(angleAt(p, 1, 0, bend) >= angleAt(p, .5, 0, bend));
    assert.ok(angleAt(p, .5, 0, bend) >= angleAt(p, 0, 0, bend));
    assert.ok(angleAt(p, .5, 0, bend) >= angleAt(p, .5, 1, bend));
  }
  assert.ok(angleAt(.3, 1, 0, bend) > angleAt(.3, 0, 1, bend));
  // The top corner leads when asked to.
  const tall = shapeOf([1080, 1920], .7, 'top'), points = sheetAt(.35, tall);
  assert.ok(at(points, tall, tall.nx, 0)[2] > at(points, tall, tall.nx, tall.ny)[2]);
});

test('the line the sheet folds along keeps one slant in every format', () => {
  const slants = FORMATS.map(([width, height]) => { const bend = bendOf(.7, width, height); return (bend.along / width) / (bend.across / height); });
  for (const slant of slants) assert.ok(Math.abs(slant - slants[0]) < 1e-9);
  // A wide sheet curls less than a tall one.
  assert.ok(bendOf(.7, 1920, 1080).along < bendOf(.7, 1080, 1080).along);
  assert.ok(bendOf(.7, 1080, 1080).along < bendOf(.7, 1080, 1920).along);
  assert.equal(bendOf(.7, 1080, 1920).along, .7);
});

test('the scene says which sheet is in the air and how many have landed', () => {
  const s = spec();
  assert.deepEqual(stateAt(s, 0), {turn: -1, p: 0, done: 0});
  assert.deepEqual(stateAt(s, 1), {turn: -1, p: 0, done: 0});
  const half = stateAt(s, 2.25);
  assert.equal(half.turn, 0);
  assert.ok(Math.abs(half.p - .5) < 1e-9);
  assert.deepEqual(stateAt(s, 3.5), {turn: -1, p: 0, done: 1});
  assert.equal(stateAt(s, 6).turn, 1);
  assert.deepEqual(stateAt(s, 7), {turn: -1, p: 0, done: 2});
});

test('the cues stand inside their turn, in order', () => {
  const s = spec(), cues = cuesOf(s);
  assert.deepEqual(cues.map(cue => cue.kind), ['lift', 'swish', 'land', 'lift', 'swish', 'land']);
  assert.ok(cues[0].at > 1 && cues[2].at < 3.5 && cues[0].at < cues[1].at && cues[1].at < cues[2].at);
  assert.equal(cues[3].length, 2);
});

test('options that cannot be drawn are refused with what to change', () => {
  const refused = extra => plan(options(extra)).errors?.join('\n') ?? '';
  assert.match(refused({turns: []}), /at least one turn/);
  assert.match(refused({turns: [{at: 1}, {at: 2}]}), /one sheet turns at a time/);
  assert.match(refused({softness: 2}), /"softness"/);
  assert.match(refused({spine: 'top'}), /"spine"/);
  assert.match(refused({paper: 'cream'}), /#rrggbb/);
  assert.match(refused({material: 'silk'}), /soft, linen, laid, smooth/);
  assert.match(refused({duration: 3}), /after the scene/);
  assert.match(refused({speed: 2}), /no field "speed"/);
  assert.match(refused({turns: [{at: 1, hold: 2}]}), /no field "hold"/);
  assert.match(plan({turns: [{at: 0}]}).errors.join('\n'), /"width" and "height"/);
});
