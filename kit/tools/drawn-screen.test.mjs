// A device's screen drawn by a module of the film's own (`draw`): what the scenes take and what the film refuses.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const definitions = require('../source/lib/components/metadata.cjs');
const {problems} = require('../source/lib/film.cjs');

function found(code, type = 'ipad3d') {
  const home = process.cwd(), folder = fs.mkdtempSync(path.join(os.tmpdir(), 'pk-draw-'));
  fs.mkdirSync(path.join(folder, 'assets'));
  if (code !== null) fs.writeFileSync(path.join(folder, 'assets/screen.mjs'), code);
  process.chdir(folder);
  try {
    return problems({aspect: '16:9', style: 'noir', brand: {name: 'Nook'}, scenes: [{type, beats: 12, draw: 'assets/screen.mjs'}, {type: 'endcard', beats: 4}]}).filter(text => /draw|screen/.test(text));
  } finally { process.chdir(home); fs.rmSync(folder, {recursive: true, force: true}); }
}

test('a laptop, a tablet and a phone take one of a picture, a video and a module', () => {
  for (const type of ['laptop3d', 'ipad3d', 'phone3d']) {
    const scene = definitions[type];
    assert.deepEqual(scene.validate({type, draw: 'assets/screen.mjs'}), []);
    assert.match(scene.validate({type, draw: 'assets/screen.js'}).join(), /draw must be a module/);
    assert.match(scene.validate({type, draw: 'https://example.com/a.mjs'}).join(), /project-relative/);
    assert.match(scene.validate({type, draw: 'assets/screen.mjs', image: 'assets/a.png'}).join(), /not both/);
  }
});

test('a module that draws by t alone is taken, the sample of the Storybook too', () => {
  assert.deepEqual(found('// Math.random is not used here\nexport function draw(ctx, {t, w, h}) { ctx.fillRect(0, 0, w * t, h); }\n'), []);
  assert.deepEqual(found(fs.readFileSync(new URL('../../storybook/examples/drawn-screen.mjs', import.meta.url), 'utf8'), 'laptop3d'), []);
});

test('a missing module, one without draw, and one that is not a function of t are refused', () => {
  assert.match(found(null).join(), /there is no file assets\/screen\.mjs/);
  assert.match(found('export function paint() {}').join(), /must export function draw/);
  for (const [code, name] of [['Math.random()', 'Math.random'], ['Date.now()', 'Date'], ['performance.now()', 'performance'], ['setTimeout(() => {}, 1)', 'timers'],
    ['fetch("a")', 'fetch'], ['document.body', 'document or window'], ['import("./a.mjs")', 'import']]) {
    assert.ok(found(`export function draw(ctx, {t}) { ${code}; }`).join().includes(`uses ${name}`), name);
  }
  assert.match(found('let frames = 0;\nexport function draw(ctx) { frames += 1; }').join(), /a let or var outside draw/);
  assert.match(found('import a from "./a.mjs";\nexport function draw(ctx) {}').join(), /uses import/);
});

test('a page whose clock is held fast draws the screen, and keeps its chance and clock', async () => {
  const {loadDrawnScreen} = await import('../source/lib/components/drawn-screen.mjs');
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'pk-draw-')), 'screen.mjs');
  const ctx = {reset() {}}, frames = [];
  globalThis.drawnFrames = frames;
  fs.writeFileSync(file, 'export function draw(ctx, {t}) { drawnFrames.push(t); let refused = ""; try { Math.random(); } catch (error) { refused = error.message; } if (!/refused/.test(refused)) throw new Error("chance is let through"); }');
  const now = Object.getOwnPropertyDescriptor(performance, 'now'), random = Math.random, date = Date.now;
  Object.defineProperty(performance, 'now', {value: () => 0, writable: false, configurable: true});
  try {
    const stage = {ownerDocument: {baseURI: `file://${file}`, fonts: {load: async () => []}, createElement: () => ({getContext: () => ctx})}};
    await loadDrawnScreen({K: {}, options: {}, stage}, {path: `file://${file}`, width: 10, height: 10, len: 2, beat: .5, colours: {}});
    assert.deepEqual(frames, [2, 1, 0]);
    assert.equal(Math.random, random);
    assert.equal(Date.now, date);
  } finally {
    if (now) Object.defineProperty(performance, 'now', now); else delete performance.now;
    delete globalThis.drawnFrames;
  }
});
