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

// On a phone. The browser is drawn in the points of a phone's screen (../thread.mjs SCREEN, 393 x 852),
// as the flat phone of ../phone-frame.mjs holds it, and the address is typed on ../keyboard.mjs.

/** Which a scene is played on: a phone in a tall frame, a computer in any other, unless it says; a desktop a laptop left is a computer's. */
export const deviceOf = (s, W, H) => (s.enter === 'stood' ? 'computer' : s.device ?? (H > W * 1.2 ? 'phone' : 'computer'));

/**
 * A browser on a phone, in the screen's points: where its bar and its address field stand at rest and
 * while the address is typed (`field`, `editing`), the bar's own strip (`bar`), the room the page is in,
 * and the keyboard's top. "safari" floats its address at the foot, over the page, and takes it up over the
 * keyboard while it is typed; "chrome" has its address at the top and a row of buttons at the foot.
 */
export function phoneBrowser({kind = 'safari', screen = {w: 393, h: 852}, keyboard = 291} = {}) {
  const {w, h} = screen, keys = h - keyboard, status = 54;
  if (kind === 'chrome') {
    const field = {x: 16, y: status + 6, w: w - 32, h: 44, radius: 22, size: 17};
    return {kind, keys, status, field, editing: {...field, w: w - 32 - 70}, bar: {x: 0, y: 0, w, h: field.y + field.h + 8},
      tools: {x: 0, y: h - 84, w, h: 84}, page: {x: 0, y: field.y + field.h + 8, w, h: h - 84 - (field.y + field.h + 8)}};
  }
  const field = {x: 66, y: h - 34 - 54, w: w - 132, h: 50, radius: 25, size: 17};
  return {kind, keys, status, field, editing: {x: 12, y: keys - 8 - 50, w: w - 24, h: 50, radius: 25, size: 17},
    bar: {x: 0, y: h - 34 - 54 - 12, w, h: 34 + 54 + 12}, buttons: [{x: 10, y: field.y, size: 50}, {x: w - 60, y: field.y, size: 50}],
    page: {x: 0, y: status, w, h: h - status}};
}

/** Where the address field stands at a moment: at rest, going up to the keyboard as it rises, and back after the Enter. */
export function fieldAt(l, {mobile, times}) {
  const up = inOut((l - times.focus) / 0.32) * (1 - inOut((l - times.enter) / 0.32)), {field: a, editing: b} = mobile;
  return {up, x: a.x + (b.x - a.x) * up, y: a.y + (b.y - a.y) * up, w: a.w + (b.w - a.w) * up, h: a.h + (b.h - a.h) * up, radius: a.radius};
}

/** How far the keyboard is up, 0 to 1: it rises with the touch on the address and goes down after the Enter. */
export const keyboardAt = (l, times) => inOut((l - times.focus) / 0.32) * (1 - inOut((l - times.enter - 0.05) / 0.32));

/**
 * The camera's shots on a phone, in the screen's points (`phone`: the whole phone with its rims, `view`: the
 * frame): the whole phone, the address while it is typed (a frame as wide as the screen, with the keys where
 * they can be seen pressed), and the whole phone again with its page.
 */
export function phoneShotsOf({mobile, phone, view, times, launch = true}) {
  const inset = phone.inset ?? 0, screen = phone.w - 2 * inset, foot = phone.h - 2 * inset;
  // The whole phone stands high in the frame, with room under it for the controls a video player lays at its foot.
  const whole = {...phone, h: phone.h * 1.12};
  // In the frame's shape, as wide as the screen where the frame is tall: from the screen's top for an address there
  // (the first keys under it where the frame is tall enough), or up from its foot for one typed over the keyboard,
  // with the keys. A wide frame takes the address and what must be seen with it whole, and the phone's sides beside.
  const e = mobile.editing, chrome = mobile.kind === 'chrome', must = chrome ? e.y + e.h + 24 : foot + 4 - (e.y - 24);
  const h = Math.min(foot, Math.max(must, screen * view.h / view.w)), w = h * view.w / view.h;
  const close = {x: (screen - w) / 2, y: chrome ? -4 : foot + 4 - h, w, h};
  const start = launch ? times.opened : 0;
  return [{at: 0, rect: whole, fill: 0.9, push: 0.015},
    {at: times.focus + 0.32, rect: close, fill: 1, move: Math.min(0.7, Math.max(0.3, times.focus + 0.32 - start - 0.05)), pull: 0.02},
    {at: times.arrive, rect: whole, fill: 0.9, move: times.arrive - times.leave, pull: 0, push: 0.03}];
}
