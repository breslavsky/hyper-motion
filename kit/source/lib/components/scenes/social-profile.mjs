import metadata from '../metadata.mjs';
import {createCamera, lookAt, land, smooth, clamp} from '../camera/camera.mjs';
import {avatarFor, avatarPicture, isAvatar} from '../avatars.mjs';
import {groundUnder} from '../device-ground.mjs';
import {phoneFrame, phoneStatus, BEZEL} from '../phone-frame.mjs';
import {SCREEN, WINDOW, PAD, WORDS, STORY, THEMES, layoutProfile, shotsOf, countText} from '../profile.mjs';

// A screen of an app is set in the screen's own type, whatever the film's font is.
const FONT = '"Geist", "Onest", "Cairo", system-ui, sans-serif';
const RTL = /[֐-ࣿיִ-ﻼ]/;
const pt = value => `${+(+value).toFixed(3)}px`;
const stroke = (colour, width = 1.8) => `fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"`;
// The signs of the app, drawn in a box of 24: ours, not a network's own glyphs.
const HOUSE = 'M4 10.5L12 3.5L20 10.5V20H14.8V14.5H9.2V20H4Z';
const SIGNS = {
  back: c => `<path d="M15 5L8 12L15 19" ${stroke(c, 2.2)}/>`,
  bell: c => `<path d="M6 16.5V11A6 6 0 0 1 18 11V16.5L19.5 18.5H4.5ZM10 20.6A2.2 2.2 0 0 0 14 20.6" ${stroke(c)}/>`,
  dots: c => [5, 12, 19].map(x => `<circle cx="${x}" cy="12" r="1.7" fill="${c}"/>`).join(''),
  search: c => `<circle cx="10.8" cy="10.8" r="6.3" ${stroke(c)}/><path d="M15.6 15.6L20.3 20.3" ${stroke(c)}/>`,
  link: c => `<path d="M10.5 13.5A3.5 3.5 0 0 0 15.5 13.5L18.5 10.5A3.5 3.5 0 0 0 13.5 5.5L12.5 6.5M13.5 10.5A3.5 3.5 0 0 0 8.5 10.5L5.5 13.5A3.5 3.5 0 0 0 10.5 18.5L11.5 17.5" ${stroke(c, 2)}/>`,
  person: c => `<circle cx="10" cy="8" r="3.5" ${stroke(c)}/><path d="M3.5 19.5C4.1 16.3 6.7 14.5 10 14.5C11 14.5 12 14.700 12.800 15M18 13.500V19.500M15 16.500H21" ${stroke(c)}/>`,
  grid: c => `<rect x="3.500" y="3.500" width="17" height="17" rx="2" ${stroke(c, 1.6)}/><path d="M3.500 9.200H20.500M3.500 14.800H20.500M9.200 3.500V20.500M14.800 3.500V20.500" ${stroke(c, 1.6)}/>`,
  reels: c => `<rect x="3.500" y="3.500" width="17" height="17" rx="4.500" ${stroke(c, 1.6)}/><path d="M3.500 8.500H20.500M8 3.500L10.800 8.500M13.500 3.500L16.300 8.500" ${stroke(c, 1.6)}/><path d="M10.300 11.800V16.800L14.700 14.300Z" fill="${c}"/>`,
  tagged: c => `<path d="M4.500 20V8.500A2 2 0 0 1 6.500 6.500H8.700L12 3.500L15.300 6.500H17.500A2 2 0 0 1 19.500 8.500V20Z" ${stroke(c, 1.6)}/><circle cx="12" cy="11.800" r="2.300" ${stroke(c, 1.6)}/><path d="M7.800 19.600C8.300 17.300 10 16 12 16C14 16 15.700 17.300 16.200 19.600" ${stroke(c, 1.6)}/>`,
  home: c => `<path d="${HOUSE}" ${stroke(c)}/>`,
  plus: c => `<rect x="3.500" y="3.500" width="17" height="17" rx="4.500" ${stroke(c)}/><path d="M12 8V16M8 12H16" ${stroke(c)}/>`,
  people: c => `<circle cx="9" cy="7.800" r="3.200" ${stroke(c)}/><path d="M3 19C3.500 16 5.900 14.200 9 14.200C12.100 14.200 14.500 16 15 19ZM15.600 11.200A2.600 2.600 0 1 0 15.600 6.200M17.300 14.400C19.300 14.900 20.600 16.400 21 19" ${stroke(c)}/>`,
  video: c => `<rect x="3" y="5" width="18" height="13" rx="3" ${stroke(c)}/><path d="M10.300 9V14L14.700 11.500Z" fill="${c}"/><path d="M8 21H16" ${stroke(c)}/>`,
  menu: c => `<path d="M4 7H20M4 12H20M4 17H20" ${stroke(c, 2)}/>`,
  bubble: c => `<path d="M12 4C7.400 4 4 7.200 4 11.300C4 13.500 5 15.400 6.600 16.700V20L9.600 18.400C10.400 18.600 11.200 18.700 12 18.700C16.600 18.700 20 15.500 20 11.300C20 7.200 16.600 4 12 4Z" fill="${c}"/>`,
  add: c => `<path d="M12 5.500V18.500M5.500 12H18.500" ${stroke(c, 2.4)}/>`,
  check: c => `<path d="M5.500 12.500L10 17L18.500 7.500" ${stroke(c, 2.4)}/>`,
  down: c => `<path d="M6.500 9.500L12 15L17.500 9.500" ${stroke(c, 2.2)}/>`,
  work: c => `<rect x="3.500" y="7.500" width="17" height="12" rx="2" ${stroke(c)}/><path d="M9 7.500V5.500A1 1 0 0 1 10 4.500H14A1 1 0 0 1 15 5.500V7.500M3.500 12.500H20.500" ${stroke(c)}/>`,
  study: c => `<path d="M2.500 9.500L12 5L21.500 9.500L12 14ZM6.500 11.800V16C8 17.400 9.900 18 12 18C14.100 18 16 17.400 17.500 16V11.800" ${stroke(c)}/>`,
  place: c => `<path d="M12 21C12 21 18.500 15 18.500 10A6.500 6.500 0 0 0 5.500 10C5.500 15 12 21 12 21Z" ${stroke(c)}/><circle cx="12" cy="10" r="2.300" ${stroke(c)}/>`,
  heart: c => `<path d="M12 19.800C6.800 16 3.700 13 3.700 9.400C3.700 6.900 5.600 5 8 5C9.600 5 11.100 5.900 12 7.200C12.900 5.900 14.400 5 16 5C18.400 5 20.300 6.900 20.300 9.400C20.300 13 17.200 16 12 19.800Z" ${stroke(c)}/>`,
  clock: c => `<circle cx="12" cy="12" r="8.500" ${stroke(c)}/><path d="M12 7.500V12L15 14" ${stroke(c)}/>`,
};
// The tick of a checked account: a rosette with a check in it, in a box of 20.
const badge = colour => `${Array.from({length: 8}, (_, i) => `<circle cx="${(10 + 5.5 * Math.cos(i * Math.PI / 4)).toFixed(2)}" cy="${(10 + 5.5 * Math.sin(i * Math.PI / 4)).toFixed(2)}" r="3.5" fill="${colour}"/>`).join('')}<circle cx="10" cy="10" r="6.4" fill="${colour}"/><path d="M6.7 10.2L9 12.5L13.5 7.7" ${stroke('#FFFFFF', 1.9)}/>`;
// A name with @, a tag with # and a link stand in the network's own colour: the words in pieces.
const pieces = text => String(text).split(/((?:^|(?<=[\s(]))(?:[@#][\p{L}\p{N}_]+(?:\.[\p{L}\p{N}_]+)*|https?:\/\/\S+))/u).filter(Boolean).map(piece => ({text: piece, tag: /^(?:[@#]|https?:)/.test(piece)}));

/**
 * A profile of a social network on a phone: whose it is, their counts, a few words about
 * them, the button that follows them and their pictures, read by a camera that cuts to
 * who it is, glides down the page, stays on the button as it is pressed and stands back
 * while the page scrolls up to the pictures. The page is a model (../profile.mjs), the
 * camera the shared one (../camera), the phone a frame (../phone-frame.mjs), as in
 * `chat-thread`. Every frame comes from the scene's time alone.
 */
export const factory = ({p, cam, accent, K}) => {
  const {W, H, el, set, px} = K;
  const s = p.scene, def = metadata['social-profile'], len = p.ldur ?? p.dur, t = def.times(s, len, p.beatLen);
  const network = s.network === 'facebook' ? 'facebook' : 'instagram', fb = network === 'facebook';
  const theme = THEMES[network][s.theme] ?? THEMES[network].light, framed = s.frame !== 'none', words = {...WORDS, ...(s.words ?? {})};
  const story = s.story !== false, follows = s.follow !== false, wide = SCREEN.w - 2 * PAD;
  groundUnder(K, cam);
  const world = el('div', '', cam);
  set(world, {position: 'absolute', left: '0', top: '0', width: px(W), height: px(H), transformOrigin: '0 0'});
  const out = framed ? BEZEL : 0, k = Math.min((H * 0.9) / (SCREEN.h + 2 * out), (W * 0.9) / (SCREEN.w + 2 * out));
  const x0 = (W - SCREEN.w * k) / 2, y0 = (H - SCREEN.h * k) / 2;
  const phone = phoneFrame(K, world, {x: x0, y: y0, k, frame: framed, finish: s.finish, ground: theme.screen});
  // The page is laid out in the screen's points and scaled whole, so its words break the same at every size.
  const page = el('div', '', phone.screen);
  set(page, {position: 'absolute', left: '0', top: '0', width: pt(SCREEN.w), height: pt(SCREEN.h), transformOrigin: '0 0', transform: `scale(${k.toFixed(5)})`, fontFamily: FONT, color: theme.ink});

  const put = (parent, x, y, w, h, style = {}) => {
    const node = el('div', '', parent);
    set(node, {position: 'absolute', left: pt(x), top: pt(y), ...(w === undefined ? {} : {width: pt(w)}), ...(h === undefined ? {} : {height: pt(h)}), ...style});
    return node;
  };
  const svg = (inner, box = 24) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${box} ${box}" width="100%" height="100%" style="display:block;overflow:visible">${inner}</svg>`;
  const sign = (parent, x, y, size, inner, box = 24) => { const node = put(parent, x, y, size, size); node.innerHTML = svg(inner, box); return node; };
  // A sign that stands in a row with words, not at a place of its own.
  const inline = (parent, size, inner, box = 24) => { const node = el('div', '', parent); set(node, {flex: 'none', width: pt(size), height: pt(size)}); node.innerHTML = svg(inner, box); return node; };
  const type = (node, size, weight, colour, line, extra = {}) => { set(node, {fontSize: pt(size), fontWeight: String(weight), color: colour, lineHeight: pt(line), letterSpacing: '-0.01em', whiteSpace: 'nowrap', ...extra}); return node; };
  // A line that is too long for its place is set smaller, whole: a name is never cut.
  const fit = (node, size, room) => { if (node.offsetWidth > room) node.style.fontSize = pt(Math.max(size * 0.6, size * room / node.offsetWidth)); return node; };
  const row = (parent, box, style = {}) => put(parent, box.x, box.y, box.w, box.h, {display: 'flex', alignItems: 'center', gap: pt(5), ...style});
  const picture = (parent, path, at = '50% 50%') => {
    const img = el('img', '', parent);
    img.alt = ''; img.src = K.images?.[path]?.src ?? path;
    set(img, {width: '100%', height: '100%', objectFit: 'cover', objectPosition: at, display: 'block'});
    K.defer(img.decode().catch(() => {}));
    return img;
  };
  // Where a picture was not given: the film's accent, a little of it, a little different each time.
  const tint = i => `color-mix(in srgb, ${accent} ${[22, 38, 14, 30, 46, 18, 34, 26, 42][i % 9]}%, ${theme.media})`;
  // What has not loaded yet is a bone of a skeleton, as the app shows it: a grey shape a soft light runs across.
  // One light crosses the whole page, so every bone says where it stands on the screen (`x`).
  const bones = [], [grey, shine] = s.theme === 'dark' ? ['#1F1F22', '#303034'] : ['#E2E2E6', '#F3F3F5'];
  const bone = (parent, x, y, w, h, radius, at = x) => { const node = put(parent, x, y, w, h, {borderRadius: radius, background: grey}); bones.push({node, x: at}); return node; };
  // Their face in a circle: their picture, one of the kit's faces, or the face their name picks.
  const face = (parent, cx, cy, r) => {
    const node = put(parent, cx - r, cy - r, 2 * r, 2 * r, {borderRadius: '50%', overflow: 'hidden', background: theme.media, transformOrigin: '50% 50%'});
    if (s.avatar && !isAvatar(s.avatar)) picture(node, s.avatar, '50% 28%');
    else { const drawn = avatarPicture(s.avatar ?? avatarFor(s.name)); set(node, {background: drawn.ground}); picture(node, drawn.src); }
    return node;
  };
  // Words with names, tags and links in the network's colour, and the ones a marker runs under.
  const write = (parent, text, marked) => {
    const at = marked === undefined ? -1 : text.indexOf(marked), runs = at < 0 ? [[text, false]] : [[text.slice(0, at), false], [marked, true], [text.slice(at + marked.length), false]];
    let marker = null;
    for (const [run, on] of runs) {
      if (!run) continue;
      const host = on ? el('span', '', parent) : parent;
      if (on) marker = host;
      for (const piece of pieces(run)) { const span = el('span', '', host, piece.text); if (piece.tag) span.style.color = theme.tag; }
    }
    return marker;
  };

  // The page: a window on a sheet that scrolls, between the app's bar and its tabs.
  const windowed = put(page, 0, WINDOW.top, SCREEN.w, WINDOW.floor - WINDOW.top, {overflow: 'hidden'});
  const sheet = put(windowed, 0, -WINDOW.top, SCREEN.w, SCREEN.h);
  const text = fb ? {size: 15, line: 20} : {size: 14, line: 18.5};
  // The words about them are measured at the width they have, then the page is laid out.
  let bio = null, marker = null;
  if (s.bio !== undefined) {
    bio = put(sheet, PAD, 0, wide);
    bio.setAttribute('dir', 'auto');
    type(bio, text.size, 400, theme.ink, text.line, {whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', letterSpacing: '-0.005em'});
    marker = write(bio, String(s.bio), s.highlight);
  }
  // The marker over the words that matter: a soft plate behind each line of them, as tall as the words, measured
  // where the words really stand, so it goes over them line after line and stops at their last letter.
  let marks = [];
  if (marker) {
    const frame = bio.getBoundingClientRect(), by = frame.width / bio.offsetWidth || 1, back = RTL.test(marker.textContent);
    // Word by word, so a line's plate ends at its last letter and not at the space the line was broken on.
    const lines = [], walk = document.createTreeWalker(marker, NodeFilter.SHOW_TEXT), range = document.createRange();
    for (let node = walk.nextNode(); node; node = walk.nextNode()) for (const word of node.data.matchAll(/\S+/g)) {
      range.setStart(node, word.index); range.setEnd(node, word.index + word[0].length);
      for (const rect of range.getClientRects()) {
        if (rect.width < 0.5) continue;
        const box = {x: (rect.left - frame.left) / by, y: (rect.top - frame.top) / by, w: rect.width / by, h: rect.height / by}, line = lines.find(other => Math.abs(other.y - box.y) < box.h / 2);
        if (!line) { lines.push(box); continue; }
        const right = Math.max(line.x + line.w, box.x + box.w);
        line.x = Math.min(line.x, box.x); line.w = right - line.x;
      }
    }
    lines.sort((a, b) => a.y - b.y);
    const whole = lines.reduce((sum, line) => sum + line.w, 0);
    let before = 0;
    bio.style.isolation = 'isolate';
    marks = lines.map(line => {
      const node = put(bio, line.x - 2.5, line.y + 0.5, line.w + 5, line.h - 1, {borderRadius: pt(3.5), background: `color-mix(in srgb, ${accent} 46%, transparent)`, zIndex: '-1', transformOrigin: back ? '100% 50%' : '0 50%'});
      const mark = {node, from: before / whole, share: line.w / whole};
      before += line.w;
      return mark;
    });
  }
  // Each app shows what it has: kept stories are instagram's, an introduction and a cover facebook's.
  const shown = Array.isArray(s.photos) ? s.photos : [], lights = !fb && Array.isArray(s.highlights) ? s.highlights : [], notes = fb && Array.isArray(s.details) ? s.details : [];
  const L = layoutProfile({network, story, category: s.category !== undefined, bio: bio ? bio.offsetHeight : 0, link: s.link !== undefined, details: notes.length, highlights: lights.length, photos: shown.length || 6});
  if (bio) bio.style.top = pt(L.bio.y);

  if (fb) {
    const cover = put(sheet, L.cover.x, L.cover.y, L.cover.w, L.cover.h, {overflow: 'hidden', background: `linear-gradient(135deg, color-mix(in srgb, ${accent} 70%, ${theme.media}), color-mix(in srgb, ${accent} 24%, ${theme.media}))`});
    if (s.cover !== undefined) picture(cover, s.cover);
  }
  // Their picture, on a disc of the page's own colour, and the ring of a story that closes around it.
  const {ring} = L, rim = fb ? 3.5 : 2.5;
  put(sheet, ring.cx - ring.r - (fb ? 4 : 0), ring.cy - ring.r - (fb ? 4 : 0), 2 * ring.r + (fb ? 8 : 0), 2 * ring.r + (fb ? 8 : 0), {borderRadius: '50%', background: theme.screen});
  const portrait = face(sheet, ring.cx, ring.cy, L.face);
  let sweep = null;
  if (story) {
    const id = K.uid('story'), size = 2 * ring.r, r = ring.r - rim / 2, round = 2 * Math.PI * r, colours = STORY[network];
    const node = put(sheet, ring.cx - ring.r, ring.cy - ring.r, size, size);
    node.innerHTML = svg(`<defs><linearGradient id="${id}" x1="0" y1="1" x2="1" y2="0">${colours.map((colour, i) => `<stop offset="${(i / (colours.length - 1)).toFixed(3)}" stop-color="${colour}"/>`).join('')}</linearGradient></defs>
<circle cx="${ring.r}" cy="${ring.r}" r="${r}" fill="none" stroke="${theme.line}" stroke-width="1"/>
<circle cx="${ring.r}" cy="${ring.r}" r="${r}" fill="none" stroke="url(#${id})" stroke-width="${rim}" stroke-linecap="round" stroke-dasharray="${round.toFixed(2)}" stroke-dashoffset="${round.toFixed(2)}" transform="rotate(-90 ${ring.r} ${ring.r})"/>`, size);
    sweep = {arc: node.querySelectorAll('circle')[1], round};
  }

  // The counts. The one of those who follow may run up to its number and takes one more as the button is pressed.
  const target = String(s.followers ?? '0'), exact = /^\d+$/.test(target), settled = follows && exact ? String(Math.max(0, Number(target) - 1)) : target;
  const rises = t.riseTo !== undefined, low = rises ? def.count(s.rise) : 0, high = rises ? def.count(settled) : 0;
  let followers;
  if (fb) {
    const line = row(sheet, L.stats[0], {gap: pt(4)});
    followers = type(el('div', '', line, settled), 15, 700, theme.ink, 20, {flex: 'none'});
    type(el('div', '', line, words.followers), 15, 400, theme.soft, 20, {flex: 'none'});
    if (s.following !== undefined) {
      type(el('div', '', line, '·'), 15, 400, theme.soft, 20, {flex: 'none'});
      type(el('div', '', line, s.following), 15, 700, theme.ink, 20, {flex: 'none'});
      type(el('div', '', line, words.following), 15, 400, theme.soft, 20, {flex: 'none'});
    }
  } else {
    ['posts', 'followers', 'following'].forEach((kind, i) => {
      const box = L.stats[i], cell = put(sheet, box.x, box.y, box.w, box.h, {display: 'flex', flexDirection: 'column', alignItems: 'center'});
      const number = type(el('div', '', cell, kind === 'followers' ? settled : s[kind] ?? (kind === 'posts' ? String(shown.length) : '0')), 17, 700, theme.ink, 23);
      fit(type(el('div', '', cell, words[kind]), 13, 400, theme.ink, 18), 13, box.w - 2);
      if (kind === 'followers') followers = number;
    });
  }
  set(followers, {transformOrigin: fb ? '0 60%' : '50% 60%'});

  // Who it is: the name, the tick of a checked account, what they are, and where they send people.
  const handle = s.handle === undefined ? undefined : String(s.handle).replace(/^@/, '');
  const tick = (parent, size) => inline(parent, size, badge(theme.badge), 20);
  const name = row(sheet, L.name);
  const title = type(el('div', '', name, s.name), fb ? 24 : 14, 700, theme.ink, L.name.h, {flex: 'none', letterSpacing: fb ? '-0.02em' : '-0.01em'});
  title.setAttribute('dir', 'auto');
  fit(title, fb ? 24 : 14, wide - (fb && s.verified ? 27 : 0));
  if (fb && s.verified) tick(name, 20);
  if (L.category) type(el('div', '', row(sheet, L.category), s.category), text.size, 400, theme.soft, L.category.h, {flex: 'none'});
  if (L.link) {
    const line = row(sheet, L.link, {gap: pt(fb ? 10 : 4)});
    inline(line, fb ? 20 : 15, SIGNS.link(fb ? theme.soft : theme.tag));
    type(el('div', '', line, s.link), text.size, fb ? 400 : 600, theme.tag, L.link.h, {flex: 'none'});
  }
  notes.forEach((note, i) => {
    const line = row(sheet, L.details[i], {gap: pt(10)});
    inline(line, 20, (SIGNS[note.icon] ?? SIGNS.place)(theme.soft));
    type(el('div', '', line, note.text), 15, 400, theme.ink, 30, {flex: 'none'}).setAttribute('dir', 'auto');
  });

  // The buttons: the one that follows, which turns quiet once pressed, the one that writes, and one more.
  const corner = pt(fb ? 6 : 8);
  const button = (parent, box, fill, colour, label, glyph, after) => {
    const node = put(parent, box.x, box.y, box.w, box.h, {borderRadius: corner, background: fill, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: pt(fb ? 6 : 3)});
    if (glyph && !after) inline(node, fb ? 16 : 14, glyph(colour));
    if (label !== undefined) fit(type(el('div', '', node, label), text.size, 600, colour, box.h, {flex: 'none'}), text.size, box.w - 34);
    if (glyph && after) inline(node, 13, glyph(colour));
    return node;
  };
  const press = put(sheet, L.follow.x, L.follow.y, L.follow.w, L.follow.h, {transformOrigin: '50% 50%'}), inside = {x: 0, y: 0, w: L.follow.w, h: L.follow.h};
  const wave = put(press, 0, 0, L.follow.w, L.follow.h, {borderRadius: corner, boxShadow: `0 0 0 ${pt(2)} ${theme.press}`, visibility: 'hidden'});
  const before = button(press, inside, theme.press, theme.onPress, words.follow, fb ? SIGNS.add : undefined);
  const pressed = follows ? button(press, inside, theme.quiet, theme.ink, words.followed, fb ? SIGNS.check : SIGNS.down, !fb) : null;
  button(sheet, L.message, theme.quiet, theme.ink, words.message, fb ? SIGNS.bubble : undefined);
  button(sheet, L.more, theme.quiet, theme.ink, undefined, fb ? SIGNS.dots : SIGNS.person);

  // The stories they keep: a circle each with its word under it.
  const kept = lights.map((item, i) => {
    const box = L.highlights[i];
    put(sheet, box.x, box.y, box.w, box.h, {borderRadius: '50%', boxShadow: `inset 0 0 0 ${pt(1)} ${theme.line}`});
    // Until the story lands: a grey disc and a bar where its word will be.
    const wait = [bone(sheet, box.x + 4, box.y + 4, box.w - 8, box.h - 8, '50%'), bone(sheet, box.x + 13, box.y + box.h + 9, box.w - 26, 7, pt(3.5))];
    const disc = put(sheet, box.x + 4, box.y + 4, box.w - 8, box.h - 8, {borderRadius: '50%', overflow: 'hidden', background: tint(i + 3), transformOrigin: '50% 50%'});
    if (item.image !== undefined) picture(disc, item.image);
    const word = put(sheet, box.x - 5, box.y + box.h + 5, box.w + 10, 15, {display: 'flex', justifyContent: 'center'});
    fit(type(el('div', '', word, item.title), 11.5, 400, theme.ink, 15, {flex: 'none'}), 11.5, box.w + 10).setAttribute('dir', 'auto');
    return {disc, word, wait};
  });

  // The tabs over the pictures: three signs on instagram, words in pills on facebook.
  if (fb) {
    put(sheet, 0, L.tabs.y, SCREEN.w, 1, {background: theme.line});
    const pills = put(sheet, 12, L.tabs.y + 6, SCREEN.w - 24, 36, {display: 'flex', alignItems: 'center', gap: pt(2)});
    [words.posts, words.about, words.photos].forEach((word, i) => {
      const pill = el('div', '', pills);
      set(pill, {flex: 'none', height: pt(36), padding: `0 ${pt(12)}`, borderRadius: pt(18), background: i ? 'transparent' : theme.pill});
      type(el('div', '', pill, word), 15, 600, i ? theme.soft : theme.pillInk, 36, {textTransform: 'capitalize'});
    });
    put(sheet, 0, L.tabs.y + L.tabs.h - 1, SCREEN.w, 1, {background: theme.line});
  } else {
    ['grid', 'reels', 'tagged'].forEach((kind, i) => sign(sheet, SCREEN.w / 6 * (2 * i + 1) - 12, L.tabs.y + 10, 24, SIGNS[kind](i ? theme.soft : theme.ink)));
    put(sheet, 0, L.tabs.y + L.tabs.h - 1.5, SCREEN.w / 3, 1.5, {background: theme.ink});
  }
  // Their pictures. One that was given lands in its tile; without any, the tiles are the film's own colour.
  const tiles = L.tiles.map((box, i) => {
    const tile = put(sheet, box.x, box.y, box.w, box.h, {overflow: 'hidden', borderRadius: fb ? pt(6) : '0', background: shown.length ? grey : tint(i)});
    if (shown[i] === undefined) return null;
    bones.push({node: tile, x: box.x});
    const inner = put(tile, 0, 0, box.w, box.h, {transformOrigin: '50% 50%'});
    picture(inner, shown[i]);
    return inner;
  });

  // The app's bar over the page: back, whose page it is, and two signs.
  put(page, 0, 0, SCREEN.w, WINDOW.top, {background: theme.screen, boxShadow: fb ? `0 ${pt(1)} 0 ${theme.line}` : 'none'});
  sign(page, 10, WINDOW.bar + 10, 24, SIGNS.back(theme.ink));
  const bar = row(page, {x: 44, y: WINDOW.bar, w: 250, h: WINDOW.top - WINDOW.bar});
  fit(type(el('div', '', bar, fb ? s.name : handle ?? s.name), 17, 700, theme.ink, 44, {flex: 'none'}), 17, 250 - (!fb && s.verified ? 23 : 0)).setAttribute('dir', 'auto');
  if (!fb && s.verified) tick(bar, 17);
  sign(page, 317, WINDOW.bar + 10, 24, (fb ? SIGNS.search : SIGNS.bell)(theme.ink));
  sign(page, 353, WINDOW.bar + 10, 24, SIGNS.dots(theme.ink));
  // The app's tabs along the foot.
  put(page, 0, WINDOW.floor, SCREEN.w, SCREEN.h - WINDOW.floor, {background: theme.screen, boxShadow: `0 ${pt(-1)} 0 ${theme.line}`});
  (fb ? ['home', 'people', 'video', 'bell', 'menu'] : ['home', 'search', 'plus', 'reels']).forEach((kind, i) => sign(page, SCREEN.w / 10 * (2 * i + 1) - 13, WINDOW.floor + 12, 26, SIGNS[kind](fb ? theme.soft : theme.ink)));
  if (!fb) { put(page, SCREEN.w * 0.9 - 14.5, WINDOW.floor + 10.5, 29, 29, {borderRadius: '50%', boxShadow: `inset 0 0 0 ${pt(1.5)} ${theme.ink}`}); face(page, SCREEN.w * 0.9, WINDOW.floor + 25, 11.5); }
  phoneStatus(K, phone.screen, {k, clock: s.clock, ink: theme.ink, line: theme.soft, island: framed});

  // The edit: the shots of the camera over the page as it stands.
  const view = {w: W, h: H}, toPx = rect => ({x: x0 + rect.x * k, y: y0 + rect.y * k, w: rect.w * k, h: rect.h * k});
  const shots = shotsOf({layout: L, kinds: t.kinds, times: t, phone: {x: -out, y: -out, w: SCREEN.w + 2 * out, h: SCREEN.h + 2 * out}, view: {w: W / k, h: H / k}, still: s.camera === 'still'});
  const camera = createCamera({view, duration: len, stops: shots.map(shot => ({at: shot.at, cut: shot.cut, move: shot.move, pull: shot.pull, push: shot.push,
    pose: lookAt(toPx(shot.rect), view, {fill: shot.fill, most: shot.whole ? Infinity : 7.2 / k})}))});
  const bump = (since, time, by) => since > 0 && since < time ? 1 + by * Math.sin(Math.PI * since / time) : 1;

  return l => {
    const state = camera.at(l);
    set(world, {transform: camera.css(state), filter: state.blur > 0.4 ? `blur(${Math.min(state.blur, 16).toFixed(2)}px)` : 'none'});
    // The phone is there from the first frame and comes up to its place.
    const up = smooth(l / 0.6);
    set(phone.body, {transform: `translateY(${px((1 - up) * 20 * k)}) scale(${(0.97 + 0.03 * up).toFixed(4)})`});
    // The page goes up to its pictures as the camera stands back for them.
    set(sheet, {transform: `translateY(${pt(t.at.grid === undefined ? 0 : -L.scroll * smooth((l - t.at.grid) / 0.5))})`});
    if (sweep) {
      // The ring of a story closes around the picture, and the picture answers as it closes.
      sweep.arc.setAttribute('stroke-dashoffset', (sweep.round * (1 - smooth((l - (t.ring - 0.5)) / 0.5))).toFixed(2));
      set(portrait, {transform: `scale(${bump(l - t.ring + 0.1, 0.36, 0.05).toFixed(4)})`});
    }
    let count = follows && l >= t.press ? target : settled;
    if (rises && l < t.riseTo) count = l <= t.riseFrom ? String(s.rise) : countText(low + (high - low) * smooth((l - t.riseFrom) / (t.riseTo - t.riseFrom)), settled);
    if (followers.textContent !== count) followers.textContent = count;
    set(followers, {transform: `scale(${(bump(l - (t.riseTo ?? Infinity), 0.34, 0.14) * bump(l - (t.press ?? Infinity), 0.3, exact ? 0.14 : 0)).toFixed(4)})`});
    if (marks.length) {
      const gone = smooth((l - t.mark) / (0.35 + 0.15 * marks.length));
      for (const mark of marks) mark.node.style.transform = `scaleX(${clamp((gone - mark.from) / mark.share).toFixed(4)})`;
    }
    if (pressed) {
      // The button dips under the finger, turns quiet, and a ring goes out from it.
      const since = l - t.press, gone = smooth(since / 0.5);
      set(press, {transform: `scale(${(1 - 0.07 * Math.sin(Math.PI * clamp((since + 0.12) / 0.3))).toFixed(4)})`});
      before.style.opacity = (1 - clamp(since / 0.12)).toFixed(3);
      pressed.style.opacity = clamp(since / 0.12).toFixed(3);
      set(wave, {visibility: since >= 0 && gone < 1 ? 'visible' : 'hidden', opacity: (0.7 * (1 - gone)).toFixed(3), transform: `scale(${(1 + 0.1 * gone).toFixed(4)},${(1 + 0.5 * gone).toFixed(4)})`});
    }
    // The light of the skeleton crosses the page again and again, speeding up and slowing down on its way.
    const light = -90 + (SCREEN.w + 180) * smooth((l % 1.5) / 1.5);
    for (const {node, x} of bones) node.style.background = `linear-gradient(90deg, ${grey} ${pt(light - x - 90)}, ${shine} ${pt(light - x)}, ${grey} ${pt(light - x + 90)})`;
    kept.forEach((item, i) => {
      const since = l - t.pops.highlights[i];
      for (const node of item.wait) node.style.opacity = (1 - clamp(since / 0.2)).toFixed(3);
      set(item.disc, {opacity: clamp(since / 0.12).toFixed(3), transform: `scale(${(0.5 + 0.5 * land(since / 0.34)).toFixed(4)})`});
      item.word.style.opacity = clamp(since / 0.2).toFixed(3);
    });
    tiles.forEach((tile, i) => {
      if (!tile) return;
      const since = l - t.pops.tiles[i];
      set(tile, {opacity: clamp(since / 0.15).toFixed(3), transform: `scale(${(1.14 - 0.14 * land(since / 0.4)).toFixed(4)})`});
    });
  };
};
