// A web browser opened on a computer's desktop, as a model with no page in it: the
// two kinds of window it is drawn as, where each part of its bar stands, where the
// pointer is and what the camera looks at. Measures are in the frame's pixels; a part
// of the window (`bar`, `field`, `page`...) is in the window's own, from its top left
// corner. It names no browser and shows no mark of one: "safari" is a bar of one row
// with the address in its middle, "chrome" a row of tabs over a row with the address
// at its left, as each is laid out.
//
// Every answer is a pure function of what it is given, so it is tested in Node
// (kit/tools/browser-open.test.mjs) and a scene draws the same frame at any moment asked.
import {pointerWay} from './pointer.mjs';

export const BROWSERS = ['safari', 'chrome'];
const clamp = (value, low = 0, high = 1) => Math.max(low, Math.min(high, value));
const inOut = u => { const k = clamp(u); return k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2; };

/** What an address shows once its page is open: the site's name, with no scheme, no www and no path. */
export function hostOf(url) {
  const bare = String(url).trim().replace(/^[a-z][\w+.-]*:\/\//i, '').replace(/^www\./i, '');
  return bare.split(/[/?#]/, 1)[0] || bare;
}

/**
 * The window at rest in a frame W x H, under the desktop's bar and over its dock (`desk`, the
 * layout of ../desk.mjs). A window of a wide frame is as a computer's; in a tall or square one it
 * takes the frame's width and its bar is drawn larger, so the address reads when the camera comes
 * to it. Returns the box, `k` (the pixels of one of the bar's points), the bar (`tabs` and `tools`,
 * its rows: one for "safari", two for "chrome"), the address field and its words' size, the room the
 * page is in, and for "chrome" the tab.
 */
export function browserWindow({W, H, desk, kind = 'safari'}) {
  const u = Math.min(W, H) / 1080, wide = W >= H * 1.2, k = u * (wide ? 1.15 : 1.5);
  const top = desk.bar.y + desk.bar.h + 22 * u, foot = desk.dock.y - desk.dock.h / 2 - 18 * u;
  const room = Math.max(foot - top, H * 0.4);
  const w = wide ? Math.min(W * 0.8, room * 1.6) : W * 0.92, h = wide ? room : Math.min(room, w * 1.45);
  const x = (W - w) / 2, y = wide ? top : top + (room - h) * 0.42;
  const chrome = kind === 'chrome', tabs = chrome ? 40 * k : 0, tools = (chrome ? 44 : 52) * k, bar = tabs + tools;
  const fieldH = (chrome ? 32 : 34) * k;
  // The address: in the middle of a one-row bar, as wide as half the window and not past the
  // buttons; or from after the three buttons to before the menu, in the row under the tabs.
  const fieldW = chrome ? w - 128 * k - 52 * k : clamp(w * (wide ? 0.46 : 1), 0, w - 2 * 150 * k);
  const field = {x: chrome ? 128 * k : (w - fieldW) / 2, y: tabs + (tools - fieldH) / 2, w: fieldW, h: fieldH, radius: chrome ? fieldH / 2 : 9 * k, size: 15 * k};
  return {u, k, wide, kind, x, y, w, h, radius: 12 * u, bar: {h: bar, tabs, tools}, field,
    tab: chrome ? {x: 86 * k, y: 7 * k, w: Math.min(232 * k, w * 0.42), h: tabs - 7 * k} : null,
    page: {x: 0, y: bar, w, h: h - bar}};
}

/** A part of the window (its own measures) in the frame's. */
export const inFrame = (win, part) => ({x: win.x + part.x, y: win.y + part.y, w: part.w, h: part.h});

/** How high the app's icon is off the dock: two hops, the second lower, as an app that is starting does. In icons. */
export function hopAt(l, click, time = 0.9) {
  const u = (l - click) / time;
  return u <= 0 || u >= 1 ? 0 : Math.abs(Math.sin(2 * Math.PI * u)) * (u < 0.5 ? 0.55 : 0.3);
}

/**
 * The pointer (../pointer.mjs): it comes in from the frame's lower left, slowing into the app's
 * icon (`icon`, or none when the window stands open already), presses it, goes to the address field
 * and presses there, and is gone as the typing begins, as a pointer hides while one types.
 */
export function pointerAt(l, {W, H, icon, win, times}) {
  const field = inFrame(win, win.field), into = {x: field.x + field.w * 0.42, y: field.y + field.h * 0.62};
  const tip = icon ? {x: icon.x + icon.size * 0.56, y: icon.y + icon.size * 0.52} : null, first = tip ?? into;
  const from = {x: first.x - Math.min(W * 0.34, H * 0.6), y: Math.min(first.y + H * 0.3, H * 1.04)};
  const reach = tip ? times.click : times.focus;
  return pointerWay(l, {from, gone: times.typeFrom + 0.1, fade: 0.25, presses: tip ? [times.click, times.focus] : [times.focus],
    legs: [{to: first, start: 0.1, time: Math.max(0.2, reach - 0.22)}, ...(tip ? [{to: into, start: times.open, time: Math.max(0.2, times.focus - times.open - 0.12)}] : [])]});
}

/**
 * The shots of the camera, each `{at, rect, fill, move?, pull?, push?}` in the frame's pixels: the
 * whole desktop (or the window, when it stands open already), the window once it has opened, the
 * address while it is typed, and the window with its page once the page is in.
 */
export function shotsOf({W, H, win, times, launch = true}) {
  const whole = {x: 0, y: 0, w: W, h: H}, field = inFrame(win, win.field);
  // The window with a little of the desktop round it.
  const lean = {w: W / 1.05, h: H / 1.05};
  lean.x = clamp(win.x + win.w / 2 - lean.w / 2, 0, W - lean.w); lean.y = clamp(win.y + win.h / 2 - lean.h / 2, 0, H - lean.h);
  // The address from the window's top edge down, in the frame's shape: its whole width when its words are
  // then large enough to read (a twenty-fourth of the frame's short side), else from its start, where they are
  // typed. An address at the window's left is seen with the buttons and the tab before it.
  const pad = win.k * 22, least = Math.min(W, H) / 24 / win.field.size, left = win.kind === 'chrome' ? win.x - win.k * 4 : field.x - pad;
  const w = Math.min(field.x + field.w + pad - left, W / least), close = {x: left, y: win.y - win.k * 4, w, h: w * H / W};
  const shots = launch
    ? [{at: 0, rect: whole, fill: 1, push: 0.015}, {at: times.opened, rect: lean, fill: 1, move: 0.55, pull: 0}]
    : [{at: 0, rect: lean, fill: 1, push: 0.01}];
  return [...shots,
    {at: times.focus, rect: close, fill: 1, most: 4, move: Math.min(0.75, times.focus - (launch ? times.opened : 0) - 0.05), pull: 0.02},
    {at: times.arrive, rect: lean, fill: 1, move: times.arrive - times.leave, pull: 0, push: 0.035}];
}

/** How far down the page is scrolled at a moment: once it is seen whole, slowly, as far as `most`. */
export function scrollAt(l, {times, most, len}) {
  return most > 0 ? most * inOut((l - times.arrive - 0.2) / Math.max(0.6, len - times.arrive - 0.5)) : 0;
}
