// The stage of a film each scene is for (components/stages.json): what a writer chooses a scene by.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const catalog = require('../source/lib/components/catalog.json');
const staged = require('../source/lib/components/stages.json');
const F = require('../source/lib/film.cjs');
const {listScenes} = require('../source/lib/scene.cjs');

const ids = staged.stages.map(stage => stage.id);
const start = new Set(staged.stages.filter(stage => stage.part === 'start').map(stage => stage.id));

test('a film goes start, bumper, main, end, and every scene has a stage of its own', () => {
  assert.deepEqual([...new Set(staged.stages.map(stage => stage.part))], ['start', 'bumper', 'main', 'end']);
  assert.deepEqual(Object.keys(staged.scenes), Object.keys(catalog));
  for (const [type, stages] of Object.entries(staged.scenes)) {
    assert.ok(stages.length >= 1 && stages.length <= 3, `${type}: ${stages.length} stages`);
    assert.equal(new Set(stages).size, stages.length, `${type}: a stage twice`);
    assert.deepEqual(stages.filter(stage => !ids.includes(stage)), [], type);
  }
  for (const id of ids) assert.ok(Object.values(staged.scenes).some(stages => stages[0] === id), `no scene is made for ${id}`);
});

test('a scene a film may start with is a scene of the start, and the other way round', () => {
  for (const type of Object.keys(catalog)) assert.equal(F.OPENERS.has(type), staged.scenes[type].some(stage => start.has(stage)), type);
  // A film goes in through a device or a window: the entrance is a stage of the start.
  for (const type of ['laptop3d', 'ipad3d', 'phone3d', 'browser-open', 'doc-open', 'dock-launch']) assert.equal(staged.scenes[type][0], 'open', type);
  const film = type => ({aspect: '9:16', style: 'editorial', brand: {name: 'Nook'}, scenes: [listScenes(type).scene, listScenes('endcard').scene]});
  assert.ok(!F.notes(film('browser-open')).some(note => /weak opener/.test(note)));
  assert.match(F.notes(film('pricing')).find(note => /weak opener/.test(note)), /the stages hook, intro, open of the scene library/);
});

test('the list of scenes is printed by stage, in the order of a film', () => {
  const listed = listScenes();
  assert.deepEqual(listed.stages.map(stage => stage.id), ids);
  assert.deepEqual(listed.stages.flatMap(stage => stage.scenes).sort(), Object.keys(catalog).sort());
  assert.ok(listed.stages.find(stage => stage.id === 'open').scenes.includes('laptop3d'));
  assert.ok(listed.stages.find(stage => stage.id === 'hook').also.includes('lens-wall'));
  assert.deepEqual(listScenes('endcard').stages, ['cta']);
});
