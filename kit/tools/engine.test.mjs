// The kit as the engine of a film written as data (source/lib/engine.cjs): a harness that checks the page
// built from film.json hands over what HyperFrames found, and the kit tells it in the film's terms.
// Its writer, who edits film.json alone, published five times for a frame the kit's entrance draws.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const require = createRequire(import.meta.url);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ENGINE = path.join(HERE, '../source/lib/engine.cjs');
const {findings, facts} = require(ENGINE);
const {definitionFile} = require('../source/lib/build.cjs');

const film = {scenes: [{type: 'title'}, {type: 'marquee'}, {type: 'title'}]};
const clips = [
	{id: 's1', type: 'title', start: 0, duration: 2},
	{id: 's2', type: 'marquee', start: 1.6, duration: 3},
	{id: 's3', type: 'title', start: 4.2, duration: 2},
];
const manifest = {clips};

test('a finding is told by the scene it was seen in', () => {
	const told = findings([
		{severity: 'warning', code: 'contrast_aa_failure', file: `compositions/${definitionFile(clips[2])}`, message: 'contrast: low', selector: 'div > span', at: 5},
		{severity: 'warning', code: 'line_unread', file: 'index.html', message: 'craft: unread; put data-hold on it', selector: '#s2 > div > div', at: 2.5,
			data: {text: 'Ship it', words: 2, seconds: 0.84, floorSeconds: 1.1}},
	], film, manifest);
	assert.deepEqual(told.map((d) => [d.scene, d.message, d.file, d.selector]), [
		[2, 'scenes[2] (title): contrast: low', 'film.json', undefined],
		[1, 'scenes[1] (marquee): "Ship it" (2 words) is on screen 0.8 s, under the 1.1 s it needs to be read', 'film.json', undefined],
	]);
	assert.equal(told[1].data, undefined);
	assert.equal(told[0].at, 5);
	assert.match(told[0].hint, /fg and bg/);
});

test('a film changed since its build names no scene of it', () => {
	const changed = {scenes: [{type: 'marquee'}, {type: 'title'}, {type: 'title'}]};
	const told = findings([{severity: 'warning', code: 'contrast_aa_failure', message: 'contrast: low', selector: '#s2 > span'}], changed, manifest);
	assert.equal(told[0].scene, undefined);
	assert.equal(told[0].message, 'the film as last made: contrast: low');
});

test('a finding of the whole picture is told by the scene on screen then', () => {
	const told = findings([{severity: 'warning', code: 'empty-frame', message: 'the picture is empty from 1.7 to 1.9 s', at: 1.7, until: 1.9, hint: 'look with `harness frames 1.2 2.4`'}], film, manifest);
	assert.equal(told[0].scene, 1);
	assert.match(told[0].hint, /transition/);
	assert.doesNotMatch(JSON.stringify(told), /harness/);
});

test('what the kit draws itself is left out and counted, an error never', () => {
	const told = findings([
		{severity: 'warning', code: 'first_frame_empty', file: 'index.html', message: 'craft: empty'},
		{severity: 'warning', code: 'rotation_pivot_drift', file: 'index.html', message: 'layout: drift', selector: '#s1 > i'},
		{severity: 'error', code: 'first_frame_empty', file: 'index.html', message: 'craft: empty'},
	], film, manifest);
	assert.deepEqual(told.map((d) => [d.severity, d.code]), [['error', 'first_frame_empty'], ['info', 'kit_drawn']]);
	assert.equal(told[0].message, 'the film: craft: empty');
	assert.match(told[1].message, /^2 findings/);
});

test('it answers from the folder of the built film, as a harness calls it', () => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pk-engine-'));
	fs.writeFileSync(path.join(dir, 'film.json'), JSON.stringify(film));
	fs.writeFileSync(path.join(dir, 'native-project.json'), JSON.stringify(manifest));
	const input = JSON.stringify({diagnostics: [{severity: 'warning', code: 'dead_stretch', file: 'index.html', message: 'craft: still', selector: '#s3 > div', at: 5}]});
	const out = JSON.parse(execFileSync('node', [ENGINE, 'findings'], {cwd: dir, input}));
	assert.deepEqual(out.diagnostics.map((d) => [d.scene, d.code]), [[2, 'dead_stretch']]);
	const manifestFile = JSON.parse(fs.readFileSync(path.join(HERE, '../source/lib/engine.json'), 'utf8'));
	assert.deepEqual(manifestFile, {name: 'pure-kinetic', findings: ['node', 'engine.cjs', 'findings'], facts: ['node', 'engine.cjs', 'facts'], schema: ['node', 'engine.cjs', 'schema']});
	const told = JSON.parse(execFileSync('node', [ENGINE, 'facts'], {cwd: dir}));
	assert.match(told.facts[1], /^Scenes \(3\): scenes\[0\] title 0-2 s; scenes\[1\] marquee 1.6-4.6 s/);
});

test('the facts of a film say its scenes by beats until a build of them gives their times', () => {
	const said = facts({scenes: [{type: 'title', beats: 3}, {type: 'marquee'}], aspect: '16:9', style: 'ocean', music: {file: 'derived/library/music/a.m4a'}}, {clips: clips.slice(1, 3)});
	assert.equal(said[0], 'Film: 16:9, look ocean');
	assert.match(said[1], /scenes\[0\] title \d+ beats/);
	assert.equal(said[2], 'Music: derived/library/music/a.m4a');
	assert.deepEqual(facts(null, null), ['Film: none written yet']);
});

test('the schema of a film is the lists of the kit, and closes no place to other fields', () => {
	const {schema: filmSchema, problems} = require('../source/lib/film.cjs');
	const {looks, aspects, paces, transitions} = require('../source/lib/compiler/plan.cjs');
	const said = JSON.parse(execFileSync('node', [ENGINE, 'schema'], {cwd: os.tmpdir()}));
	assert.deepEqual(said, JSON.parse(JSON.stringify(filmSchema())));
	assert.deepEqual(said.$defs.look.enum, Object.keys(looks));
	assert.deepEqual(said.properties.aspect.enum, Object.keys(aspects));
	assert.deepEqual(said.properties.pace.enum, Object.keys(paces));
	assert.deepEqual(said.$defs.scene.properties.in.enum, Object.keys(transitions));
	assert.deepEqual(said.required, ['aspect', 'style', 'brand', 'scenes']);
	// Every field it names is one the film has, in a kind the kit takes.
	const fine = {aspect: '9:16', style: said.$defs.look.enum[0], brand: {name: 'Acme'}, scenes: [{type: 'title', beats: 3, text: 'Hello'}]};
	for (const [key, value] of [['pace', 'normal'], ['palette', 'look'], ['lang', 'en'], ['grain', true], ['sparks', false], ['seconds', 12]]) {
		assert.ok(Object.hasOwn(said.properties, key));
		assert.deepEqual(problems({...fine, [key]: value}).filter((line) => line.includes(`no field "${key}"`) || line.includes(`"${key}" must`)), []);
	}
	// What a scene type takes is the scene library's to say: no place is closed, so the kit's own answer
	// to a field that is not the film's ("bg" at the top, a type that does not exist) is the one given.
	assert.ok(!JSON.stringify(said).includes('additionalProperties'));
	assert.equal(said.$defs.scene.properties.type.enum, undefined);
	assert.ok(JSON.stringify(said).length < 8000);
});
