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

test('a laptop and a tablet take one of a picture, a video and a module', () => {
  for (const type of ['laptop3d', 'ipad3d']) {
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
