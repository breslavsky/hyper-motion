#!/usr/bin/env node
// One scene of the kit as a native HyperFrames composition, for a film that is
// not Pure Kinetic's: a search field of liquid glass in a Simple Motion film,
// say. The kit travels as this folder; nothing else of the template is needed.
// Other templates get it from the shared catalogue (kinetic-scenes).
//
//   node <kit>/scene.cjs recipe.json     (or "-" to read the recipe from stdin)
//
// run in the project's source folder, where its index.html is. The recipe is
// a film of one scene, written as Pure Kinetic's guide writes scenes:
//
//   {"id": "glass-search", "aspect": "9:16", "style": "editorial", "material": "glass",
//    "brand": {"name": "Nook"}, "start": 4.5, "track": 3,
//    "scene": {"type": "glass-search", "beats": 6, "query": "Tuesday classes"}}
//
// `id` names the composition (letters, digits, hyphens), `start` is where it
// begins in the film in seconds, `track` its HyperFrames track; everything
// else but `scene` is a field of film.json (style, material, brand, bpm,
// pace, palette). It writes compositions/pk-<id>.html and the scene's emoji
// into assets/emoji.json, and prints what to put on the page: the two style
// sheets for <head>, the host element, how long the scene is, and its sound
// cues with their times in the film, for the film's own soundtrack. Nothing
// is printed for a recipe the kit refuses: its errors go to stderr.
//
//   node <kit>/scene.cjs --list           the scenes the kit can build by the stage of a film each is for, each with what it shows
//   node <kit>/scene.cjs --list search    one scene: its guide, its fields with their limits, the beats it takes, and
//                                          the scene as it is written in film.json or in a recipe
const fs = require('node:fs');
const path = require('node:path');
const {compile} = require('./compiler/plan.cjs');
const {problems, emojiOf, wallExamples} = require('./film.cjs');
const {playedScenes} = require('./compiler/plan.cjs');
const {strikeOf} = require('./compiler/strike.cjs');
const {nativeClips, sceneVariables, sceneDefinition, sceneHost} = require('./build.cjs');

function buildScene(recipe, out = process.cwd()) {
  if (!recipe || typeof recipe !== 'object' || Array.isArray(recipe)) throw new Error('the recipe must be a JSON object');
  const {id, scene, before, after, start = 0, track = 1, previewScale, ...film} = recipe;
  const errors = [];
  if (typeof id !== 'string' || !/^[a-z][a-z0-9-]{0,39}$/.test(id)) errors.push('"id" must be lowercase letters, digits and hyphens, starting with a letter');
  // For a page that is only looked at: a Glass scene drawn at a part of its size. A film that is rendered has none.
  if (previewScale !== undefined && !(previewScale >= .25 && previewScale <= 1)) errors.push('"previewScale" must be from 0.25 to 1');
  if (!scene || typeof scene !== 'object' || Array.isArray(scene)) errors.push('"scene" must be one scene: an object with its "type" and fields');
  if (!(Number.isFinite(start) && start >= 0)) errors.push('"start" must be a time in seconds, 0 or later');
  if (!(Number.isInteger(track) && track >= 0)) errors.push('"track" must be a whole number, 0 or more');
  if ('scenes' in film) errors.push('give one "scene": a recipe builds one scene');
  if (errors.length) return {errors};
  // Its neighbours in the film, for scenes that are played as one with the scene beside them.
  const [, joined] = before ? playedScenes([before, scene]) : [null, scene];
  film.scenes = [after ? playedScenes([joined, after])[0] : joined];
  const refused = problems(film);
  if (refused.length) return {errors: refused};
  // A scene that looks at a clip of the film (`background.clip`): the page must
  // have that <video>, on a track under the scene's.
  const under = scene.background?.clip;
  if (under) {
    const page = path.join(out, 'index.html');
    const html = fs.existsSync(page) ? fs.readFileSync(page, 'utf8') : '';
    const tag = (html.match(/<video\b[^>]*>/g) ?? []).find(text => new RegExp(`\\bid=["']${under}["']`).test(text));
    if (!tag) return {errors: [`background.clip: index.html has no <video id="${under}">; name the footage's own id`]};
    const below = Number(/\bdata-track-index=["'](\d+)["']/.exec(tag)?.[1]);
    if (Number.isFinite(below) && track <= below) return {errors: [`track: the footage "${under}" is on track ${below}; put the scene on a track above it`]};
  }

  const plan = wallExamples(compile(film)), ps = plan.scenes[0], clip = nativeClips(plan)[0];
  // The kit's runtime as the page sees it: this folder, from the project's source.
  const kit = path.relative(out, __dirname).split(path.sep).join('/') || '.';
  if (kit.startsWith('..')) return {errors: [`the kit (${__dirname}) must be inside the folder the page is in (${out})`]};
  const definitionId = `pk-${id}`, file = `${definitionId}.html`;
  const config = {id, plan, ps, clipStart: clip.start, clipDuration: clip.duration, options: previewScale === undefined ? {} : {previewScale}};
  const variables = sceneVariables(plan, ps);
  fs.mkdirSync(path.join(out, 'compositions'), {recursive: true});
  fs.writeFileSync(path.join(out, 'compositions', file),
    sceneDefinition({definitionId, duration: clip.duration, variables, config, runtime: `./${kit}/components/runtime.mjs`}));

  // The page draws emoji with the kit's own set, kept for the whole film in
  // one file: this scene's are added to what other scenes already put there.
  const drawn = path.join(out, 'assets', 'emoji.json'), mine = emojiOf(film);
  let kept = {};
  if (fs.existsSync(drawn)) {
    const before = JSON.parse(fs.readFileSync(drawn, 'utf8'));
    if (before && typeof before.emoji === 'object') kept = before.emoji;
  }
  const emoji = {size: mine.size, emoji: Object.fromEntries(Object.entries({...kept, ...mine.emoji}).sort())};
  fs.mkdirSync(path.dirname(drawn), {recursive: true});
  fs.writeFileSync(drawn, `${JSON.stringify(emoji)}\n`);

  const time = value => Number(value.toFixed(3));
  // What the scene leaves for the next clip of the film: a picture standing in a part of the frame.
  const handed = require('./components/metadata.cjs')[ps.scene.type]?.handoff?.(ps.scene, ps.ldur ?? ps.dur, plan.beat * (ps.speed ?? 1)) ?? null;
  const strikes = strikeOf(ps.scene, ps.ldur ?? ps.dur, plan.beat * (ps.speed ?? 1));
  return {
    file: `compositions/${file}`,
    duration: clip.duration,
    head: [`<link rel="stylesheet" href="${kit}/components/presentation.css">`, `<link rel="stylesheet" href="${kit}/fonts.css">`],
    mount: sceneHost({id, file, variables, config, start, duration: clip.duration, track, width: plan.width, height: plan.height}),
    sounds: (plan.audioEvents ?? []).map(({t, kind, strength}) => ({at: time(start + t), kind, ...(strength === undefined ? {} : {strength})})),
    ...(strikes ? {strike: {at: time(start + strikes.at / (ps.speed ?? 1)), ...(strikes.edge && {edge: strikes.edge})}} : {}),
    ...(handed ? {handoff: {...handed, at: time(start + handed.at / (ps.speed ?? 1)), ...(handed.played === undefined ? {} : {played: time(handed.played / (ps.speed ?? 1))})}} : {}),
  };
}

// What the kit can build, as somebody choosing a scene finds it: in the folder it stands in, by
// what the viewer sees (components/folders.json), or, for the scenes with a section of their own
// (Glass, 3D, Kinetic Text, rides), in that section. A scene written for this kit says its fields
// in a line of the guide and has a sample.
function listScenes(type) {
  const own = require('./components/metadata.cjs'), catalog = require('./components/catalog.json');
  const {folders} = require('./components/folders.json'), folderOf = {};
  const cards = require('./components/cards.json'), staged = require('./components/stages.json');
  for (const [folder, names] of Object.entries(folders)) for (const name of names) folderOf[name] = folder;
  if (type === undefined) {
    const sections = {};
    for (const [name, row] of Object.entries(catalog)) if (!folderOf[name]) (sections[row.family] ??= []).push(name);
    // What each scene shows and the shots it is for (components/cards.json): a scene is chosen here, by
    // what the film has to say, and `--list <type>` then says how it is written.
    const scenes = Object.fromEntries(Object.keys(catalog).map(name => [name, cards[name] ? `${cards[name].shows} For: ${cards[name].for.join('; ')}.` : null]));
    // The scenes by the part of a film each is for (components/stages.json), in the order a film goes:
    // a film is written by taking a scene for each stage it needs, top to bottom.
    const stages = staged.stages.map(stage => ({...stage,
      scenes: Object.keys(catalog).filter(name => staged.scenes[name]?.[0] === stage.id),
      also: Object.keys(catalog).filter(name => staged.scenes[name]?.indexOf(stage.id) > 0)}));
    return {film: 'A film goes through these stages in order: one scene of the start (hook, intro or open), then the main theme (what, how, numbers, trust, price: the ones the brief asks for), a bumper between parts where the film changes subject, and the end (recap if there is room, then cta). Take one scene for each stage the film needs from "stages" ("scenes" are made for the stage, "also" serve it too), read what each shows in "scenes", then ask --list <type> for the ones chosen.',
      stages, folders, sections, described: Object.keys(own).filter(name => own[name].guide && own[name].sample), scenes};
  }
  if (!Object.hasOwn(catalog, type)) return {errors: [`there is no scene "${type}": --list names them`]};
  const definition = Object.hasOwn(own, type) ? own[type] : null;
  const {family, ...row} = catalog[type];
  // A scene the kit took over says its guide, its fields and its sample itself; an older one has its
  // line in GUIDE.md, its fields in the compiler's table and its sample in components/samples.json.
  const written = fs.existsSync(path.join(__dirname, 'GUIDE.md')) ? fs.readFileSync(path.join(__dirname, 'GUIDE.md'), 'utf8') : '';
  const guide = definition?.guide ?? written.split('\n').find(line => line.startsWith(`- ${type} {`))?.slice(2) ?? null;
  const scene = definition?.sample ?? require('./components/samples.json')[type] ?? null;
  const frame = {aspect: '9:16', style: 'editorial', brand: {name: 'Brand'}};
  // The lengths the kit takes for it as it is written here, in beats.
  const fits = scene ? Array.from({length: 48}, (_, n) => n + 1).filter(beats => { try { return problems({...frame, scenes: [{...scene, beats}]}).length === 0; } catch { return false; } }) : [];
  const measured = require('./limits.json').limits[type];
  return {type, ...(folderOf[type] ? {folder: folderOf[type]} : {section: family}), ...row,
    ...(cards[type] ? {shows: cards[type].shows, for: cards[type].for} : {}), stages: staged.scenes[type] ?? [], guide,
    fields: definition?.fields ?? require('./compiler/fields.cjs')[type] ?? null,
    ...(measured ? {limits: measured} : {}),
    ...(fits.length ? {beats: {min: fits[0], max: fits.at(-1)}} : {}),
    // As it goes into the "scenes" of film.json, and as a recipe for one scene in a film of your own.
    scene,
    recipe: scene ? {id: type, ...frame, start: 0, track: 1, scene} : null};
}

module.exports = {buildScene, listScenes};

if (require.main === module) {
  const file = process.argv[2];
  if (file === '--list') {
    const listed = listScenes(process.argv[3]);
    if (listed.errors) { process.stderr.write(listed.errors.map(line => `${line}\n`).join('')); process.exit(1); }
    process.stdout.write(`${JSON.stringify(listed, null, 2)}\n`);
    process.exit(0);
  }
  if (!file) { process.stderr.write('usage: node scene.cjs <recipe.json | -> | --list [scene]\n'); process.exit(2); }
  let recipe;
  try { recipe = JSON.parse(fs.readFileSync(file === '-' ? 0 : file, 'utf8')); }
  catch (error) { process.stderr.write(`${file}: ${error.message}\n`); process.exit(2); }
  let result;
  try { result = buildScene(recipe); }
  catch (error) { process.stderr.write(`${error.message}\n`); process.exit(1); }
  if (result.errors) { process.stderr.write(result.errors.map(line => `${line}\n`).join('')); process.exit(1); }
  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
}
