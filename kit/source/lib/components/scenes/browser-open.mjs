import metadata from '../metadata.mjs';
import {createCamera, lookAt, smooth, clamp} from '../camera/camera.mjs';
import {DESK_BESIDE, DESK_THEMES, deskApp, deskApps, deskColours, mountDesk, windowShadow} from '../desk.mjs';
import {dockTile} from '../dock.mjs';
import {windowAt} from '../document.mjs';
import {browserWindow, hopAt, hostOf, pointerAt, scrollAt, shotsOf} from '../browser.mjs';
import {pointerNode} from '../pointer.mjs';
import {createTyping} from '../typing.mjs';

// What a page is before it loads, by the window's theme.
const BLANK = {light: '#fbfbfd', dark: '#202126'};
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
export const factory = ({p, cam, accent, palette, K}) => {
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
};
