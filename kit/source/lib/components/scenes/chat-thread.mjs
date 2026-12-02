import metadata from '../metadata.mjs';
import {createCamera, lookAt, land, smooth, clamp} from '../camera/camera.mjs';
import {avatarFor, avatarsFor, avatarPicture, isAvatar} from '../avatars.mjs';
import {groundUnder} from '../device-ground.mjs';
import {phoneFrame, BEZEL} from '../phone-frame.mjs';
import {SCREEN, THREAD, PHOTO, COMPOSER, HEADER, bubblePath, layoutThread, scrollEvents, scrollAt, shotsOf} from '../thread.mjs';

// The colours of the messenger by theme. What I send is the film's accent; nothing names a messenger.
const THEMES = {
  light: {screen: '#FFFFFF', theirs: '#E9E9EB', ink: '#000000', label: '#8A8A8E', status: '#7C7C80', control: '#FFFFFF', hint: '#C2C2C4', glyph: '#A8ACB4', line: '#A3A3A6', shadow: 'rgba(0,0,0,.09)', land: '#F3F0E9', block: '#E9E4DA', street: '#FFFFFF', casing: '#DCD6CA', park: '#CBE8C1', water: '#A9D4F6'},
  dark: {screen: '#000000', theirs: '#262628', ink: '#FFFFFF', label: '#8D8D93', status: '#8D8D93', control: '#1C1C1E', hint: '#6A6A70', glyph: '#6A6A70', line: '#6A6A70', shadow: 'rgba(0,0,0,.4)', land: '#2C2C2E', block: '#333336', street: '#3A3A3C', casing: '#242426', park: '#2F4A33', water: '#24405C'},
};
// Who writes in a group: a colour each, in the order they first write.
const FACES = ['#D9572B', '#3B5BA5', '#8E44AD', '#2E7D5B', '#C2416B', '#B7791F'];
const HEART = '#FF2D55';
const DOTS = {w: 58, h: 38};
// A place somebody shares: a card with a drawn map over the place's name and address.
const PLACE = {w: 240, h: 178.6, map: 134, pin: {x: 127, y: 46.5}};
const RTL = /[\u0590-\u08FF\uFB1D-\uFEFC]/;
const safe = text => String(text).replace(/[&<>"]/g, sign => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[sign]));
const initial = name => ([...String(name ?? '').trim()][0] ?? '?').toUpperCase();

/**
 * A conversation in a messenger on a phone, cut like an edit: messages arrive after their
 * typing dots, the thread scrolls, the last reply is typed into the field and sent, the
 * word under it appears and a reaction lands on it, while the camera cuts between
 * close-ups and the whole phone. The thread is a model (../thread.mjs), the camera the
 * shared one (../camera), the phone a frame (../phone-frame.mjs); the measures and the
 * motion are ported from Tella's iMessage skills (SOURCE.json). Every frame comes from
 * the scene's time alone.
 */
export const factory = ({p, cam, accent, K}) => {
  const {W, H, el, set, px} = K;
  const s = p.scene, def = metadata['chat-thread'], len = p.ldur ?? p.dur, t = def.times(s, len, p.beatLen);
  const theme = THEMES[s.theme] ?? THEMES.light, framed = s.frame !== 'none', items = def.items(s), last = items.length - 1;
  const group = items.some(item => item.from !== undefined), onAccent = K.textOn(accent);
  groundUnder(K, cam);
  const world = el('div', '', cam);
  set(world, {position: 'absolute', left: '0', top: '0', width: px(W), height: px(H), transformOrigin: '0 0'});
  const out = framed ? BEZEL : 0, k = Math.min((H * 0.9) / (SCREEN.h + 2 * out), (W * 0.9) / (SCREEN.w + 2 * out));
  const x0 = (W - SCREEN.w * k) / 2, y0 = (H - SCREEN.h * k) / 2;
  const phone = phoneFrame(K, world, {x: x0, y: y0, k, frame: framed, finish: s.finish, ground: theme.screen}), screen = phone.screen;

  // Everything below is said in the screen's points.
  const put = (parent, x, y, w, h, style = {}) => {
    const node = el('div', '', parent);
    set(node, {position: 'absolute', left: px(x * k), top: px(y * k), ...(w === undefined ? {} : {width: px(w * k)}), ...(h === undefined ? {} : {height: px(h * k)}), ...style});
    return node;
  };
  const type = (node, size, weight, colour, extra = {}) => set(node, {fontSize: px(size * k), fontWeight: String(weight), color: colour, lineHeight: '1.3333', letterSpacing: '-0.02em', whiteSpace: 'nowrap', ...extra});
  const draw = (parent, x, y, w, h, inner, style = {}) => {
    const node = put(parent, x, y, w, h, style);
    node.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="100%" height="100%" style="display:block;overflow:visible">${inner}</svg>`;
    return node;
  };
  const disc = (parent, cx, cy, r, fill, style = {}) => put(parent, cx - r, cy - r, 2 * r, 2 * r, {borderRadius: '50%', background: fill, ...style});
  const soft = `0 ${px(3 * k)} ${px(15 * k)} ${theme.shadow}`;
  const picture = (parent, path, at = '50% 50%') => {
    const img = el('img', '', parent);
    img.alt = ''; img.src = K.images?.[path]?.src ?? path;
    set(img, {width: '100%', height: '100%', objectFit: 'cover', objectPosition: at, display: 'block'});
    K.defer(img.decode().catch(() => {}));
    return img;
  };
  // Somebody's face in a circle: their photo, one of the kit's faces by its name, or the face their own
  // name picks. `plain` is a circle with an initial: a group has no face of its own.
  const face = (parent, cx, cy, r, name, given, {plain = false, colour} = {}) => {
    const node = disc(parent, cx, cy, r, colour ?? 'linear-gradient(#A8ADBA, #868B99)', {overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center'});
    if (given && !isAvatar(given)) picture(node, given, '50% 28%');   // a portrait is cut round its face, in the upper part of a photo
    else if (given || !plain) { const drawn = avatarPicture(given ?? avatarFor(name)); set(node, {background: drawn.ground}); picture(node, drawn.src); }
    else type(el('div', '', node, initial(name)), r * 0.88, 600, '#FFFFFF', {letterSpacing: '0'});
    return node;
  };

  // The thread: a window on a sheet that scrolls.
  // What scrolls out of the window goes softly, at its top and at its foot.
  const fade = `linear-gradient(to bottom, transparent 0, #000 ${px(11 * k)}, #000 calc(100% - ${px(11 * k)}), transparent 100%)`;
  const windowed = put(screen, 0, THREAD.top, SCREEN.w, THREAD.bottom - THREAD.top, {overflow: 'hidden', maskImage: fade, webkitMaskImage: fade});
  const sheet = put(windowed, 0, -THREAD.top, SCREEN.w, SCREEN.h);
  const front = put(screen, 0, 0, SCREEN.w, SCREEN.h);
  const stamp = put(sheet, 0, THREAD.first - 24, SCREEN.w, undefined, {textAlign: 'center'});
  type(el('div', '', stamp, s.clock ?? '9:41'), 11, 600, theme.label, {letterSpacing: '-0.01em'});

  const people = [...new Set(items.filter(item => !item.me && item.from !== undefined).map(item => item.from))];
  const colourOf = name => FACES[people.indexOf(name) % FACES.length];
  // The faces of those who write in a group, by name: a photo or one of the kit's; without one, the face the name picks.
  const chosen = Object.fromEntries((s.people ?? []).filter(person => person?.avatar).map(person => [person.name, person.avatar]));
  const pictureOf = {...avatarsFor(people.filter(name => !chosen[name]), Object.values(chosen).filter(isAvatar)), ...chosen};
  // A message as it is measured: words in a bubble, or one or two pictures.
  const made = items.map((item, i) => {
    const me = Boolean(item.me), node = el('div', '', t.typed && i === last ? front : sheet);
    set(node, {position: 'absolute', transformOrigin: me ? '100% 100%' : '0 100%'});
    if (item.place) {
      // The map is drawn, never a picture of a real one: streets that lean a little, a park, water, a pin.
      const {name, address} = item.place, id = K.uid(`place-${i}`), across = y => `M-5 ${y + 0.55}L245 ${y - 26.95}`, down = x => `M${x - 0.5} -5L${x + 14.6} 139`;
      const streets = [across(38), across(128), down(30), down(90), down(150), down(205)].join('');
      const blocks = [[58, 58], [118, 52], [178, 45], [64, 104], [124, 98], [184, 91]].map(([x, y]) => `<rect x="${x - 19}" y="${y - 10}" width="38" height="20" rx="1.5" transform="rotate(-6 ${x} ${y})" fill="${theme.block}"/>`).join('');
      const side = RTL.test(name) ? 'end' : 'start', left = side === 'end' ? PLACE.w - 14.2 : 14.2;
      draw(node, 0, 0, PLACE.w, PLACE.h, `<defs><clipPath id="${id}"><path d="${bubblePath(PLACE.w, PLACE.h, true)}"${me ? '' : ` transform="translate(${PLACE.w} 0) scale(-1 1)"`}/></clipPath></defs>
<g clip-path="url(#${id})"><rect width="${PLACE.w}" height="${PLACE.h + 8}" fill="${theme.theirs}"/><rect width="${PLACE.w}" height="${PLACE.map}" fill="${theme.land}"/>
<path d="M128 -2H242V22L128 34Z" fill="${theme.park}"/><path d="M-2 110L26 107L30 136H-2Z" fill="${theme.water}"/>${blocks}
<g clip-path="none"><path d="${streets}" fill="none" stroke="${theme.casing}" stroke-width="6.4"/><path d="${streets}" fill="none" stroke="${theme.street}" stroke-width="5"/>
<path d="${across(84)}" fill="none" stroke="#E9CB6C" stroke-width="8.6"/><path d="${across(84)}" fill="none" stroke="#FCE38F" stroke-width="7.1"/></g>
<rect y="${PLACE.map}" width="${PLACE.w}" height="${PLACE.h - PLACE.map + 8}" fill="${theme.theirs}"/>
<ellipse cx="${PLACE.pin.x}" cy="${PLACE.pin.y + 26.3}" rx="7.15" ry="2.45" fill="#000" opacity=".22"/><path d="M${PLACE.pin.x} ${PLACE.pin.y + 10}V${PLACE.pin.y + 26.3}" stroke="#9A9AA0" stroke-width="2"/>
<circle cx="${PLACE.pin.x}" cy="${PLACE.pin.y}" r="11.6" fill="#FF3B30"/><circle cx="${PLACE.pin.x}" cy="${PLACE.pin.y}" r="4.1" fill="#FFFFFF"/>
<text x="${PLACE.pin.x + 16}" y="${PLACE.pin.y + 3.3}" font-size="9.3" font-weight="700" fill="#C7332B">${safe(name)}</text>
<text x="${left}" y="155.2" text-anchor="${side}" font-size="14.5" font-weight="600" letter-spacing="-0.23" fill="${theme.ink}">${safe(name)}</text>
<text x="${left}" y="169.8" text-anchor="${side}" font-size="11" fill="${theme.status}">${safe(address)}</text></g>`);
      return {node, me, from: item.from, w: PLACE.w, h: PLACE.h};
    }
    if (item.text === undefined) {
      const paths = item.images ?? [item.image];
      set(node, {width: px(PHOTO.w * k), height: px(PHOTO.h * k), borderRadius: px(PHOTO.radius * k), overflow: 'hidden', display: 'flex', gap: px(PHOTO.between * k), background: theme.theirs});
      for (const path of paths) { const tile = el('div', '', node); set(tile, {flex: '1 1 0', minWidth: '0', height: '100%'}); picture(tile, path); }
      return {node, me, from: item.from, w: PHOTO.w, h: PHOTO.h, tail: false};
    }
    const text = el('div', '', node, item.text);
    text.setAttribute('dir', 'auto');
    type(text, 16.5, 400, me ? onAccent : theme.ink, {whiteSpace: 'normal', overflowWrap: 'anywhere', position: 'relative', width: 'max-content', maxWidth: px((THREAD.most - 2 * THREAD.pad) * k), padding: `${px(9 * k)} ${px(THREAD.pad * k)}`});
    return {node, text, me, from: item.from, w: text.offsetWidth / k, h: Math.max(THREAD.one, text.offsetHeight / k)};
  });
  const {rows, scroll} = layoutThread(made, {group, status: true, react: t.react !== undefined});
  const events = scrollEvents(rows, scroll, t, {dots: DOTS.h}), ended = scroll.at(-1) ?? 0;
  made.forEach((item, i) => {
    const row = rows[i], onFront = item.node.parentNode === front;
    set(item.node, {left: px(row.x * k), top: px((row.y - (onFront ? ended : 0)) * k), width: px(row.w * k), height: px(row.h * k)});
    if (item.text) {
      const back = draw(item.node, 0, 0, row.w, row.h, `<path d="${bubblePath(row.w, row.h, row.tail)}" fill="${row.me ? accent : theme.theirs}"/>`, row.me ? {} : {transform: 'scaleX(-1)'});
      item.node.insertBefore(back, item.text);
    }
    if (row.label !== undefined) {
      item.label = put(sheet, row.x + THREAD.pad, row.label);
      type(el('div', '', item.label, item.from), 11, 600, colourOf(item.from), {letterSpacing: '-0.01em'});
    }
    if (row.face) item.face = face(sheet, row.face.x + row.face.size / 2, row.face.y + row.face.size / 2, row.face.size / 2, item.from, pictureOf[item.from]);
    // The dots that say somebody is writing stand where their message will.
    if (t.dots[i] !== undefined) {
      const pill = put(sheet, row.x, row.y, DOTS.w, DOTS.h, {transformOrigin: '0 100%'});
      disc(pill, 3.2, 35.6, 5.6, theme.theirs); disc(pill, -1.4, 42.6, 2.6, theme.theirs);
      put(pill, 0, 0, DOTS.w, DOTS.h, {borderRadius: px(19 * k), background: theme.theirs});
      item.pill = pill;
      item.dots = [0, 1, 2].map(n => disc(pill, 15.3 + 12.5 * n, 19, 4.25, '#8E8E93'));
    }
  });

  // The word under my last message, and what lands on the last message.
  const end = rows[last], endTop = end.y - (t.typed ? ended : 0), endHost = t.typed ? front : sheet;
  let status = null;
  if (t.status !== undefined) {
    status = put(endHost, 0, endTop + end.h + 6.6, 375, undefined, {textAlign: 'right'});
    type(el('div', '', status, s.status ?? 'Delivered'), 11, 600, theme.status, {letterSpacing: '-0.01em'});
  }
  let tapback = null, glyph = null;
  if (t.react !== undefined) {
    const side = end.me ? 1 : -1, cx = end.me ? end.x + 1 : end.x + end.w - 1, cy = endTop - 12;
    tapback = put(endHost, cx - 30, cy - 30, 60, 60, {transformOrigin: `${px((30 + 12.8 * side) * k)} ${px((30 + 15.6) * k)}`});
    disc(tapback, 30, 30, 17.5, theme.screen); disc(tapback, 30 + 12.8 * side, 45.6, 3.9, theme.screen);
    disc(tapback, 30, 30, 16, theme.theirs); disc(tapback, 30 + 12.8 * side, 45.6, 2.5, theme.theirs);
    const kind = s.react ?? 'heart';
    if (kind === 'heart') glyph = draw(tapback, 22.5, 23.5, 15, 14, `<path d="M7.5 13.6C3.2 10.3 0.4 7.6 0.4 4.5C0.4 2.2 2.1 0.5 4.2 0.5C5.6 0.5 6.8 1.2 7.5 2.3C8.2 1.2 9.4 0.5 10.8 0.5C12.9 0.5 14.6 2.2 14.6 4.5C14.6 7.6 11.8 10.3 7.5 13.6Z" fill="${HEART}"/>`);
    else if (kind === 'like') glyph = draw(tapback, 22.5, 22.5, 15, 15, `<path d="M1 6.8H3.6V14H1ZM4.8 14V6.5L8 1C9.3 1.1 10 2.1 9.7 3.4L9.2 5.6H12.7C13.7 5.6 14.4 6.5 14.2 7.5L13.2 12.6C13 13.4 12.3 14 11.5 14Z" fill="${HEART}"/>`);
    else { glyph = put(tapback, 14, 22, 32, 16, {textAlign: 'center'}); type(el('div', '', glyph, kind === 'haha' ? 'HA HA' : '!!'), kind === 'haha' ? 8.5 : 14, 800, HEART, {lineHeight: px(16 * k), letterSpacing: '0'}); }
  }

  // The header: back, who it is with, and the status bar over it.
  const stroke = (colour, width) => `fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"`;
  disc(screen, HEADER.back.x, HEADER.back.y, HEADER.back.r, theme.control, {boxShadow: soft});
  draw(screen, 0, 0, SCREEN.w, 120, `<path d="M39.2 72.3L31.3 80.4L39.2 88.4" ${stroke(theme.ink, 2.35)}/>`);
  disc(screen, 357, HEADER.back.y, HEADER.back.r, theme.control, {boxShadow: soft});
  draw(screen, 0, 0, SCREEN.w, 120, `<rect x="345.6" y="72.9" width="16.6" height="15.2" rx="3.6" ${stroke(theme.ink, 1.85)}/><path d="M362.2 78.2L368.8 74.4V86.6L362.2 82.8" ${stroke(theme.ink, 1.85)}/>`);
  face(screen, HEADER.avatar.x, HEADER.avatar.y, HEADER.avatar.r, s.name, s.avatar, {plain: group, colour: group ? accent : undefined});
  const pillRow = put(screen, 0, HEADER.pill.top, SCREEN.w, HEADER.pill.h, {display: 'flex', justifyContent: 'center'});
  const pill = el('div', '', pillRow);
  set(pill, {display: 'flex', alignItems: 'center', height: '100%', padding: `0 ${px(HEADER.pill.pad * k)}`, borderRadius: px((HEADER.pill.h / 2) * k), background: theme.control, boxShadow: soft});
  type(el('div', '', pill, s.name), 16.5, 700, theme.ink);
  const bar = put(screen, 0, 19.5, 142, undefined, {textAlign: 'center'});
  type(el('div', '', bar, s.clock ?? '9:41'), 16.5, 650, theme.ink, {letterSpacing: '-0.01em'});
  draw(screen, 0, 0, SCREEN.w, 50, [4.6, 6.8, 9.2, 11.6].map((h, n) => `<rect x="${283.2 + 4.9 * n}" y="${35 - h}" width="3.2" height="${h}" rx="1" fill="${theme.ink}"/>`).join('')
    + [[0, 4.1], [6.2, 8.2], [10.2, 12.3]].map(([a, b]) => { const at = (r, deg) => `${(317.25 + r * Math.sin(deg * Math.PI / 180)).toFixed(2)} ${(35.6 - r * Math.cos(deg * Math.PI / 180)).toFixed(2)}`; return `<path d="M${at(a, -40)}L${at(b, -40)}A${b} ${b} 0 0 1 ${at(b, 40)}L${at(a, 40)}${a ? `A${a} ${a} 0 0 0 ${at(a, -40)}` : ''}Z" fill="${theme.ink}"/>`; }).join('')
    + `<rect x="334.6" y="23.6" width="22.6" height="11.8" rx="3.6" fill="none" stroke="${theme.line}"/><rect x="336.6" y="25.6" width="18.6" height="7.8" rx="1.9" fill="${theme.ink}"/><path d="M358.6 27.6V31.4" ${stroke(theme.line, 1.4)}/>`);
  if (framed) put(screen, 135.5, 12.6, 122, 36.6, {borderRadius: px(18.3 * k), background: '#000000'});
  put(screen, (SCREEN.w - 134) / 2, 839, 134, 5, {borderRadius: px(2.5 * k), background: theme.ink});

  // The field: what is typed into it, the caret and the button that sends it.
  disc(screen, COMPOSER.plus.x, COMPOSER.plus.y, COMPOSER.plus.r, theme.control, {boxShadow: soft});
  draw(screen, COMPOSER.plus.x - 7.4, COMPOSER.plus.y - 7.4, 14.8, 14.8, `<path d="M7.4 0V14.8M0 7.4H14.8" ${stroke(theme.ink, 2)}/>`);
  put(screen, COMPOSER.x, COMPOSER.y, COMPOSER.w, COMPOSER.h, {borderRadius: px((COMPOSER.h / 2) * k), background: theme.control, boxShadow: soft});
  // A line of Arabic or Hebrew is typed from the field's right edge, the caret at its left end.
  const rtl = RTL.test(items[last].me && items[last].text ? items[last].text : s.placeholder ?? '');
  const line = put(screen, COMPOSER.text, COMPOSER.y, 250, COMPOSER.h, {display: 'flex', alignItems: 'center', overflow: 'hidden', direction: rtl ? 'rtl' : 'ltr'});
  const mic = draw(screen, 350, 783, 15, 20, `<rect x="4.4" y="1.6" width="6.2" height="10.6" rx="3.1" ${stroke(theme.glyph, 1.5)}/><path d="M1.9 8.6C1.9 15.4 13.1 15.4 13.1 8.6M7.5 13.7V18.2" ${stroke(theme.glyph, 1.5)}/>`);
  let typed = null, caret = null, send = null, widths = [];
  if (t.typed) {
    const words = String(items[last].text), run = el('div', '', line);
    // The caret stands before the field's own word until something is typed.
    set(run, {display: 'flex', alignItems: 'center', flex: 'none', marginRight: px(1.5 * k)});
    typed = el('span', '', run);
    typed.setAttribute('dir', 'auto');
    type(typed, 16.5, 400, theme.ink, {whiteSpace: 'pre'});
    caret = el('div', '', run);
    set(caret, {width: px(1.9 * k), height: px(21.2 * k), borderRadius: px(k), background: accent, flex: 'none', marginLeft: px(0.6 * k)});
    // How wide the line is after each letter, measured once: a line longer than the field slides under its edge.
    const letters = [...words];
    widths = letters.map((_, n) => { typed.textContent = letters.slice(0, n + 1).join(''); return typed.offsetWidth; });
    typed.textContent = '';
    typed.letters = letters; typed.run = run;
    send = disc(screen, COMPOSER.send.x, COMPOSER.send.y, COMPOSER.send.r, accent);
    draw(send, COMPOSER.send.r - 6.5, COMPOSER.send.r - 6.5, 13, 13, `<path d="M6.5 12.5V1M1 6.2L6.5 0.8L12 6.2" ${stroke(onAccent, 2.4)}/>`);
  }
  const hint = el('div', '', line, s.placeholder ?? 'Message');
  type(hint, 16.5, 400, theme.hint);
  screen.append(front);

  // The edit: the shots of the camera, from the thread as it stands.
  const view = {w: W, h: H}, toPx = rect => ({x: x0 + rect.x * k, y: y0 + rect.y * k, w: rect.w * k, h: rect.h * k});
  const shots = shotsOf({rows, scroll, times: t, phone: {x: -out, y: -out, w: SCREEN.w + 2 * out, h: SCREEN.h + 2 * out}, still: s.camera === 'still', view: {w: W / k, h: H / k}, most: 7.2 / k});
  const camera = createCamera({view, duration: len, stops: shots.map(shot => ({at: shot.at, cut: shot.cut, move: shot.move, pull: shot.pull, push: shot.push,
    pose: lookAt(toPx(shot.rect), view, {fill: shot.fill, most: shot.whole ? Infinity : 7.2 / k})}))});

  return l => {
    const state = camera.at(l);
    set(world, {transform: camera.css(state), filter: state.blur > 0.4 ? `blur(${Math.min(state.blur, 16).toFixed(2)}px)` : 'none'});
    // The phone is there from the first frame and comes up to its place.
    const up = smooth(l / 0.6);
    set(phone.body, {transform: `translateY(${px((1 - up) * 20 * k)}) scale(${(0.97 + 0.03 * up).toFixed(4)})`});
    set(sheet, {transform: `translateY(${px(-scrollAt(events, l) * k)})`});
    made.forEach((item, i) => {
      const at = t.at[i], since = l - at, rising = t.typed && i === last;
      if (rising) {
        // My reply rises out of the field into its place.
        const way = smooth(since / 0.42), row = rows[i];
        const dx = (COMPOSER.text - THREAD.pad - row.x) * (1 - way), dy = (COMPOSER.y + (COMPOSER.h - row.h) / 2 - (row.y - ended)) * (1 - way);
        set(item.node, {visibility: since >= 0 ? 'visible' : 'hidden', transform: `translate(${px(dx * k)},${px(dy * k)})`});
      } else set(item.node, {visibility: since >= 0 ? 'visible' : 'hidden', opacity: clamp(since / 0.1).toFixed(3), transform: `scale(${(0.62 + 0.38 * land(since / 0.34)).toFixed(4)})`});
      // In a group the name comes with the first message of a run and the picture with its last.
      for (const node of [item.face, item.label]) if (node) set(node, {visibility: since >= 0 ? 'visible' : 'hidden', opacity: clamp(since / 0.15).toFixed(3)});
      if (item.pill) {
        const from = t.dots[i], on = l >= from && since < 0.12;
        set(item.pill, {visibility: on ? 'visible' : 'hidden', opacity: (1 - clamp(since / 0.12)).toFixed(3), transform: `scale(${(0.6 + 0.4 * land((l - from) / 0.3) * (1 - clamp(since / 0.12))).toFixed(4)})`});
        item.dots.forEach((dot, n) => { const phase = (((l - from - n * 0.15) / 0.6) % 1 + 1) % 1; dot.style.opacity = (0.38 + 0.57 * Math.sin(Math.PI * phase) ** 2).toFixed(3); });
      }
    });
    if (status) status.style.opacity = clamp((l - t.status) / 0.25).toFixed(3);
    if (tapback) {
      const since = l - t.react, beat = since > 0.3 && since < 0.62 ? Math.sin(Math.PI * (since - 0.3) / 0.32) * 0.16 : 0;
      set(tapback, {visibility: since >= 0 ? 'visible' : 'hidden', transform: `scale(${(0.3 + 0.7 * land(since / 0.36)).toFixed(4)})`});
      set(glyph, {transform: `scale(${(0.5 + 0.5 * land(since / 0.3) + beat).toFixed(4)})`});
    }
    if (typed) {
      const sent = l >= t.at[last], count = sent ? 0 : Math.floor(clamp((l - t.typeFrom) / (t.typeTo - t.typeFrom)) * typed.letters.length + 1e-6);
      typed.textContent = typed.letters.slice(0, count).join('');
      const over = count ? Math.max(0, widths[count - 1] + 4 * k - line.clientWidth) : 0;
      set(typed.run, {transform: `translateX(${px(rtl ? over : -over)})`});
      hint.style.display = count ? 'none' : '';
      // The caret stands still while letters come and blinks while nothing is typed.
      const writing = l >= t.typeFrom - 0.15, blink = l < t.typeFrom || l >= t.typeTo ? (Math.floor(l / 0.5) % 2 === 0) : true;
      caret.style.visibility = writing && blink ? 'visible' : 'hidden';
      const pop = land((l - t.typeFrom) / 0.22), dip = 1 - 0.14 * Math.sin(Math.PI * clamp((l - (t.at[last] - 0.2)) / 0.2)), gone = smooth((l - t.at[last]) / 0.2);
      set(send, {visibility: l >= t.typeFrom && gone < 1 ? 'visible' : 'hidden', opacity: (1 - gone).toFixed(3), transform: `scale(${((0.4 + 0.6 * pop) * dip * (1 - 0.5 * gone)).toFixed(4)})`});
      mic.style.visibility = l >= t.typeFrom && gone < 1 ? 'hidden' : 'visible';
    }
  };
};
