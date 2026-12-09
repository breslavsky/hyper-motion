// The film's helper, run in Node from source/:
//
//   node lib/film.cjs fit    after any change to film.json: says what is wrong with it,
//                            sets the page (index.html) to the film's length and size and
//                            writes the film's emoji as the kit draws them (assets/emoji.json)
//   node lib/film.cjs look   the built film on a sheet of frames, two of every scene, with what
//                            HyperFrames' check finds in the page, in the film's terms (show.cjs)
//   node lib/film.cjs render [out.mp4]
//                            the video, by the HyperFrames the kit is written for
//   node lib/film.cjs plan   the film's times as JSON: length, tempo, track and sound cues
//                            (what source/music.py reads)
//   node lib/film.cjs check  what is wrong (errors) and what would make it a better film
//                            (notes), with its length and size, as JSON (the template's checks)
//   node lib/film.cjs book   the storybook the user reads in the app, made from the film
//                            (for `harness storybook set --file`)
//   node lib/film.cjs palette <picture>
//                            what a picture gives a film: its two colours and the looks
//                            nearest to it (a reference for the look, a screenshot)
//   node lib/film.cjs brand "<name>" <brand.json>
//                            whether a brand card (`screenshot_page` with `brand: true`) is the
//                            card of the brand named, and what to write into the film from it
//   node lib/film.cjs change the change a panel asks for, applied to film.json with no agent:
//                            the look, the colours, the sound kit, sparks, the frame, the pace
//                            (JSON in HARNESS_CHANGE; the worker runs it, template.json "changes")
//
// Every time comes from the pure recipe compiler (lib/compiler/plan.cjs).
// fit emits native HyperFrames scene hosts; the browser never compiles or plays a film engine.
const fs = require("fs");
const crypto = require("crypto");
const path = require("path");
const zlib = require("zlib");
const { buildProject, nativeClips, buildMark } = require("./build.cjs");
const { compile: compileRecipe, playedScenes, looks, metalVariants, aspects, paces, transitions } = require("./compiler/plan.cjs");
const { strikeProblems } = require("./compiler/strike.cjs");
const { MATERIALS, materialProblems } = require("./compiler/material.cjs");
const CATALOG = require("./components/catalog.json");
const { surfaceForeground } = require("./components/brand-tokens.cjs");
// The fields of every scene type: Kinetic's (compiler/fields.cjs) and our component metadata.
const OWN = require("./compiler/definitions.cjs");
const WRITTEN = { ...require("./compiler/fields.cjs"), ...Object.fromEntries(Object.entries(OWN).map(([type, def]) => [type, def.fields])) };
// The longest text each field holds, measured (lib/limits.json, written by tools/audit.mjs
// --limits: nothing cut, outside the safe area, too small or over another text, with Russian
// words, in every frame). The written limits were taken by eye for lines in Latin letters, and
// Kinetic's own films, in English, fit them; Cyrillic is wider, letter for letter, and looks
// that set capitals wider still. So the measured limit holds a text with letters beyond Latin
// (`wide`), and a Latin one keeps the written limit.
const FIELDS = (() => {
	let measured = {};
	try {
		measured = JSON.parse(fs.readFileSync(path.join(__dirname, "limits.json"), "utf8")).limits ?? {};
	} catch {} // a project made before the file keeps the written limits
	const out = JSON.parse(JSON.stringify(WRITTEN));
	for (const [type, fields] of Object.entries(measured)) {
		for (const [at, most] of Object.entries(fields)) {
			// "items[]" or "messages[].text": down to the text's own spec.
			let spec = out[type];
			for (const step of at.match(/[^.[\]]+|\[\]/g) ?? []) spec = !spec ? null : step === "[]" ? spec.of : (spec.fields ?? spec)[step];
			if (spec?.kind === "string" && typeof most === "number" && most < (spec.max ?? Infinity)) spec.wide = Math.max(spec.min ?? 1, most);
		}
	}
	return out;
})();
const SOUNDS = require("./sounds.json");
/** The kit of sounds a film plays: the one it names, else its look's. */
const kitOf = (film) => film.music?.kit ?? SOUNDS.looks[film.style] ?? "soft";

const SOURCE = path.resolve(__dirname, "..");
// The kit plays no music of its own: a film's music is a file (`music.file`: a track of the music
// library, the user's own or a generated one), or there is none. `"track": "none"` says so in words.
const TRACKS = ["none"];
const TAKE_TRACK = 'take a track of the music library and name it as "music.file" (in Motion Fab: harness music, then harness music get <id>; anywhere else: python3 <hyper-motion>/skills/music-sync/scripts/music.py tracks, then ... take <id> --seconds <the film\'s length>)';
// `offset` is in the films projects were started with and does nothing: it stays allowed so they keep building.
const MUSIC_KEYS = ["track", "bpm", "kit", "volume", "file", "from", "lay", "offset"];

// A film on a track of its own: a file the user uploaded or a tool made (`music.file`). The film
// takes the track's tempo and starts on its first beat, both read from the track's map, which the
// worker makes when a sound arrives (`harness track-map <file>` for any other file; outside Motion Fab
// the skill music-sync makes it: skills/music-sync/scripts/music.py map <file>). The writer
// names the file; nothing about the track is worked out by hand.
const TRACK_FILE = /^(inputs|assets|media|derived)\/[\w./-]+\.(mp3|wav|m4a|aac|flac|ogg|opus|mp4|mov|m4v|webm)$/i;
const WORKSPACE = path.resolve(SOURCE, "..");
const trackPath = (rel) => [path.join(WORKSPACE, rel), path.join(SOURCE, rel)].find((file) => fs.existsSync(file)) ?? null;
/** The name a file's map is kept by: an upload (inputs/<asset id>/original.<ext>) by its asset, any other by its own name. */
const mapName = (rel) => {
	const parts = rel.split("/"), stem = path.basename(rel, path.extname(rel));
	return parts.length === 3 && parts[0] === "inputs" && stem === "original" ? parts[1] : stem;
};
const trackMap = (rel) => {
	for (const root of [WORKSPACE, SOURCE]) {
		try {
			const map = JSON.parse(fs.readFileSync(path.join(root, "derived", "track", `${mapName(rel)}.json`), "utf8"));
			if (map && typeof map === "object" && (map.of === undefined || map.of === rel)) return map;
		} catch { /* no map there */ }
	}
	return null;
};
/** A track's tempo as a film's: the map's, doubled or halved into the tempos a film can have. */
const tempoOf = (map) => {
	let bpm = map?.grid?.bpm;
	if (!(typeof bpm === "number" && bpm > 0)) return null;
	while (bpm < 60) bpm *= 2;
	while (bpm > 180) bpm /= 2;
	return Math.round(bpm * 100) / 100;
};
/** What a film's own track gives it: {file, path, map, bpm, from, seconds}; null for a film on a kit track. */
const trackOf = (film) => {
	const file = film?.music?.file;
	if (typeof file !== "string" || !TRACK_FILE.test(file) || file.split("/").includes("..")) return null;
	const map = trackMap(file);
	const bpm = film.music.bpm ?? tempoOf(map);
	const from = typeof film.music.from === "number" ? film.music.from : startOf(map, bpm);
	return { file, path: trackPath(file), map, bpm, from: Math.max(0, Number(from.toFixed(3))), seconds: map?.seconds ?? null };
};

/** Where a film starts in its track when nobody says: on the beat the music comes in on, if it does so in its first seconds, else on the first beat. */
const startOf = (map, bpm) => {
	const first = map?.grid?.firstBeat ?? 0;
	if (!bpm || !map?.grid) return first;
	const beat = 60 / bpm, entry = (map.entries ?? []).map((e) => e.hit ?? e.t).find((t) => typeof t === "number" && t > first + beat / 2 && t <= 8);
	const start = entry === undefined ? first : first + Math.round((entry - first) / beat) * beat;
	// A grid measured on the mix can stand on the off beat, and then every part of the music begins half a
	// beat from where a scene can. The film's beats are counted from where the drums come in instead, the
	// border a listener is surest of: the start moves by under a beat so that a scene can begin exactly there.
	const anchor = anchorOf(map);
	if (anchor === null) return start;
	const off = (((anchor - start) % beat) + beat) % beat;
	const moved = off <= beat / 2 ? start + off : start + off - beat;
	return moved >= 0 ? moved : moved + beat;
};
/** The border of the track's sections a film's beats are counted from: the first sure one where the drums come in, else the first sure one. */
const anchorOf = (map) => {
	const sections = map?.sections ?? [];
	const sure = sections.map((section, i) => ({ ...section, before: sections[i - 1] })).filter((section) => section.before && bordered(section));
	const drums = sure.find((section) => section.drums && !section.before.drums);
	return (drums ?? sure[0])?.from ?? null;
};

/** Whether the map is sure where a section begins, which is another matter than what the section is called (`sure`). */
const bordered = (section) => section.border ?? section.sure;
// What a beat of the track is worth as the place a scene begins, and how it is said.
const PLACES = [
	// Where a part of the music begins (its intro ends, its drums come in, it breaks): what a listener hears as
	// the music changing, so the film changes there before anywhere else. Only the borders the map is sure of.
	["a new part of the music begins", 6, (map) => (map.sections ?? []).filter((section, i) => i && bordered(section)).map((section) => section.from), true],
	["the music comes in", 4, (map) => (map.entries ?? []).map((e) => e.hit ?? e.t), true],
	["a loud part begins", 3, (map) => (map.parts ?? []).filter((part, i) => i && part.level === "loud").map((part) => part.from), true],
	["the music is back after a stop", 2.5, (map) => (map.gaps ?? []).map((gap) => gap.to), true],
	["the music stops", 1.5, (map) => (map.gaps ?? []).map((gap) => gap.from)],
];
/** How far a scene may be moved from the length its writer gave it, in beats, and what a beat of that costs. */
const LAY_REACH = 2, LAY_COST = 0.35;
/** On a track a film may end this many beats from the length asked for, each costing LAY_OFF of a place's worth. */
const LAY_SLACK = 2, LAY_OFF = 0.5;

/**
 * The film as the recipe compiler takes it: on a track of its own it plays no kit track, at that track's
 * tempo; a scene's voice is the soundtrack's (`summary`), not the picture's, and stays out of it.
 */
const recipeOf = (film, track) => {
	const scenes = Array.isArray(film.scenes) && film.scenes.some((scene) => scene && scene.voice !== undefined)
		? film.scenes.map(({ voice: _voice, ...scene }) => scene) : film.scenes;
	if (!track) return scenes === film.scenes ? film : { ...film, scenes };
	const { file: _file, from: _from, lay: _lay, ...music } = film.music;
	return { ...film, scenes, music: { ...music, track: "none", ...(track.bpm ? { bpm: track.bpm } : {}) } };
};

/**
 * Whether a scene of a film takes a length: the film's own checks, on that scene alone at that length (its voice
 * is the whole film's matter). A scene that carries a line of the voice-over (`carries`) may be held past its
 * usual length: the picture rests while the voice ends.
 */
const takes = (film, i, beats, carries = false) => {
	const { seconds: _seconds, music, ...rest } = film;
	const { file: _file, from: _from, lay: _lay, ...plain } = music ?? {};
	const { voice: _voice, ...scene } = film.scenes[i];
	try {
		return problems({ ...rest, ...(Object.keys(plain).length ? { music: plain } : {}), scenes: [{ ...scene, beats }] }, { held: carries ? new Set([0]) : null }).length === 0;
	} catch { return false; }
};

/*
 * A voice-over. A scene names its take, "voice": a recording of the project by its path (generate_speech's,
 * or the user's own), said from the moment the scene begins. The scenes after it with no voice of their own
 * carry the same line on, so one paragraph may run over two or three scenes. The takes lead the timing: the
 * kit makes every run of scenes as long as its line and a breath after it (`laid`), the soundtrack script lays
 * each take where its run begins and lets the music give way (`summary`, music.py), and a film whose lines
 * would be heard over one another is refused with what to do (`voiceFit`). Nobody cuts or mixes a voice by hand.
 */
/** From a run's first moment to its first word; the pause after its last word before the next line; the hold after the film's last word. */
const VOICE_LEAD = 0.3, VOICE_BREATH = 0.5, VOICE_END = 1.0;
const VOICE_FILE = /^(inputs|assets|media|derived)\/[\w./-]+\.(mp3|wav|m4a|aac|flac|ogg|opus)$/i;
const soundLengths = new Map();
/** A WAV file's length from its header, or null: read without ffprobe. */
const wavSeconds = (file) => {
	let head;
	try {
		const fd = fs.openSync(file, "r");
		head = Buffer.alloc(65536);
		head = head.subarray(0, fs.readSync(fd, head, 0, head.length, 0));
		fs.closeSync(fd);
	} catch { return null; }
	if (head.length < 12 || head.toString("ascii", 0, 4) !== "RIFF" || head.toString("ascii", 8, 12) !== "WAVE") return null;
	let rate = null;
	for (let at = 12; at + 8 <= head.length;) {
		const id = head.toString("ascii", at, at + 4), size = head.readUInt32LE(at + 4);
		if (id === "fmt " && at + 16 <= head.length) rate = head.readUInt32LE(at + 16);
		if (id === "data") return rate ? Math.min(size, fs.statSync(file).size - at - 8) / rate : null;
		at += 8 + size + (size % 2);
	}
	return null;
};
/** A sound file's length in seconds, or null when it holds no sound that can be read. */
const soundSeconds = (file) => {
	let stat;
	try { stat = fs.statSync(file); } catch { return null; }
	const key = `${file}:${stat.size}:${stat.mtimeMs}`;
	if (!soundLengths.has(key)) {
		let seconds = wavSeconds(file);
		if (seconds === null) {
			try {
				seconds = Number(require("child_process").execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file], { encoding: "utf8", timeout: 20000, stdio: ["ignore", "pipe", "ignore"] }).trim());
			} catch { seconds = null; }
		}
		soundLengths.set(key, Number.isFinite(seconds) && seconds > 0.05 ? Number(seconds.toFixed(3)) : null);
	}
	return soundLengths.get(key);
};
/** Every scene's take as {file, path, seconds}, or null: a scene with none, or with one that is not there. */
const voicesOf = (film) => (Array.isArray(film?.scenes) ? film.scenes : []).map((scene) => {
	const rel = scene?.voice;
	if (typeof rel !== "string" || !VOICE_FILE.test(rel) || rel.split("/").includes("..")) return null;
	const file = trackPath(rel), seconds = file ? soundSeconds(file) : null;
	return seconds ? { file: rel, path: file, seconds } : null;
});
/** The lines as runs of scenes: a scene with a take and the scenes after it without one, which carry its line on. */
const voiceRuns = (voices) => {
	const runs = [];
	voices.forEach((voice, i) => {
		if (voice) runs.push({ first: i, last: i, voice });
		else if (runs.length) runs.at(-1).last = i;
	});
	return runs;
};
/** How long a run must last, in seconds: its take said a little after the run begins, and a breath after it (a longer hold at the end of the film). */
const voiceNeed = (run, final) => VOICE_LEAD + run.voice.seconds + (final ? VOICE_END : VOICE_BREATH);

/**
 * The length of every scene in beats, settled by the kit: what a writer used to work out by hand,
 * trying one count after another until the film was as long as asked.
 *
 * - A film with `seconds` is made that long: its beats are shared out among the scenes, each inside
 *   its usual length (or the one written, if that is outside it).
 * - A film on a track of its own is laid on it: scenes begin where the track does something, the way
 *   an editor cuts to music: where it comes in, where a loud part begins, where it stops and comes
 *   back, on its key hits. With no length asked for, a scene moves two beats at most.
 * - Every beat a scene is moved from what was written costs a little, so the lengths written stand
 *   wherever they can.
 *
 * At any pace: a scene's beats are the ones written, stretched by the pace (`chill` 1.2, `hyper` 0.75)
 * and rounded, so the sharing counts what each written length really plays; where no lengths add up
 * to the exact count (a single scene at `chill`), the film ends a beat off it.
 *
 * Scenes with a timing of their own are left alone; a film with `"lay": false` is left as written. Returns {beats, wish, said, asked}; with `beats: null` and {low, high, target,
 * beat, tail} when the scenes cannot be that long; null when nothing is settled.
 */
const laid = (film, track) => {
	if (film.music?.lay === false || !Array.isArray(film.scenes) || !film.scenes.length) return null;
	// What a written length plays at the film's pace, in beats.
	const stretch = (paces[film.pace ?? "normal"] ?? paces.normal).beats, played = (beats) => Math.max(1, Math.round(beats * stretch));
	const asked = typeof film.seconds === "number" && film.seconds >= 5 && film.seconds <= 120 ? film.seconds : null;
	const map = track?.map?.grid && track.bpm ? track.map : null;
	const runs = voiceRuns(voicesOf(film));
	if (!map && asked === null && !runs.length) return null;
	const scenes = [...film.scenes], wish = scenes.map((scene) => scene.beats);
	if (!wish.every((beats) => Number.isInteger(beats) && beats >= 1)) return null;
	const total = wish.reduce((sum, beats) => sum + played(beats), 0);
	// The film's beat, and what it runs past its scenes' beats, as the recipe compiler has them.
	let beat, tail;
	try {
		const plan = compileRecipe(recipeOf(film, track));
		beat = plan.beat; tail = plan.duration - total * plan.beat;
	} catch { return null; }
	const target = asked === null ? null : Math.max(scenes.length, Math.round((asked - tail) / beat));
	// The run of a voice-over each scene is in (-1 before the first line), and how many beats each run needs.
	const runOf = scenes.map((_, i) => runs.findIndex((run) => run.first <= i && i <= run.last));
	const needs = runs.map((run, r) => Math.max(1, Math.ceil((voiceNeed(run, r === runs.length - 1) - (r === runs.length - 1 ? Math.max(0, tail) : 0)) / beat - 1e-6)));
	// A scene's lengths to choose from: its usual ones and the one written; without a length asked for, within reach of it.
	// A scene that carries a line may grow as far as a scene may be held, as long as the line needs it.
	const options = scenes.map((scene, i) => {
		if (scene.timing !== undefined || scene.speed !== undefined) return [wish[i]];
		const usual = USUAL[scene.type] ?? [Math.max(1, wish[i] - LAY_REACH), wish[i] + LAY_REACH];
		let low = Math.max(1, Math.min(wish[i], usual[0])), high = Math.max(wish[i], usual[1]);
		// A scene that carries a line may be held as long as the whole line needs: the voice leads, the picture rests.
		if (runOf[i] >= 0) high = Math.min(32, Math.max(wish[i], usual[1] + HELD, needs[runOf[i]]));
		// A calm film holds its scenes: at a pace that stretches the beats a scene may run to the most a writer may
		// give it by hand, so a quiet brief of three ideas in twenty seconds needs no eight scenes (HISTORY 534).
		else if (stretch > 1 && USUAL[scene.type]) high = Math.max(high, usual[1] + HELD);
		if (asked === null) { low = Math.max(low, wish[i] - LAY_REACH); if (runOf[i] < 0) high = Math.min(high, wish[i] + LAY_REACH); }
		// A scene has rules of its own about its length (a burst of two to four beats, a last hit a beat
		// before the end): only the lengths it takes are chosen from. The one written always stands.
		return Array.from({ length: high - low + 1 }, (_, n) => low + n).filter((beats) => beats === wish[i] || takes(film, i, beats, runOf[i] >= 0));
	});
	const least = options.reduce((sum, choices) => sum + played(choices[0]), 0), span = options.reduce((sum, choices) => sum + played(choices.at(-1)), 0);
	// The fewest beats the voice-over leaves the film: a length asked for under it cannot be met by sharing.
	const voiced = runs.length ? options.reduce((sum, choices, i) => sum + (runOf[i] < 0 ? played(choices[0]) : 0), 0)
		+ runs.reduce((sum, run, r) => sum + Math.max(needs[r], options.slice(run.first, run.last + 1).reduce((s, choices) => s + played(choices[0]), 0)), 0) : least;
	// What each line needs and the most its scenes can give it, in beats: a line no lengths can hold is the writer's to split.
	const room = runs.map((run, r) => ({ need: needs[r], most: options.slice(run.first, run.last + 1).reduce((sum, choices) => sum + played(choices.at(-1)), 0) }));
	// The shortest and the longest each scene plays, in beats: what a writer needs to know which scenes to take out.
	const each = options.map((choices) => [played(choices[0]), played(choices.at(-1))]);
	if (target !== null && runs.length && voiced > target + (map ? LAY_SLACK : 0)) return { beats: null, wish, asked, low: least, high: span, target, beat, tail, room, each, voice: Number((voiced * beat + tail).toFixed(1)) };
	// As long as asked; on a track a beat or two off it, when that is what lets a scene begin where a part of the
	// music does: a film a second longer that cuts on the drums' entry follows its music, one of the exact length
	// that cuts beside it does not. At a pace that stretches the beats, a beat off where no lengths add up exactly.
	const slack = target === null ? 0 : map ? LAY_SLACK : stretch !== 1 ? 1 : 0;
	// A film that can end within that of the length asked is no film to add a scene to or take one out of: DeepSeek
	// spent eight steps adding scenes to a 45 s film on a track whose scenes ran to 44.5 s (HISTORY 534).
	if (target !== null && (target < least - slack || target > span + slack)) return { beats: null, wish, asked, low: least, high: span, target, beat, tail, room, each };
	// What each beat of the film is worth as the place a scene begins, and why: the strongest thing the track does there.
	const worth = new Array(span + 1).fill(0), why = new Array(span + 1).fill(null);
	const put = (t, value, label, after = false) => {
		if (typeof t !== "number") return;
		// A hit is on its beat or it is not. Where a part begins is known to a quarter of a second, and music often
		// comes in on the beat before the bar: a scene then begins on the first beat at or after it, worth a little less.
		const at = (t - track.from) / beat, on = Math.round(at), k = after && Math.abs(at - on) > 0.26 ? Math.ceil(at) : on;
		const fair = Math.abs(at - k) <= 0.26 ? value : value * 0.75;
		if (k < 1 || k > span || Math.abs(at - k) > (after ? 0.75 : 0.26) || fair <= worth[k]) return;
		worth[k] = fair; why[k] = label;
	};
	if (map) {
		for (const hit of map.accents ?? []) if (hit.key) put(hit.t, 1 + Math.min(1, hit.strength ?? 0), "a key hit");
		for (const [label, value, times, after] of PLACES) for (const t of times(map)) put(t, value, label, after);
	}
	// The best lengths: the most worth under the scenes' beginnings, less what moving them costs. With a voice-over a
	// state also knows how many beats its line has had so far (`since`, counted up to what the line needs): a line
	// that has not had them may not give way to the next one, nor end the film.
	let best = new Map([["0|0", { at: 0, since: 0, score: 0, picks: [] }]]);
	options.forEach((choices, i) => {
		const next = new Map(), r = runOf[i], opens = r >= 0 && runs[r].first === i;
		for (const state of best.values()) {
			if (opens && r > 0 && state.since < needs[r - 1]) continue;
			for (const length of choices) {
				const end = state.at + played(length), last = i === scenes.length - 1;
				const since = r < 0 ? 0 : Math.min(needs[r], (opens ? 0 : state.since) + played(length));
				if (last && r >= 0 && since < needs[r]) continue;
				const score = state.score - LAY_COST * Math.abs(length - wish[i]) + (last ? 0 : worth[end]);
				const key = `${end}|${since}`;
				if (!next.has(key) || next.get(key).score < score) next.set(key, { at: end, since, score, picks: [...state.picks, length] });
			}
		}
		best = next;
	});
	const ends = [...best.values()].map((state) => [state.at, state]).filter(([end]) => target === null || Math.abs(end - target) <= slack)
		.map(([end, state]) => [end, { ...state, score: state.score - (target === null ? 0 : LAY_OFF * Math.abs(end - target)) }]);
	if (!ends.length) return { beats: null, wish, asked, low: least, high: span, target, beat, tail, room, each };
	const [, found] = ends.reduce((a, b) => (b[1].score > a[1].score ? b : a));
	const said = [];
	let at = 0;
	found.picks.forEach((beats, i) => {
		if (i && why[at]) said.push({ scene: i + 1, type: scenes[i].type, at: Number((track.from + at * beat).toFixed(2)), why: why[at] });
		at += played(beats);
	});
	return { beats: found.picks, wish, said, asked, room, slack };
};
const compile = (film) => {
	const track = trackOf(film), lay = laid(film, track);
	const scenes = lay?.beats ? film.scenes.map((scene, i) => (lay.beats[i] === lay.wish[i] ? scene : { ...scene, beats: lay.beats[i] })) : film.scenes;
	return compileRecipe(recipeOf({ ...film, scenes }, track));
};
/** What settling a film's lengths did, for whoever reads `fit`: the lengths that changed and what each scene now begins on. */
const layOf = (film) => {
	const track = trackOf(film), lay = laid(film, track);
	if (!lay?.beats) return null;
	return {
		from: track ? track.from : null,
		asked: lay.asked,
		voiced: voiceRuns(voicesOf(film)).length > 0,
		changed: lay.beats.map((beats, i) => (beats === lay.wish[i] ? null : { scene: i + 1, type: film.scenes[i].type, from: lay.wish[i], to: beats })).filter(Boolean),
		on: lay.said,
	};
};
const trackName = (film) => (trackOf(film) ? "file" : "none");
const RESOLUTION = { "16:9": "landscape", "9:16": "portrait", "1:1": "square" };

const read = (file) => JSON.parse(fs.readFileSync(file === "-" ? 0 : file, "utf8"));

const HEX = /^#[0-9a-fA-F]{3,8}$/;
/** What every scene may carry besides its own fields, and what a film may carry. */
const SCENE_KEYS = ["type", "beats", "bg", "fg", "in", "look", "metalVariant", "plain", "id", "halftone", "sound", "timing", "voice"];
// The components' own four families, then the font library's (fonts/library.json, tools/font-library.mjs).
const BUNDLED_FONTS = ["Geist", "Archivo", "Geist Mono", "Instrument Serif", ...require("./fonts/library.json").families.map((family) => family.family)];
const SOUND_KINDS = [...new Set([...Object.values(SOUNDS.kits).flatMap(Object.keys), "hit", "whoosh", "riser"])];
const FILM_KEYS = ["aspect", "style", "material", "metalVariant", "pace", "palette", "brand", "app", "music", "scenes", "lang", "grain", "sparks", "seconds", "motion", "fps", "version"];
const BRAND_KEYS = ["name", "url", "colors", "logo", "font", "tokens"];
const BRAND_TOKENS = ["background", "foreground", "accent", "accent2"];
/** The product's own screen, for the scenes that draw one (lib/components/ui.mjs): every part is optional. */
const pair = (first, second) => ({ kind: "array", of: { kind: "string", min: 1, max: Math.max(first, second) }, min: 2, max: 2 });
const APP = {
	kind: { kind: "enum", values: ["dashboard", "inbox", "chat", "editor"], optional: true },
	nav: { kind: "array", of: { kind: "string", min: 1, max: 14 }, min: 1, max: 5, optional: true },
	title: { kind: "string", min: 1, max: 24, optional: true },
	stats: { kind: "array", of: pair(18, 8), min: 1, max: 3, optional: true },
	rows: { kind: "array", of: pair(26, 34), min: 1, max: 5, optional: true },
	status: { kind: "array", of: { kind: "string", min: 1, max: 10 }, min: 1, max: 4, optional: true },
	cta: { kind: "string", min: 1, max: 14, optional: true },
};
const PALETTE = ["paper", "ink", "lime", "sage", "peach", "electric", "coral", "sky", "lilac", "butter", "brand", "brand2"];

/** Why `value` is not what `spec` asks for, or nothing. */
const wrong = (value, spec, where) => {
	switch (spec.kind) {
		case "string": {
			if (typeof value !== "string") return [`${where} must be text`];
			const length = [...value.trim()].length;
			if (spec.min && length < spec.min) return [`${where} must not be empty`];
			// Letters beyond Latin (Cyrillic, Greek, Arabic, Thai...) are held to the measured limit.
			const most = spec.wide && /[^\u0000-\u024F\u2000-\u206F]/.test(value) ? Math.min(spec.max ?? Infinity, spec.wide) : spec.max;
			// Where the room ends is shown in the text itself: a writer who counts badly sent the same 29 characters
			// back twice for a room of 24 (HISTORY 534).
			if (most && length > most) {
				const chars = [...value.trim()];
				// And the whole words that fit, for a writer who sent the same text back three times past the bar.
				const words = value.trim().split(/\s+/);
				let fit = "";
				for (const word of words) { const next = fit ? `${fit} ${word}` : word; if ([...next].length > most) break; fit = next; }
				fit = fit.replace(/[\s,;:–—-]+$/, "");
				return [`${where} is ${length} characters, at most ${most} fit: shorten it (the room ends at the bar: ${JSON.stringify(`${chars.slice(0, most).join("")}|${chars.slice(most).join("")}`)}${fit && fit.length < value.trim().length ? `; the whole words that fit: ${JSON.stringify(fit)}, or other words` : ""})`];
			}
			return [];
		}
		case "number":
			if (typeof value !== "number" || !Number.isFinite(value)) return [`${where} must be a number`];
			if (spec.int && !Number.isInteger(value)) return [`${where} must be a whole number`];
			if (spec.min !== undefined && value < spec.min) return [`${where} must be at least ${spec.min}`];
			if (spec.max !== undefined && value > spec.max) return [`${where} must be at most ${spec.max}`];
			return [];
		case "bool": return typeof value === "boolean" ? [] : [`${where} must be true or false`];
		case "enum": return spec.values.includes(value) ? [] : [`${where} must be one of ${spec.values.join(", ")}`];
		case "colour": return PALETTE.includes(value) || HEX.test(value) ? [] : [`${where} must be a palette name (${PALETTE.join(", ")}) or a #hex colour`];
		case "rect": {
			const ok = value && ["x", "y", "w", "h"].every((k) => typeof value[k] === "number" && value[k] >= 0 && value[k] <= 1);
			return ok ? [] : [`${where} must be {x, y, w, h}, each a fraction of the picture from 0 to 1`];
		}
		case "array": {
			if (!Array.isArray(value)) return [`${where} must be a list`];
			if (spec.min !== undefined && value.length < spec.min) return [`${where} needs at least ${spec.min} (it has ${value.length})`];
			if (spec.max !== undefined && value.length > spec.max) return [`${where} takes at most ${spec.max} (it has ${value.length})`];
			return value.flatMap((item, i) => wrong(item, spec.of, `${where}[${i}]`));
		}
		case "tuple": {
			if (!Array.isArray(value) || value.length !== spec.of.length) return [`${where} must be a list of ${spec.of.length}`];
			return value.flatMap((item, i) => wrong(item, spec.of[i], `${where}[${i}]`));
		}
		case "object": {
			if (!value || typeof value !== "object" || Array.isArray(value)) return [`${where} must be an object`];
			return fieldProblems(value, spec.fields, where);
		}
		default: return [];
	}
};

/** The problems of an object's fields: one missing, one of the wrong kind or too long. */
const fieldProblems = (object, fields, where) => {
	const out = [];
	for (const [name, spec] of Object.entries(fields)) {
		const value = object[name];
		if (value === undefined || value === null) {
			if (!spec.optional) out.push(`${where} needs "${name}"`);
			continue;
		}
		out.push(...wrong(value, spec, `${where}.${name}`));
	}
	return out;
};

/** How long each scene usually is, in beats: [from, to] (written from the guide by tools/kinetic/guide.py). */
const USUAL = (() => {
	try {
		return JSON.parse(fs.readFileSync(path.join(__dirname, "beats.json"), "utf8"));
	} catch {
		return {}; // a project made before the file: nothing to hold its scenes to
	}
})();
/** How far past its usual length a scene may be held, in beats. */
const HELD = 2;

/** What is wrong with a module that draws a device's screen (`draw`): it must exist, export draw and hold no clock, chance or state. */
const drawProblems = (rel, where) => {
	const file = [process.cwd(), SOURCE].map((dir) => path.join(dir, rel)).find((name) => fs.existsSync(name));
	if (!file) return [`${where}: there is no file ${rel} in source/`];
	const code = fs.readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\/|(^|[^:])\/\/.*$/gm, "$1");
	const refused = [[/\bMath\.random\b/, "Math.random"], [/\bDate\b/, "Date"], [/\bperformance\b/, "performance"], [/\b(?:setTimeout|setInterval|requestAnimationFrame)\b/, "timers"], [/\b(?:fetch|XMLHttpRequest)\b/, "fetch"], [/^\s*import\b|\bimport\s*\(/m, "import"], [/\b(?:document|window|globalThis)\b/, "document or window"], [/^(?:let|var)\s/m, "a let or var outside draw"]].filter(([pattern]) => pattern.test(code)).map(([, name]) => name);
	return [...(/export\s+(?:function|const)\s+draw\b/.test(code) ? [] : [`${where}: ${rel} must export function draw(ctx, {t, len, w, h, ...})`]),
		...(refused.length ? [`${where}: ${rel} uses ${refused.join(", ")}: a frame of the screen depends on t alone, with nothing loaded`] : [])];
};

/** What stops a film from being played, in words the writer can act on. */
/**
 * What to do when the scenes cannot fill the length asked for at any lengths: how many scenes to add or take out,
 * which, and how short or long each can be.
 */
const lengthAdvice = (film, lay) => {
	const few = lay.target < lay.low, sec = (beats) => (beats * lay.beat).toFixed(1);
	// How many scenes to take out: the longest of the middle ones first (the first and the last open and
	// close the film), as many as it takes for the shortest film to fit. How many to add: at some five beats each.
	let by = Math.max(1, Math.round(Math.abs(lay.target - lay.high) / 5)), picks = [];
	if (few) {
		const middle = lay.each.map(([low], i) => ({ low, i })).filter(({ i }) => i > 0 && i < lay.each.length - 1).sort((a, b) => b.low - a.low);
		let low = lay.low;
		by = 0;
		for (const { low: one, i } of middle) { if (low <= lay.target) break; low -= one; by++; picks.push(i); }
		by = Math.max(1, by);
	}
	// Scenes are named as every other message names them, scenes[i] from 0: the numbers a writer edits by.
	const shortest = lay.each.map(([low], i) => `scenes[${i}] ${film.scenes[i].type} ${sec(low)}`).join(", ");
	// To add, the longest each can be: a writer who swaps a long scene for a short one sees it (HISTORY 534).
	const longest = lay.each.map(([, high], i) => `scenes[${i}] ${film.scenes[i].type} ${sec(high)}`).join(", ");
	return `"seconds" asks for ${film.seconds} and these ${film.scenes.length} scenes run ${(lay.low * lay.beat + lay.tail).toFixed(1)} to ${(lay.high * lay.beat + lay.tail).toFixed(1)} s at their usual lengths${film.pace && film.pace !== "normal" ? ` at ${film.pace} pace` : ""}: ${few ? `take out ${by} scene${by > 1 ? "s" : ""}${picks.length === by ? ` such as ${picks.map((i) => `scenes[${i}] (${film.scenes[i].type})`).join(" and ")}` : ""} (the shortest each can be, in seconds: ${shortest})` : `add about ${by} scene${by > 1 ? "s" : ""} (the longest each scene can be, in seconds: ${longest})`}. Leave the beats as they are: the kit shares them out.`;
};

/** The film as a JSON Schema, from the lists this file checks a film by: its own fields and those every scene
 * may carry, each with the words it takes. A harness shows it to the writer where the film is written, so a
 * look, a transition or a font is chosen from the kit's own list and not from memory. A scene type's own
 * fields are the scene library's (125 types: far too many for one schema); nothing here closes a place to
 * other fields, so what `problems` says of a field that is not the film's stays the one answer. */
const schema = () => {
	const hex = { type: "string", pattern: "^#[0-9a-fA-F]{3,8}$", description: "a #hex colour" };
	const colour = { description: `a palette name (${PALETTE.join(", ")}) or a #hex colour`, type: "string" };
	// A text's room is said and not held here: `problems` shows where it ends in the text itself.
	const text = (spec) => ({ type: "string", ...(spec.max ? { description: `at most ${spec.max} characters` } : {}) });
	const part = (spec) => spec.kind === "enum" ? { enum: spec.values } : spec.kind === "array" ? { type: "array", items: part(spec.of), minItems: spec.min, maxItems: spec.max } : text(spec);
	const sound = {
		type: "object",
		properties: { mute: { type: "boolean" }, gain: { type: "number", minimum: 0, maximum: 2 }, kit: { $ref: "#/$defs/kit" }, mapping: { type: "object", description: `a sound kind to another, or to false for none: ${SOUND_KINDS.join(", ")}` } },
	};
	const scene = {
		type: "object",
		required: ["type"],
		properties: {
			type: { type: "string", description: "a scene type of the scene library; the rest of a scene is that type's own fields" },
			beats: { type: "number", minimum: 1, maximum: 32, description: "its length in beats" },
			in: { enum: Object.keys(transitions), description: "how the scene comes in" },
			look: { $ref: "#/$defs/look", description: "another look for this scene alone" },
			bg: colour,
			fg: colour,
			metalVariant: { enum: metalVariants, description: "for the look metal" },
			voice: { type: "string", description: "the recording of the line said from this scene on, by its path" },
			sound,
			timing: { type: "object" },
			id: { type: "string" },
		},
	};
	return {
		$schema: "https://json-schema.org/draft/2020-12/schema",
		title: "A Pure Kinetic film (film.json)",
		type: "object",
		required: ["aspect", "style", "brand", "scenes"],
		properties: {
			aspect: { enum: Object.keys(aspects) },
			style: { $ref: "#/$defs/look", description: "the film's look" },
			pace: { enum: Object.keys(paces) },
			palette: { enum: ["look", "brand"], description: "the look's own colours, or the look in brand.colors" },
			material: { enum: MATERIALS, description: "a surface material in the brand's colours; never with metalVariant" },
			metalVariant: { enum: metalVariants, description: 'only with "style": "metal"' },
			seconds: { type: "number", minimum: 5, maximum: 120, description: "the length the user asked for" },
			lang: { type: "string", pattern: "^[a-z]{2}$", description: 'the language of the texts, such as "en"' },
			grain: { type: "boolean" },
			sparks: { type: "boolean", description: "dots that fly out where a word lands hard" },
			brand: {
				type: "object",
				required: ["name"],
				properties: {
					name: { type: "string", minLength: 1, description: "the product's name" },
					url: { type: "string" },
					colors: { type: "array", items: hex, description: "one or two #hex colours of the brand" },
					logo: { type: "string" },
					font: {
						anyOf: [
							{ enum: BUNDLED_FONTS, description: "a bundled family" },
							{ type: "object", required: ["family", "src"], properties: { family: { type: "string" }, src: { type: "string", description: "a local font in assets/, media/ or derived/" }, weight: { type: "integer", minimum: 100, maximum: 900 } } },
						],
					},
					tokens: { type: "object", properties: Object.fromEntries(BRAND_TOKENS.map((role) => [role, { type: "string", pattern: "^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$" }])), description: "the film's own colours by role" },
				},
			},
			app: { type: "object", description: "the words of the product's own screen, for the scenes that draw one", properties: Object.fromEntries(Object.entries(APP).map(([key, spec]) => [key, part(spec)])) },
			music: {
				type: "object",
				properties: {
					file: { type: "string", description: "the film's music: a sound or a video of the project by its path" },
					track: { enum: TRACKS, description: "none: the sounds of the picture alone, no music" },
					bpm: { type: "number", minimum: 60, maximum: 180 },
					kit: { $ref: "#/$defs/kit", description: "the sounds the picture plays; the look's own when left out" },
					volume: { type: "number" },
					from: { type: "number", minimum: 0, description: "seconds into the file the film starts at" },
					lay: { type: "boolean", description: "false keeps every scene at the length written, whatever the track does" },
				},
			},
			scenes: { type: "array", minItems: 1, items: { $ref: "#/$defs/scene" } },
		},
		$defs: { look: { enum: Object.keys(looks) }, kit: { enum: Object.keys(SOUNDS.kits) }, scene },
	};
};

const problems = (film, { held = null } = {}) => {
	const out = [];
	if (!film || typeof film !== "object" || Array.isArray(film)) return ["film.json must be an object"];
	for (const key of Object.keys(film)) if (!FILM_KEYS.includes(key)) out.push(`film.json has no field "${key}".${key === "bg" || key === "background" ? ' Set brand.tokens.background for the whole film or bg on each scene; preserve the requested colour.' : ` Its fields: ${FILM_KEYS.join(", ")}.`}`);
	if (!Object.hasOwn(aspects, film.aspect)) out.push(`"aspect" must be one of ${Object.keys(aspects).join(", ")}`);
	if (!Object.hasOwn(looks, film.style)) out.push(`"style" must be one of ${Object.keys(looks).join(", ")}`);
	out.push(...materialProblems(film));
	if (film.metalVariant !== undefined) {
		if (!metalVariants.includes(film.metalVariant)) out.push(`"metalVariant" must be one of ${metalVariants.join(', ')}`);
		if (film.style !== 'metal') out.push('"metalVariant" needs "style": "metal"; a single Metal scene can set its own metalVariant');
	}
	if (film.palette !== undefined && !["look", "brand"].includes(film.palette)) out.push('"palette" must be "look" (the look\'s own colours) or "brand" (the look in the colours of "brand.colors")');
	if (film.sparks !== undefined && typeof film.sparks !== "boolean") out.push('"sparks" must be true or false: whether dots fly out where a word lands hard');
	if (film.palette === "brand" && !film.brand?.colors?.length) out.push('"palette": "brand" needs "brand.colors": one or two #hex colours of the brand');
	if (film.pace !== undefined && !Object.hasOwn(paces, film.pace)) out.push(`"pace" must be one of ${Object.keys(paces).join(", ")}`);
	if (!film.brand || typeof film.brand.name !== "string" || !film.brand.name.trim()) out.push('"brand.name" must be the product\'s name');
	if (film.brand && typeof film.brand === "object" && !Array.isArray(film.brand)) {
		for (const key of Object.keys(film.brand)) if (!BRAND_KEYS.includes(key)) out.push(`"brand" has no field "${key}": use ${BRAND_KEYS.join(", ")}`);
		if (film.brand.tokens !== undefined) {
			const tokens = film.brand.tokens;
			if (!tokens || typeof tokens !== "object" || Array.isArray(tokens)) out.push('"brand.tokens" must be an object with background, foreground, accent or accent2 #hex colours');
			else for (const [key, value] of Object.entries(tokens)) {
				if (!BRAND_TOKENS.includes(key)) out.push(`"brand.tokens" has no role "${key}": use ${BRAND_TOKENS.join(", ")}`);
				else if (typeof value !== "string" || !/^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(value)) out.push(`"brand.tokens.${key}" must be an opaque #RGB or #RRGGBB colour`);
			}
		}
	}
	if (film.app !== undefined) {
		if (!film.app || typeof film.app !== "object" || Array.isArray(film.app)) out.push('"app" must be an object: the words of the product\'s own screen');
		else {
			out.push(...fieldProblems(film.app, APP, '"app"'));
			for (const key of Object.keys(film.app)) if (!(key in APP)) out.push(`"app" has no "${key}": its parts are ${Object.keys(APP).join(", ")}`);
		}
	}
	if (film.lang !== undefined && !/^[a-z]{2}$/.test(film.lang)) out.push('"lang" must be the two letters of the texts\' language, such as "en"');
	if (film.brand?.colors !== undefined && !(Array.isArray(film.brand.colors) && film.brand.colors.every((c) => HEX.test(c)))) out.push('"brand.colors" must be a list of #hex colours');
	if (film.brand?.font !== undefined) {
		const font = film.brand.font;
		if (typeof font === "string") {
			if (!BUNDLED_FONTS.includes(font)) out.push(`"brand.font" must name a bundled family (${BUNDLED_FONTS.join(", ")}) or {family, src, weight?}`);
		} else if (!font || typeof font !== "object" || Array.isArray(font)) out.push('"brand.font" must be a font family or {family, src, weight?}');
		else {
			if (typeof font.family !== "string" || !/^[\p{L}\p{N} _-]{1,80}$/u.test(font.family)) out.push('"brand.font.family" must be a plain font family name');
			if (typeof font.src !== "string" || !/^(assets|media|derived)\/[\w./-]+\.(woff2?|ttf|otf)$/i.test(font.src) || font.src.split("/").includes("..")) out.push('"brand.font.src" must be a local font in assets/, media/ or derived/');
			if (font.weight !== undefined && !(Number.isInteger(font.weight) && font.weight >= 100 && font.weight <= 900)) out.push('"brand.font.weight" must be a whole number from 100 to 900');
			for (const key of Object.keys(font)) if (!["family", "src", "weight"].includes(key)) out.push(`"brand.font" has no field "${key}"`);
		}
	}
	const bpm = film.music?.bpm;
	const pace = paces[film.pace ?? "normal"] ?? paces.normal;
	if (bpm !== undefined && !(typeof bpm === "number" && bpm >= 60 && bpm <= 180)) out.push('"music.bpm" must be a number from 60 to 180');
	if (film.music?.track !== undefined && !TRACKS.includes(film.music.track)) out.push(`"music.track": the kit has no tracks of its own; ${TAKE_TRACK}, or write "track": "none" for the sounds of the picture alone`);
	if (film.music?.kit !== undefined && !Object.hasOwn(SOUNDS.kits, film.music.kit)) out.push(`"music.kit" must be one of ${Object.keys(SOUNDS.kits).join(", ")}`);
	if (film.music !== undefined && (!film.music || typeof film.music !== "object" || Array.isArray(film.music))) out.push('"music" must be an object');
	else for (const key of Object.keys(film.music ?? {})) if (!MUSIC_KEYS.includes(key)) out.push(`"music" has no field "${key}": it takes ${MUSIC_KEYS.filter((name) => !["offset", "lay", "pulse"].includes(name)).join(", ")}`);
	const own = film.music?.file;
	if (own !== undefined) {
		if (typeof own !== "string" || !TRACK_FILE.test(own) || own.split("/").includes("..")) out.push('"music.file" must be a sound or a video of the project by its path: inputs/..., derived/..., assets/... or media/...');
		else if (!trackPath(own)) out.push(`"music.file": there is no ${own} in the project`);
		else {
			const track = trackOf(film);
			if (!track.map) out.push(`"music.file": ${own} is not mapped yet. Run: harness track-map ${own} (outside Motion Fab: python3 <hyper-motion>/skills/music-sync/scripts/music.py map ${own})`);
			else if (!track.bpm) out.push(`"music.file": ${own} has no steady tempo to stand the scenes on; give "music.bpm" (60-180) yourself`);
		}
		if (film.music.track !== undefined) out.push('"music" names a file and "track": "none": the file is the film\'s music, or "track": "none" for no music');
	}
	if (film.music?.lay !== undefined && typeof film.music.lay !== "boolean") out.push('"music.lay" is true or false: false keeps every scene at the length written, whatever the track does');
	const from = film.music?.from;
	if (from !== undefined && own === undefined) out.push('"music.from" is where a film starts in its own track: it needs "music.file"');
	else if (from !== undefined && !(typeof from === "number" && from >= 0 && from <= 3600)) out.push('"music.from" must be seconds from the start of the track, 0 or more');
	if (!Array.isArray(film.scenes) || !film.scenes.length) return [...out, '"scenes" must list at least one scene'];
	// The scenes that carry a line of the voice-over may be held as long as it needs (see `laid`).
	const carried = held ?? new Set(voiceRuns(voicesOf(film)).flatMap((run) => Array.from({ length: run.last - run.first + 1 }, (_, n) => run.first + n)));
	const played = playedScenes(film.scenes);
	film.scenes.forEach((input, i) => {
		const scene = played[i];
		const where = `scenes[${i}]`;
		if (!scene || typeof scene !== "object" || typeof scene.type !== "string") return out.push(`${where} needs a "type"`);
		const fields = Object.hasOwn(FIELDS, scene.type) ? FIELDS[scene.type] : null;
		if (!fields) return out.push(`${where}: there is no scene type "${scene.type}"`);
		const retime = OWN[scene.type]?.retime;
		const authoredTiming = OWN[scene.type]?.hasAuthoredTiming?.(scene);
		for (const key of Object.keys(scene)) if (!SCENE_KEYS.includes(key) && !Object.hasOwn(fields, key)) out.push(key === "strike" && typeof scene.strike === "number" ? `${where} (${scene.type}) has no strike: its picture has no one moment for a hit; begin it on the hit instead` : `${where} (${scene.type}) has no field "${key}". Its fields: ${Object.keys(fields).join(", ")}.`);
		if (!(typeof scene.beats === "number" && scene.beats >= 1 && scene.beats <= 32)) out.push(`${where} (${scene.type}): "beats" must be a number from 1 to 32`);
		// A scene held far past its usual length is a slow film: a longer film has more scenes.
		else if (USUAL[scene.type] && scene.beats > USUAL[scene.type][1] + HELD && !authoredTiming && !carried.has(i) && !(scene.type === "dial" && scene.timing?.slide)) out.push(`${where} (${scene.type}): ${scene.beats} beats is too long for it, its usual length is ${USUAL[scene.type][0]}-${USUAL[scene.type][1]}: give it at most ${USUAL[scene.type][1] + HELD} and add scenes for the rest of the time`);
		if (scene.in !== undefined && !Object.hasOwn(transitions, scene.in)) out.push(`${where}: "in" must be one of ${Object.keys(transitions).join(", ")}`);
		if (input.voice !== undefined) {
			const rel = input.voice;
			if (typeof rel !== "string" || !VOICE_FILE.test(rel) || rel.split("/").includes("..")) out.push(`${where}.voice must be a recording of the project by its path, as seen from source/: derived/generated/speech/..., inputs/..., media/... or assets/...`);
			else if (!trackPath(rel)) out.push(`${where}.voice: there is no ${rel} in the project`);
			else if (!soundSeconds(trackPath(rel))) out.push(`${where}.voice: ${rel} holds no sound that can be read`);
		}
		if (scene.look !== undefined && !Object.hasOwn(looks, scene.look)) out.push(`${where}: "look" must be one of the styles`);
		if (scene.metalVariant !== undefined) {
			if (!metalVariants.includes(scene.metalVariant)) out.push(`${where}.metalVariant must be one of ${metalVariants.join(', ')}`);
			if ((scene.look ?? film.style) !== 'metal') out.push(`${where}.metalVariant needs the Metal look`);
		}
		for (const key of ["bg", "fg"]) if (scene[key] !== undefined) out.push(...wrong(scene[key], { kind: "colour" }, `${where}.${key}`));
		if (scene.timing !== undefined && !retime) {
			const timing = scene.timing;
			if (!timing || typeof timing !== "object" || Array.isArray(timing)) out.push(`${where}.timing must be an object`);
			else {
				for (const key of Object.keys(timing)) if (scene.type !== "dial" || key !== "slide") out.push(`${where}.timing.${key} is not an action supported by ${scene.type}`);
				if (scene.type === "dial" && timing.slide !== undefined) {
					const slide = timing.slide, beats = Math.max(1, Math.round(scene.beats * pace.beats));
					if (!slide || typeof slide !== "object" || Array.isArray(slide) || !Number.isFinite(slide.startBeat) || !Number.isFinite(slide.endBeat) || slide.startBeat < 0 || slide.endBeat <= slide.startBeat || slide.endBeat > beats) out.push(`${where}.timing.slide needs 0 <= startBeat < endBeat <= ${beats} (the scene's actual beats)`);
					else for (const key of Object.keys(slide)) if (!["startBeat", "endBeat"].includes(key)) out.push(`${where}.timing.slide has no field "${key}"`);
				}
			}
		}
		if (scene.sound !== undefined) {
			const sound = scene.sound;
			if (!sound || typeof sound !== "object" || Array.isArray(sound)) out.push(`${where}.sound must be an object`);
			else {
				for (const key of Object.keys(sound)) if (!["mute", "gain", "kit", "mapping"].includes(key)) out.push(`${where}.sound has no field "${key}"`);
				if (sound.mute !== undefined && typeof sound.mute !== "boolean") out.push(`${where}.sound.mute must be true or false`);
				if (sound.gain !== undefined && !(Number.isFinite(sound.gain) && sound.gain >= 0 && sound.gain <= 2)) out.push(`${where}.sound.gain must be from 0 to 2`);
				if (sound.kit !== undefined && !Object.hasOwn(SOUNDS.kits, sound.kit)) out.push(`${where}.sound.kit must name a sound kit`);
				if (sound.mapping !== undefined) {
					if (!sound.mapping || typeof sound.mapping !== "object" || Array.isArray(sound.mapping)) out.push(`${where}.sound.mapping must map sound kinds to other kinds, or false`);
					else for (const [from, to] of Object.entries(sound.mapping)) if (!SOUND_KINDS.includes(from) || (to !== false && !SOUND_KINDS.includes(to))) out.push(`${where}.sound.mapping has an unknown sound kind: ${from} -> ${to}`);
				}
			}
		}
		const fieldErrors = fieldProblems(scene, fields, `${where} (${scene.type})`);
		out.push(...fieldErrors);
		// Component-owned relationships between otherwise valid fields (for
		// example, an item referring to a category that the scene actually has).
		if (!fieldErrors.length && OWN[scene.type]?.validate) {
			const found = OWN[scene.type].validate(scene);
			// A line of too many words names the words that fit: a writer sent six words back twice for a room of four.
			const firstWords = (message) => {
				const m = /^(\w+): (\d+) words; the line has \d+ to (\d+)$/.exec(message), text = m && scene[m[1]];
				if (!m || typeof text !== "string" || Number(m[2]) <= Number(m[3])) return message;
				return `${message} (the first ${m[3]}: ${JSON.stringify(text.trim().split(/\s+/).slice(0, Number(m[3])).join(" "))}, or other words)`;
			};
			out.push(...found.map(message => `${where} (${scene.type}): ${firstWords(message)}`));
			if (!found.length && typeof scene.draw === "string") out.push(...drawProblems(scene.draw, `${where} (${scene.type}) draw`));
		}
		if (!fieldErrors.length && retime && (scene.timing !== undefined || scene.speed !== undefined)) {
			const beat = 60 / (bpm ?? 120) * pace.speed;
			const beats = Math.max(1, Math.round(scene.beats * pace.beats));
			try { retime(scene, beats * beat, beat); }
			catch (error) { out.push(`${where} (${scene.type}): ${error.message}`); }
		}
	});
	// A component can constrain a material after palette/brand resolution too:
	// a valid palette name may still point at a value its painter cannot use.
	if (!out.length && film.scenes.some(scene => OWN[scene.type]?.validateResolved)) {
		const plan = compile(film);
		for (const [i, ps] of plan.scenes.entries()) {
			const validate = OWN[ps.scene.type]?.validateResolved;
			if (validate) out.push(...validate(ps.scene, {palette:ps.palette ?? plan.palette, accent:ps.accent})
				.map(message => `scenes[${i}] (${ps.scene.type}): ${message}`));
		}
	}
	// A strike asked for is where the scene really strikes.
	if (!out.length && film.scenes.some(scene => scene.strike !== undefined)) out.push(...strikeProblems(film, compile(film)));
	// Whole musical beats quantize duration. Accept the nearest half-beat,
	// not a percentage that lets a long film drift several seconds off brief.
	if (film.seconds !== undefined) {
		if (!(typeof film.seconds === "number" && film.seconds >= 5 && film.seconds <= 120)) out.push('"seconds" must be a number from 5 to 120: the length the user asked for');
		else if (!out.length) {
			// The kit shares the film's beats out among its scenes itself (`laid`): only scenes that cannot be
			// that long, however they are shared, are the writer's to change.
			const lay = laid(film, trackOf(film));
			if (lay && !lay.beats && lay.voice) {
				const words = Math.max(1, Math.round((lay.voice - film.seconds) * 2.5));
				out.push(`the voice-over needs about ${lay.voice} s and "seconds" asks for ${film.seconds}: the lines lead the timing, so shorten the narration (about ${words} words fewer, at some 2.5 words a second) and record it again, or leave "seconds" out and let the voice set the length`);
				return out;
			}
			if (lay && !lay.beats && voiceRuns(voicesOf(film)).length) {
				const heard = voiceFit(film);
				if (heard.length) return [...out, ...heard];
			}
			if (lay && !lay.beats) {
				out.push(lengthAdvice(film, lay));
				return out;
			}
			const plan = compile(film);
			const off = film.seconds - plan.duration;
			// A film laid on its own track may end a beat or two from the length asked for, to stand on the track.
			const room = lay?.beats ? lay.slack + 0.5 : 0.5;
			if (Math.abs(off) > plan.beat * room + 0.001) {
				const beats = Math.max(1, Math.round(Math.abs(off) / plan.beat));
				out.push(`the film runs ${plan.duration.toFixed(2)} s and "seconds" asks for ${film.seconds}: ${off > 0 ? "add" : "remove"} about ${beats} actual beats across the requested actions, within each scene's limits; a beat is ${plan.beat.toFixed(3)} s at ${plan.bpm} BPM${film.music?.lay === false ? ', or take out "music.lay": false and let the kit share the beats out' : ""}. Add a scene only for a new meaningful action; never repeat the ending to fill time.`);
			}
		} else if (film.scenes.every((scene) => scene && typeof scene === "object" && Object.hasOwn(FIELDS, scene.type) && (scene.beats === undefined || (Number.isInteger(scene.beats) && scene.beats >= 1 && scene.beats <= 32)))) {
			// Whether the scenes can fill the length at all is said with the other faults, not after them: a writer
			// mended fields one call at a time and only then learned the film needed three scenes more (HISTORY 534).
			let lay = null;
			try {
				lay = voiceRuns(voicesOf(film)).length ? null : laid(film, trackOf(film));
			} catch {}
			if (lay && !lay.beats) out.push(lengthAdvice(film, lay));
		}
	}
	// The same scene written twice in a row is a slip of the writer, not a choice: the viewer sees one scene stand twice as long.
	if (!out.length && Array.isArray(film.scenes)) film.scenes.forEach((scene, n) => {
		const { beats: _a, ...one } = film.scenes[n - 1] ?? {}, { beats: _b, ...other } = scene ?? {};
		if (n && JSON.stringify(one) === JSON.stringify(other)) out.push(`scenes[${n - 1}] and scenes[${n}] (${scene.type}) are the same scene written twice: take one out, or say something else in it`);
	});
	if (!out.length) out.push(...voiceFit(film));
	return out;
};

/**
 * Whether every line of the voice-over is heard alone: from the moment its run of scenes begins, it has its take
 * and a breath before the next line (and a hold before the end of the film). What is wrong is said with what to do.
 */
const voiceFit = (film) => {
	const runs = voiceRuns(voicesOf(film));
	if (!runs.length) return [];
	const plan = compile(film), lay = laid(film, trackOf(film)), out = [];
	// When the kit could not lay the film, only the lines its scenes cannot hold at any length are named.
	const unheld = lay && !lay.beats && lay.room ? lay.room.map((room) => room.most < room.need) : null;
	runs.forEach((run, r) => {
		const final = r === runs.length - 1;
		const start = plan.scenes[run.first].start;
		const span = (final ? plan.duration : plan.scenes[runs[r + 1].first].start) - start, need = voiceNeed(run, final);
		if (span + 0.01 >= need || (unheld && unheld.some(Boolean) && !unheld[r])) return;
		const which = run.first === run.last ? `scenes[${run.first}]` : `scenes[${run.first}]-scenes[${run.last}]`;
		const Which = `${which[0].toUpperCase()}${which.slice(1)}`;
		const what = `scenes[${run.first}].voice is ${run.voice.seconds.toFixed(1)} s and would be heard over ${final ? "the end of the film" : `the line of scenes[${runs[r + 1].first}]`}: with the pause after it the line needs ${need.toFixed(1)} s`;
		if (lay === null) {
			const more = Math.ceil((need - span) / plan.beat - 1e-6);
			out.push(`${what}, and ${which} last ${span.toFixed(1)} s. Give ${which} about ${more} more beat${more > 1 ? "s" : ""} (the kit keeps the lengths written with "music.lay": false).`);
			return;
		}
		// The kit sets the lengths: what the writer can change is the scenes the line runs over, or the line.
		const room = lay.room?.[r], most = room ? room.most * plan.beat : span, add = room ? Math.max(1, room.need - room.most) : Math.ceil((need - span) / plan.beat - 1e-6);
		out.push(`${what}, and ${which} ${run.first === run.last ? "holds" : "hold"} at most ${most.toFixed(1)} s however ${run.first === run.last ? "its beats are" : "their beats are"} written (the kit sets them: changing "beats" does not help). Add about ${add} beat${add > 1 ? "s" : ""} of scenes with no voice of their own right after scenes[${run.last}]: they carry the line on. Or record the paragraph again shorter, or as two takes on two scenes.`);
	});
	return out;
};

// What makes a film read as made rather than assembled (Kinetic's own review of a script).
/** Scenes that open a film with something that moves or asks. */
const OPENERS = new Set(["title", "slam", "caption", "typewriter", "sentence", "chaos", "append", "countdown", "fullbleed", "notify", "compare", "bubbles", "inline", "retype", "tiles", "orbit", "pullback", "dot", "knockout", "scatter", "between", "assemble", "orb", "faces", "journey", "trail", "flip", "drag", "arc", "stream", "roll"]);
/** Scenes a viewer remembers: two or three a film, never more. */
const SIGNATURE = new Set(["dot", "knockout", "assemble", "pullback", "hive", "orb", "flip", "between", "drag", "journey", "icon3d", "scatter", "arc", "particles", "wave", "agent", "palette", "picker", "montage", "web", "split", "pack", "swarm"]);
/** Scenes that are only type on a colour. */
const TYPE_ONLY = new Set(["title", "highlight", "fullbleed", "grid", "slam", "sentence", "append", "typewriter", "swap", "marquee", "countdown", "caption", "retype", "shuffle", "assemble"]);
// The scenes of ours say which of these they are (components/metadata.cjs).
for (const [type, def] of Object.entries(OWN)) {
	if (def.opener) OPENERS.add(type);
	if (def.signature) SIGNATURE.add(type);
	if (def.typeOnly) TYPE_ONLY.add(type);
}
// A scene a film may start with is a scene of the start's stages (components/stages.json), and the other way round.
const STAGES = require("./components/stages.json");
const START = new Set(STAGES.stages.filter((stage) => stage.part === "start").map((stage) => stage.id));
for (const [type, stages] of Object.entries(STAGES.scenes)) if (stages.some((stage) => START.has(stage))) OPENERS.add(type);
const BUZZWORD = /\b(revolutionary|seamless(ly)?|leverage|unlock|supercharge|game[- ]?changer|cutting[- ]edge|next[- ]level|synerg\w*|empower\w*|world[- ]class|best[- ]in[- ]class|robust)\b/i;
const NOT_WORDS = /^(type|bg|fg|in|look|place|metalVariant|image|images|video|videos|draw|path|tiles|mark|pill|kind|variant|shapes|axis|id|ease|sel|html|css|voice)$/;

/** Every text of a scene a viewer reads. */
const wordsOf = (scene) => {
	const out = [];
	const walk = (value, key = "") => {
		if (key === "sound" || key === "timing" || key === "background") return;
		if (typeof value === "string") {
			if (!NOT_WORDS.test(key) && !/^(shot\d+|stock:|https?:|data:|media\/|derived\/)/.test(value)) out.push(value);
		} else if (Array.isArray(value)) value.forEach((v) => walk(v, key));
		else if (value && typeof value === "object") for (const [k, v] of Object.entries(value)) walk(v, k);
	};
	// Component-owned visible copy excludes semantic controls such as orb state
	// and tint from the storybook, resolved brief and language detection.
	const copyFields = OWN[scene.type]?.copyFields;
	if (copyFields) for (const key of copyFields) walk(scene[key], key);
	else walk(scene);
	return out;
};

/** Notes on a film that plays but could be better; none stops it. */
const notes = (film) => {
	const scenes = playedScenes(film.scenes);
	const types = scenes.map((s) => s.type);
	const out = [];
	if (!OPENERS.has(types[0])) out.push(`scenes[0] (${types[0]}) is a weak opener: open with a scene of the film's start, one that asks or moves in the first second (the stages ${[...START].join(", ")} of the scene library).`);
	const edges = (type) => OWN[type]?.edges === true, end = types.length - 1;
	if (types[end] !== "endcard" && !edges(types[end])) out.push("The film should end on an endcard.");
	// An intro or an outro in the middle of a film is neither.
	types.forEach((type, i) => { if (edges(type) && i > 0 && i < end && !(i === end - 1 && types[end] === "endcard")) out.push(`scenes[${i}] (${type}) is an intro or an outro: make it the film's first scene, its last, or the one before the endcard.`); });
	if (types.filter(edges).length > 1) out.push(`${types.filter(edges).join(", ")}: one intro or outro of this kind is enough.`);
	// A film longer than what is left of its own track ends in silence.
	const own = trackOf(film);
	if (!own && film.music?.track !== "none") out.push(`The film has no music, only the sounds of its picture: ${TAKE_TRACK}. Write "music": {"track": "none"} if it is meant to have none.`);
	if (own?.seconds) {
		const length = compile(film).duration, left = own.seconds - own.from;
		if (length > left + 0.05) out.push(`The track is ${own.seconds.toFixed(1)} s long and the film starts ${own.from.toFixed(1)} s into it: its last ${(length - left).toFixed(1)} s play with no music. Shorten the film, or start earlier with "music.from".`);
	}
	// What a scene's own definition has to say of how it was written (a ride given too few beats).
	scenes.forEach((scene, i) => { const hint = OWN[scene.type]?.note?.(scene, scenes[i + 1]); if (hint) out.push(`scenes[${i}] (${scene.type}): ${hint}.`); });
	for (let i = 1; i < types.length; i++) if (types[i] === types[i - 1]) out.push(`scenes[${i - 1}] and scenes[${i}] are both "${types[i]}": never the same scene twice in a row.`);
	const used = new Map();
	for (const type of types) used.set(type, (used.get(type) ?? 0) + 1);
	for (const [type, n] of used) if (n > 2 && type !== "fullbleed") out.push(`"${type}" is used ${n} times: at most twice each.`);
	const signature = types.filter((t) => SIGNATURE.has(t));
	if (signature.length > 3) out.push(`Too many signature moments (${signature.join(", ")}): keep the strongest two or three.`);
	if (!signature.length && scenes.length >= 6) out.push("There is no signature moment: give the film one scene a viewer remembers (pullback, dot, knockout, hive, orb, between, drag, flip, assemble).");
	const typeOnly = types.filter((t) => TYPE_ONLY.has(t)).length;
	if (scenes.length >= 6 && typeOnly / scenes.length > 0.6) out.push(`${typeOnly} of ${scenes.length} scenes are only type on a colour, so it reads as slides: swap some for scenes with an object or a product view (between, drag, hive, arc, laptop3d, phone3d, callouts).`);
	scenes.forEach((scene, i) => {
		if (TYPE_ONLY.has(scene.type) && scene.beats > 8) out.push(`scenes[${i}] (${scene.type}) holds type for ${scene.beats} beats: type scenes are 2-6 beats.`);
		for (const text of wordsOf(scene)) {
			const buzz = BUZZWORD.exec(text);
			if (buzz) out.push(`scenes[${i}] (${scene.type}): "${text}" uses a buzzword (${buzz[0]}): say what the product does in plain words.`);
			const words = text.replace(/\*/g, "").trim().split(/\s+/).length;
			if (TYPE_ONLY.has(scene.type) && words > 9) out.push(`scenes[${i}] (${scene.type}): "${text}" is ${words} words: display lines are 6 words or fewer.`);
		}
	});
	return [...new Set(out)].slice(0, 12);
};

/** Resolved facts the writer can compare with the brief, including on a
 * text-only model. This is not an aesthetic score or a visual inspection. */
const review = (film, plan) => ({
	duration: Number(plan.duration.toFixed(3)),
	requestedSeconds: film.seconds ?? null,
	bpm: plan.bpm,
	font: film.brand?.font ?? "look default",
	scenes: plan.scenes.map((p, i) => {
		const palette = p.palette ?? plan.palette, voice = voicesOf(film)[i];
		const explicit = p.scene.fg !== undefined || film.brand?.tokens?.foreground !== undefined;
		const foreground = surfaceForeground("sky", p.bg, palette, p.fg, { explicit });
		const surface = CATALOG[p.scene.type]?.surface ?? (p.bg === "sky" ? "sky" : null);
		return {
			type: p.scene.type, start: Number(p.start.toFixed(3)), seconds: Number(p.dur.toFixed(3)),
			background: p.bg === "sky" ? palette.sky : p.bg,
			...(p.scene.background ? { backgroundMedia: p.scene.background } : {}),
			foreground: p.fg, accent: p.accent,
			...(surface ? { surfaceForeground: surfaceForeground(surface, p.bg, palette, foreground, { explicit }) } : {}),
			words: wordsOf(p.scene),
			...(p.scene.type === "endcard" ? { settledHoldSeconds: Number(Math.max(0, p.dur - 1.25 / p.speed).toFixed(3)) } : {}),
			...(p.scene.timing ? { timing: p.scene.timing } : {}),
			...(p.scene.speed !== undefined ? { speed: p.scene.speed } : {}),
			...(voice ? { voice: voice.file, voiceSeconds: voice.seconds } : {}),
		};
	}),
	notes: notes(film),
});

/** The pictures a film names, as paths from source/. */
const pictures = (film) => {
	const out = [];
	if (typeof film.brand?.logo === "string") out.push(["brand.logo", film.brand.logo]);
	film.scenes.forEach((scene, i) => {
		if (typeof scene.image === "string") out.push([`scenes[${i}].image`, scene.image]);
		(Array.isArray(scene.images) ? scene.images : []).forEach((image, k) => typeof image === "string" && out.push([`scenes[${i}].images[${k}]`, image]));
		if (typeof scene.background?.image === "string") out.push([`scenes[${i}].background.image`, scene.background.image]);
	});
	return out;
};

const videos = (film) => film.scenes.flatMap((scene, i) => [
	...(typeof scene.background?.video === "string" ? [[`scenes[${i}].background.video`, scene.background.video]] : []),
	...(typeof scene.video === "string" ? [[`scenes[${i}].video`, scene.video]] : []),
	...(Array.isArray(scene.videos) ? scene.videos : []).flatMap((video, k) => typeof video === "string" ? [[`scenes[${i}].videos[${k}]`, video]] : []),
]);

/**
 * A scene plays files of its own beside the film's: a wall (lens-wall) the component's example videos
 * in the places the film's files leave, a laptop (laptop3d) the clip of the hand that lifts its lid.
 * The plan's scene gets them, by their public address, after its own videos. film.json is never changed.
 */
const wallExamples = (plan) => {
	const definitions = require("./components/metadata.cjs");
	const aspect = ["16:9", "9:16", "1:1"].find((name) => { const [w, h] = name.split(":").map(Number); return Math.abs(plan.width / plan.height - w / h) < .01; });
	for (const ps of plan.scenes) if (typeof definitions[ps.scene.type]?.filled === "function") ps.scene = definitions[ps.scene.type].filled(ps.scene, aspect);
	return plan;
};

/** The plan of a film that has no problems; throws the list of them otherwise. */
const planOf = (film) => {
	const found = problems(film);
	if (found.length) throw new Error(found.join("\n"));
	return compile(film);
};

/**
 * What a soundtrack is made from, as a short mark: the film's length, tempo, track and cues. The
 * music script writes it beside the track (assets/music.json), and a film whose mark differs has
 * a soundtrack made for another film. (File times do not say it: a checkout sets them anew.)
 */
/** What of a film's own track a soundtrack was made from: the file as it is now, and where the film starts in it. */
const trackMark = (film) => {
	const track = trackOf(film);
	if (!track) return {};
	let size = null;
	try { size = fs.statSync(track.path).size; } catch { /* a missing file is refused before anything is made */ }
	return { file: track.file, size, from: track.from };
};

const soundMark = (film, plan) => {
	const events = plan.audioEvents ?? plan.cues;
	const end = plan.scenes.filter(scene => scene.scene.type === "endcard").at(-1);
	const kits = [...new Set([kitOf(film), ...events.map(event => event.kit).filter(Boolean), end?.scene.sound?.kit].filter(Boolean))];
	const made = {
		mixVersion: 2, duration: Number(plan.duration.toFixed(3)), bpm: plan.bpm,
		kit: kitOf(film), sounds: Object.fromEntries(kits.map(kit => [kit, SOUNDS.kits[kit]])),
		track: trackName(film), volume: film.music?.volume ?? 0.9,
		...trackMark(film),
		cues: events.map(c => [Number(c.t.toFixed(6)), c.kind, c.strength ?? 1, c.gain ?? 1, c.kit ?? kitOf(film), c.scene ?? null]),
		endcard: end ? { start: end.start, sound: end.scene.sound ?? {} } : null,
		// A voice-over: every take as it is now and where it is said; a film with none keeps the mark it had.
		...(voiceLines(film, plan).length ? { voice: voiceLines(film, plan).map((line) => [line.file, fileSize(line.path), line.seconds, line.at]) } : {}),
	};
	return crypto.createHash("sha1").update(JSON.stringify(made)).digest("hex").slice(0, 16);
};

/** The lines of a voice-over as the soundtrack lays them: {scene, file, path, seconds, at}, `at` the moment its first word may come. */
const voiceLines = (film, plan) => voicesOf(film).flatMap((voice, i) => (voice && plan.scenes[i]
	? [{ scene: i, file: voice.file, path: voice.path, seconds: voice.seconds, at: Number((plan.scenes[i].start + VOICE_LEAD).toFixed(3)) }] : []));
const fileSize = (file) => { try { return fs.statSync(file).size; } catch { return null; } };

/** What the music script needs of a plan. */
const summary = (film, plan) => ({
	mark: soundMark(film, plan),
	duration: Number(plan.duration.toFixed(3)),
	width: plan.width,
	height: plan.height,
	bpm: plan.bpm,
	beat: plan.beat,
	track: trackName(film),
	// A film on its own track: where the file is, and the moment of it the film starts on.
	...(trackOf(film) ? { file: trackOf(film).path, from: trackOf(film).from } : {}),
	kit: kitOf(film),
	volume: film.music?.volume ?? 0.9,
	scenes: plan.scenes.map((s) => ({ type: s.scene.type, start: s.start, dur: s.dur, ...(s.scene.sound ? { sound: s.scene.sound } : {}) })),
	cues: plan.audioEvents ?? plan.cues,
	// The takes of a voice-over, each where its scene begins: music.py lays them on a bus of their own.
	voice: voiceLines(film, plan).map(({ scene, path: file, seconds, at }) => ({ scene, file, seconds, at })),
});

const cut = (text, max) => {
	const clean = String(text).replace(/\*/g, "").replace(/\s+/g, " ").trim();
	return [...clean].length <= max ? clean : `${[...clean].slice(0, max - 1).join("").trimEnd()}…`;
};

/** The language a film with no `lang` is written in, by its letters. */
const written = (text) => (/[\u0400-\u04ff]/.test(text) ? "ru" : /[\u0600-\u06ff]/.test(text) ? "ar" : /[\u0e00-\u0e7f]/.test(text) ? "th" : "en");

/**
 * The storybook of a film (core/storybook: what the user reads in the app's Storybook tab): its
 * name, frame and length, the look with its colours, every scene in order with its words and
 * seconds, and the track. Made from the film, so it is never out of step with it.
 */
const book = (film, plan) => {
	const look = plan.look;
	const six = (hex) => (/^#[0-9a-fA-F]{6}$/.test(hex) ? hex.toLowerCase() : null);
	const colours = [...(film.brand.colors ?? []), look.palette.paper, look.palette.ink, ...plan.scenes.map((s) => (s.bg === "sky" ? look.palette.sky : s.bg)), ...plan.scenes.map((s) => s.accent)];
	const palette = [...new Set(colours.map(six).filter(Boolean))].slice(0, 8).map((hex) => ({ hex }));
	// The storybook takes no text that reads as a file, a path or a command (a code scene's
	// "app.ts"): such a line is left out, and a scene with no other is named by its kind.
	const readable = (text) => text.trim() && !/`|\bharness |(^|\s)(source|derived|inputs|outputs)\//i.test(text)
		&& !/\b[\w-]+\.(py|m?js|ts|json|html|css|md|sh|glb|blend|mp4|mov|webm|wav|mp3|m4a|png|jpe?g|svg)\b/i.test(text);
	const kind = (type) => type[0].toUpperCase() + type.slice(1).replace(/-/g, " ");
	const shots = plan.scenes.map((planned, i) => {
		const [first, ...rest] = wordsOf(planned.scene).filter(readable);
		const shot = { id: `s${i + 1}`, title: cut(first ?? kind(planned.scene.type), 80), durationSeconds: Number(planned.dur.toFixed(2)), status: "made" };
		if (rest.length) shot.text = cut(rest.join(" · "), 600);
		return shot;
	});
	const track = trackName(film, look);
	const out = {
		schema: "motionfab.storybook/1",
		lang: film.lang ?? written(plan.scenes.flatMap((s) => wordsOf(s.scene)).join(" ")),
		about: { title: cut(readable(film.brand.name) ? film.brand.name : "Film", 80), format: film.aspect, durationSeconds: Number(plan.duration.toFixed(1)) },
		// The look by its name alone: its description is English, and the book is read in the film's language.
		look: { text: cut(look.name, 600), palette },
		episodes: [{ id: "film", title: cut(readable(film.brand.name) ? film.brand.name : "Film", 80), shots }],
	};
	if (track !== "none") out.sound = [{ id: "music", title: track === "file" ? "Track" : track[0].toUpperCase() + track.slice(1), kind: "music", text: `${plan.bpm} bpm`, status: "made" }];
	return out;
};

/**
 * The emoji a film uses, as the kit draws them: { size, emoji: { "✅": "<svg body>" } }, taken
 * out of the kit's whole set (lib/emoji.json.gz: Fluent Emoji, tools/emoji.py). The page draws a
 * film's emoji with these and never with the machine's emoji font.
 */
const emojiOf = (film) => {
	const packed = path.join(__dirname, "emoji.json.gz");
	if (!fs.existsSync(packed)) return { size: 32, emoji: {} };
	const all = JSON.parse(zlib.gunzipSync(fs.readFileSync(packed)).toString("utf8"));
	const used = {};
	const walk = (value) => {
		if (typeof value === "string") {
			for (const found of value.matchAll(/\p{Extended_Pictographic}(?:\uFE0F|[\u{1F3FB}-\u{1F3FF}]|\u200D\p{Extended_Pictographic}\uFE0F?)*/gu)) {
				for (const key of [found[0].replaceAll("\uFE0F", ""), [...found[0]][0]]) if (all.emoji[key]) used[key] = all.emoji[key];
			}
		} else if (value && typeof value === "object") Object.values(value).forEach(walk);
	};
	walk(film);
	return { size: all.size, emoji: Object.fromEntries(Object.entries(used).sort()) };
};

/** The native scene hosts and index, rebuilt from the authoritative film recipe. */
const fitted = (_html, film, plan) => buildProject(SOURCE, film, plan).html;

/** A package HyperFrames brought with it, from pnpm's store beside the film (sharp reads pictures). */
const brought = (name) => {
	for (const root of [path.join(SOURCE, ".."), SOURCE, process.cwd()]) {
		const store = path.join(root, "node_modules", ".pnpm");
		const dir = fs.existsSync(store) ? fs.readdirSync(store).filter((d) => d.startsWith(`${name}@`)).sort().pop() : null;
		if (dir) return require(path.join(store, dir, "node_modules", name));
	}
	throw new Error(`${name} is not installed here`);
};

const rgbOf = (hex) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
const hueOf = ([r, g, b]) => {
	const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
	if (!d) return { h: 0, s: 0, l: (max + min) / 510 };
	const l = (max + min) / 510;
	const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
	return { h: h * 60, s: d / 255 / (1 - Math.abs(2 * l - 1)), l };
};
const apart = (a, b) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));

/**
 * What a picture gives a film (a reference for the look, a screenshot, a photo): its two
 * colours that carry it (the commonest strong ones, a sixth of the wheel apart), whether it is
 * dark or light, and the looks nearest to it, nearest first. From small pixels: `pixels` is RGB
 * triplets in a row.
 */
const paletteOf = (pixels) => {
	const bins = new Map();
	let light = 0;
	for (let i = 0; i < pixels.length; i += 3) {
		const key = ((pixels[i] >> 4) << 8) | ((pixels[i + 1] >> 4) << 4) | (pixels[i + 2] >> 4);
		const bin = bins.get(key) ?? bins.set(key, { n: 0, r: 0, g: 0, b: 0 }).get(key);
		bin.n++;
		bin.r += pixels[i];
		bin.g += pixels[i + 1];
		bin.b += pixels[i + 2];
		light += (0.2126 * pixels[i] + 0.7152 * pixels[i + 1] + 0.0722 * pixels[i + 2]) / 255;
	}
	const total = pixels.length / 3;
	const found = [...bins.values()].map((bin) => {
		const rgb = [bin.r, bin.g, bin.b].map((v) => Math.round(v / bin.n));
		const tone = hueOf(rgb);
		// A colour carries a picture when there is much of it and it is neither grey nor near black or white.
		return { rgb, ...tone, weight: (bin.n / total) * tone.s * (1 - Math.abs(2 * tone.l - 1)) };
	}).filter((c) => c.s > 0.18 && c.l > 0.2 && c.l < 0.9).sort((a, b) => b.weight - a.weight);
	// Colours of one hue are one colour: the strongest of each sixth of the wheel.
	const picked = [];
	for (const c of found) if (picked.every((p) => apart(p.h, c.h) >= 40)) picked.push(c);
	const colors = picked.slice(0, 2).map((c) => `#${c.rgb.map((v) => v.toString(16).padStart(2, "0")).join("")}`);
	const dark = light / total < 0.42;
	const near = Object.values(looks).filter(look => look.paletteMatch !== false).map((look) => {
		const ground = hueOf(rgbOf(look.palette[look.rhythm[0]] ?? look.palette.paper));
		const accents = ["electric", "coral", "lime", "lilac"].map((name) => hueOf(rgbOf(look.palette[name]))).filter((c) => c.s > 0.18);
		const far = picked.slice(0, 2).reduce((sum, c) => sum + Math.min(180, ...accents.map((a) => apart(a.h, c.h))), 0);
		return { id: look.id, score: far + (ground.l < 0.42 === dark ? 0 : 200) };
	}).sort((a, b) => a.score - b.score);
	return { colors, ground: dark ? "dark" : "light", looks: near.slice(0, 4).map((l) => l.id) };
};

/** A page that is no brand's page: a bot check, a login, a domain for sale. */
const WALLS = /verify (that )?you('| a)re (a )?human|are you a robot|captcha|access denied|enable javascript|unusual traffic|checking your browser|just a moment|attention required|sign in to continue|log in to continue|domain (is )?for sale|buy this domain|this domain is parked|page not found|\b40[34]\b/i;
/** Letters and digits of a text, lower case, accents folded: what two writings of one name share. */
const bare = (text) => String(text ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
/**
 * Whether a brand card is the card of the brand named, when the address was taken from the
 * brand's name and not from the user: { ok, why } or { ok, use } with what to write into the
 * film. The page is the brand's when its address carries the name (adidas.com for "Adidas") and
 * the page says the name itself (its title, its site name, its headlines), and it is a page: not
 * a bot check, a login or a domain for sale. Anything else is somebody else's page, and its
 * colours and screen in the film would be worse than none.
 */
const brandOf = (card, name) => {
	const want = bare(name);
	if (want.length < 2) return { ok: false, why: "give the brand's name as the user wrote it" };
	if (!card || typeof card !== "object" || !card.url) return { ok: false, why: "this is not a brand card (the json of `screenshot_page` with `brand: true`)" };
	let host = "";
	try {
		host = new URL(card.url).hostname.replace(/^www\./, "");
	} catch {
		return { ok: false, why: "the card has no address" };
	}
	const said = [card.name, card.title, card.description, ...(card.headlines ?? [])].filter(Boolean).join(" ");
	if (WALLS.test([card.title, ...(card.headlines ?? []).slice(0, 3)].filter(Boolean).join(" "))) return { ok: false, why: "the page is a bot check, a login or an empty address, not the brand's page" };
	if (!bare(host.split(".").slice(0, -1).join("")).includes(want)) return { ok: false, why: `the address ${host} is not ${name}'s` };
	if (!bare(said).includes(want)) return { ok: false, why: `the page at ${host} does not say "${name}"` };
	const hex = (c) => (typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c) ? c.toLowerCase() : null);
	const colours = card.colors ?? {};
	// The accent, and one more colour of the brand's own: a button's fill, then a surface.
	const more = [...(colours.buttons ?? []).map((b) => b?.fill), ...(colours.surfaces ?? [])].map(hex).filter((c) => c && c !== hex(colours.accent) && !["#ffffff", "#000000"].includes(c));
	const picked = [hex(colours.accent), more[0]].filter(Boolean);
	const use = { brand: { name: String(name), url: host, ...(picked.length ? { colors: picked } : {}) }, ...(picked.length ? { palette: "brand" } : {}) };
	return { ok: true, use, picture: card.files?.screenshot ?? null, words: (card.headlines ?? []).filter((line) => line.length <= 80 && !/cookie|privacy|consent/i.test(line)).slice(0, 6) };
};

/**
 * A panel's change applied to a film: { film, said } or { error }. Only what a panel offers,
 * each value one of the kit's own: a change comes from a client, not from the agent, so
 * nothing in it is trusted, and a key or a value that is not here is refused.
 *   style    a look             palette  "look" | "brand"     colors  one or two #hex (the brand's)
 *   kit      a sound kit        sparks   true | false         aspect, pace
 * The words, the scenes and their order stay. A film with a length asked for (`seconds`) keeps
 * its tempo when the look changes, so it stays that long.
 */
const changed = (film, change) => {
	if (!change || typeof change !== "object" || Array.isArray(change) || !Object.keys(change).length) return { error: "the change must name what to set: style, metalVariant, palette, colors, kit, sparks, aspect or pace" };
	const next = JSON.parse(JSON.stringify(film));
	const said = [];
	const hex = (c) => typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c);
	for (const [key, value] of Object.entries(change)) {
		if (key === "style") {
			if (typeof value !== "string" || !looks[value]) return { error: `there is no look "${String(value).slice(0, 40)}"` };
			if (next.seconds !== undefined && next.music?.bpm === undefined) next.music = { ...next.music, bpm: compile(film).bpm };
			next.style = value;
			if (value !== 'metal') {
				delete next.metalVariant;
				for (const scene of next.scenes) if (!scene.look) delete scene.metalVariant;
			}
			said.push(`look ${looks[value].name ?? value}`);
		} else if (key === 'metalVariant') {
			if (!metalVariants.includes(value)) return { error: `metalVariant is one of ${metalVariants.join(', ')}` };
			next.metalVariant = value;
			said.push(`${value} metal`);
		} else if (key === "palette") {
			if (!["look", "brand"].includes(value)) return { error: 'palette is "look" or "brand"' };
			if (value === "look") {
				delete next.palette;
				delete next.brand.tokens;
			}
			else next.palette = "brand";
			said.push(value === "brand" ? "the brand's colours" : "the look's own colours");
		} else if (key === "colors") {
			if (!Array.isArray(value) || value.length < 1 || value.length > 2 || !value.every(hex)) return { error: "colors are one or two #hex colours" };
			next.brand = { ...next.brand, colors: value.map((c) => c.toLowerCase()) };
			if (next.brand.tokens) {
				next.brand.tokens = { ...next.brand.tokens, accent: next.brand.colors[0] };
				if (next.brand.colors[1]) next.brand.tokens.accent2 = next.brand.colors[1];
				else delete next.brand.tokens.accent2;
			}
		} else if (key === "kit") {
			if (typeof value !== "string" || !SOUNDS.kits[value]) return { error: `there is no sound kit "${String(value).slice(0, 40)}"` };
			next.music = { ...next.music, kit: value };
			said.push(`${value} sounds`);
		} else if (key === "sparks") {
			if (typeof value !== "boolean") return { error: "sparks is true or false" };
			next.sparks = value;
			said.push(value ? "with sparks" : "without sparks");
		} else if (key === "aspect") {
			if (typeof value !== "string" || !aspects[value]) return { error: `aspect is one of ${Object.keys(aspects).join(", ")}` };
			next.aspect = value;
			said.push(`${value} frame`);
		} else if (key === "pace") {
			if (typeof value !== "string" || !paces[value]) return { error: `pace is one of ${Object.keys(paces).join(", ")}` };
			next.pace = value;
			said.push(`${value} pace`);
		} else return { error: `a panel cannot change "${String(key).slice(0, 40)}"` };
	}
	const wrong = problems(next);
	if (wrong.length) return { error: wrong[0] };
	return { film: next, said: said.length ? said.join(", ") : "the brand's colours" };
};

module.exports = { BUNDLED_FONTS, problems, schema, notes, review, pictures, videos, planOf, wallExamples, summary, soundMark, fitted, book, paletteOf, brandOf, changed, emojiOf, layOf, TRACKS, OPENERS, SIGNATURE };

if (require.main === module) {
	// --silent: build the page with no soundtrack clip, for a film nothing mixes a soundtrack for.
	const silent = process.argv.includes("--silent");
	if (silent) process.argv = process.argv.filter((arg) => arg !== "--silent");
	const [command = "fit", file = path.join(SOURCE, "film.json")] = process.argv.slice(2);
	if (command === "palette") {
		const picture = path.resolve(process.argv[3] ?? "");
		if (!process.argv[3] || !fs.existsSync(picture)) {
			console.error("usage: node lib/film.cjs palette <picture>: the picture's path, as seen from where you run it");
			process.exit(2);
		}
		brought("sharp")(picture).resize(96, 96, { fit: "inside" }).removeAlpha().raw().toBuffer().then((pixels) => {
			const found = paletteOf(pixels);
			if (!found.colors.length) return console.log(JSON.stringify({ ...found, note: "The picture has no colour of its own: keep the look's colours (no \"palette\")." }));
			console.log(JSON.stringify({ ...found, use: { style: found.looks[0], palette: "brand", brand: { colors: found.colors } } }));
		}).catch((err) => {
			console.error(`could not read the picture: ${err.message}`);
			process.exit(1);
		});
		return;
	}
	if (command === "change") {
		let change = null;
		try {
			change = JSON.parse(process.env.HARNESS_CHANGE ?? "");
		} catch {}
		let film;
		try {
			film = read(file);
		} catch (err) {
			console.error(`film.json is not valid JSON: ${err.message}`);
			process.exit(1);
		}
		const made = changed(film, change);
		if (made.error) {
			console.error(made.error);
			process.exit(1);
		}
		fs.writeFileSync(file, `${JSON.stringify(made.film, null, 2)}\n`);
		// What the revision is called in the user's history (the worker's publish reads it).
		const note = path.resolve(path.dirname(path.resolve(file)), "..", "derived", "internal", "change.txt");
		fs.mkdirSync(path.dirname(note), { recursive: true });
		const text = `From the panel: ${made.said}`;
		fs.writeFileSync(note, `${text}\n`);
		console.log(text);
		return;
	}
	if (command === "brand") {
		const [name, json] = process.argv.slice(3);
		if (!name || !json || !fs.existsSync(path.resolve(json))) {
			console.error('usage: node lib/film.cjs brand "<the brand\'s name>" <brand.json>: the json path of the brand card, as seen from where you run it');
			process.exit(2);
		}
		let card = null;
		try {
			card = JSON.parse(fs.readFileSync(path.resolve(json), "utf8"));
		} catch {}
		const found = brandOf(card, name);
		console.log(JSON.stringify(found.ok ? { ...found, note: "This is the brand's own page: write `use` into the film, take words from `words` and from the card, and `picture` is the page's picture for a scene that shows the product (as seen from source/)." } : { ...found, note: "Not the brand's page. Go on with the user's words alone and the look's own colours: do not try another address, and put nothing of this page into the film." }));
		return;
	}
	if (command === "render") process.exit(require("./show.cjs").render(SOURCE, path.resolve(process.argv[3] ?? path.join(SOURCE, "film.mp4"))));
	let film;
	try {
		film = read(file);
	} catch (err) {
		console.error(`film.json is not valid JSON: ${err.message}`);
		process.exit(1);
	}
	if (command === "check") {
		const errors = problems(film);
		const result = { errors, notes: [], pictures: [], videos: [] };
		if (!errors.length) {
			// The plan fit builds: scenes that fill themselves in (a hand take, a wall's examples) are marked filled.
			const plan = wallExamples(compile(film));
			Object.assign(result, { emoji: Object.keys(emojiOf(film).emoji), notes: notes(film), pictures: pictures(film), videos: videos(film), sound: soundMark(film, plan), duration: Number(plan.duration.toFixed(3)), width: plan.width, height: plan.height, scenes: plan.scenes.length, nativeClips: nativeClips(plan), buildMark: buildMark(film,plan) });
		}
		process.stdout.write(JSON.stringify(result));
		process.exit(0);
	}
	let plan;
	try {
		plan = planOf(film);
	} catch (err) {
		console.error(err.message);
		process.exit(1);
	}
	if (command === "plan") {
		process.stdout.write(JSON.stringify(summary(film, plan)));
	} else if (command === "review") {
		process.stdout.write(JSON.stringify(review(film, plan), null, 2));
	} else if (command === "book") {
		process.stdout.write(JSON.stringify(book(film, plan), null, 2));
	} else if (command === "fit") {
		const page = path.join(SOURCE, "index.html");
		// A whole film is this folder's page. Refused before anything is written: a kit under another
		// name is not found by the page it writes, and a page made by other means would be lost.
		if (path.basename(__dirname) !== "lib") {
			console.error(`A whole film is built with the kit in a folder named lib beside film.json (the page loads it by that name); this one is ${path.basename(__dirname)}. For one scene in a film of your own: node ${path.basename(__dirname)}/scene.cjs.`);
			process.exit(1);
		}
		if (fs.existsSync(page) && !fs.readFileSync(page, "utf8").includes("data-pk-film-hash")) {
			console.error("index.html here is a page the kit did not write, and building a whole film would replace it. For one scene in that film: node lib/scene.cjs. For a whole film of the kit's scenes: a folder with no page of its own.");
			process.exit(1);
		}
		wallExamples(plan);
		buildProject(SOURCE, film, plan, { sound: !silent });
		const emoji = `${JSON.stringify(emojiOf(film))}\n`;
		const drawn = path.join(SOURCE, "assets", "emoji.json");
		fs.mkdirSync(path.dirname(drawn), { recursive: true });
		if (!fs.existsSync(drawn) || fs.readFileSync(drawn, "utf8") !== emoji) fs.writeFileSync(drawn, emoji);
		console.log(`${plan.scenes.length} scenes, ${plan.duration.toFixed(2)} s, ${plan.width}x${plan.height}, look ${plan.style}, track ${trackOf(film) ? `${trackOf(film).file} from ${trackOf(film).from} s` : film.music?.track ?? plan.look.track} at ${plan.bpm} bpm`);
		const lay = layOf(film);
		if (lay && (lay.changed.length || lay.on.length)) {
			// Said so that nobody wonders why a scene is not the length written, and nobody shares beats out by hand.
			const moved = lay.changed.map((c) => `scenes[${c.scene - 1}] (${c.type}) ${c.from} -> ${c.to} beats`).join(", ");
			const on = lay.on.map((o) => `scenes[${o.scene - 1}] (${o.type}) at ${o.at} s: ${o.why}`).join("; ");
			const what = [lay.voiced ? "each line of the voice-over heard alone" : null, lay.asked !== null ? `fitted to ${lay.asked} s` : null, lay.from !== null ? `laid on the track from ${lay.from} s` : null].filter(Boolean).join(" and ");
			console.log(`The kit set the scenes' lengths (${what}): ${moved || "every scene keeps the length written"}.${on ? ` Scenes begin where the track does something: ${on}.` : ""} Write the beats a scene needs and leave the sharing out to it; "music.lay": false keeps the lengths as written.`);
		}
		const lines = voiceLines(film, plan);
		if (lines.length) console.log(`The voice-over: ${lines.length} line${lines.length > 1 ? "s" : ""}, each said where its scene begins, the last heard to ${(lines.at(-1).at + lines.at(-1).seconds).toFixed(1)} s of ${plan.duration.toFixed(1)} s. Now run harness audio source/music.py: it lays every take and lets the music give way.`);
		console.log(`Review against the request (resolved recipe, not a visual inspection):\n${JSON.stringify(review(film, plan))}`);
		// Said because the render's own message names only a missing source, not what to do about it.
		if (!silent && !fs.existsSync(path.join(SOURCE, "assets", "music.m4a"))) console.log("The page plays assets/music.m4a and there is no such file yet: the kit's soundtrack script, music.py, writes it, and a render refuses a film without it. A film with no sound is built by `node lib/film.cjs fit --silent`.");
	} else if (command === "look") {
		// The film as a viewer meets it, for a writer who cannot watch it: frames on a sheet, and the page's check.
		const show = require("./show.cjs");
		const seen = show.frames(SOURCE, film);
		if (seen.error) {
			console.error(seen.error);
			process.exit(1);
		}
		// Said before the check is run: the sheet is what a writer came for, and the check may take long.
		console.log(`The film's frames, two of every scene (once it has come in, and before it leaves), in order on ${seen.sheets.length > 1 ? "these sheets" : "one sheet"}: ${seen.sheets.join(", ")}. Open ${seen.sheets.length > 1 ? "them" : "it"} as a picture.`);
		console.log(seen.scenes.join("\n"));
		const findings = show.checked(SOURCE, film, seen.clips);
		if (findings === null) console.log(`The page's check gave no answer in ${show.CHECK_LIMIT / 1000} s and was stopped: the sheet is all there is to go by, and the film can be rendered.`);
		else if (!findings.length) console.log("The page's check found nothing to change.");
		else console.log(`The page's check:\n${findings.map((f) => `${f.severity}: ${f.message}${f.hint ? `. To change: ${f.hint}` : ""}`).join("\n")}`);
	} else {
		console.error("usage: node lib/film.cjs fit [--silent] | look | render [out.mp4] | plan | check | review | book, or palette <picture>");
		process.exit(2);
	}
}
