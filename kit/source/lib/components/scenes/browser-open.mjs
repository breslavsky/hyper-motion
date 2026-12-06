import metadata from '../metadata.mjs';
import {createCamera, lookAt, smooth, clamp} from '../camera/camera.mjs';
import {DESK_BESIDE, DESK_BROWSERS, DESK_THEMES, deskApp, deskApps, deskColours, mountDesk, windowShadow} from '../desk.mjs';
import {dockTile} from '../dock.mjs';
import {windowAt} from '../document.mjs';
import {browserWindow, deviceOf, fieldAt, hopAt, hostOf, keyboardAt, phoneBrowser, phoneShotsOf, pointerAt, scrollAt, shotsOf} from '../browser.mjs';
import {KEYBOARD, keyPresses, keysAt, mountKeyboard} from '../keyboard.mjs';
import {phoneFrame, phoneIsland, phoneStatus, BEZEL} from '../phone-frame.mjs';
import {POINTS, heroOf, menuOf, phoneMenu} from '../phone-menu.mjs';
import {SCREEN} from '../thread.mjs';
import {groundUnder} from '../device-ground.mjs';
import {pointerNode} from '../pointer.mjs';
import {createTyping} from '../typing.mjs';

// What a page is before it loads, by the window's theme.
const BLANK = {light: '#fbfbfd', dark: '#202126'};
// A phone's browser by its theme: the screen, its bars (seen through), the field, the words and the lines.
const PHONE = {
  light: {screen: '#FFFFFF', bar: 'rgba(246,246,248,.94)', chip: '#E9E9EE', ink: '#000000', dim: '#8A8A8E', line: '#D5D5DA', touch: 'rgba(0,0,0,.16)'},
  dark: {screen: '#1C1C1E', bar: 'rgba(30,30,32,.94)', chip: '#333336', ink: '#FFFFFF', dim: '#98989D', line: '#3A3A3D', touch: 'rgba(255,255,255,.22)'},
};
// The browser's own small signs, drawn as lines on a board of 24.
const SIGNS = {
  back: 'M15 5l-7 7 7 7', forward: 'M9 5l7 7-7 7', reload: 'M19 12a7 7 0 1 1-2.05-4.95M19 4v4h-4',
  side: 'M4 6h16v12H4zM9.5 6v12', plus: 'M12 5v14M5 12h14', tabs: 'M8 8h11v11H8zM5 15V5h10',
  share: 'M12 4v11M8 8l4-4 4 4M6 12v7h12v-7', menu: 'M12 6h.01M12 12h.01M12 18h.01', close: 'M7 7l10 10M17 7L7 17',
  search: 'M11 18a7 7 0 1 1 0-14 7 7 0 0 1 0 14zM16 16l4 4', lock: 'M7 11h10v8H7zM9 11V8.5a3 3 0 0 1 6 0V11',
};

/**
 * A web browser opened on a computer and an address typed into it: the pointer clicks the
 * browser's icon in the dock, the icon hops, the window grows out of it, the pointer clicks the
 * address bar and the camera comes to it while the address is typed, the page loads and the
 * camera goes back to the whole window. The desktop is a picture and a list of words
 * (../desk.mjs), the same a laptop's screen shows before this scene; the window, the pointer and
 * the shots are a model (../browser.mjs), the camera the shared one (../camera). Every frame
 * comes from the scene's time alone.
 */
export const factory = args => (deviceOf(args.p.scene, args.K.W, args.K.H) === 'phone' ? onPhone(args) : onComputer(args));

function onComputer({p, cam, accent, palette, K}) {
  const {W, H, el, set, px} = K;
  const s = p.scene, def = metadata['browser-open'], len = p.ldur ?? p.dur, t = def.times(s, len, p.beatLen);
  const kind = s.browser ?? 'safari', chrome = kind === 'chrome', launch = s.launch !== false, pointing = s.pointer !== false;
  const theme = DESK_THEMES[s.theme] ?? DESK_THEMES.light, blank = BLANK[s.theme] ?? BLANK.light;
  const host = hostOf(s.url), site = host.split('.')[0].replace(/^./u, letter => letter.toLocaleUpperCase()), title = s.title ?? site;
  const world = el('div', '', cam);
  set(world, {position: 'absolute', left: '0', top: '0', width: px(W), height: px(H), transformOrigin: '0 0'});
  const put = (parent, x, y, w, h, style = {}) => {
    const node = el('div', '', parent);
    set(node, {position: 'absolute', left: px(x), top: px(y), ...(w === undefined ? {} : {width: px(w)}), ...(h === undefined ? {} : {height: px(h)}), ...style});
    return node;
  };
  const sign = (parent, name, size, colour, style = {}) => {
    const node = el('div', '', parent);
    set(node, {width: px(size), height: px(size), flex: 'none', ...style});
    node.innerHTML = `<svg viewBox="0 0 24 24" width="100%" height="100%" aria-hidden="true" style="display:block"><path d="${SIGNS[name]}" fill="none" stroke="${colour}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    return node;
  };
  const words = (parent, text, style) => { const node = el('div', '', parent, text); node.setAttribute('dir', 'auto'); set(node, {whiteSpace: 'nowrap', lineHeight: '1', ...style}); return node; };

  // The desktop, the browser's icon in its dock; while it hops it is drawn by itself over the empty place.
  const {apps, index} = deskApps(s.apps, kind);
  const {desk, app, u} = mountDesk(K, world, {stood: s.enter === 'stood', colours: deskColours({accent, palette}), beside: s.beside ?? DESK_BESIDE, apps, clock: s.clock ?? '9:41', hide: launch ? index : -1, app: s.app ?? 'Browser'});
  const icon = deskApp(desk, apps, index);
  let tile = null;
  if (launch) {
    tile = put(world, icon.x, icon.y, icon.size, icon.size);
    tile.innerHTML = dockTile({name: apps[index], base: icon.size, id: `browser-open-${p.index ?? 0}`});
  }
  // The dot under an app that is running.
  const dot = put(world, icon.x + icon.size * 0.465, icon.y + icon.size * 1.075, icon.size * 0.07, icon.size * 0.07, {borderRadius: '50%', background: 'rgba(255,255,255,.85)', opacity: launch ? '0' : '1'});

  // The window and its bar.
  const win = browserWindow({W, H, desk, kind}), k = win.k, f = win.field;
  const frame = put(world, launch ? 0 : win.x, launch ? 0 : win.y, win.w, win.h, {transformOrigin: '0 0', borderRadius: px(win.radius), overflow: 'hidden', background: blank, visibility: launch ? 'hidden' : 'visible', boxShadow: windowShadow(u)});
  const bar = put(frame, 0, 0, win.w, win.bar.h, {background: theme.bar, boxShadow: `inset 0 ${px(-Math.max(1, u))} 0 ${theme.line}`});
  const lights = K.design.windowControls(bar, {size: 13 * k});
  set(lights, {position: 'absolute', left: px(18 * k), top: px((chrome ? win.bar.tabs : win.bar.tools) / 2 - 6.5 * k)});
  const row = (y, h, x, gap) => put(bar, x, y, undefined, h, {display: 'flex', alignItems: 'center', gap: px(gap)});
  let tabName = null, favicon = null;
  if (chrome) {
    // A strip of tabs over the bar: the one tab in the bar's own colour, its top corners round.
    bar.insertBefore(put(bar, 0, 0, win.w, win.bar.tabs, {background: theme.side}), lights);
    const tab = put(bar, win.tab.x, win.tab.y, win.tab.w, win.tab.h, {background: theme.bar, borderRadius: `${px(10 * k)} ${px(10 * k)} 0 0`, display: 'flex', alignItems: 'center', gap: px(9 * k), padding: `0 ${px(12 * k)}`, boxSizing: 'border-box'});
    favicon = el('div', '', tab);
    set(favicon, {width: px(16 * k), height: px(16 * k), borderRadius: px(4 * k), flex: 'none', background: theme.chip, color: K.textOn(accent), fontSize: px(11 * k), fontWeight: '800', lineHeight: px(16 * k), textAlign: 'center'});
    // A long name fades out at the tab's end, as a tab's does.
    tabName = words(tab, s.tab ?? 'New Tab', {flex: '1', minWidth: '0', overflow: 'hidden', maskImage: 'linear-gradient(90deg,#000 78%,transparent)', fontSize: px(13 * k), fontWeight: '500', color: theme.ink});
    sign(tab, 'close', 14 * k, theme.dim);
    sign(bar, 'plus', 16 * k, theme.dim, {position: 'absolute', left: px(win.tab.x + win.tab.w + 12 * k), top: px(win.bar.tabs / 2 - 8 * k)});
    const tools = row(win.bar.tabs, win.bar.tools, 14 * k, 14 * k);
    for (const name of ['back', 'forward', 'reload']) sign(tools, name, 18 * k, name === 'forward' ? theme.line : theme.dim);
    sign(bar, 'menu', 18 * k, theme.dim, {position: 'absolute', right: px(16 * k), top: px(win.bar.tabs + win.bar.tools / 2 - 9 * k)});
  } else {
    const tools = row(0, win.bar.tools, 18 * k + 3 * 13 * k + 2 * 8.6 * k + 22 * k, 16 * k);
    sign(tools, 'side', 18 * k, theme.dim);
    sign(tools, 'back', 18 * k, theme.dim, {marginLeft: px(8 * k)});
    sign(tools, 'forward', 18 * k, theme.line);
    const right = el('div', '', bar);
    set(right, {position: 'absolute', right: px(18 * k), top: '0', height: px(win.bar.tools), display: 'flex', alignItems: 'center', gap: px(18 * k)});
    for (const name of ['share', 'plus', 'tabs']) sign(right, name, 18 * k, theme.dim);
  }

  // The address field: words before anything is typed, the typed address with its caret, and once the
  // page is in the site's name (in the middle of a one-row bar) behind a lock.
  const field = put(bar, f.x, f.y, f.w, f.h, {borderRadius: px(f.radius), background: theme.chip, overflow: 'hidden', boxSizing: 'border-box', outlineStyle: 'solid', outlineColor: accent, outlineWidth: '0', outlineOffset: px(-2 * k)});
  const inset = 12 * k, lead = sign(field, 'search', 15 * k, theme.dim, {position: 'absolute', left: px(inset), top: px(f.h / 2 - 7.5 * k)});
  const text = {left: inset + 15 * k + 8 * k, size: f.size};
  const hint = words(field, s.placeholder ?? 'Search or type a URL', {position: 'absolute', left: px(chrome ? text.left : 0), right: chrome ? 'auto' : '0', top: px(f.h / 2 - text.size / 2), textAlign: 'center', fontSize: px(text.size), color: theme.dim});
  // The bar's words before anything is typed give way to the address the moment typing begins: no line to read.
  hint.setAttribute('data-layout-ignore', '');
  const lane = put(field, text.left, 0, f.w - text.left - inset, f.h, {overflow: 'hidden'});
  const flow = put(lane, 0, f.h / 2 - text.size * 0.62, undefined, text.size * 1.24, {width: 'max-content', whiteSpace: 'pre', fontSize: px(text.size), lineHeight: px(text.size * 1.24), color: theme.ink});
  const caret = el('span', '', flow);
  set(caret, {width: px(1.8 * k), height: px(text.size * 1.15), borderRadius: px(k), background: accent});
  const typing = createTyping(K, flow, {text: s.url, caret, unit: 'codepoint', id: 'browser-open-url'});
  typing.measure();
  const shown = put(field, 0, 0, f.w, f.h, {display: 'flex', alignItems: 'center', justifyContent: chrome ? 'flex-start' : 'center', gap: px(6 * k), paddingLeft: px(chrome ? inset : 0), boxSizing: 'border-box', opacity: '0'});
  sign(shown, 'lock', 13 * k, theme.dim);
  words(shown, chrome ? String(s.url).replace(/^[a-z][\w+.-]*:\/\//i, '') : host, {fontSize: px(text.size), fontWeight: chrome ? '400' : '500', color: theme.ink});
  // How far the page has loaded: along the foot of the field in a one-row bar, along the foot of the bar under tabs.
  const progress = chrome ? put(bar, 0, win.bar.h - 2.5 * k, win.w, 2.5 * k, {background: accent, transformOrigin: '0 0', opacity: '0'}) : put(field, 0, f.h - 2.5 * k, f.w, 2.5 * k, {background: accent, transformOrigin: '0 0', opacity: '0'});

  // The page: the site's screenshot as wide as the window, or a page drawn in the film's colours.
  const page = put(frame, 0, win.page.y, win.w, win.page.h, {overflow: 'hidden', background: blank});
  const sheet = put(page, 0, 0, win.w, undefined, {opacity: '0', background: '#ffffff'});
  let picture = null;
  if (s.image) {
    picture = el('img', '', sheet);
    picture.alt = ''; picture.src = K.images?.[s.image]?.src ?? s.image;
    set(picture, {width: '100%', height: 'auto', display: 'block'});
    K.defer(picture.decode().catch(() => { throw new Error(`browser-open: ${s.image}: the picture did not load`); }));
  } else {
    const g = win.w / 1000, ink = '#15161c', grey = '#e4e5ea', pad = 48 * g;
    set(sheet, {height: px(win.page.h)});
    const nav = put(sheet, pad, 28 * g, win.w - 2 * pad, 40 * g, {display: 'flex', alignItems: 'center', gap: px(24 * g)});
    const logo = el('div', '', nav);
    set(logo, {display: 'flex', alignItems: 'center', gap: px(10 * g), marginRight: 'auto'});
    set(el('div', '', logo), {width: px(26 * g), height: px(26 * g), borderRadius: px(8 * g), background: accent});
    words(logo, site, {fontSize: px(22 * g), fontWeight: '800', color: ink});
    for (const w of [54, 66, 48]) set(el('div', '', nav), {width: px(w * g), height: px(10 * g), borderRadius: px(5 * g), background: grey});
    set(el('div', '', nav), {width: px(108 * g), height: px(38 * g), borderRadius: px(19 * g), background: accent});
    // A headline in a script read from the right stands at the page's right, its lines and button under it there.
    const rtl = /[\u0590-\u08FF\uFB1D-\uFEFC]/.test(title);
    const hero = put(sheet, rtl ? win.w * 0.38 - pad : pad, 120 * g, win.w * 0.62, undefined, rtl ? {direction: 'rtl'} : {});
    const headline = el('div', '', hero, title);
    headline.setAttribute('dir', 'auto');
    set(headline, {fontSize: px(64 * g), fontWeight: '800', lineHeight: '1.04', letterSpacing: '-0.025em', color: ink, overflowWrap: 'anywhere'});
    for (const w of [0.9, 0.7]) set(el('div', '', hero), {width: `${w * 100}%`, height: px(14 * g), borderRadius: px(7 * g), background: grey, marginTop: px(18 * g)});
    set(el('div', '', hero), {width: px(170 * g), height: px(54 * g), borderRadius: px(27 * g), background: accent, marginTop: px(34 * g)});
    const colours = deskColours({accent, palette});
    put(sheet, pad, Math.max(hero.offsetTop + hero.offsetHeight + 56 * g, 470 * g), win.w - 2 * pad, win.page.h, {borderRadius: px(22 * g),
      background: `radial-gradient(120% 90% at 18% 12%, ${colours[1] ?? accent}, transparent 60%), radial-gradient(110% 90% at 88% 30%, ${colours[2] ?? accent}, transparent 62%), ${accent}`});
  }

  const pointer = pointing ? pointerNode(K, world, 26 * u) : null;
  const view = {w: W, h: H};
  const camera = createCamera({view, duration: len, flash: 0, stops: shotsOf({W, H, win, times: t, launch}).map(shot => ({at: shot.at, move: shot.move, pull: shot.pull, push: shot.push, pose: lookAt(shot.rect, view, {fill: shot.fill, most: shot.most ?? 4})}))});
  const count = typing.length, room = lane.offsetWidth;
  let most = null;

  return l => {
    const state = camera.at(l);
    set(world, {transform: camera.css(state), filter: state.blur > 0.4 ? `blur(${Math.min(state.blur, 12).toFixed(2)}px)` : 'none'});
    if (launch) {
      set(tile, {transform: `translateY(${px(-hopAt(l, t.click) * icon.size)})`});
      dot.style.opacity = smooth((l - t.click - 0.3) / 0.2).toFixed(3);
      app.style.opacity = smooth((l - t.open) / 0.2).toFixed(3);
      // The window grows out of the browser's icon.
      const grown = (l - t.open) / (t.opened - t.open), at = windowAt(win, icon, grown);
      set(frame, {visibility: grown > 0 ? 'visible' : 'hidden', opacity: at.opacity.toFixed(3), transform: `translate(${px(at.x)},${px(at.y)}) scale(${at.scale.toFixed(5)})`});
    } else app.style.opacity = '1';
    // The field: ringed and white from the click into it to the Enter, the address typed letter by letter.
    const editing = l >= t.focus && l < t.enter, loaded = smooth((l - t.enter) / 0.18);
    set(field, {outlineWidth: editing ? px(2.5 * k) : '0', background: editing ? (s.theme === 'dark' ? '#18191d' : '#ffffff') : theme.chip});
    const typed = l < t.typeFrom ? 0 : Math.min(count, Math.floor(count * (l - t.typeFrom) / (t.typeTo - t.typeFrom)) + 1);
    typing.reveal(typed);
    // The caret blinks while nothing comes and stands still while letters do.
    caret.style.visibility = editing && (l >= t.typeFrom && l < t.typeTo || Math.floor((l - t.focus) / 0.5) % 2 === 0) ? 'visible' : 'hidden';
    const end = typing.caretAt(typed).x + caret.offsetWidth;
    set(flow, {transform: `translateX(${px(-Math.max(0, end - room))})`});
    hint.style.opacity = typed || loaded > 0 ? '0' : '1';
    lane.style.opacity = (1 - loaded).toFixed(3);
    lead.style.opacity = (1 - loaded).toFixed(3);
    shown.style.opacity = loaded.toFixed(3);
    const load = clamp((l - t.enter) / (t.shown - t.enter + 0.25));
    set(progress, {transform: `scaleX(${(1 - (1 - load) ** 2.2).toFixed(4)})`, opacity: (l > t.enter ? 1 - smooth((l - t.shown - 0.2) / 0.2) : 0).toFixed(3)});
    if (tabName) {
      const on = l >= t.shown;
      tabName.textContent = on ? title : s.tab ?? 'New Tab';
      set(favicon, {background: on ? accent : theme.chip});
      favicon.textContent = on ? site.slice(0, 1) : '';
    }
    // The page comes in once it has loaded, and a page taller than the window is read down slowly.
    const come = smooth((l - t.shown) / 0.45);
    if (most === null && (!picture || picture.naturalWidth)) most = picture ? Math.min(Math.max(0, win.w * picture.naturalHeight / picture.naturalWidth - win.page.h), win.page.h * 0.8) : 0;
    set(sheet, {opacity: come.toFixed(3), transform: `translateY(${px((1 - come) * 14 * k - scrollAt(l, {times: t, most: most ?? 0, len}))})`});
    if (pointer) {
      const hand = pointerAt(l, {W, H, icon: launch ? icon : null, win, times: t});
      set(pointer, {transform: `translate(${px(hand.x)},${px(hand.y)}) scale(${(1 - 0.14 * hand.press).toFixed(4)})`, opacity: hand.opacity.toFixed(3)});
    }
  };
}

/**
 * The same on a phone, in a tall frame: a home screen (../phone-menu.mjs) whose browser is
 * touched and opens over the whole screen, the address touched, a keyboard (../keyboard.mjs)
 * rising and the address typed on it key by key, the Enter, and the page. The phone is the flat
 * one of ../phone-frame.mjs and everything on its screen is laid out in its points.
 */
function onPhone({p, cam, accent, palette, K}) {
  const {W, H, el, set, px} = K;
  const s = p.scene, def = metadata['browser-open'], len = p.ldur ?? p.dur, t = def.times(s, len, p.beatLen);
  const kind = s.browser ?? 'safari', chrome = kind === 'chrome', launch = s.launch !== false, touching = s.pointer !== false;
  const dark = s.theme === 'dark', theme = PHONE[dark ? 'dark' : 'light'], blank = BLANK[dark ? 'dark' : 'light'];
  const host = hostOf(s.url), site = host.split('.')[0].replace(/^./u, letter => letter.toLocaleUpperCase()), title = s.title ?? site;
  const mobile = phoneBrowser({kind, screen: SCREEN, keyboard: KEYBOARD.h});
  const pt = value => `${+(+value).toFixed(3)}px`;
  groundUnder(K, cam);
  const world = el('div', '', cam);
  set(world, {position: 'absolute', left: '0', top: '0', width: px(W), height: px(H), transformOrigin: '0 0'});
  const k = Math.min((H * 0.9) / (SCREEN.h + 2 * BEZEL), (W * 0.9) / (SCREEN.w + 2 * BEZEL));
  const x0 = (W - SCREEN.w * k) / 2, y0 = (H - SCREEN.h * k) / 2;
  const phone = phoneFrame(K, world, {x: x0, y: y0, k, finish: s.finish, ground: blank});
  const put = (parent, x, y, w, h, style = {}) => {
    const node = el('div', '', parent);
    set(node, {position: 'absolute', left: pt(x), top: pt(y), ...(w === undefined ? {} : {width: pt(w)}), ...(h === undefined ? {} : {height: pt(h)}), ...style});
    return node;
  };
  const sign = (parent, name, size, colour, style = {}) => {
    const node = el('div', '', parent);
    set(node, {width: pt(size), height: pt(size), flex: 'none', ...style});
    node.innerHTML = `<svg viewBox="0 0 24 24" width="100%" height="100%" aria-hidden="true" style="display:block"><path d="${SIGNS[name]}" fill="none" stroke="${colour}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    return node;
  };
  const words = (parent, text, style) => { const node = el('div', '', parent, text); node.setAttribute('dir', 'auto'); set(node, {whiteSpace: 'nowrap', lineHeight: '1', ...style}); return node; };

  // The home screen under everything, drawn on a canvas until the browser has opened over it.
  const icon = DESK_BROWSERS[kind], scale = SCREEN.w / POINTS;
  const canvas = launch ? el('canvas', '', phone.screen) : null;
  let home = null, splash = null;
  if (canvas) {
    const sharp = 2 * (K.previewScale ?? 1);
    canvas.width = Math.round(SCREEN.w * k * sharp); canvas.height = Math.round(SCREEN.h * k * sharp);
    set(canvas, {position: 'absolute', left: '0', top: '0', width: px(SCREEN.w * k), height: px(SCREEN.h * k)});
    // What the app shows while it opens: its empty page.
    splash = cam.ownerDocument.createElement('canvas');
    splash.width = 8; splash.height = 16;
    const g = splash.getContext('2d'); g.fillStyle = blank; g.fillRect(0, 0, 8, 16);
    K.defer(phoneMenu({doc: cam.ownerDocument, aspect: SCREEN.w / SCREEN.h, ...menuOf({apps: s.apps, icon}), colours: deskColours({accent, palette}), font: K.fontFamily}).then(made => { home = made; }));
  }
  const hero = heroOf(POINTS * SCREEN.h / SCREEN.w);

  // The browser: a layer over the home screen that is there once the app has opened.
  const layer = el('div', '', phone.screen);
  set(layer, {position: 'absolute', left: '0', top: '0', width: px(SCREEN.w * k), height: px(SCREEN.h * k), opacity: launch ? '0' : '1'});
  const page = el('div', '', layer);
  set(page, {position: 'absolute', left: '0', top: '0', width: pt(SCREEN.w), height: pt(SCREEN.h), transformOrigin: '0 0', transform: `scale(${k.toFixed(5)})`, background: blank, overflow: 'hidden'});
  const room = put(page, mobile.page.x, mobile.page.y, mobile.page.w, mobile.page.h, {overflow: 'hidden', background: blank});
  const sheet = put(room, 0, 0, mobile.page.w, undefined, {opacity: '0', background: '#ffffff'});
  let picture = null;
  if (s.image) {
    picture = el('img', '', sheet);
    picture.alt = ''; picture.src = K.images?.[s.image]?.src ?? s.image;
    set(picture, {width: '100%', height: 'auto', display: 'block'});
    K.defer(picture.decode().catch(() => { throw new Error(`browser-open: ${s.image}: the picture did not load`); }));
  } else {
    // A site as a phone shows it: one column, its name and a menu, the headline, a button, a picture in its colours.
    const ink = '#15161c', grey = '#e4e5ea', pad = 20, rtl = /[֐-ࣿיִ-ﻼ]/.test(title);
    set(sheet, {height: pt(mobile.page.h)});
    const nav = put(sheet, pad, 14, mobile.page.w - 2 * pad, 32, {display: 'flex', alignItems: 'center', gap: pt(10)});
    set(el('div', '', nav), {width: pt(22), height: pt(22), borderRadius: pt(7), background: accent, flex: 'none'});
    words(nav, site, {fontSize: pt(18), fontWeight: '800', color: ink, marginRight: 'auto'});
    sign(nav, 'menu', 22, ink, {transform: 'rotate(90deg)'});
    const lead = put(sheet, pad, 74, mobile.page.w - 2 * pad, undefined, rtl ? {direction: 'rtl'} : {});
    const headline = el('div', '', lead, title);
    headline.setAttribute('dir', 'auto');
    set(headline, {fontSize: pt(34), fontWeight: '800', lineHeight: '1.06', letterSpacing: '-0.025em', color: ink, overflowWrap: 'anywhere'});
    for (const w of [0.94, 0.72]) set(el('div', '', lead), {width: `${w * 100}%`, height: pt(10), borderRadius: pt(5), background: grey, marginTop: pt(14)});
    set(el('div', '', lead), {width: pt(150), height: pt(46), borderRadius: pt(23), background: accent, marginTop: pt(24)});
    const colours = deskColours({accent, palette});
    put(sheet, pad, Math.max(lead.offsetTop + lead.offsetHeight + 34, 330), mobile.page.w - 2 * pad, mobile.page.h, {borderRadius: pt(20),
      background: `radial-gradient(120% 90% at 18% 12%, ${colours[1] ?? accent}, transparent 60%), radial-gradient(110% 90% at 88% 30%, ${colours[2] ?? accent}, transparent 62%), ${accent}`});
  }
  // Over the page: the strip the clock stands in, and the browser's bars.
  put(page, 0, 0, SCREEN.w, mobile.status, {background: theme.screen});
  let cancel = null, buttons = [];
  if (chrome) {
    put(page, mobile.bar.x, mobile.bar.y, mobile.bar.w, mobile.bar.h, {background: theme.screen, boxShadow: `0 ${pt(0.5)} 0 ${theme.line}`});
    cancel = words(page, 'Cancel', {position: 'absolute', right: pt(18), top: pt(mobile.field.y + mobile.field.h / 2 - 8.5), fontSize: pt(17), color: accent, opacity: '0'});
    const tools = put(page, mobile.tools.x, mobile.tools.y, mobile.tools.w, mobile.tools.h, {background: theme.bar, boxShadow: `0 ${pt(-0.5)} 0 ${theme.line}`,
      display: 'flex', justifyContent: 'space-around', alignItems: 'flex-start', paddingTop: pt(14), boxSizing: 'border-box'});
    for (const name of ['back', 'forward', 'plus', 'tabs', 'menu']) sign(tools, name, 24, name === 'forward' ? theme.line : theme.ink);
  } else {
    put(page, mobile.bar.x, mobile.bar.y, mobile.bar.w, mobile.bar.h, {background: `linear-gradient(${dark ? 'rgba(28,28,30,0)' : 'rgba(255,255,255,0)'}, ${theme.bar} 30%)`});
    buttons = mobile.buttons.map((button, i) => {
      const node = put(page, button.x, button.y, button.size, button.size, {borderRadius: '50%', background: theme.bar, boxShadow: `0 ${pt(2)} ${pt(10)} rgba(0,0,0,.12)`, display: 'flex', alignItems: 'center', justifyContent: 'center'});
      sign(node, i ? 'menu' : 'back', 22, theme.ink, i ? {transform: 'rotate(90deg)'} : {});
      return node;
    });
  }
  // The address field: its words at rest, the typed address with its caret, and once the page is in the site's name behind a lock.
  const field = put(page, mobile.field.x, mobile.field.y, mobile.field.w, mobile.field.h, {borderRadius: pt(mobile.field.radius), background: chrome ? theme.chip : theme.bar,
    boxShadow: chrome ? 'none' : `0 ${pt(2)} ${pt(12)} rgba(0,0,0,.14)`, overflow: 'hidden', outlineStyle: 'solid', outlineColor: accent, outlineWidth: '0', outlineOffset: pt(-2)});
  const size = mobile.field.size, inset = 16, left = inset + 17 + 8;
  const lead = sign(field, 'search', 17, theme.dim, {position: 'absolute', left: pt(inset), top: '50%', marginTop: pt(-8.5)});
  const hint = words(field, s.placeholder ?? 'Search or type a URL', {position: 'absolute', left: pt(left), right: pt(inset), top: '50%', marginTop: pt(-size / 2), fontSize: pt(size), color: theme.dim, overflow: 'hidden', textOverflow: 'clip'});
  // The bar's words before anything is typed give way to the address the moment typing begins: no line to read.
  hint.setAttribute('data-layout-ignore', '');
  const lane = put(field, left, 0, mobile.editing.w - left - inset, undefined, {top: '0', bottom: '0', height: 'auto', overflow: 'hidden'});
  const flow = put(lane, 0, 0, undefined, size * 1.24, {top: '50%', marginTop: pt(-size * 0.62), width: 'max-content', whiteSpace: 'pre', fontSize: pt(size), lineHeight: pt(size * 1.24), color: theme.ink});
  const caret = el('span', '', flow);
  set(caret, {width: pt(2), height: pt(size * 1.2), borderRadius: pt(1), background: accent});
  const typing = createTyping(K, flow, {text: s.url, caret, unit: 'codepoint', id: 'browser-open-url'});
  typing.measure();
  const shown = put(field, 0, 0, undefined, undefined, {right: '0', bottom: '0', display: 'flex', alignItems: 'center', justifyContent: chrome ? 'flex-start' : 'center', gap: pt(6), paddingLeft: pt(chrome ? inset : 0), opacity: '0'});
  sign(shown, 'lock', 14, theme.dim);
  words(shown, host, {fontSize: pt(size), fontWeight: '500', color: theme.ink});
  const progress = chrome
    ? put(page, 0, mobile.bar.y + mobile.bar.h - 2.5, SCREEN.w, 2.5, {background: accent, transformOrigin: '0 0', opacity: '0'})
    : put(field, 0, undefined, undefined, 2.5, {left: '0', right: '0', bottom: '0', background: accent, transformOrigin: '0 0', opacity: '0'});
  // A finger's touch on the address, where it stands at rest.
  const spot = put(page, mobile.field.x + mobile.field.w * 0.5 - 22, mobile.field.y + mobile.field.h / 2 - 22, 44, 44, {borderRadius: '50%', background: `radial-gradient(${theme.touch}, ${theme.touch} 55%, transparent 72%)`, opacity: '0'});
  // The keyboard, under the screen's foot until it rises.
  const keys = mountKeyboard(K, page, {y: mobile.keys, w: SCREEN.w, theme: dark ? 'dark' : 'light', go: 'go', accent});
  phoneStatus(K, layer, {k, clock: s.clock ?? '9:41', ink: theme.ink, line: theme.dim, island: false});
  phoneIsland(K, phone.screen, k);

  // The camera, over the phone in the screen's points.
  const view = {w: W, h: H}, toPx = rect => ({x: x0 + rect.x * k, y: y0 + rect.y * k, w: rect.w * k, h: rect.h * k});
  const whole = {x: -BEZEL, y: -BEZEL, w: SCREEN.w + 2 * BEZEL, h: SCREEN.h + 2 * BEZEL, inset: BEZEL};
  const camera = createCamera({view, duration: len, flash: 0, stops: phoneShotsOf({mobile, phone: whole, view: {w: W / k, h: H / k}, times: t, launch}).map(shot => ({at: shot.at, move: shot.move, pull: shot.pull, push: shot.push, pose: lookAt(toPx(shot.rect), view, {fill: shot.fill, most: 4})}))});
  const presses = keyPresses(s.url), count = typing.length, span = t.typeTo - t.typeFrom;
  let most = null;

  return l => {
    const state = camera.at(l);
    set(world, {transform: camera.css(state), filter: state.blur > 0.4 ? `blur(${Math.min(state.blur, 12).toFixed(2)}px)` : 'none'});
    const up = smooth(l / 0.6);
    set(phone.body, {transform: `translateY(${px((1 - up) * 20 * k)}) scale(${(0.97 + 0.03 * up).toFixed(4)})`});
    if (canvas) {
      // The browser's icon touched and pressed, then opening over the whole screen with its empty page.
      const opening = clamp((l - t.open) / (t.opened - t.open)), tap = touching ? Math.sin(Math.PI * clamp((l - t.click + 0.12) / 0.36)) : 0;
      const gone = l > t.opened + 0.3;
      canvas.style.visibility = gone ? 'hidden' : 'visible';
      if (home && !gone) {
        const g = canvas.getContext('2d'), f = canvas.width / POINTS;
        g.setTransform(f, 0, 0, f, 0, 0);
        home(g, {touch: tap, press: Math.max(tap, 0), opened: opening, content: splash});
      }
      layer.style.opacity = smooth((l - t.opened + 0.1) / 0.2).toFixed(3);
    }
    // The address: touched, taken up over the keyboard, typed key by key, sent, and down again with the site's name.
    const at = fieldAt(l, {mobile, times: t}), lift = keyboardAt(l, t), editing = l >= t.focus && l < t.enter, loaded = smooth((l - t.enter) / 0.18);
    set(field, {left: pt(at.x), top: pt(at.y), width: pt(at.w), height: pt(at.h), outlineWidth: !chrome && editing ? pt(2) : '0',
      background: editing ? (chrome ? theme.chip : dark ? '#2C2C2E' : '#FFFFFF') : chrome ? theme.chip : theme.bar});
    set(keys.board, {transform: `translateY(${pt((1 - lift) * (KEYBOARD.h + 4))})`});
    for (const button of buttons) button.style.opacity = (1 - at.up).toFixed(3);
    if (cancel) cancel.style.opacity = at.up.toFixed(3);
    const tap = touching ? Math.sin(Math.PI * clamp((l - t.focus + 0.1) / 0.3)) : 0;
    set(spot, {opacity: (0.9 * tap).toFixed(3), transform: `scale(${(1.3 - 0.3 * tap).toFixed(4)})`});
    const typed = l < t.typeFrom ? 0 : Math.min(count, Math.floor(count * (l - t.typeFrom) / span) + 1);
    typing.reveal(typed);
    caret.style.visibility = editing && (l >= t.typeFrom && l < t.typeTo || Math.floor((l - t.focus) / 0.5) % 2 === 0) ? 'visible' : 'hidden';
    const end = typing.caretAt(typed).x + caret.offsetWidth, roomNow = at.w - left - inset;
    set(lane, {width: pt(roomNow)});
    set(flow, {transform: `translateX(${pt(-Math.max(0, end - roomNow))})`});
    set(hint, {opacity: typed || loaded > 0 ? '0' : '1', textAlign: chrome || at.up > 0.5 ? 'start' : 'center', left: pt(chrome || at.up > 0.5 ? left : 0), right: pt(chrome || at.up > 0.5 ? inset : 0)});
    lane.style.opacity = (1 - loaded).toFixed(3);
    lead.style.opacity = (chrome || at.up > 0.5 ? 1 - loaded : 0).toFixed(3);
    shown.style.opacity = loaded.toFixed(3);
    // The keys: each character pressed as it is typed, its bubble over it for a moment, the other layer shown
    // first when a digit or a sign comes after letters (or a letter after them), and the key that goes at the Enter.
    const {layer: board, pressed} = keysAt(l, presses, {from: t.typeFrom, step: span / count});
    for (const id in pressed) pressed[id] = 1 - smooth(1 - pressed[id]);
    const sent = l - t.enter;
    if (sent >= -0.04 && sent < 0.2) pressed.go = 1 - smooth(sent / 0.2);
    keys.press(pressed, board);
    const load = clamp((l - t.enter) / (t.shown - t.enter + 0.25));
    set(progress, {transform: `scaleX(${(1 - (1 - load) ** 2.2).toFixed(4)})`, opacity: (l > t.enter ? 1 - smooth((l - t.shown - 0.2) / 0.2) : 0).toFixed(3)});
    // The page comes in once it has loaded, and a page taller than the screen is read down slowly.
    const come = smooth((l - t.shown) / 0.45);
    if (most === null && (!picture || picture.naturalWidth)) most = picture ? Math.min(Math.max(0, mobile.page.w * picture.naturalHeight / picture.naturalWidth - mobile.page.h), mobile.page.h * 0.8) : 0;
    set(sheet, {opacity: come.toFixed(3), transform: `translateY(${pt((1 - come) * 14 - scrollAt(l, {times: t, most: most ?? 0, len}))})`});
  };
}
