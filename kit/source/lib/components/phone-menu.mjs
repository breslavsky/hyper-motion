// A phone's home screen: a grid of apps, two widgets, a dock, the time and the
// battery, and one app large in the middle, the film's own (scenes/phone3d.mjs,
// `menu`). That app opens over the whole screen, or is the way out: the picture
// goes into its icon, through a ring of its light, to black (as dock-launch
// does). Vectors drawn anew for every frame in the size they are seen in, the
// icons of dock-icons.mjs; no words, the icons stand without names. A frame
// depends on the state alone.
import {DOCK_ICONS} from './dock-icons.mjs';
import {coloursOf, tileGlass} from './dock.mjs';

// The screen in the phone's own points; its corners, and where its things stand.
export const POINTS = 402;
const CORNER = 58, SIDE = 66, MARGIN = 28, GAP = (POINTS - 2 * MARGIN - 4 * SIDE) / 3, ROW = SIDE + GAP;
// The middle app is as large as four others.
const HERO = 2 * SIDE + GAP;
const DOCK = {margin: 13, height: 94, foot: 13, corner: 40};
const ISLAND = {x: 205.2, y: 33, w: 118, h: 36.2};
export const PLACES = 20;
// The icons where the film names none: the row on top, those beside the middle app, two rows, the dock.
export const MENU_APPS = ['calendar', 'photo', 'film', 'map', 'notes', 'clock', 'palette', 'chart', 'heart', 'cube', 'rocket', 'folder', 'voice', 'pen', 'code', 'bolt', 'chat', 'globe', 'mail', 'music'];
// Which tiles are white and which are black; every other one is its icon's own colour.
const WHITE = new Set(['calendar', 'photo', 'palette', 'heart', 'chart', 'map']), BLACK = new Set(['clock', 'voice', 'terminal', 'record', 'code']);

const inOut = x => (x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const soft = x => x * x * (3 - 2 * x);
const span = (x, from, to) => Math.min(1, Math.max(0, (x - from) / (to - from)));
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const mix = (hex, other, share) => `rgb(${rgb(hex).map((c, i) => Math.round(c + (rgb(other)[i] - c) * share)).join(',')})`;

// The apps round the middle one, the film's own first.
export function menuOf({apps, icon}) {
  const own = Array.isArray(apps) ? apps : [], middle = icon ?? 'spark';
  return {middle, apps: [...own, ...MENU_APPS.filter(name => !own.includes(name)), 'spark', 'paint'].filter((name, i, all) => name !== middle && all.indexOf(name) === i).slice(0, PLACES)};
}

// Where an app's icon stands, in points: its corner.
export function placeOf(i, tall) {
  const column = n => MARGIN + n * (SIDE + GAP), top = tall / 2 - HERO / 2;
  if (i < 4) return {x: column(i), y: top - 3 * ROW};
  if (i < 8) return {x: column(i % 2 ? 3 : 0), y: top + (i < 6 ? 0 : ROW)};
  if (i < 16) return {x: column(i % 4), y: top + (i < 12 ? 2 : 3) * ROW};
  return {x: column(i % 4), y: tall - DOCK.foot - DOCK.height + (DOCK.height - SIDE) / 2};
}
// The middle app's own: the middle of the screen, which is the middle of its icon, and the icon's side.
export const heroOf = tall => ({cx: POINTS / 2, cy: tall / 2, side: HERO});

// A rounded square as a phone draws it: its corners ease into its sides.
function tilePath(x, y, w, h, r) {
  const path = new Path2D(), k = Math.min(r * 1.28, w / 2, h / 2), c = k * .33;
  path.moveTo(x + k, y);
  path.lineTo(x + w - k, y); path.bezierCurveTo(x + w - c, y, x + w, y + c, x + w, y + k);
  path.lineTo(x + w, y + h - k); path.bezierCurveTo(x + w, y + h - c, x + w - c, y + h, x + w - k, y + h);
  path.lineTo(x + k, y + h); path.bezierCurveTo(x + c, y + h, x, y + h - c, x, y + h - k);
  path.lineTo(x, y + k); path.bezierCurveTo(x, y + c, x + c, y, x + k, y);
  path.closePath();
  return path;
}

const fillOf = (g, name, x, y, w, h) => {
  const [light, deep] = DOCK_ICONS[name].colours, wash = g.createLinearGradient(x, y, x, y + h);
  const [from, to] = WHITE.has(name) ? ['#ffffff', '#eef0f4'] : BLACK.has(name) ? ['#2b2c31', '#0c0c0f'] : [mix(deep, light, .5), deep];
  wash.addColorStop(0, from); wash.addColorStop(1, to);
  return wash;
};

// The drawn part of an icon: on its own colour it is white, on white and black it keeps its colours.
function glyph(g, name, x, y, side) {
  const {colours: [light, deep], back, line} = DOCK_ICONS[name], k = side / 256;
  g.save(); g.translate(x, y); g.scale(k, k);
  const plain = !WHITE.has(name) && !BLACK.has(name);
  g.fillStyle = plain ? 'rgba(255,255,255,.38)' : WHITE.has(name) ? mix(deep, '#ffffff', .55) : mix(deep, '#000000', .35);
  g.fill(new Path2D(back));
  g.fillStyle = plain ? '#ffffff' : WHITE.has(name) ? deep : light;
  g.fill(new Path2D(line));
  g.restore();
}

// An app's tile with its icon. `own`: the film's own icon, {element, tile}.
function app(g, name, x, y, side, own) {
  const shape = tilePath(x, y, side, side, side * .24);
  g.save();
  g.clip(shape);
  if (own) {
    const ground = g.createLinearGradient(x, y, x + side * .34, y + side);
    tileGlass(own.colours[1]).forEach((colour, i) => ground.addColorStop([0, .46, 1][i], colour));
    g.fillStyle = ground; g.fillRect(x, y, side, side);
    const room = own.tile === 'full' ? 0 : .16, w = own.element.naturalWidth || own.element.width || 1, h = own.element.naturalHeight || own.element.height || 1;
    const box = side * (1 - 2 * room), scale = (own.tile === 'full' ? Math.max : Math.min)(box / w, box / h);
    g.drawImage(own.element, x + side / 2 - w * scale / 2, y + side / 2 - h * scale / 2, w * scale, h * scale);
  } else {
    g.fillStyle = fillOf(g, name, x, y, side, side); g.fillRect(x, y, side, side);
    glyph(g, name, x + side * .18, y + side * .18, side * .64);
  }
  g.restore();
}

// Three lights near the film's accent on the wheel, so the wall has depth in any look.
function around(hex) {
  const [r, v, b] = rgb(hex).map(c => c / 255), most = Math.max(r, v, b), least = Math.min(r, v, b), d = most - least;
  const hue = 60 * (most === r ? ((v - b) / d + 6) % 6 : most === v ? (b - r) / d + 2 : (r - v) / d + 4);
  // A grey says nothing, and a dark yellow is mud: the wall is blue then.
  if (!(d >= .12) || (hue > 32 && hue < 105)) return ['hsl(226 72% 48%)', 'hsl(262 62% 40%)', 'hsl(206 66% 34%)'];
  return [[0, 72, 46], [-22, 66, 34], [24, 62, 30]].map(([turn, full, light]) => `hsl(${Math.round(hue + turn + 360) % 360} ${full}% ${light}%)`);
}

// The wall behind everything: the film's accent and its neighbours in soft light on a dark ground.
function wall(g, w, h, accent) {
  const colours = around(accent);
  g.fillStyle = '#171a2c'; g.fillRect(0, 0, w, h);
  [[.12, .16, .9, .85], [.95, .42, .8, .8], [.3, .98, .95, .9]].forEach(([x, y, r, much], i) => {
    const light = g.createRadialGradient(x * w, y * h, 0, x * w, y * h, r * w * 1.25), colour = colours[i % colours.length];
    light.addColorStop(0, colour); light.addColorStop(1, colour.replace(')', ' / 0)'));
    g.globalAlpha = much; g.fillStyle = light; g.fillRect(0, 0, w, h);
  });
  g.globalAlpha = 1;
  g.fillStyle = 'rgba(6,8,18,.16)'; g.fillRect(0, 0, w, h);
}

// What stands beside the island: the time, the signal and the battery.
function status(g, font, seen) {
  g.save(); g.globalAlpha = seen;
  g.fillStyle = '#ffffff';
  g.font = `600 17px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('9:41', 76, 34);
  [0, 1, 2, 3].forEach(i => g.fill(tilePath(300 + i * 5, 39 - 3.2 - i * 2.6, 3.2, 3.2 + i * 2.6, 1)));
  g.strokeStyle = '#ffffff'; g.lineCap = 'round'; g.lineWidth = 2.4;
  [3.2, 7, 10.8].forEach(r => { g.beginPath(); g.arc(333, 39.4, r, -Math.PI * .75, -Math.PI * .25); g.stroke(); });
  g.globalAlpha = .45 * seen; g.lineWidth = 1; g.stroke(tilePath(349.5, 27.5, 24, 12.5, 4)); g.globalAlpha = seen;
  g.fill(tilePath(351.3, 29.3, 17, 8.9, 2.6));
  g.globalAlpha = .5 * seen; g.fill(tilePath(375, 31.6, 1.6, 4.4, .8));
  g.restore();
}

function widgets(g, colours, tall) {
  const w = HERO, h = HERO, y = tall / 2 - HERO / 2 - 2 * ROW;
  // A clock.
  let x = MARGIN;
  g.fillStyle = '#17181d'; g.fill(tilePath(x, y, w, h, 26));
  const cx = x + w / 2, cy = y + h / 2, r = w * .41;
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
  g.strokeStyle = '#17181d'; g.lineCap = 'round';
  const hand = (turn, from, to, thick, colour) => { const a = turn * Math.PI * 2; g.strokeStyle = colour; g.lineWidth = thick; g.beginPath(); g.moveTo(cx + Math.sin(a) * from, cy - Math.cos(a) * from); g.lineTo(cx + Math.sin(a) * to, cy - Math.cos(a) * to); g.stroke(); };
  for (let i = 0; i < 12; i++) hand(i / 12, r * .84, r * .9, i % 3 ? 2 : 3.4, '#17181d');
  hand((9 + 41 / 60) / 12, 0, r * .5, 5, '#17181d'); hand(41 / 60, 0, r * .74, 4, '#17181d'); hand(.2, -r * .16, r * .8, 1.6, '#ff8a1c');
  g.fillStyle = '#ff8a1c'; g.beginPath(); g.arc(cx, cy, 3.4, 0, 7); g.fill();
  // A week in bars, in the film's colours.
  x = MARGIN + 2 * (SIDE + GAP);
  const face = g.createLinearGradient(x, y, x + w, y + h);
  face.addColorStop(0, '#ffffff'); face.addColorStop(1, '#eceff5');
  g.fillStyle = face; g.fill(tilePath(x, y, w, h, 26));
  const bars = [.42, .6, .36, .78, .55, .95, .68], step = (w - 40) / bars.length;
  bars.forEach((much, i) => {
    g.fillStyle = i === 5 ? colours[0] : mix('#c9ceda', '#ffffff', .25);
    g.fill(tilePath(x + 20 + i * step + step * .16, y + h - 24 - (h - 58) * much, step * .68, (h - 58) * much, step * .26));
  });
  g.fillStyle = '#dfe3ea'; g.fill(tilePath(x + 20, y + 18, 46, 8, 4));
}

// A rim of light round a tile, stronger on its upper edge.
function rim(g, x, y, side, much) {
  const light = g.createLinearGradient(0, y, 0, y + side);
  light.addColorStop(0, `rgba(255,255,255,${.34 * much})`); light.addColorStop(.3, `rgba(255,255,255,${.1 * much})`); light.addColorStop(1, `rgba(255,255,255,${.06 * much})`);
  g.strokeStyle = light; g.lineWidth = Math.max(.6, side * .011);
  const in_ = g.lineWidth / 2;
  g.stroke(tilePath(x + in_, y + in_, side - 2 * in_, side - 2 * in_, side * .24));
}

// The screen, ready to be drawn: `image` is the middle app's own icon as the page has it, {src}; `tile` how it stands.
export async function phoneMenu({doc, aspect, middle, apps, image = null, tile, colours, font}) {
  if (font) await doc.fonts.load(`600 17px ${font}`, '9:41');
  const tall = POINTS / aspect, lights = colours.filter(colour => /^#[\da-f]{6}$/i.test(colour));
  if (!lights.length) lights.push('#4a6bff');
  let own = null;
  if (image) {
    const element = doc.createElement('img'), at = new URL(image.src, doc.baseURI);
    if (at.origin !== doc.defaultView.location.origin && /^https?:/.test(at.protocol)) element.crossOrigin = 'anonymous';
    element.src = at.href;
    await element.decode();
    own = {element, tile, colours: coloursOf(element)};
  }
  const {cx, cy, side} = heroOf(tall), [light, deep] = own?.colours ?? DOCK_ICONS[middle].colours;

  // The middle app: pressed, `opened` over the whole screen with what it shows (`content`), or gone into (`dive`).
  function hero(g, {press, opened, dive, content}) {
    const u = inOut(opened), small = side * (1 - .08 * press * (1 - u) * (1 - dive)), w = small + (POINTS - small) * u, h = small + (tall - small) * u;
    const x = cx - w / 2, y = cy - h / 2;
    if (u <= 0) {
      app(g, middle, x, y, small, own);
      rim(g, x, y, small, 1);
      if (press > 0 && dive <= 0) { g.save(); g.globalAlpha = .24 * press; g.fillStyle = '#000000'; g.fill(tilePath(x, y, small, small, small * .24)); g.restore(); }
      // The way through it: a hole of black in a ring of its own light, opening faster than it grows.
      const through = inOut(span(dive, .16, .8));
      if (through <= .001) return;
      const hoop = small * (.74 + .24 * dive) * through / 2;
      g.save();
      g.clip(tilePath(x, y, small, small, small * .24));
      // Its picture goes as the hole comes.
      const cover = g.createRadialGradient(cx, cy, 0, cx, cy, small * .72);
      cover.addColorStop(0, deep); cover.addColorStop(1, mix(deep, '#0b0b0d', .8));
      g.globalAlpha = soft(span(through, .4, .85)); g.fillStyle = cover; g.fillRect(x, y, small, small); g.globalAlpha = 1;
      const ring = g.createConicGradient(Math.PI * 2 / 3, cx, cy), disc = (radius, fill) => { g.fillStyle = fill; g.beginPath(); g.arc(cx, cy, radius, 0, 7); g.fill(); };
      [['#ffffff', 0], [light, .25], [deep, .5], [light, .75], ['#ffffff', 1]].forEach(([colour, at]) => ring.addColorStop(at, colour));
      disc(hoop, ring);
      const band = g.createLinearGradient(cx + hoop * .3, cy - hoop, cx - hoop * .3, cy + hoop);
      band.addColorStop(0, deep); band.addColorStop(.82, '#0b0b0d'); band.addColorStop(1, '#0b0b0d');
      disc(hoop * .91, band);
      disc(hoop * .66, '#000000');
      g.restore();
      return;
    }
    g.save();
    g.clip(tilePath(x, y, w, h, small * .24 + (CORNER - small * .24) * u));
    if (own) { g.fillStyle = tileGlass(deep)[1]; } else g.fillStyle = fillOf(g, middle, x, y, w, h);
    g.fillRect(x, y, w, h);
    const there = soft(span(u, .12, .5));
    if (there < 1) app(g, middle, cx - side / 2, cy - side / 2, side, own);
    g.globalAlpha = there;
    // What the app shows covers the tile as it grows.
    const scale = Math.max(w / POINTS, h / tall);
    g.drawImage(content, cx - POINTS * scale / 2, cy - tall * scale / 2, POINTS * scale, tall * scale);
    g.restore();
  }

  // One frame of it on `g`, whose units are the screen's points.
  return function draw(g, {touch = 0, press = 0, opened = 0, dive = 0, content = null}) {
    if (!content) opened = 0;
    const u = inOut(opened);
    wall(g, POINTS, tall, lights[0]);
    // Everything else goes back as the app comes.
    const back = 1 - .09 * u;
    g.save();
    g.translate(cx, cy); g.scale(back, back); g.translate(-cx, -cy);
    g.globalAlpha = 1 - .75 * u;
    if (u < 1) {
      widgets(g, lights, tall);
      g.fillStyle = 'rgba(255,255,255,.24)';
      g.fill(tilePath(DOCK.margin, tall - DOCK.foot - DOCK.height, POINTS - 2 * DOCK.margin, DOCK.height, DOCK.corner));
      // The pages: this one and two more.
      [-11, 0, 11].forEach((x, i) => { g.fillStyle = i ? 'rgba(255,255,255,.45)' : '#ffffff'; g.beginPath(); g.arc(cx + x, tall - DOCK.foot - DOCK.height - 24, 3.4, 0, 7); g.fill(); });
      apps.forEach((name, i) => { const {x, y} = placeOf(i, tall); app(g, name, x, y, SIDE, null); });
    }
    g.restore();
    if (u > 0) { g.fillStyle = `rgba(0,0,0,${(.3 * u).toFixed(3)})`; g.fillRect(0, 0, POINTS, tall); }
    if (dive <= 0) {
      // Light under the middle app, so it is the one that is looked at.
      const glow = g.createRadialGradient(cx, cy, side * .4, cx, cy, side * 1.05);
      glow.addColorStop(0, 'rgba(0,0,0,.34)'); glow.addColorStop(1, 'rgba(0,0,0,0)');
      g.globalAlpha = 1 - u; g.fillStyle = glow; g.fillRect(cx - side * 1.1, cy - side * 1.1, side * 2.2, side * 2.2); g.globalAlpha = 1;
    }
    hero(g, {press, opened, dive, content});
    // An app that shows something of the film's has the whole screen: the time goes under it.
    const under = content ? soft(span(u, .5, .9)) : 0;
    if (under < 1) status(g, font ?? 'sans-serif', 1 - under);
    // The touch: a soft round spot that comes down on the icon and goes.
    if (touch > 0) {
      const radius = 27 * (1.5 - .5 * touch), spot = g.createRadialGradient(cx, cy, 0, cx, cy, radius);
      spot.addColorStop(0, `rgba(255,255,255,${(.5 * touch).toFixed(3)})`); spot.addColorStop(.8, `rgba(255,255,255,${(.42 * touch).toFixed(3)})`); spot.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = spot; g.beginPath(); g.arc(cx, cy, radius, 0, 7); g.fill();
    }
  };
}

// The same in the frame itself, over the phone, as the picture goes into it: `corner`, `right` and `down` are the
// screen's own corner and sides in the frame's pixels.
export function drawOver(g, draw, aspect, {corner, right, down}, state) {
  const tall = POINTS / aspect;
  g.save();
  g.transform(right[0] / POINTS, right[1] / POINTS, down[0] / tall, down[1] / tall, corner[0], corner[1]);
  g.clip(tilePath(0, 0, POINTS, tall, CORNER));
  draw(g, state);
  g.fillStyle = '#000000';
  g.beginPath(); g.roundRect(ISLAND.x - ISLAND.w / 2, ISLAND.y - ISLAND.h / 2, ISLAND.w, ISLAND.h, ISLAND.h / 2); g.fill();
  g.restore();
}
