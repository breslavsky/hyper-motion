'use strict';
// A built film looked at and rendered, for a writer with nothing but this folder and a shell:
//
//   node lib/film.cjs look              a sheet of the film's frames, two of every scene, and what
//                                       HyperFrames' check finds in the page, told in the film's terms
//   node lib/film.cjs render [out.mp4]  the video
//
// Both run the HyperFrames the kit is written for (PINNED) through npx. A harness that has its own
// frames and its own check of a page (Motion Fab) calls neither.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

/** The HyperFrames release the kit's scenes are built and tested with. */
const PINNED = '0.9.19';

/** Whether a folder, or the nearest one above it that exists, can be written. */
function writable(dir) {
	let at = dir;
	while (!fs.existsSync(at) && path.dirname(at) !== at) at = path.dirname(at);
	try {
		fs.accessSync(at, fs.constants.W_OK);
		return true;
	} catch {
		return false;
	}
}

/** A folder that can be made and written, or null. */
function made(dir) {
	try {
		fs.mkdirSync(dir, { recursive: true });
		fs.accessSync(dir, fs.constants.W_OK);
		return dir;
	} catch {
		return null;
	}
}

/**
 * The environment of a run. npm and HyperFrames keep what they fetch in the home folder; where that
 * is closed (a sandbox that lets its agent write only the film's folder) they keep it in the machine's
 * temporary folder, one place for every film, so the browser is fetched once and not for each film;
 * and where that is closed too, in the film's own `derived/cache`. The browsers the home folder
 * already holds are used from there, linked by version, so nothing is fetched that the machine has.
 * A place the caller named already is left as it is.
 */
function environment(source, env = process.env) {
	const out = { ...env };
	const kept = (name) => made(path.join(os.tmpdir(), 'hyper-motion', name)) ?? path.join(source, 'derived', 'cache', name);
	if (!env.npm_config_cache && !env.NPM_CONFIG_CACHE && !writable(path.join(os.homedir(), '.npm'))) out.npm_config_cache = kept('npm');
	const home = path.join(os.homedir(), '.cache', 'hyperframes');
	if (!env.HYPERFRAMES_CACHE_DIR && !writable(home)) {
		out.HYPERFRAMES_CACHE_DIR = kept('hyperframes');
		const shells = path.join('chrome', 'chrome-headless-shell');
		try {
			const here = made(path.join(out.HYPERFRAMES_CACHE_DIR, shells));
			for (const version of here ? fs.readdirSync(path.join(home, shells)) : []) {
				const link = path.join(here, version);
				if (!fs.existsSync(link)) fs.symlinkSync(path.join(home, shells, version), link);
			}
		} catch {}
	}
	return out;
}

function hyperframes(source, args, options = {}) {
	return spawnSync('npx', ['--yes', `hyperframes@${PINNED}`, ...args], { cwd: source, env: environment(source), encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, ...options });
}

/** The last JSON object a command printed: npx may say something of its own before it. */
function answer(text) {
	const from = (text ?? '').indexOf('{');
	if (from < 0) return null;
	try {
		return JSON.parse(text.slice(from));
	} catch {
		return null;
	}
}

/** The moments a film is looked at: every scene once it has come in and once before it leaves. */
function moments(clips) {
	const at = (clip, share) => Number((clip.start + clip.duration * share).toFixed(2));
	return clips.flatMap((clip) => [at(clip, 0.4), at(clip, 0.85)]);
}

/** What the check found, as the engine's `findings` takes it. */
function diagnostics(checked) {
	const out = [];
	for (const part of Object.values(checked ?? {})) {
		if (!part || !Array.isArray(part.findings)) continue;
		for (const f of part.findings) out.push({ ...f, file: f.file ?? f.sourceFile, at: f.at ?? f.time });
	}
	return out;
}

/** Whether the page in `source` is the build of the film.json beside it. */
function built(source, film) {
	let manifest = null;
	try {
		manifest = JSON.parse(fs.readFileSync(path.join(source, 'native-project.json'), 'utf8'));
	} catch {}
	const clips = manifest?.clips ?? [];
	const scenes = film?.scenes ?? [];
	return clips.length && clips.length === scenes.length && clips.every((clip, i) => clip.type === scenes[i]?.type) ? clips : null;
}

/** How long the page's check may take: on a long film with 3D scenes it can run for minutes, and the sheet does not wait for it. */
const CHECK_LIMIT = 90_000;

const rel = (source, file) => path.relative(source, file).split(path.sep).join('/');

/** The film's frames on a sheet: {scenes, sheets, frames, clips}, or {error}. */
function frames(source, film) {
	const clips = built(source, film);
	if (!clips) return { error: 'There is no page built from this film.json yet: run `node lib/film.cjs fit` first.' };
	const folder = path.join(source, 'derived', 'look');
	const shot = hyperframes(source, ['snapshot', '.', '--at', moments(clips).join(','), '--no-end', '-o', folder, '--json']);
	const drawn = answer(shot.stdout);
	if (shot.status !== 0 || !drawn?.ok) return { error: `HyperFrames could not draw the film's frames:\n${(shot.stderr || shot.stdout || String(shot.error ?? '')).trim().split('\n').slice(-12).join('\n')}` };
	return {
		clips,
		scenes: clips.map((clip, i) => `scenes[${i}] ${clip.type} ${clip.start.toFixed(1)}-${(clip.start + clip.duration).toFixed(1)} s`),
		sheets: (drawn.contactSheets ?? []).map((file) => rel(source, file)),
		frames: (drawn.frames ?? []).map((f) => ({ at: f.time, file: rel(source, f.path) })),
	};
}

/** What HyperFrames' check finds in the page, in the film's terms; null when it gave no answer in time. */
function checked(source, film, clips, limit = CHECK_LIMIT) {
	const run = hyperframes(source, ['check', '--json'], { timeout: limit, killSignal: 'SIGKILL' });
	const found = run.error ? null : answer(run.stdout);
	return found ? require('./engine.cjs').findings(diagnostics(found), film, { clips }) : null;
}

function look(source, film) {
	const seen = frames(source, film);
	if (seen.error) return seen;
	const { clips, ...rest } = seen;
	return { ...rest, findings: checked(source, film, clips) };
}

function render(source, out) {
	const run = hyperframes(source, ['render', '.', '-o', out], { stdio: 'inherit', encoding: undefined });
	return run.status ?? 1;
}

module.exports = { PINNED, CHECK_LIMIT, environment, moments, diagnostics, frames, checked, look, render, writable };
