// What a writer outside Motion Fab has in place of the kit's code: one scene said whole by
// `scene.cjs --list <type>`, and the film looked at by `film.cjs look` (show.cjs).
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';

const require = createRequire(import.meta.url);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const catalog = require('../source/lib/components/catalog.json');
const {listScenes} = require('../source/lib/scene.cjs');
const {problems} = require('../source/lib/film.cjs');
const show = require('../source/lib/show.cjs');

test('every scene type says its guide, its fields, its lengths and a scene that is a film', () => {
  for (const type of Object.keys(catalog)) {
    const said = listScenes(type);
    assert.ok(said.guide?.startsWith(`${type} {`), `${type}: no line of the guide`);
    assert.ok(said.fields && Object.keys(said.fields).length, `${type}: no fields`);
    assert.equal(said.scene?.type, type, `${type}: no scene written out`);
    assert.ok(said.beats?.min >= 1 && said.beats.max >= said.beats.min, `${type}: no lengths`);
    assert.ok(said.scene.beats >= said.beats.min && said.scene.beats <= said.beats.max, `${type}: its sample is not a length it takes`);
    assert.deepEqual(problems({aspect: '9:16', style: 'editorial', brand: {name: 'Brand'}, scenes: [said.scene]}), [], type);
    assert.deepEqual(said.recipe.scene, said.scene);
  }
});

test('the samples of the older scenes are the ones the tools hold', () => {
  execFileSync(process.execPath, [path.join(HERE, 'scene-samples.mjs'), '--check'], {stdio: 'pipe'});
});

test('a film is looked at twice in every scene, and the check is told as the engine takes it', () => {
  assert.deepEqual(show.moments([{start: 0, duration: 2}, {start: 2, duration: 4}]), [0.8, 1.7, 3.6, 5.4]);
  const found = show.diagnostics({ok: true, craft: {findings: [{code: 'first_frame_empty', severity: 'warning', sourceFile: 'index.html', time: 0}]}, layout: {findings: []}, hdr: {autoPromotion: null}});
  assert.deepEqual(found.map(({code, file, at}) => ({code, file, at})), [{code: 'first_frame_empty', file: 'index.html', at: 0}]);
  // How a scene of the kit comes in is not the writer's to change: the engine leaves it out.
  const told = require('../source/lib/engine.cjs').findings(found, {scenes: [{type: 'title'}]}, {clips: [{id: 's1', type: 'title', start: 0, duration: 2}]});
  assert.deepEqual(told.map(f => f.code), ['kit_drawn']);
  assert.equal(show.look(HERE, {scenes: [{type: 'title'}]}).error.includes('node lib/film.cjs fit'), true);
});

test('the HyperFrames it runs is the pinned one, and a closed home folder sends its caches to one place for every film', () => {
  assert.equal(show.PINNED, require('../package.json').dependencies?.hyperframes ?? require('../package.json').devDependencies?.hyperframes);
  const home = process.env.HOME, held = process.env.TMPDIR;
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-home-'));
  try {
    // A home folder that holds a browser already and takes no more files, as an agent's sandbox leaves it.
    const shells = path.join(root, 'home', '.cache', 'hyperframes', 'chrome', 'chrome-headless-shell');
    fs.mkdirSync(path.join(shells, 'mac_arm-152'), {recursive: true});
    fs.mkdirSync(path.join(root, 'home', '.npm'));
    fs.mkdirSync(path.join(root, 'tmp'));
    for (const closed of ['.npm', path.join('.cache', 'hyperframes')]) fs.chmodSync(path.join(root, 'home', closed), 0o555);
    process.env.HOME = path.join(root, 'home');
    process.env.TMPDIR = path.join(root, 'tmp');
    const env = show.environment('/film', {});
    assert.equal(env.npm_config_cache, path.join(root, 'tmp', 'hyper-motion', 'npm'));
    assert.equal(env.HYPERFRAMES_CACHE_DIR, path.join(root, 'tmp', 'hyper-motion', 'hyperframes'));
    // The browser the machine has is used from where it is, and nothing is fetched again.
    assert.equal(fs.realpathSync(path.join(env.HYPERFRAMES_CACHE_DIR, 'chrome', 'chrome-headless-shell', 'mac_arm-152')), fs.realpathSync(path.join(shells, 'mac_arm-152')));
    const named = show.environment('/film', {npm_config_cache: '/mine', HYPERFRAMES_CACHE_DIR: '/mine too'});
    assert.deepEqual([named.npm_config_cache, named.HYPERFRAMES_CACHE_DIR], ['/mine', '/mine too']);
    // With the temporary folder closed as well, the film's own folder is all that is left.
    fs.chmodSync(path.join(root, 'tmp'), 0o555);
    process.env.TMPDIR = path.join(root, 'tmp', 'none');
    assert.equal(show.environment('/film', {}).npm_config_cache, path.join('/film', 'derived', 'cache', 'npm'));
  } finally {
    process.env.HOME = home;
    if (held === undefined) delete process.env.TMPDIR; else process.env.TMPDIR = held;
    for (const closed of [path.join('home', '.npm'), path.join('home', '.cache', 'hyperframes'), 'tmp']) fs.chmodSync(path.join(root, closed), 0o755);
    fs.rmSync(root, {recursive: true, force: true});
  }
});

test('the check of a page is given a limit of time, and the sheet does not wait for it', () => {
  assert.ok(show.CHECK_LIMIT >= 30_000 && show.CHECK_LIMIT <= 180_000);
  const command = fs.readFileSync(new URL('../source/lib/film.cjs', import.meta.url), 'utf8');
  assert.ok(command.indexOf('show.frames(SOURCE, film)') < command.indexOf('seen.sheets.join') && command.indexOf('seen.sheets.join') < command.indexOf('show.checked(SOURCE, film, seen.clips)'));
});
