// Every component tells HyperFrames when it can be drawn (window.__hf.buildReady): one that does not is played and
// rendered before its files have come, as an empty picture.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {announceScene, registerScene, rejectScene, unregisterScene, waitForScenes} from '../source/lib/components/registry.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
// media, inputs and derived are a film's own files, which other tests put beside the kit and take away while this one walks.
const SKIPPED = /^(node_modules|vendor|upstream|generated|public|storybook-static|test-results|data|tools|tests|media|inputs|derived|\.git)$/;
function* files(folder) {
  for (const entry of fs.readdirSync(folder, {withFileTypes: true})) {
    if (SKIPPED.test(entry.name)) continue;
    const file = path.join(folder, entry.name);
    // A film of the skill built by hand has a copy of the kit beside it.
    if (entry.isDirectory() && entry.name === 'lib' && file.includes(`${path.sep}skills${path.sep}`)) continue;
    if (entry.isDirectory()) yield* files(file);
    else if (/\.(m?js|cjs|html|md)$/.test(entry.name)) yield file;
  }
}
const scripts = text => [...text.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)].map(([, attributes, body]) => ({attributes, body}));
const PLACES = ['kit/source', 'components', 'skills', 'storybook/src', 'storybook/scripts'].map(name => path.join(ROOT, name));

test('every page part that is loaded says when it is ready', () => {
  let seen = 0;
  for (const place of PLACES) for (const file of files(place)) for (const {attributes, body} of scripts(fs.readFileSync(file, 'utf8'))) {
    const name = path.relative(ROOT, file);
    if (/\bmount\w*\(/.test(body)) assert.doesNotMatch(attributes, /type=["']module["']/, `${name}: a module script runs too late to say it is not ready; use import() in a plain one`);
    if (!/\bimport\(/.test(body) || !/__timelines|\battach\(/.test(body)) continue;
    seen++;
    assert.match(body, /buildReady/, `${name}: mounts what it imports and does not register it in window.__hf.buildReady`);
  }
  assert.ok(seen >= 12, `only ${seen} scripts found`);
});

test('a scene that has begun to mount is waited for; one that never begins is named', async () => {
  const instance = {};
  announceScene('slow');
  const waited = waitForScenes(['slow'], 20);
  await new Promise(done => setTimeout(done, 60));
  registerScene('slow', instance);
  assert.deepEqual(await waited, [instance]);
  unregisterScene('slow', instance);
  announceScene('begun');
  const named = waitForScenes(['begun', 'absent'], 20);
  await assert.rejects(named, /did not become ready: absent$/);
  announceScene('broken');
  const failed = waitForScenes(['broken'], 20);
  rejectScene('broken', new Error('no such picture'));
  await assert.rejects(failed, /no such picture/);
});

test('the kit has no limit of its own on how long files take', () => {
  assert.doesNotMatch(fs.readFileSync(path.join(ROOT, 'kit/source/lib/components/runtime.mjs'), 'utf8'), /setTimeout/);
});

test('a video of a scene is a file of the project or one of ours on the public CDN', async () => {
  const {default: definitions} = await import('../source/lib/components/metadata.mjs');
  const ours = 'https://motion-fab-share.b-cdn.net/components/music-sync/apple/wall-1.mp4';
  for (const [type, scene] of [['lens-wall', path => ({videos: [path]})], ['laptop3d', path => ({video: path})], ['ipad3d', path => ({video: path})]]) {
    const problems = path => definitions[type].validate(scene(path));
    assert.deepEqual(problems(ours), [], type);
    assert.deepEqual(problems('assets/clip.mp4'), [], type);
    for (const other of ['https://example.com/a.mp4', 'https://motion-fab-share.b-cdn.net/users/a.mp4', 'https://motion-fab-share.b-cdn.net/components/../users/a.mp4', 'https://motion-fab-share.b-cdn.net.example.com/components/x/a.mp4']) assert.notDeepEqual(problems(other), [], `${type}: ${other}`);
  }
});
