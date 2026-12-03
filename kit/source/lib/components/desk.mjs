// A computer's desktop at rest, for the scene that opens a file on it
// (scenes/doc-open.mjs) and for a laptop whose screen shows it before
// (scenes/laptop3d.mjs, `desk`): the same measures and the same paint, so the
// picture goes over from the screen to the scene with nothing to be seen.
// A wallpaper in the film's colours, a bar along the top, a column of files
// and a small dock. It names no system and shows no mark of one.
//
// The shapes are one SVG (`deskPicture`); the words (the files' names, the
// clock) are a list (`labels` of `deskLayout`) that a scene writes as elements
// and `deskCanvas` paints, both in the film's own font.
import {dockPicture, GAP, PAD, RISE} from './dock.mjs';

export const DESK_APPS = ['folder', 'mail', 'calendar', 'photo', 'music', 'chart', 'terminal'];
export const DESK_BESIDE = [{name: 'Projects', kind: 'folder'}, {name: 'Cover.png', kind: 'image'}, {name: 'Archive', kind: 'folder'}];
export const DESK_KINDS = ['folder', 'image', 'doc'];
// The base under the film's colours: a desktop is its own place, whatever the film's ground.
const BASE = '#0d0d16';

/** The film's own colours for the wallpaper: its accent and its look's. */
export const deskColours = ({accent, palette}) => [...new Set([accent, ...Object.values(palette ?? {})].filter(value => typeof value === 'string' && value))];
/** The screen a desktop lies on when a laptop's screen was gone into: 16:10, the frame inside it. */
export const deskScreen = (W, H, aspect = 16 / 10) => { const width = Math.max(W, H * aspect); return {width, height: width / aspect}; };

/**
 * Where everything of the desktop stands. `screen` is the computer's screen in the frame's
 * pixels (the frame itself unless a laptop's screen, wider or taller than the frame, was
 * gone into): the bar and the dock stand by the screen, the files by the frame, so they
 * are seen whatever the screen's shape. `file` is the one that is opened, the second of
 * the column. Returns the bar, the dock, the files (`{x, y, size, kind, name, own}`, the
 * square of each icon) and the words (`labels`: `{x, y, text, size, weight, align}`,
 * `y` the middle of the line).
 */
export function deskLayout({W, H, screen = {x: 0, y: 0, w: W, h: H}, file, beside = DESK_BESIDE, clock = '9:41'}) {
  const u = Math.min(W, H) / 1080, bar = {x: screen.x, y: screen.y, w: screen.w, h: 38 * u};
  const size = 92 * u, cell = 152 * u, column = W - 44 * u - cell / 2, top = Math.max(bar.y + bar.h, 0) + 40 * u;
  const others = beside.slice(0, 3), order = [others[0], {name: file, kind: 'doc', own: true}, ...others.slice(1)].filter(Boolean);
  const files = order.map((item, i) => ({...item, own: Boolean(item.own), x: column - size / 2, y: top + i * cell, size}));
  const base = 60 * u, tall = base + 2 * base * PAD * 0.72;
  // The dock stands at the foot of the screen, and never under the frame's own foot: gone into, a laptop's screen is taller than the frame.
  const dock = {base, x: screen.x + screen.w / 2, y: Math.min(screen.y + screen.h, H) - 16 * u - tall / 2, h: tall};
  const labels = [
    ...files.map(item => ({x: item.x + size / 2, y: item.y + size + 20 * u, text: item.name, size: 16 * u, weight: 600, align: 'center', file: item.own})),
    {x: bar.x + bar.w - 34 * u, y: bar.y + bar.h / 2, text: clock, size: 15 * u, weight: 600, align: 'right'},
  ];
  return {u, screen, bar, dock, files, labels};
}

const f = value => (+value).toFixed(2);
// The icons of files, drawn in a square of 92: a sheet with a folded corner, a folder, a picture.
const ICONS = {
  doc: `<path d="M22 6h34l16 16v60a5 5 0 0 1-5 5H22a5 5 0 0 1-5-5V11a5 5 0 0 1 5-5z" fill="#fff"/><path d="M56 6l16 16H60a4 4 0 0 1-4-4z" fill="#c9ccd6"/>
<path d="M26 34h34M26 43h38M26 52h30" stroke="#b4b8c4" stroke-width="3.4" stroke-linecap="round"/><path d="M17 62h55v20a5 5 0 0 1-5 5H22a5 5 0 0 1-5-5z" fill="#e5484d"/>
<text x="44.5" y="80" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-weight="700" font-size="14" letter-spacing=".6" fill="#fff">PDF</text>`,
  folder: `<path d="M8 22a6 6 0 0 1 6-6h20l8 9h36a6 6 0 0 1 6 6v6H8z" fill="#3f8fe0"/><rect x="8" y="30" width="76" height="50" rx="6" fill="url(#folder)"/>`,
  image: `<rect x="10" y="16" width="72" height="60" rx="6" fill="#fff"/><rect x="15" y="21" width="62" height="50" rx="3" fill="#9fd3ff"/><circle cx="61" cy="35" r="7" fill="#ffd66b"/><path d="M15 71V58l17-17 16 16 9-9 20 20v3z" fill="#3c9a6b"/>`,
};

/**
 * The desktop's shapes as one SVG of `width` x `height` with the frame, W x H, in its
 * middle: the wallpaper in `colours` (the film's own), the bar, the files' icons and the
 * dock. The words are not in it (`deskLayout().labels`).
 */
export function deskPicture({W, H, width = W, height = H, colours = ['#5b5bff'], apps = DESK_APPS, ...given}) {
  const screen = {x: (W - width) / 2, y: (H - height) / 2, w: width, h: height};
  const {u, bar, dock, files} = deskLayout({W, H, screen, ...given});
  const glows = [[.2, .25, .75], [.82, .3, .6], [.55, .95, .8]].map(([x, y, r], i) => `<radialGradient id="w${i}" gradientUnits="userSpaceOnUse" cx="${f(screen.x + x * width)}" cy="${f(screen.y + y * height)}" r="${f(r * Math.max(width, height))}"><stop offset="0" stop-color="${colours[i % colours.length]}" stop-opacity=".62"/><stop offset="1" stop-color="${colours[i % colours.length]}" stop-opacity="0"/></radialGradient>`);
  // The dock is the kit's own, at the size of a desktop's: its picture is asked for a frame it would fill.
  const n = apps.length, wide = dock.base * (n + (n - 1) * GAP + 2 * PAD + RISE * 2.1) / 0.9, tall = dock.base * 8;
  const docked = dockPicture({W: wide, H: tall, width: wide, height: tall, apps, open: -1, ground: 'none'}).replace('<svg ', `<svg x="${f(dock.x - wide / 2)}" y="${f(dock.y - tall / 2)}" `);
  const icon = item => `<g transform="translate(${f(item.x)} ${f(item.y)}) scale(${f(item.size / 92)})"><g filter="url(#lift)">${ICONS[item.kind] ?? ICONS.doc}</g></g>`;
  // What the bar holds beside the clock: a mark at its left end, a signal and a battery at its right.
  const mid = bar.y + bar.h / 2, right = bar.x + bar.w - 96 * u;
  const signs = `<rect x="${f(bar.x + 32 * u)}" y="${f(mid - 7 * u)}" width="${f(14 * u)}" height="${f(14 * u)}" rx="${f(4 * u)}" fill="none" stroke="#fff" stroke-opacity=".9" stroke-width="${f(2 * u)}"/>
<rect x="${f(right - 30 * u)}" y="${f(mid - 6 * u)}" width="${f(24 * u)}" height="${f(12 * u)}" rx="${f(3.5 * u)}" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="${f(1.4 * u)}"/><rect x="${f(right - 28 * u)}" y="${f(mid - 4 * u)}" width="${f(16 * u)}" height="${f(8 * u)}" rx="${f(2 * u)}" fill="#fff" fill-opacity=".9"/>
${[0, 1, 2].map(i => { const r = (3 + 4.6 * i) * u, cx = right - 58 * u, cy = mid + 6 * u, d = r * Math.SQRT1_2; return `<path d="M${f(cx - d)} ${f(cy - d)}A${f(r)} ${f(r)} 0 0 1 ${f(cx + d)} ${f(cy - d)}" fill="none" stroke="#fff" stroke-opacity=".9" stroke-width="${f(2.1 * u)}" stroke-linecap="round"/>`; }).join('')}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${f(width)}" height="${f(height)}" viewBox="${f(screen.x)} ${f(screen.y)} ${f(width)} ${f(height)}">
<defs>${glows.join('')}<linearGradient id="folder" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7cc0ff"/><stop offset="1" stop-color="#4c9cf0"/></linearGradient>
<filter id="lift" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="3" stdDeviation="3.5" flood-color="#000" flood-opacity=".4"/></filter></defs>
<rect x="${f(screen.x)}" y="${f(screen.y)}" width="${f(width)}" height="${f(height)}" fill="${BASE}"/>
${glows.map((_, i) => `<rect x="${f(screen.x)}" y="${f(screen.y)}" width="${f(width)}" height="${f(height)}" fill="url(#w${i})"/>`).join('')}
<rect x="${f(bar.x)}" y="${f(bar.y)}" width="${f(bar.w)}" height="${f(bar.h)}" fill="#14141c" fill-opacity=".5"/>${signs}
${files.map(icon).join('\n')}
${docked}</svg>`;
}

/** The address of the desktop's shapes as a picture: a vector, sharp at any size, its names its own. */
export const deskAddress = given => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(deskPicture(given))}`;

/**
 * The desktop painted whole, words too: a canvas of `width` x `height`, for a texture.
 * `font` is the family the words are written in, as CSS says it.
 */
export async function deskCanvas({font = 'sans-serif', ...given}) {
  const {W, H, width = W, height = H} = given, screen = {x: (W - width) / 2, y: (H - height) / 2, w: width, h: height};
  const drawn = new Image();
  drawn.src = deskAddress(given);
  await drawn.decode();
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width); canvas.height = Math.round(height);
  const g = canvas.getContext('2d');
  g.drawImage(drawn, 0, 0, canvas.width, canvas.height);
  g.scale(canvas.width / width, canvas.height / height);
  g.translate(-screen.x, -screen.y);
  g.fillStyle = '#fff'; g.textBaseline = 'middle';
  g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 5; g.shadowOffsetY = 1;
  for (const label of deskLayout({...given, screen}).labels) {
    g.font = `${label.weight} ${label.size}px ${font}`;
    g.textAlign = label.align;
    g.fillText(label.text, label.x, label.y);
  }
  return canvas;
}
