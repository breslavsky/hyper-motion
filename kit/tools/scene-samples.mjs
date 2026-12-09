#!/usr/bin/env node
// A scene of every older type as it is written in film.json, for `scene.cjs --list <type>`
// (source/lib/components/samples.json). A scene the kit took over carries its own sample in its
// definition; the older ones had theirs only here among the tools (Kinetic's templates and
// kinetic/samples.json, which the audit draws), where a project that took the kit's folder never
// saw them. Run after a change of either; `--check` fails when the file is behind.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const LIB = path.join(HERE, '..', 'source', 'lib');
const FILE = path.join(LIB, 'components', 'samples.json');
const require = createRequire(import.meta.url);
const read = name => JSON.parse(fs.readFileSync(path.join(HERE, 'kinetic', name), 'utf8'));

export function samples() {
  const fields = Object.keys(require(path.join(LIB, 'compiler', 'fields.cjs')));
  const own = require(path.join(LIB, 'components', 'metadata.cjs'));
  const due = type => fields.includes(type) && !own[type]?.sample;
  const fill = scene => JSON.parse(JSON.stringify(scene).replaceAll('{name}', 'Nook').replaceAll('{NAME}', 'NOOK').replaceAll('{url}', 'nook.app').replaceAll('{tagline}', 'Bookings that run themselves'));
  const out = {};
  for (const template of read('templates.json')) {
    for (const scene of template.scenes) {
      if (out[scene.type] || !due(scene.type)) continue;
      // A picture is a file of the film's own: the sample plays without one.
      const {image, images, ...rest} = scene;
      out[scene.type] = fill(rest);
    }
  }
  for (const scene of read('samples.json')) if (!out[scene.type] && due(scene.type)) out[scene.type] = scene;
  return Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b)));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const text = `${JSON.stringify(samples(), null, 1)}\n`;
  const now = fs.existsSync(FILE) ? fs.readFileSync(FILE, 'utf8') : '';
  if (process.argv.includes('--check')) {
    if (text !== now) { console.error('source/lib/components/samples.json is behind: run tools/scene-samples.mjs'); process.exit(1); }
  } else if (text !== now) { fs.writeFileSync(FILE, text); console.log(`wrote ${Object.keys(samples()).length} samples`); }
  else console.log('samples.json is current');
}
