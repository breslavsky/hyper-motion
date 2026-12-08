// node --import ./node.mjs --test library.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {importMap} from './node.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const library = JSON.parse(fs.readFileSync(path.join(HERE, 'library.json'), 'utf8'));

test('the manifest lists every module there is, and each of them loads', async () => {
  const found = [];
  (function walk(dir) {
    for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(file); else if (entry.name.endsWith('.js')) found.push(path.relative(HERE, file).split(path.sep).join('/'));
    }
  })(HERE);
  assert.deepEqual(Object.keys(library.modules).sort(), found.sort());
  assert.equal(library.version, JSON.parse(fs.readFileSync(path.join(HERE, 'package.json'), 'utf8')).version);
  for (const file of found) await import(path.join(HERE, file));
});

test('a page names the library by its import map, and code in Node by the same names', async () => {
  assert.deepEqual(importMap('./lib/vendor/three'), {imports: {
    three: './lib/vendor/three/build/three.module.min.js', 'three/addons/': './lib/vendor/three/examples/jsm/'}});
  const THREE = await import('three');
  const {RoundedBoxGeometry} = await import('three/addons/geometries/RoundedBoxGeometry.js');
  const {GLTFLoader} = await import('three/addons/loaders/GLTFLoader.js');
  assert.equal(THREE.REVISION, '170');
  assert.ok(new RoundedBoxGeometry(2, 1, 1, 4, 0.2) instanceof THREE.BufferGeometry);
  assert.equal(typeof new GLTFLoader().parse, 'function');
  // Depth of field: what is sharp and how fast the blur grows are the pass's own uniforms.
  const {BokehPass} = await import('three/addons/postprocessing/BokehPass.js');
  const pass = new BokehPass(new THREE.Scene(), new THREE.PerspectiveCamera(40, 9 / 16, 0.1, 100), {focus: 6, aperture: 0.002, maxblur: 0.01});
  assert.deepEqual([pass.uniforms.focus.value, pass.uniforms.aperture.value, pass.uniforms.maxblur.value], [6, 0.002, 0.01]);
});
