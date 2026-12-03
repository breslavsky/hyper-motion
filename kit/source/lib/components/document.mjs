// A document opened in a viewer's window, as a model with no page in it: where the
// window stands and what it is made of, how the document is leafed through, where the
// pointer is and what the camera looks at. Measures are in the frame's pixels unless
// said otherwise; a sheet's own are in points (600 x 848, as a page of A4 is), which a
// scene multiplies by the sheet's scale.
//
// Every answer is a pure function of what it is given, so it is tested in Node
// (kit/tools/doc-open.test.mjs) and a scene draws the same frame at any moment asked.

export const SHEET = {w: 600, h: 848, margin: 58, foot: 40};
const clamp = (value, low = 0, high = 1) => Math.max(low, Math.min(high, value));
const smooth = u => { const k = clamp(u); return k * k * (3 - 2 * k); };
const inOut = u => { const k = clamp(u); return k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2; };
/** A landing: off at once, then a long slowing down, at rest at both ends. */
export const land = u => smooth(1 - (1 - clamp(u)) ** 2);

/**
 * The viewer's window at rest in a frame W x H, under the desktop's bar and over its
 * dock: its box, its title bar, the strip of small pages at its left (`side`, in a wide
 * frame only), the room the document scrolls in (`area`) and a sheet in it (`sheet`:
 * its left edge, its size and `k`, the pixels of one of its points).
 */
export function viewerWindow(W, H) {
  const u = Math.min(W, H) / 1080, wide = W >= H * 1.2;
  const top = 64 * u, foot = H - 126 * u;
  const h = wide ? foot - top : Math.min((foot - top) * 0.86, W * 0.92 * 1.3), w = wide ? Math.min(W * 0.72, h * 1.5) : W * 0.92;
  const x = (W - w) / 2, y = wide ? top : top + (foot - top - h) * 0.42;
  const title = 46 * u, side = wide ? 132 * u : 0;
  const area = {x: x + side, y: y + title, w: w - side, h: h - title};
  const sheetW = area.w * (wide ? 0.62 : 0.86), k = sheetW / SHEET.w;
  return {u, wide, x, y, w, h, title, side, area, radius: 12 * u,
    sheet: {x: area.x + (area.w - sheetW) / 2, w: sheetW, h: SHEET.h * k, k, gap: 22 * u, pad: 22 * u}};
}

/** Where the top of each of `n` sheets stands in the scrolled column, and how far it can scroll. */
export function pageTops(n, win) {
  const {h, gap, pad} = win.sheet, tops = Array.from({length: n}, (_, i) => pad + i * (h + gap));
  return {tops, most: Math.max(0, pad * 2 + n * h + (n - 1) * gap - win.area.h)};
}

/**
 * How the document is leafed to what the camera will look at: `focus` is `{page, y, h}`,
 * a band of a sheet in pixels from the sheet's top. One move a page, each to the top of
 * the next, and the last one puts the band in the middle of the window. Returns where
 * the column stands after each move.
 */
export function leafStops(n, win, focus) {
  const {tops, most} = pageTops(n, win), end = clamp(tops[focus.page] + focus.y + focus.h / 2 - win.area.h / 2, 0, most);
  const stops = [];
  for (let i = 1; i <= focus.page; i++) stops.push(i === focus.page ? end : Math.min(tops[i] - win.sheet.pad, most));
  if (!focus.page && end > win.sheet.h * 0.05) stops.push(end);
  return stops.filter((to, i) => to > (i ? stops[i - 1] : 0) + 1);
}

/** The moves as events `{at, to, time}`: the moments are the scene's (`times.scrolls`). */
export const leafEvents = (stops, times) => stops.map((to, i) => ({at: times.scrolls[Math.min(i, times.scrolls.length - 1)] ?? times.opened, to, time: times.step}));

/** How far the column is scrolled at a moment: each move speeds up and slows down, and none jumps. */
export function scrollAt(events, l) {
  return events.reduce((now, event) => now + (event.to - now) * inOut((l - event.at) / event.time), 0);
}

/** The sheet in the middle of the window at a scroll. */
export function pageAt(scroll, n, win) {
  const {tops} = pageTops(n, win), middle = scroll + win.area.h / 2;
  let at = 0;
  for (let i = 0; i < n; i++) if (tops[i] - win.sheet.gap / 2 <= middle) at = i;
  return at;
}

/**
 * The window on its way out of the file's icon: `g` 0 it is the icon's size and stands on
 * it, 1 it is itself. Returns its scale, where its top left corner is, and how much of it is seen.
 */
export function windowAt(win, icon, g) {
  const k = land(g), scale = icon.size / win.w + (1 - icon.size / win.w) * k;
  const cx = icon.x + icon.size / 2 + (win.x + win.w / 2 - icon.x - icon.size / 2) * k, cy = icon.y + icon.size / 2 + (win.y + win.h / 2 - icon.y - icon.size / 2) * k;
  return {scale, x: cx - win.w * scale / 2, y: cy - win.h * scale / 2, opacity: clamp(g / 0.22)};
}

/**
 * The pointer: its tip at a moment, how much of it is seen and how far it is pressed.
 * It comes from the frame's lower left by a bent way, slowing into the file's icon,
 * presses twice, goes to rest beside the sheet while the document is leafed, and is
 * gone as the camera closes in.
 */
export function pointerAt(l, {W, H, icon, win, times}) {
  const tip = {x: icon.x + icon.size * 0.56, y: icon.y + icon.size * 0.6};
  const from = {x: tip.x - Math.min(W * 0.34, H * 0.6), y: tip.y + H * 0.3};
  const rest = {x: Math.min(win.sheet.x + win.sheet.w + (win.area.x + win.area.w - win.sheet.x - win.sheet.w) * 0.5, W * 0.97), y: win.area.y + win.area.h * 0.62};
  // To the icon: across faster than up, so the way bends.
  const come = clamp((l - 0.1) / Math.max(0.2, times.click - 0.22)), ax = inOut(come), ay = smooth(come ** 1.35);
  const go = inOut((l - times.open - 0.12) / 0.75);
  const x = from.x + (tip.x - from.x) * ax + (rest.x - tip.x) * go, y = from.y + (tip.y - from.y) * ay + (rest.y - tip.y) * go;
  const press = Math.max(...[times.click, times.open].map(at => Math.sin(Math.PI * clamp((l - at + 0.06) / 0.13))));
  return {x, y, press, opacity: smooth(come * 3) * (1 - smooth((l - times.leave) / 0.35))};
}

/**
 * The shots of the camera, each `{at, rect, fill, move?, pull?, push?}` in the frame's
 * pixels: the whole desktop, the window once it has opened, then the place to read.
 * `focus` is the box of what is read as it stands after the last move of the document.
 */
export function shotsOf({W, H, win, focus, times, part = false, rtl = false}) {
  const whole = {x: 0, y: 0, w: W, h: H}, {sheet} = win, middle = sheet.x + sheet.w / 2;
  // In a wide frame words are read with their whole column, the sheet from side to side. A tall or square frame
  // comes closer, to the words themselves, or they are too small to read; so does a part of a picture.
  const near = part || !win.wide, least = part ? 0.45 : win.wide ? 0.85 : 0.66;
  const w = clamp(focus.w * (part ? 1.2 : win.wide ? 1.25 : 1.35), sheet.w * least, sheet.w * 1.04), h = w * H / W;
  let cx = near ? clamp(focus.x + focus.w / 2, Math.min(middle, sheet.x + w / 2), Math.max(middle, sheet.x + sheet.w - w / 2)) : middle;
  // Closer to words than their column is wide, the frame begins where the lines begin (their right end in a script
  // read from the right) whenever what is read still stands whole in it: a line cut at its end reads, one cut at its start does not.
  if (near && !part) {
    const pad = w * 0.04, edge = SHEET.margin * sheet.k - pad, from = rtl ? sheet.x + sheet.w - edge - w : sheet.x + edge;
    if (focus.x >= from + pad && focus.x + focus.w <= from + w - pad) cx = from + w / 2;
  }
  const close = {x: cx - w / 2, y: focus.y + focus.h / 2 - h / 2, w, h};
  // Once the window is open the camera leans to it a little, the desktop still whole around it.
  const lean = {w: W / 1.04, h: H / 1.04};
  lean.x = clamp(win.x + win.w / 2 - lean.w / 2, 0, W - lean.w); lean.y = clamp(win.y + win.h / 2 - lean.h / 2, 0, H - lean.h);
  return [
    {at: 0, rect: whole, fill: 1, push: 0.015},
    {at: times.opened, rect: lean, fill: 1, move: 0.55, pull: 0},
    {at: times.arrive, rect: close, fill: 1, move: times.arrive - times.leave, pull: 0.04, push: 0.035},
  ];
}
