import metadata from '../metadata.mjs';
import {createCamera, lookAt, rectIn, smooth, clamp} from '../camera/camera.mjs';
import {DESK_APPS, DESK_BESIDE, deskAddress, deskColours, deskLayout, deskScreen} from '../desk.mjs';
import {SHEET, viewerWindow, pageTops, leafStops, leafEvents, scrollAt, pageAt, windowAt, pointerAt, shotsOf} from '../document.mjs';

// The viewer's own colours by theme; a sheet is white in both.
const THEMES = {
  dark: {bar: '#2c2d33', side: '#232429', area: '#3a3b42', ink: '#f2f2f5', dim: '#9d9fab', line: 'rgba(255,255,255,.08)', chip: 'rgba(255,255,255,.1)'},
  light: {bar: '#f1f1f4', side: '#e6e6ea', area: '#d5d6dc', ink: '#1b1c22', dim: '#6d6f7b', line: 'rgba(0,0,0,.1)', chip: 'rgba(0,0,0,.07)'},
};
const PAPER = {ink: '#15161c', text: '#2c2e38', dim: '#8b8e9b', line: '#d9dbe3', head: '#b9bcc8', figure: '#e9eaef'};
// A marker's own yellow, whatever the film's colours: it must show on white under dark words.
const MARKER = '#ffe14d';
const DOTS = ['#ff5f57', '#febc2e', '#28c840'];
// The same number for the same place, between 0 and 1: what looks like chance and is not.
const seeded = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };

/**
 * A document opened on a computer and read: a pointer double-clicks a file on a desktop,
 * a viewer's window grows out of its icon, the document is leafed down to what matters
 * and the camera closes in on it while a marker goes over the words. The desktop is a
 * picture and a list of words (../desk.mjs), the same a laptop's screen shows before
 * this scene; the window, the leafing, the pointer and the shots are a model
 * (../document.mjs), the camera the shared one (../camera). Every frame comes from the
 * scene's time alone.
 */
export const factory = ({p, cam, accent, palette, K}) => {
  const {W, H, el, set, px} = K;
  const s = p.scene, def = metadata['doc-open'], len = p.ldur ?? p.dur, t = def.times(s, len, p.beatLen);
  const pages = def.items(s), n = pages.length, place = def.markPlace(s), read = def.focusPage(s);
  const theme = THEMES[s.theme] ?? THEMES.dark, onAccent = K.textOn(accent);
  const world = el('div', '', cam);
  set(world, {position: 'absolute', left: '0', top: '0', width: px(W), height: px(H), transformOrigin: '0 0'});
  const put = (parent, x, y, w, h, style = {}) => {
    const node = el('div', '', parent);
    set(node, {position: 'absolute', left: px(x), top: px(y), ...(w === undefined ? {} : {width: px(w)}), ...(h === undefined ? {} : {height: px(h)}), ...style});
    return node;
  };
  const picture = (parent, path, fit = 'cover') => {
    const img = el('img', '', parent);
    img.alt = ''; img.src = K.images?.[path]?.src ?? path;
    set(img, {width: '100%', height: '100%', objectFit: fit, objectPosition: '50% 0', display: 'block'});
    K.defer(img.decode().catch(() => { throw new Error(`doc-open: ${path}: the picture did not load`); }));
    return img;
  };

  // The desktop: its shapes are one picture, its words are written over it.
  const size = s.enter === 'stood' ? deskScreen(W, H) : {width: W, height: H};
  const screen = {x: (W - size.width) / 2, y: (H - size.height) / 2, w: size.width, h: size.height};
  const given = {W, H, ...size, colours: deskColours({accent, palette}), file: s.file, beside: s.beside ?? DESK_BESIDE, apps: s.apps ?? DESK_APPS, clock: s.clock ?? '9:41'};
  const desk = deskLayout({...given, screen}), u = desk.u, icon = desk.files.find(item => item.own);
  const wallpaper = el('img', '', world);
  wallpaper.alt = ''; wallpaper.src = deskAddress(given);
  set(wallpaper, {position: 'absolute', left: px(screen.x), top: px(screen.y), width: px(screen.w), height: px(screen.h), display: 'block'});
  K.defer(wallpaper.decode().catch(() => {}));
  // The file that is opened is selected at the first press: a plate under its icon and its name on the accent.
  const plate = put(world, icon.x - 9 * u, icon.y - 7 * u, icon.size + 18 * u, icon.size + 12 * u, {borderRadius: px(11 * u), background: 'rgba(255,255,255,.17)', opacity: '0'});
  world.insertBefore(plate, wallpaper.nextSibling);
  let name = null, tag = null;
  for (const label of desk.labels) {
    const node = put(world, label.x, label.y, undefined, undefined, {transform: `translate(${label.align === 'center' ? '-50%' : '-100%'},-50%)`, fontSize: px(label.size), fontWeight: String(label.weight), lineHeight: '1', color: '#ffffff', whiteSpace: 'nowrap', textShadow: `0 ${px(u)} ${px(5 * u)} rgba(0,0,0,.55)`}), words = el('span', '', node, label.text);
    words.setAttribute('dir', 'auto');
    if (label.file) {
      name = node;
      tag = put(world, label.x - node.offsetWidth / 2 - 8 * u, label.y - 13 * u, node.offsetWidth + 16 * u, 26 * u, {borderRadius: px(7 * u), background: accent, opacity: '0'});
      world.insertBefore(tag, node);
    }
  }
  // The viewer's name in the bar, once it is open.
  const app = put(world, desk.bar.x + 60 * u, desk.bar.y + desk.bar.h / 2, undefined, undefined, {transform: 'translateY(-50%)', fontSize: px(15 * u), fontWeight: '700', lineHeight: '1', color: '#ffffff', whiteSpace: 'nowrap', opacity: '0'});
  el('span', '', app, s.app ?? 'Viewer').setAttribute('dir', 'auto');

  // The window: its title bar, the strip of small pages, and the room the document scrolls in.
  const win = viewerWindow(W, H), {sheet, area} = win, k = sheet.k, {tops} = pageTops(n, win);
  const frame = put(world, 0, 0, win.w, win.h, {transformOrigin: '0 0', borderRadius: px(win.radius), overflow: 'hidden', background: theme.area, visibility: 'hidden',
    boxShadow: `0 ${px(26 * u)} ${px(70 * u)} rgba(0,0,0,.55), 0 0 0 ${px(Math.max(1, u))} rgba(255,255,255,.1)`});
  const room = put(frame, win.side, win.title, area.w, area.h, {overflow: 'hidden'}), column = put(room, 0, 0, area.w, undefined);
  const marks = [], drawn = [];
  let focus = null;
  const sheets = pages.map((page, i) => {
    const kind = def.kindOf(page), node = put(column, sheet.x - area.x, tops[i], sheet.w, sheet.h, {background: '#ffffff', overflow: 'hidden', boxShadow: `0 ${px(3 * u)} ${px(14 * u)} rgba(0,0,0,.35)`});
    if (kind === 'image') { picture(node, page.image); return {node, kind}; }
    if (kind === 'draw') {
      K.defer(K.drawnScreen({path: page.draw, width: 1240, height: 1754, len, seen: 0}).then(made => { set(made.element, {width: '100%', height: '100%', display: 'block'}); node.append(made.element); drawn.push(made); }));
      return {node, kind};
    }
    const body = put(node, SHEET.margin * k, SHEET.margin * k, (SHEET.w - 2 * SHEET.margin) * k, undefined);
    // Words as they are written; the marked ones a word at a time, so the marker goes along the line.
    const write = (parent, text, field) => {
      parent.setAttribute('dir', 'auto');
      if (!(place && place.page === i && place.field === field)) { parent.append(text); return; }
      parent.append(text.slice(0, place.from));
      const parts = s.mark.split(/(?<=\s)/u);
      parts.forEach(part => {
        const word = el('span', '', parent, part);
        set(word, {backgroundImage: `linear-gradient(${MARKER},${MARKER})`, backgroundRepeat: 'no-repeat', backgroundPosition: '0 62%', backgroundSize: '0% 86%'});
        marks.push(word);
      });
      parent.append(text.slice(place.from + s.mark.length));
    };
    const block = (style, text, field) => { const item = el('div', '', body); set(item, {overflowWrap: 'anywhere', ...style}); if (text !== undefined) write(item, text, field); return item; };
    if (page.title !== undefined) block({fontSize: px(29 * k), fontWeight: '800', lineHeight: '1.16', letterSpacing: '-0.015em', color: PAPER.ink, marginBottom: px(16 * k)}, page.title, 'title');
    if (page.text !== undefined) String(page.text).split('\n').forEach((line, j) => { if (line.trim()) block({fontSize: px(13.5 * k), fontWeight: '400', lineHeight: '1.6', color: PAPER.text, marginBottom: px(11 * k)}, line, `text.${j}`); });
    (page.list ?? []).forEach((line, j) => {
      const row = block({display: 'flex', gap: px(9 * k), fontSize: px(13.5 * k), lineHeight: '1.6', color: PAPER.text, marginBottom: px(5 * k)});
      set(el('div', '', row), {flex: 'none', width: px(5.5 * k), height: px(5.5 * k), borderRadius: '50%', background: accent, marginTop: px(8 * k)});
      const words = el('div', '', row); set(words, {minWidth: '0', overflowWrap: 'anywhere'}); write(words, line, `list.${j}`);
    });
    if (page.figure !== undefined) {
      picture(block({aspectRatio: '16 / 9', borderRadius: px(5 * k), overflow: 'hidden', background: PAPER.figure, marginTop: px(8 * k), marginBottom: px(8 * k)}), page.figure);
      if (page.caption !== undefined) block({fontSize: px(10.5 * k), lineHeight: '1.45', color: PAPER.dim, marginBottom: px(12 * k)}, page.caption, 'caption');
    }
    // What is left of the sheet is text nobody reads: grey lines in paragraphs, the last of each short.
    const written = body.childElementCount > 0, pitch = 20 * k, most = (SHEET.h - 2 * SHEET.margin - SHEET.foot) * k;
    let y = written ? body.offsetHeight + 12 * k : 0, row = 0, left = 0;
    if (!written) { put(body, 0, 4 * k, body.offsetWidth * 0.46, 15 * k, {borderRadius: px(3 * k), background: PAPER.head}); y = 44 * k; }
    for (; y + 7 * k <= most; y += pitch, row++) {
      if (left === 0) { left = 3 + Math.floor(seeded(i + 1, row) * 4); if (row) continue; }
      left--;
      put(body, 0, y, body.offsetWidth * (left ? 0.93 + 0.07 * seeded(i + 2, row) : 0.3 + 0.5 * seeded(i + 3, row)), 6.5 * k, {borderRadius: px(3 * k), background: PAPER.line});
    }
    const foot = put(node, SHEET.margin * k, (SHEET.h - 36) * k, (SHEET.w - 2 * SHEET.margin) * k, undefined, {display: 'flex', justifyContent: 'space-between', fontSize: px(9.5 * k), lineHeight: '1', color: PAPER.dim, whiteSpace: 'nowrap'});
    el('span', '', foot, s.file).setAttribute('dir', 'auto'); el('span', '', foot, String(i + 1));
    return {node, kind, body, written};
  });
  // What the camera comes to, in the pixels of its sheet: the marked words, the part of the page the film
  // names, the first lines of a written page, or the upper part of a picture.
  {
    const on = sheets[read], share = (x, y, w, h) => ({x: x * sheet.w, y: y * sheet.h, w: w * sheet.w, h: h * sheet.h});
    if (marks.length) {
      const boxes = marks.map(word => rectIn(sheets[place.page].node, word)), x0 = Math.min(...boxes.map(box => box.x)), y0 = Math.min(...boxes.map(box => box.y));
      focus = {x: x0, y: y0, w: Math.max(...boxes.map(box => box.x + box.w)) - x0, h: Math.max(...boxes.map(box => box.y + box.h)) - y0};
    } else if (Number.isFinite(s.focus?.w)) focus = share(s.focus.x, s.focus.y, s.focus.w, s.focus.h);
    else if (on.written) { const first = rectIn(on.node, on.body.firstElementChild), second = on.body.children[1]?.offsetHeight ?? 0; focus = {...first, h: first.h + Math.min(second, sheet.h * 0.12)}; }
    else focus = share(0.1, 0.08, 0.8, 0.28);
  }
  const stops = leafStops(n, win, {page: read, y: focus.y, h: focus.h}), events = leafEvents(stops, t), ended = stops.at(-1) ?? 0;
  const seen = {x: sheet.x + focus.x, y: area.y + tops[read] + focus.y - ended, w: focus.w, h: focus.h};

  // The title bar: three dots, the file's name, the page it is on and the size it is shown at.
  const bar = put(frame, 0, 0, win.w, win.title, {background: theme.bar, boxShadow: `inset 0 ${px(-Math.max(1, u))} 0 ${theme.line}`, display: 'flex', alignItems: 'center', justifyContent: 'center'});
  DOTS.forEach((colour, i) => put(bar, (18 + 21 * i) * u, win.title / 2 - 6.5 * u, 13 * u, 13 * u, {borderRadius: '50%', background: colour}));
  const title = el('div', '', bar, s.file);
  title.setAttribute('dir', 'auto');
  set(title, {fontSize: px(15 * u), fontWeight: '600', lineHeight: '1', color: theme.ink, whiteSpace: 'nowrap'});
  const tools = el('div', '', bar);
  set(tools, {position: 'absolute', right: px(16 * u), top: '0', height: px(win.title), display: 'flex', alignItems: 'center', gap: px(8 * u)});
  const chip = text => { const node = el('div', '', tools, text); set(node, {padding: `${px(6 * u)} ${px(10 * u)}`, borderRadius: px(7 * u), background: theme.chip, fontSize: px(13 * u), fontWeight: '600', lineHeight: '1', color: theme.ink, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums'}); return node; };
  const counter = chip(`1 / ${n}`);
  chip('100%');
  // The strip of small pages, the one in the window ringed.
  const small = {w: 78 * u, h: 78 * u * SHEET.h / SHEET.w, pitch: 78 * u * SHEET.h / SHEET.w + 34 * u, top: 20 * u};
  let strip = null, thumbs = [];
  if (win.side) {
    const side = put(frame, 0, win.title, win.side, area.h, {background: theme.side, overflow: 'hidden', boxShadow: `inset ${px(-Math.max(1, u))} 0 0 ${theme.line}`});
    strip = put(side, 0, 0, win.side, undefined);
    thumbs = pages.map((page, i) => {
      const node = put(strip, (win.side - small.w) / 2, small.top + i * small.pitch, small.w, small.h, {background: '#ffffff', borderRadius: px(2 * u), overflow: 'hidden', outlineStyle: 'solid', outlineColor: accent, outlineOffset: px(3 * u), outlineWidth: '0'});
      if (def.kindOf(page) === 'image') picture(node, page.image);
      else {
        const titled = page?.title !== undefined || def.kindOf(page) !== 'written';
        if (titled) put(node, small.w * 0.12, small.h * 0.11, small.w * 0.5, small.h * 0.045, {background: PAPER.head});
        for (let row = 0; row < 9; row++) put(node, small.w * 0.12, small.h * (0.24 + 0.07 * row), small.w * (row % 4 === 3 ? 0.4 : 0.76), small.h * 0.022, {background: PAPER.line});
      }
      const number = put(strip, 0, small.top + i * small.pitch + small.h + 9 * u, win.side, undefined, {textAlign: 'center', fontSize: px(11 * u), fontWeight: '600', lineHeight: '1', color: theme.dim});
      number.textContent = String(i + 1);
      return node;
    });
  }

  // The pointer: a vector, its tip at the node's own corner.
  let pointer = null;
  if (s.pointer !== false) {
    pointer = put(world, 0, 0, 26 * u, 39 * u, {transformOrigin: '0 0', opacity: '0', filter: `drop-shadow(0 ${px(2 * u)} ${px(3 * u)} rgba(0,0,0,.55))`});
    pointer.innerHTML = '<svg viewBox="0 0 24 36" width="100%" height="100%" aria-hidden="true" style="display:block;overflow:visible"><path d="M1 1v25.500l6-5.700 4.300 10.200 5-2.100-4.300-10h8.500z" fill="#0c0c0e" stroke="#fff" stroke-width="2" stroke-linejoin="round"/></svg>';
  }

  const view = {w: W, h: H};
  const camera = createCamera({view, duration: len, flash: 0, stops: shotsOf({W, H, win, focus: seen, times: t, part: !marks.length && Number.isFinite(s.focus?.w), rtl: /[\u0590-\u08FF\uFB1D-\uFEFC]/.test(s.mark ?? pages[read]?.title ?? pages[read]?.text ?? '')}).map(shot => ({at: shot.at, move: shot.move, pull: shot.pull, push: shot.push, pose: lookAt(shot.rect, view, {fill: shot.fill, most: 4})}))});
  const step = sheet.h + sheet.gap;

  return l => {
    const state = camera.at(l);
    set(world, {transform: camera.css(state), filter: state.blur > 0.4 ? `blur(${Math.min(state.blur, 12).toFixed(2)}px)` : 'none'});
    // The file is selected at the first press and stays so.
    const chosen = l >= t.click;
    plate.style.opacity = chosen ? '1' : '0';
    tag.style.opacity = chosen ? '1' : '0';
    name.style.color = chosen ? onAccent : '#ffffff';
    name.style.textShadow = chosen ? 'none' : `0 ${px(u)} ${px(5 * u)} rgba(0,0,0,.55)`;
    app.style.opacity = smooth((l - t.open) / 0.2).toFixed(3);
    // The window grows out of the file's icon.
    const grown = (l - t.open) / (t.opened - t.open), at = windowAt(win, icon, grown);
    set(frame, {visibility: grown > 0 ? 'visible' : 'hidden', opacity: at.opacity.toFixed(3), transform: `translate(${px(at.x)},${px(at.y)}) scale(${at.scale.toFixed(5)})`});
    const scroll = scrollAt(events, l), on = pageAt(scroll, n, win);
    set(column, {transform: `translateY(${px(-scroll)})`});
    counter.textContent = `${on + 1} / ${n}`;
    if (strip) {
      // The strip follows the document, so the ringed page stays in it.
      const far = Math.max(0, small.top * 2 + n * small.pitch - 34 * u - area.h);
      set(strip, {transform: `translateY(${px(-clamp((scroll / step) * small.pitch - (area.h - small.pitch) / 2, 0, far))})`});
      thumbs.forEach((node, i) => { node.style.outlineWidth = i === on ? px(2.5 * u) : '0'; });
    }
    for (const made of drawn) made.at(l);
    // The marker goes over the words one after another, from the moment the camera has come.
    const each = (t.marked - t.arrive) / Math.max(1, marks.length);
    marks.forEach((word, i) => { word.style.backgroundSize = `${(100 * smooth((l - t.arrive - i * each) / (each * 1.4))).toFixed(2)}% 86%`; });
    if (pointer) {
      const hand = pointerAt(l, {W, H, icon, win, times: t});
      set(pointer, {transform: `translate(${px(hand.x)},${px(hand.y)}) scale(${(1 - 0.14 * hand.press).toFixed(4)})`, opacity: hand.opacity.toFixed(3)});
    }
  };
};
