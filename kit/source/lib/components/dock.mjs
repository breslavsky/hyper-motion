// What a dock of apps is made of, for the scene that launches one
// (scenes/dock-launch.mjs) and for a device whose screen shows it before
// (scenes/ipad3d.mjs, `dock`): the same measures and the same paint, so the
// picture goes over from the screen to the scene with nothing to be seen.
import {DOCK_ICONS, dockIcon} from './dock-icons.mjs';

// Shares of an icon's side: the room between two, the bar's room round them, how much one grows under the pointer.
export const GAP = 0.24, PAD = 0.3, RISE = 0.62;

// At rest the dock takes most of the frame's width. `floor`: where its icons stand, down from the frame's
// middle, by the dock's place; `low`: how far its own middle is from the foot it stands at.
export function dockMeasures(W, H, n, place = 'middle') {
  const base = Math.min((W * 0.9) / (n + (n - 1) * GAP + 2 * PAD + RISE * 2.1), H * 0.17);
  const low = base * (0.5 + PAD * 0.72 + 0.3);
  return {base, gap: base * GAP, pad: base * PAD, floor: base * 0.5 + (place === 'bottom' ? H / 2 - low : 0), low};
}

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const mix = (hex, other, share) => `rgb(${rgb(hex).map((c, i) => Math.round(c + (rgb(other)[i] - c) * share)).join(',')})`;
// Dark glass with a little of the icon's own light in it, from its lit corner to its dark one.
export const tileGlass = deep => [mix('#454246', deep, 0.26), mix('#232225', deep, 0.14), '#131315'];
export const BAR = ['rgba(64,62,66,.62)', 'rgba(34,33,36,.72)'];

// The two colours of a picture: its strongest one, lighter and deeper. White and grey when it has none.
export function coloursOf(image) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 32;
  const g = canvas.getContext('2d', {willReadFrequently: true});
  g.drawImage(image, 0, 0, 32, 32);
  const {data} = g.getImageData(0, 0, 32, 32);
  let sum = [0, 0, 0], weight = 0;
  for (let i = 0; i < data.length; i += 4) {
    const [r, v, b, a] = data.subarray(i, i + 4), most = Math.max(r, v, b), w = most ? ((most - Math.min(r, v, b)) / most) ** 2 * most * a : 0;
    sum = [sum[0] + r * w, sum[1] + v * w, sum[2] + b * w];
    weight += w;
  }
  if (weight < 32 * 32 * 255) return ['#ffffff', '#9aa0ac'];
  const deep = sum.map(c => c / weight), hex = colour => `#${colour.map(c => Math.round(c).toString(16).padStart(2, '0')).join('')}`;
  return [hex(deep.map(c => c + (255 - c) * 0.55)), hex(deep)];
}

const f = value => value.toFixed(3);
const ring = (x, y, w, h, r, thick, light) => `<rect x="${f(x + thick / 2)}" y="${f(y + thick / 2)}" width="${f(w - thick)}" height="${f(h - thick)}" rx="${f(r - thick / 2)}" fill="none" stroke="#fff" stroke-opacity="${light}" stroke-width="${f(thick)}"/>`;
// Light along the upper inner edge: what is left of the shape when it is moved down.
const edge = (id, x, y, w, h, r, down, blur, light) => `<clipPath id="${id}"><rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="${f(r)}"/></clipPath><filter id="${id}-f" filterUnits="userSpaceOnUse" x="${f(x - w)}" y="${f(y - h)}" width="${f(w * 3)}" height="${f(h * 3)}"><feGaussianBlur stdDeviation="${f(blur / 2)}"/></filter>
<g clip-path="url(#${id})"><path${blur ? ` filter="url(#${id}-f)"` : ''} fill="#fff" fill-opacity="${light}" fill-rule="evenodd" d="M${f(x - w)} ${f(y - h)}h${f(w * 3)}v${f(h * 3)}h${f(-w * 3)}zM${f(x + r)} ${f(y + down)}h${f(w - 2 * r)}a${f(r)} ${f(r)} 0 0 1 ${f(r)} ${f(r)}v${f(h - 2 * r)}a${f(r)} ${f(r)} 0 0 1 ${f(-r)} ${f(r)}h${f(-(w - 2 * r))}a${f(r)} ${f(r)} 0 0 1 ${f(-r)} ${f(-r)}v${f(-(h - 2 * r))}a${f(r)} ${f(r)} 0 0 1 ${f(r)} ${f(-r)}z"/></g>`;

// One icon of the dock on its glass tile, its top left corner at x, y and `base` on a side: the
// marks of an SVG that holds a filter `drop`. `id` makes its own ids unique in that SVG; `own` as
// for dockPicture.
function tile({x, y, base, name, id, own = null, shadow = 'drop'}) {
  const radius = base * 0.27, deep = own ? own.colours[1] : DOCK_ICONS[name].colours[1], glass = tileGlass(deep);
  // A CSS gradient of 160 degrees: along (sin, -cos), as long as the box is on it.
  const a = 160 * Math.PI / 180, dx = Math.sin(a), dy = -Math.cos(a), half = base * (Math.abs(dx) + Math.abs(dy)) / 2, cx = x + base / 2, cy = y + base / 2;
  const room = own ? (own.tile === 'full' ? 0 : 0.17) : 0.095, at = base * room, side = base * (1 - 2 * room);
  const art = own
    ? `<image href="${own.href}" x="${f(x + at)}" y="${f(y + at)}" width="${f(side)}" height="${f(side)}" preserveAspectRatio="xMidYMid ${own.tile === 'full' ? 'slice' : 'meet'}"/>`
    : dockIcon(name, `d${id}`).replace('<svg ', `<svg x="${f(x + at)}" y="${f(y + at)}" `).replace('width="100%" height="100%"', `width="${f(side)}" height="${f(side)}"`);
  return `<linearGradient id="g${id}" gradientUnits="userSpaceOnUse" x1="${f(cx - dx * half)}" y1="${f(cy - dy * half)}" x2="${f(cx + dx * half)}" y2="${f(cy + dy * half)}"><stop offset="0" stop-color="${glass[0]}"/><stop offset=".46" stop-color="${glass[1]}"/><stop offset="1" stop-color="${glass[2]}"/></linearGradient>
<rect x="${f(x)}" y="${f(y + base * 0.05)}" width="${f(base)}" height="${f(base)}" rx="${f(radius)}" fill="#000" fill-opacity=".45" filter="url(#${shadow})"/>
<rect x="${f(x)}" y="${f(y)}" width="${f(base)}" height="${f(base)}" rx="${f(radius)}" fill="url(#g${id})"/>
<clipPath id="c${id}"><rect x="${f(x)}" y="${f(y)}" width="${f(base)}" height="${f(base)}" rx="${f(radius)}"/></clipPath><g clip-path="url(#c${id})">${art}</g>
${edge(`e${id}`, x, y, base, base, radius, base * 0.022, base * 0.03, 0.14)}
${ring(x, y, base, base, radius, Math.max(1, base * 0.011), 0.16)}`;
}
const drop = (base, id = 'drop') => `<filter id="${id}" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="${f(base * 0.08)}"/></filter>`;

/**
 * One icon of the dock alone, as the dock paints it: an SVG of `base` x `base`, its shadow let
 * out of the box. For a scene that moves one icon by itself over a picture of the dock that has
 * left its place empty (dockPicture's `hide`). `id`: unique in the page.
 */
export const dockTile = ({name, base, id, own = null}) => `<svg xmlns="http://www.w3.org/2000/svg" width="${f(base)}" height="${f(base)}" viewBox="0 0 ${f(base)} ${f(base)}" style="overflow:visible;display:block">
<defs>${drop(base, `${id}drop`)}</defs>${tile({x: 0, y: 0, base, name, id, own, shadow: `${id}drop`})}</svg>`;

// The dock at rest as a picture of `width` x `height` with the film's frame, W x H, in its middle: one
// SVG. `own`: the launched app's own icon, {href, tile}, in place of the set's. `hide`: the place of an
// icon left empty, for a scene that moves that icon by itself (dockTile).
export function dockPicture({W, H, width, height, apps, open, ground = '#000000', own = null, hide = -1}) {
  const n = apps.length, {base, gap, pad, floor} = dockMeasures(W, H, n);
  const wide = base * n + gap * (n - 1), barWide = wide + 2 * pad, barTall = base + 2 * pad * 0.72, top = floor - base - pad * 0.72;
  const y = floor - base;
  const tiles = apps.map((name, i) => i === hide ? '' : tile({x: -wide / 2 + i * (base + gap), y, base, name, id: i, own: i === open && own ? own : null}));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${f(-width / 2)} ${f(-height / 2)} ${width} ${height}">
<defs>${drop(base)}
<linearGradient id="bar" gradientUnits="userSpaceOnUse" x1="0" y1="${f(top)}" x2="0" y2="${f(top + barTall)}"><stop offset="0" stop-color="${BAR[0]}"/><stop offset="1" stop-color="${BAR[1]}"/></linearGradient></defs>
<rect x="${-width / 2}" y="${f(-height / 2)}" width="${width}" height="${height}" fill="${ground}"/>
<rect x="${f(-barWide / 2)}" y="${f(top)}" width="${f(barWide)}" height="${f(barTall)}" rx="${f(base * 0.3)}" fill="url(#bar)"/>
${edge('eb', -barWide / 2, top, barWide, barTall, base * 0.3, base * 0.012, 0, 0.2)}
${ring(-barWide / 2, top, barWide, barTall, base * 0.3, base * 0.01, 0.1)}
${tiles.filter(Boolean).join('\n')}</svg>`;
}

// The same, painted: a canvas, for a texture. `image`: the launched app's own icon as the page has it.
export async function dockCanvas({image = null, tile = 'glass', ...given}) {
  let own = null;
  if (image) {
    const picture = new Image();
    picture.src = image.src;
    const blob = await (await fetch(image.src)).blob();
    const href = await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = () => reject(reader.error); reader.readAsDataURL(blob); });
    await picture.decode();
    own = {href, tile, colours: coloursOf(picture)};
  }
  const drawn = new Image();
  drawn.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(dockPicture({...given, own}))}`;
  await drawn.decode();
  const canvas = document.createElement('canvas');
  canvas.width = given.width; canvas.height = given.height;
  canvas.getContext('2d').drawImage(drawn, 0, 0);
  return canvas;
}
