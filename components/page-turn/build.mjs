#!/usr/bin/env node
// Page Turn as a native HyperFrames composition, built from a short recipe:
// the pictures of a film's pages, turned one after another.
//
//   node <kit>/build.mjs recipe.json     (or "-" to read the recipe from stdin)
//
// run in the project's source folder, where its index.html is. It writes
// compositions/pt-<id>.html and prints what to put on the page: the host
// element, how long the scene is, when each page turns and the moments a
// soundtrack can mark. Nothing is written for a recipe it refuses: the errors
// go to stderr. USAGE.md says what a recipe holds, and how a page of its own
// uses turn.mjs without this builder.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {plan, cuesOf, DEFAULTS} from './turn.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const IMAGE = /\.(jpe?g|png|webp|avif|gif)$/i;
const PAGES = [2, 60];
const json = value => JSON.stringify(value).replaceAll('<', '\\u003c');
const time = value => Number(value.toFixed(3));

function inside(out, relative) {
  if (path.isAbsolute(relative) || relative.split(/[\\/]/).includes('..')) return false;
  return fs.existsSync(path.join(out, relative)) && fs.statSync(path.join(out, relative)).isFile();
}

export function buildTurn(recipe, out = process.cwd()) {
  if (!recipe || typeof recipe !== 'object' || Array.isArray(recipe)) return {errors: ['the recipe must be a JSON object']};
  const errors = [];
  const keys = ['id', 'width', 'height', 'duration', 'start', 'track', 'pages', 'turns', 'hold', 'seconds', 'softness',
    'spine', 'corner', 'paper', 'material', 'relief', 'thickness', 'shadow', 'gloss', 'through'];
  for (const key of Object.keys(recipe)) if (!keys.includes(key)) errors.push(`the recipe has no field "${key}" (it has: ${keys.join(', ')})`);
  const {id} = recipe;
  if (typeof id !== 'string' || !/^[a-z][a-z0-9-]{0,39}$/.test(id)) errors.push('"id" must be lowercase letters, digits and hyphens, starting with a letter');
  const number = (value, fallback, low, high, name) => {
    if (value === undefined) return fallback;
    if (typeof value !== 'number' || !Number.isFinite(value) || value < low || value > high) { errors.push(`"${name}" must be a number from ${low} to ${high}`); return fallback; }
    return value;
  };
  const start = number(recipe.start, 0, 0, 36000, 'start'), track = number(recipe.track, 1, 0, 99, 'track');
  const hold = number(recipe.hold, 2, 0, 600, 'hold'), seconds = number(recipe.seconds, DEFAULTS.seconds, .4, 12, 'seconds');
  const pages = recipe.pages;
  if (!Array.isArray(pages) || pages.length < PAGES[0] || pages.length > PAGES[1]) errors.push(`"pages" is a list of ${PAGES[0]} to ${PAGES[1]} pictures, as paths from this folder`);
  else pages.forEach((page, index) => {
    if (typeof page !== 'string' || !IMAGE.test(page)) errors.push(`page ${index + 1} must be a picture (jpg, png, webp, avif, gif): a video's page is a page of the film's own with turn.mjs (USAGE.md)`);
    else if (!inside(out, page)) errors.push(`page ${index + 1}: there is no file ${page} in this folder (paths start at the folder of index.html)`);
  });
  if (errors.length) return {errors};
  // Each page rests `hold` seconds, then turns; the last one rests and stays.
  let turns = recipe.turns;
  if (turns === undefined) turns = pages.slice(1).map((_, index) => ({at: time(hold + index * (hold + seconds))}));
  else if (!Array.isArray(turns) || turns.length !== pages.length - 1) return {errors: [`"turns" needs one turn for every page but the last: ${pages.length - 1} for ${pages.length} pages`]};
  const options = {width: recipe.width, height: recipe.height, seconds, turns,
    ...Object.fromEntries(['softness', 'spine', 'corner', 'paper', 'material', 'relief', 'thickness', 'shadow', 'gloss', 'through'].filter(key => recipe[key] !== undefined).map(key => [key, recipe[key]]))};
  const first = plan(options);
  if (first.errors) return {errors: first.errors};
  const last = first.spec.turns[first.spec.turns.length - 1].end;
  const planned = plan({...options, duration: recipe.duration ?? time(last + hold)});
  if (planned.errors) return {errors: planned.errors};
  const {spec} = planned, {width, height, duration} = spec;
  const kit = path.relative(out, HERE).split(path.sep).join('/') || '.';
  if (kit.startsWith('..')) return {errors: [`the kit (${HERE}) must be inside the folder the page is in (${out})`]};

  const definitionId = `pt-${id}`, file = `compositions/${definitionId}.html`;
  const html = `<!doctype html><html data-composition-id="${definitionId}" data-composition-duration="${duration}"><body><template>
<div id="${definitionId}-root" data-composition-id="${definitionId}" data-duration="${duration}" style="position:absolute;inset:0;overflow:hidden;background:${spec.paper}">
<div id="${definitionId}-pages" class="clip" data-start="0" data-duration="${duration}" data-track-index="0" data-page-turn style="position:absolute;inset:0"></div>
<script>(function(){const root=document.getElementById(${json(`${definitionId}-root`)});const options=${json(options)};const pages=${json(pages)};
const picture=src=>new Promise((done,fail)=>{const image=new Image();image.onload=()=>done(image);image.onerror=()=>fail(new Error('Page Turn could not load '+src));image.src=src;});
const setup=Promise.all([import(${json(`./${kit}/turn.mjs`)}),...pages.map(picture)]).then(([{mountTurn},...images])=>{
// A picture fills its page around its middle.
const cover=image=>(context,w,h)=>{const scale=Math.max(w/image.naturalWidth,h/image.naturalHeight);context.drawImage(image,(w-image.naturalWidth*scale)/2,(h-image.naturalHeight*scale)/2,image.naturalWidth*scale,image.naturalHeight*scale);};
const turn=mountTurn(root.querySelector('[data-page-turn]'),{...options,duration:${duration},under:cover(images[0]),turns:options.turns.map((each,index)=>({...each,front:cover(images[index]),under:cover(images[index+1])}))});
const timeline=turn.attach(window.gsap.timeline({paused:true}));
root.pageTurn=turn;window.__timelines=window.__timelines||{};window.__timelines[${json(definitionId)}]=timeline;return turn.ready;});
window.__hf=window.__hf||{};window.__hf.buildReady=window.__hf.buildReady||{};window.__hf.buildReady[${json(`page-turn:${definitionId}`)}]=setup;
setup.catch(error=>{console.error('Page Turn failed:',error);});})();</script>
</div></template></body></html>
`;
  fs.mkdirSync(path.join(out, 'compositions'), {recursive: true});
  fs.writeFileSync(path.join(out, file), html);
  const at = value => time(start + value);
  return {
    file, duration,
    mount: `<div id="${id}" class="clip" data-composition-id="${id}" data-composition-src="${file}" data-start="${start}" data-duration="${duration}" data-track-index="${track}" data-track-kind="graphics" data-width="${width}" data-height="${height}" style="position:absolute;inset:0;z-index:${track}"></div>`,
    turns: spec.turns.map((turn, index) => ({turn: index + 1, from: pages[index], to: pages[index + 1], begins: at(turn.at), ends: at(turn.end)})),
    cues: cuesOf(spec).map(cue => ({...cue, at: at(cue.at)})),
  };
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const file = process.argv[2];
  if (!file) { process.stderr.write('usage: node build.mjs <recipe.json | ->\n'); process.exit(2); }
  let recipe;
  try { recipe = JSON.parse(fs.readFileSync(file === '-' ? 0 : file, 'utf8')); }
  catch (error) { process.stderr.write(`${file}: ${error.message}\n`); process.exit(2); }
  const result = buildTurn(recipe);
  if (result.errors) { process.stderr.write(result.errors.map(line => `${line}\n`).join('')); process.exit(1); }
  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
}
