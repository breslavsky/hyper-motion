// A phone drawn flat, as a frame alone: rims, side buttons and a screen to draw in, all
// vector, so a camera may close in six times and it stays sharp. The 3D phone of
// `phone3d` shows a picture on its screen; this one holds a live interface. Its measures
// are in the points of a 393 x 852 screen and ported from Tella's iMessage skills
// (SOURCE.json); the finishes are named as the 3D phone's are.
import {SCREEN} from './thread.mjs';

// The rims around the screen, outside in: how far outside the screen, and the colour.
const RIMS = {
  silver: [[15.5, '#C6C6C8'], [14.6, '#8B8B8D'], [13.4, '#B9B9BB'], [11.2, '#E2E2E3'], [9, '#F3F3F3'], [7.9, '#3B3B3C'], [6.6, '#000000']],
  graphite: [[15.5, '#4A4A4D'], [14.6, '#2A2A2C'], [13.4, '#454548'], [11.2, '#5E5E61'], [9, '#6B6B6E'], [7.9, '#1C1C1D'], [6.6, '#000000']],
  orange: [[15.5, '#D98A52'], [14.6, '#9A5A2E'], [13.4, '#CC7E48'], [11.2, '#EBA573'], [9, '#F6C29C'], [7.9, '#3B3B3C'], [6.6, '#000000']],
  blue: [[15.5, '#7C93B8'], [14.6, '#4E6388'], [13.4, '#7389AE'], [11.2, '#9CB0D0'], [9, '#BCCBE2'], [7.9, '#3B3B3C'], [6.6, '#000000']],
};
export const PHONE_FINISHES = Object.keys(RIMS);
export const BEZEL = 15.5;
// The side buttons, under the rims: [x, from y, to y].
const BUTTONS = [[-18.2, 166, 208], [-18.2, 237, 303], [-18.2, 321, 387], [408.2, 259, 363]];

/**
 * Draws the phone into `host` with its screen's top left corner at (`x`, `y`) px and a
 * point `k` px. Returns `{screen, rect}`: the element to draw the interface in (clipped
 * to the screen's round corners, `SCREEN` points large at scale `k`) and the phone's whole
 * rectangle in px. `frame: false` draws the bare screen.
 */
export function phoneFrame(K, host, {x, y, k, finish = 'silver', frame = true, ground = '#FFFFFF'} = {}) {
  const {el, set, px} = K, body = el('div', '', host);
  set(body, {position: 'absolute', left: px(x), top: px(y), width: px(SCREEN.w * k), height: px(SCREEN.h * k)});
  const box = (parent, left, top, w, h, radius, fill) => {
    const node = el('div', '', parent);
    set(node, {position: 'absolute', left: px(left * k), top: px(top * k), width: px(w * k), height: px(h * k), borderRadius: px(radius * k), background: fill});
    return node;
  };
  if (frame) {
    const rims = RIMS[finish] ?? RIMS.silver;
    for (const [left, from, to] of BUTTONS) box(body, left - 1.5, from, 3, to - from, 1.4, rims[2][1]);
    for (const [out, colour] of rims) box(body, -out, -out, SCREEN.w + 2 * out, SCREEN.h + 2 * out, SCREEN.radius + out, colour);
  }
  const screen = box(body, 0, 0, SCREEN.w, SCREEN.h, SCREEN.radius, ground);
  set(screen, {overflow: 'hidden'});
  const out = frame ? BEZEL : 0;
  return {screen, body, rect: {x: x - out * k, y: y - out * k, w: (SCREEN.w + 2 * out) * k, h: (SCREEN.h + 2 * out) * k}};
}

/**
 * What a phone shows over any app: the clock, the signal, the network and the battery along the top,
 * the island they stand around (`island`; none on a bare screen) and the bar along the foot. Drawn into
 * a phone's `screen` at a point of `k` px, in the app's `ink`; `line` is the battery's rim.
 */
export function phoneStatus(K, screen, {k, clock = '9:41', ink = '#000000', line = '#A3A3A6', island = true} = {}) {
  const {el, set, px} = K;
  const put = (x, y, w, h, style = {}) => {
    const node = el('div', '', screen);
    set(node, {position: 'absolute', left: px(x * k), top: px(y * k), ...(w === undefined ? {} : {width: px(w * k)}), ...(h === undefined ? {} : {height: px(h * k)}), ...style});
    return node;
  };
  const stroke = (colour, width) => `fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"`;
  set(el('div', '', put(0, 19.5, 142, undefined, {textAlign: 'center'}), clock), {fontSize: px(16.5 * k), fontWeight: '650', color: ink, lineHeight: '1.3333', letterSpacing: '-0.01em', whiteSpace: 'nowrap'});
  const signs = [4.6, 6.8, 9.2, 11.6].map((h, n) => `<rect x="${283.2 + 4.9 * n}" y="${35 - h}" width="3.2" height="${h}" rx="1" fill="${ink}"/>`).join('')
    + [[0, 4.1], [6.2, 8.2], [10.2, 12.3]].map(([a, b]) => { const at = (r, deg) => `${(317.25 + r * Math.sin(deg * Math.PI / 180)).toFixed(2)} ${(35.6 - r * Math.cos(deg * Math.PI / 180)).toFixed(2)}`; return `<path d="M${at(a, -40)}L${at(b, -40)}A${b} ${b} 0 0 1 ${at(b, 40)}L${at(a, 40)}${a ? `A${a} ${a} 0 0 0 ${at(a, -40)}` : ''}Z" fill="${ink}"/>`; }).join('')
    + `<rect x="334.6" y="23.6" width="22.6" height="11.8" rx="3.6" fill="none" stroke="${line}"/><rect x="336.6" y="25.6" width="18.6" height="7.8" rx="1.9" fill="${ink}"/><path d="M358.6 27.6V31.4" ${stroke(line, 1.4)}/>`;
  put(0, 0, SCREEN.w, 50).innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SCREEN.w} 50" width="100%" height="100%" style="display:block;overflow:visible">${signs}</svg>`;
  if (island) phoneIsland(K, screen, k);
  put((SCREEN.w - 134) / 2, 839, 134, 5, {borderRadius: px(2.5 * k), background: ink});
}

/** The island at the top of a phone's screen, alone: for a screen whose clock and battery something else draws (../phone-menu.mjs). */
export function phoneIsland(K, screen, k) {
  const {el, set, px} = K, node = el('div', '', screen);
  set(node, {position: 'absolute', left: px(135.5 * k), top: px(12.6 * k), width: px(122 * k), height: px(36.6 * k), borderRadius: px(18.3 * k), background: '#000000'});
  return node;
}
