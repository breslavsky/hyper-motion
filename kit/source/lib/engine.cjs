#!/usr/bin/env node
'use strict';
// The kit as the engine of a film written as data: what a harness that checks the page built from
// film.json asks of it. Motion Fab names it by engine.json (core/engine/film_engine.py there); any
// other tool may call it the same way.
//
//   node engine.cjs findings < {"diagnostics": [...]}     from the folder of the built film
//   node engine.cjs facts                                  from the same folder
//   node engine.cjs schema                                 from anywhere
//
// `findings` takes what HyperFrames' check found in the page (a file, a CSS selector, a moment) and
// tells it in the film's terms: the scene of film.json it was seen in (`scene`, its number in
// `scenes`), and what to change there. What the check says of how a scene of the kit is drawn is
// left out and counted: the kit's own tests hold it (tools/audit.mjs, native acceptance), and no
// field of film.json changes it. An error is never left out.
//
// `facts` says the film in a few lines, for the writer about to change it: its format and look, its
// scenes in order (with the times the last build gave them while the build is of these scenes) and
// its music, in place of what the built page holds, which nobody writes by hand.
//
// `schema` prints the film as a JSON Schema (film.cjs `schema`): its fields and the lists each takes its
// words from, which a harness puts into the tool the film is written with.
const fs = require('fs');
const path = require('path');
const { definitionFile } = require('./build.cjs');

// How the kit's scenes are drawn: the opening frame of a scene's entrance, a turn about a point of
// its own, the sizes of the type it sets by its roles, the steps a drawn motion holds each picture for.
const DRAWN = new Set(['first_frame_empty', 'rotation_pivot_drift', 'text_below_floor', 'uneven-motion']);
// What the writer of film.json changes for what remains.
const HINTS = {
	contrast_aa_failure: "the scene's colours (its fg and bg), or the film's look or palette",
	line_unread: 'more beats for the scene, fewer words in it, or a calmer pace',
	dead_stretch: 'fewer beats for the scene, or a scene that moves more',
	film_silent: 'music for the film (music.file), or its sounds',
	'empty-frame': "the scene's picture or words (a file that does not exist, a field left empty), or another transition into it (in)",
	'empty-first-frame': 'a first scene that opens on its words or picture (an opener of the scene library)',
	'page-error': "the scene's fields as the scene library gives them; if it stays, another scene type for the moment",
};

// What the check saw, in the film's words, from what it measured (a diagnostic's `data`); a finding
// the kit has no words for, or one without its measures, keeps the runtime's message.
const s = (v) => `${Math.round(Number(v) * 10) / 10} s`;
const SAID = {
	contrast_aa_failure: (m) => m.ratio && m.requiredRatio && `"${m.text}" stands out ${m.ratio}:1 from its ground, under the ${m.requiredRatio}:1 it needs to be read`,
	line_unread: (m) => m.text && m.seconds !== undefined && m.floorSeconds && `"${m.text}" (${m.words} word${m.words === 1 ? '' : 's'}) is on screen ${s(m.seconds)}, under the ${s(m.floorSeconds)} it needs to be read`,
	dead_stretch: (m) => m.seconds !== undefined && `nothing on screen changes for ${s(m.seconds)}`,
	film_silent: () => 'the film has no sound',
};

function read(file) {
	try {
		return JSON.parse(fs.readFileSync(file, 'utf8'));
	} catch {
		return null;
	}
}

// The scene a finding was seen in: by the host the build gave it (`#s3`, which a finding on the page's
// root names first), else by its definition's file and the moment, as the build placed it in time.
function sceneOf(finding, clips) {
	const host = /^#(s\d+)(?![\w-])/.exec(finding.selector ?? '')?.[1];
	const byHost = clips.findIndex((clip) => clip.id === host);
	if (byHost >= 0) return byHost;
	const file = path.basename(finding.file ?? '');
	// A finding of the whole picture (an empty frame, an error while it was drawn) names no file: any
	// scene on screen then, the later one where two overlap in a transition.
	const same = file && file !== 'index.html' ? clips.flatMap((clip, i) => (definitionFile(clip) === file ? [i] : [])) : clips.map((_, i) => i);
	if (same.length === 1) return same[0];
	const at = finding.at;
	if (typeof at !== 'number') return null;
	const on = same.filter((i) => at >= clips[i].start - 1e-3 && at <= clips[i].start + clips[i].duration + 1e-3);
	return on.length ? on[on.length - 1] : null;
}

function findings(diagnostics, film, manifest) {
	const scenes = film?.scenes ?? [];
	const clips = manifest?.clips ?? [];
	// A film changed since its last build is not the film the findings were seen in: no scene of it is
	// named then, the finding is the film's as last made.
	const built = clips.length === scenes.length && clips.every((clip, i) => clip.type === scenes[i]?.type);
	const out = [];
	let drawn = 0;
	for (const d of diagnostics) {
		if (d.severity !== 'error' && DRAWN.has(d.code)) {
			drawn++;
			continue;
		}
		const scene = built ? sceneOf(d, clips) : null;
		const type = scene === null ? null : scenes[scene].type;
		const told = {
			severity: d.severity,
			code: d.code,
			file: 'film.json',
			message: `${scene !== null ? `scenes[${scene}] (${type})` : built ? 'the film' : 'the film as last made'}: ${(d.data && SAID[d.code]?.(d.data)) || d.message}`,
		};
		if (scene !== null) told.scene = scene;
		const hint = HINTS[d.code];
		if (hint) told.hint = hint;
		for (const key of ['at', 'until', 'frame', 'frame_time', 'finish', 'publish']) if (d[key] !== undefined && d[key] !== null) told[key] = d[key];
		out.push(told);
	}
	if (drawn) {
		out.push({
			severity: 'info',
			code: 'kit_drawn',
			file: 'film.json',
			message: `${drawn} finding${drawn > 1 ? 's' : ''} of how the kit's scenes are drawn left out: the kit's own tests hold ${drawn > 1 ? 'them' : 'it'}, and no field of film.json changes ${drawn > 1 ? 'them' : 'it'}`,
		});
	}
	return out;
}

const sec = (v) => `${Math.round(v * 10) / 10}`;

function facts(film, manifest) {
	if (!film || !Array.isArray(film.scenes)) return ['Film: none written yet'];
	const clips = manifest?.clips ?? [];
	const built = clips.length === film.scenes.length && clips.every((clip, i) => clip.type === film.scenes[i]?.type);
	const shape = [film.aspect ?? '9:16'];
	if (film.seconds) shape.push(`${film.seconds} s asked`);
	if (built && manifest.duration) shape.push(`${sec(manifest.duration)} s as built`);
	if (film.style) shape.push(`look ${film.style}`);
	if (film.pace) shape.push(`pace ${film.pace}`);
	if (film.lang) shape.push(`language ${film.lang}`);
	if (film.brand?.name) shape.push(`brand ${film.brand.name}`);
	const scenes = film.scenes.map((scene, i) => `scenes[${i}] ${scene.type}` + (built ? ` ${sec(clips[i].start)}-${sec(clips[i].start + clips[i].duration)} s` : (scene.beats ? ` ${scene.beats} beats` : '')));
	const music = film.music?.file ? film.music.file : film.music?.track === 'none' ? 'none, the sounds of the picture alone' : 'not chosen';
	return [`Film: ${shape.join(', ')}`, `Scenes (${scenes.length}): ${scenes.join('; ')}`, `Music: ${music}`];
}

if (require.main === module) {
	const [command] = process.argv.slice(2);
	if (command === 'facts') {
		process.stdout.write(JSON.stringify({ facts: facts(read('film.json'), read('native-project.json')) }));
	} else if (command === 'findings') {
		const { diagnostics } = JSON.parse(fs.readFileSync(0, 'utf8'));
		if (!Array.isArray(diagnostics)) throw new Error('findings: {"diagnostics": [...]} on standard input');
		process.stdout.write(JSON.stringify({ diagnostics: findings(diagnostics, read('film.json'), read('native-project.json')) }));
	} else if (command === 'schema') {
		process.stdout.write(JSON.stringify(require('./film.cjs').schema()));
	} else {
		process.stderr.write('usage: node engine.cjs findings < {"diagnostics": [...]}  |  node engine.cjs facts  |  node engine.cjs schema\n');
		process.exit(2);
	}
}

module.exports = { findings, facts, sceneOf, DRAWN };
