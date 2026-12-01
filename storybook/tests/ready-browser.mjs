// Whether every page of the Storybook is whole when it says it is ready, on a network that is slow with files.
//
//   STORYBOOK_URL=http://127.0.0.1:6006 node tests/ready-browser.mjs [--all] [--only=lens-wall,ipad3d] [--delay=1500]
//
// Every file but code comes late. The moment the page says it is ready, pictures of it are taken; then it is left until
// nothing more is loaded and the same moments are taken again. A page whose pictures differ, or that still asks for a
// picture, a model or a font after it said so, plays before it is there. The first story of every page, with --all every one.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import puppeteer from 'puppeteer-core';

const HERE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sharp = createRequire(path.join(fs.realpathSync(path.join(HERE, 'node_modules/hyperframes')), 'package.json'))('sharp');
const BASE = (process.env.STORYBOOK_URL ?? 'http://127.0.0.1:6006').replace(/\/?$/, '/');
const option = (name, fallback) => process.argv.find(arg => arg.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
const ONLY = option('only', '').split(',').filter(Boolean), DELAY = Number(option('delay', 1500)), KEEP = option('keep', null);
const FILE = /\.(mp4|webm|webp|png|jpe?g|avif|svg|glb|gltf|hdr|bin|woff2?|json|mp3|m4a)(\?|$)/i, LATE = /\.(webp|png|jpe?g|avif|svg|glb|gltf|hdr|bin|woff2?|json)(\?|$)/i;
const MOMENTS = [0.05, 0.3, 0.6, 0.9], CHANNEL = 96, SHARE = 0.002;
const executablePath = process.env.CHROME_BIN ?? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(file => fs.existsSync(file));
const index = await (await fetch(new URL('index.json', BASE))).json();
const seen = new Set();
const stories = Object.values(index.entries).filter(entry => entry.type === 'story' && !entry.title.startsWith('Hyper Motion'))
  .filter(entry => process.argv.includes('--all') || ['Camera', 'Finish', 'Music', '3D/page-turn'].includes(entry.title) || (!seen.has(entry.title) && seen.add(entry.title)))
  .filter(entry => !ONLY.length || ONLY.some(name => entry.title.endsWith(name) || entry.id === name));
const pause = ms => new Promise(done => setTimeout(done, ms));
async function differs(a, b) {
  if (a.equals(b)) return 0;
  const [x, y] = await Promise.all([a, b].map(png => sharp(png).removeAlpha().resize(320, 320, {fit: 'fill', kernel: 'cubic'}).raw().toBuffer()));
  let n = 0;
  for (let i = 0; i < x.length; i += 3) if ([0, 1, 2].some(c => Math.abs(x[i + c] - y[i + c]) > CHANNEL)) n++;
  return n / (x.length / 3);
}
const browser = await puppeteer.launch({executablePath, headless: true, args: ['--mute-audio', '--enable-webgl', '--ignore-gpu-blocklist']});
const faults = [];
for (const story of stories) {
  const page = await browser.newPage(), open = new Map(), after = new Set(), errors = [];
  let told = false;
  await page.setViewport({width: 1200, height: 900});
  await page.setCacheEnabled(false);
  await page.setRequestInterception(true);
  page.on('request', request => {
    const url = request.url();
    if (!/^https?:/.test(url) || !FILE.test(url) || /\/(index\.json|favicon\.svg)/.test(url)) { request.continue(); return; }
    open.set(request, url);
    if (told && LATE.test(url)) after.add(`asked for after it: ${url.slice(-60)}`);
    setTimeout(() => request.continue().catch(() => {}), DELAY);
  });
  for (const event of ['requestfinished', 'requestfailed']) page.on(event, request => open.delete(request));
  page.on('pageerror', error => errors.push(String(error?.message ?? error).slice(0, 140)));
  const row = {id: story.id};
  try {
    await page.goto(`${BASE}iframe.html?viewMode=story&id=${story.id}`, {waitUntil: 'domcontentloaded'});
    const begun = performance.now();
    await page.waitForFunction(() => [...document.querySelectorAll('[data-state]')].some(node => ['ready', 'error'].includes(node.dataset.state)), {timeout: 120000, polling: 20});
    told = true;
    for (const url of open.values()) if (LATE.test(url)) after.add(`on its way: ${url.slice(-60)}`);
    row.seconds = Number(((performance.now() - begun) / 1000).toFixed(1));
    const failed = await page.evaluate(() => [...document.querySelectorAll('[data-state="error"]')].map(node => node.innerText.slice(0, 160))[0]);
    if (failed) throw new Error(failed);
    const player = await page.$('hyperframes-player');
    const shots = async () => {
      const list = [];
      for (const at of MOMENTS) {
        await page.evaluate(async share => {
          const p = document.querySelector('hyperframes-player'), win = p.iframeElement.contentWindow;
          p.pause(); p.removeAttribute('controls'); p.seek(p.duration * share);
          await new Promise(done => setTimeout(done, 150));
          await Promise.all(Object.values(win.__pkScenes ?? {}).map(scene => scene.frameReady?.()));
          await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
        }, at);
        list.push(Buffer.from(await player.screenshot({type: 'png'})));
      }
      return list;
    };
    await pause(400); // The veil of drawable.mjs is gone.
    const first = await shots();
    for (let quiet = 0, n = 0; quiet < 12 && n < 200; n++) { await pause(100); quiet = [...open.values()].some(url => !/\.(mp3|m4a|mp4|webm)/.test(url)) ? 0 : quiet + 1; }
    await pause(1200);
    // Footage that plays shows another frame each time: what differs between two pictures of the whole page is no fault.
    const whole = await shots(), again = await shots();
    row.differ = [];
    for (let n = 0; n < MOMENTS.length; n++) {
      const share = await differs(first[n], whole[n]);
      if (share > SHARE && share > 2 * await differs(whole[n], again[n])) { row.differ.push(`${(share * 100).toFixed(1)}% at ${MOMENTS[n]}`); if (KEEP) for (const [name, list] of [['a', first], ['b', whole]]) { fs.mkdirSync(KEEP, {recursive: true}); fs.writeFileSync(path.join(KEEP, `${story.id}-${MOMENTS[n]}-${name}.png`), list[n]); } }
    }
  } catch (error) { row.error = String(error.message).split('\n')[0].slice(0, 200); }
  row.late = [...after];
  row.errors = errors;
  const fault = row.error || row.differ?.length || row.late.length;
  if (fault) faults.push(row);
  console.log(`${fault ? 'FAULT' : 'ok'} ${story.id} ${row.seconds ?? '-'} s${fault ? ` ${JSON.stringify({error: row.error, differ: row.differ, late: row.late, errors: row.errors})}` : ''}`);
  await page.close();
}
await browser.close();
console.log(`${stories.length} pages, ${faults.length} not whole when they say they are ready`);
process.exit(faults.length ? 1 : 0);
