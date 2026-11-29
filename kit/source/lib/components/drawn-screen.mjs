// A screen of a device drawn by a module of the film's own: the file exports
// draw(ctx, {t, len, w, h, beat, font, colours, brand, app}), one frame of the
// screen at its moment, and the scene calls it for every frame it shows. `t`
// is in seconds from the screen's waking, so it waits dark for nothing. The
// context is reset before every call: a frame is drawn whole and depends on
// `t` alone. Chance and clocks are refused while it draws: a render's workers
// take frames in no order, and the same moment must be the same picture.
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyzАБВГДЕЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯабвгдежзийклмнопрстуфхцчшщъыьэюя0123456789.,:;!?%$€£+-';

function still(path, draw) {
  const random = Math.random, now = Date.now, tick = performance.now;
  const refuse = name => () => { throw new Error(`${path}: ${name} is refused, a frame depends on t alone`); };
  Math.random = refuse('Math.random()'); Date.now = refuse('Date.now()'); performance.now = refuse('performance.now()');
  try { draw(); } finally { Math.random = random; Date.now = now; performance.now = tick; }
}

export async function loadDrawnScreen({K, options, stage}, {path, width, height, len, beat, colours, font, brand, app}) {
  const doc = stage.ownerDocument;
  const url = new URL(options.assetUrls?.[path] ?? path, doc.baseURI).href;
  let module;
  try { module = await import(url); } catch (cause) { throw new Error(`${path}: the module of the screen did not load: ${cause?.message ?? cause}`, {cause}); }
  if (typeof module.draw !== 'function') throw new Error(`${path}: export function draw(ctx, {t, len, w, h, ...}) is missing`);
  if (font) await Promise.all([400, 700].map(weight => doc.fonts.load(`${weight} 40px ${font}`, LETTERS)));
  const element = doc.createElement('canvas');
  element.width = width; element.height = height;
  const ctx = element.getContext('2d', {alpha: false});
  let drawn = null;
  const at = time => {
    const t = Math.min(len, Math.max(0, time));
    if (t === drawn) return false;
    ctx.reset();
    still(path, () => module.draw(ctx, {t, len, w: width, h: height, beat, font, colours, brand, app}));
    drawn = t;
    return true;
  };
  // A module that fails says so when the film is built, not in the middle of a render.
  at(len); at(len / 2); at(0);
  return {element, at};
}
