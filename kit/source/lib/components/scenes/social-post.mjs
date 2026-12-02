import metadata from '../metadata.mjs';
import {createCamera, lookAt, land, smooth, clamp} from '../camera/camera.mjs';
import {avatarFor, avatarsFor, avatarPicture, isAvatar} from '../avatars.mjs';
import {groundUnder} from '../device-ground.mjs';
import {socialIcons} from '../upstream/simple-icons/icons.mjs';
import {CARD, NETWORKS, THEMES, MEDIA, cardWidth, textWidth, pieces, layoutPost, actionPlaces, shotsOf, poseOf} from '../post.mjs';

// A screenshot is set in the screen's own type, whatever the film's font is.
const FONT = '"Geist", "Onest", "Cairo", system-ui, sans-serif';
const RTL = /[֐-ࣿיִ-ﻼ]/;
const pt = value => `${+value.toFixed(3)}px`;
const stroke = (colour, width = 1.7) => `fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"`;
// What stands under a post, drawn in a box of 20: ours, not a network's own glyphs.
const HEART = 'M10 16.6C5.6 13.4 3 10.9 3 7.9C3 5.8 4.6 4.2 6.6 4.2C8 4.2 9.2 4.9 10 6.1C10.8 4.9 12 4.2 13.4 4.2C15.4 4.2 17 5.8 17 7.9C17 10.9 14.4 13.4 10 16.6Z';
const ICONS = {
  replies: 'M10 3.2C6 3.2 3 5.9 3 9.4C3 11 3.7 12.5 4.8 13.6L4 17L7.6 15.7C8.4 15.9 9.2 16 10 16C14 16 17 13.2 17 9.6C17 6 14 3.2 10 3.2Z',
  reposts: 'M4.5 12.5V7.5A2 2 0 0 1 6.5 5.5H14M11.8 3.2L14.2 5.5L11.8 7.8M15.5 7.5V12.5A2 2 0 0 1 13.5 14.5H6M8.2 16.8L5.8 14.5L8.2 12.2',
  likes: HEART,
  views: 'M4.5 16V11M10 16V4.5M15.5 16V8',
  shares: 'M17 3.5L9.2 11.3M17 3.5L11.8 16.8L9.2 11.3L3.5 8.6Z',
};
// The tick of a checked account: a rosette with a check in it.
const badge = colour => `${Array.from({length: 8}, (_, i) => `<circle cx="${(10 + 5.5 * Math.cos(i * Math.PI / 4)).toFixed(2)}" cy="${(10 + 5.5 * Math.sin(i * Math.PI / 4)).toFixed(2)}" r="3.5" fill="${colour}"/>`).join('')}<circle cx="10" cy="10" r="6.4" fill="${colour}"/><path d="M6.7 10.2L9 12.5L13.5 7.7" ${stroke('#FFFFFF', 1.9)}/>`;
const markPath = network => /<path d="([^"]+)"/.exec(socialIcons[network].svg)[1];

/**
 * A post of a social network as a screenshot of it: a card with who wrote it, the words,
 * a picture and the counts, and the network's mark in its corner, read by a camera that
 * cuts to the words, glides to what stands under them, goes to the heart as it is pressed
 * and stands back. The card is a model (../post.mjs), the camera the shared one
 * (../camera), as in `chat-thread`. Every frame comes from the scene's time alone.
 */
export const factory = ({p, cam, accent, K}) => {
  const {W, H, el, set, px} = K;
  const s = p.scene, def = metadata['social-post'], len = p.ldur ?? p.dur, t = def.times(s, len, p.beatLen);
  const network = NETWORKS[s.network] ? s.network : 'x', n = NETWORKS[network], theme = THEMES[network][s.theme] ?? THEMES[network].light;
  const items = def.items(s), last = items.length - 1, across = cardWidth(W, H), wide = textWidth(network, across);
  groundUnder(K, cam);
  const world = el('div', '', cam);
  set(world, {position: 'absolute', left: '0', top: '0', width: px(W), height: px(H), transformOrigin: '0 0'});
  const body = el('div', '', world), card = el('div', '', body);
  // The card is laid out in its own points and scaled whole, so its words break the same at every size.
  set(card, {position: 'absolute', left: '0', top: '0', width: pt(across), transformOrigin: '0 0', borderRadius: pt(CARD.radius), background: theme.card, overflow: 'hidden',
    fontFamily: FONT, color: theme.ink, boxShadow: s.theme === 'dark' ? `inset 0 0 0 1px ${theme.line}` : 'none'});

  const put = (parent, x, y, w, h, style = {}) => {
    const node = el('div', '', parent);
    set(node, {position: 'absolute', left: pt(x), top: pt(y), ...(w === undefined ? {} : {width: pt(w)}), ...(h === undefined ? {} : {height: pt(h)}), ...style});
    return node;
  };
  const draw = (parent, x, y, size, inner, style = {}, box = 20) => {
    const node = put(parent, x, y, size, size, style);
    node.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${box} ${box}" width="100%" height="100%" style="display:block;overflow:visible">${inner}</svg>`;
    return node;
  };
  const type = (node, size, weight, colour, extra = {}) => set(node, {fontSize: pt(size), fontWeight: String(weight), color: colour, lineHeight: pt(n.head), letterSpacing: '-0.01em', whiteSpace: 'nowrap', ...extra});
  const picture = (parent, path, at = '50% 50%') => {
    const img = el('img', '', parent);
    img.alt = ''; img.src = K.images?.[path]?.src ?? path;
    set(img, {width: '100%', height: '100%', objectFit: 'cover', objectPosition: at, display: 'block'});
    K.defer(img.decode().catch(() => {}));
    return img;
  };
  // Who wrote it, in a circle: their picture, one of the kit's faces, or the face their name picks.
  const names = [...new Set(items.filter(item => !item.avatar).map(item => item.name))];
  const faces = avatarsFor(names, items.map(item => item.avatar).filter(isAvatar));
  const face = (parent, box, item) => {
    const node = put(parent, box.x, box.y, box.w, box.h, {borderRadius: '50%', overflow: 'hidden', background: theme.media});
    if (item.avatar && !isAvatar(item.avatar)) picture(node, item.avatar, '50% 28%');
    else { const drawn = avatarPicture(item.avatar ?? faces[item.name] ?? avatarFor(item.name)); set(node, {background: drawn.ground}); picture(node, drawn.src); }
    return node;
  };
  // The words of a post: names, tags and links in the network's blue, and the words a marker runs under.
  // The marker is the film's accent where it shows on the card, and a marker's own yellow where it would not
  // (a pale accent on a white card, a dark one on a black card).
  const shade = K.lum(accent), dark = s.theme === 'dark', shows = Number.isFinite(shade) && (dark ? shade > 0.2 : shade < 0.55);
  const ink = shows ? `color-mix(in srgb, ${accent} ${dark ? 50 : 40}%, transparent)` : `rgba(255,221,51,${dark ? 0.42 : 0.72})`;
  const write = (parent, text, marked) => {
    const at = marked === undefined ? -1 : text.indexOf(marked), runs = at < 0 ? [[text, false]] : [[text.slice(0, at), false], [marked, true], [text.slice(at + marked.length), false]];
    let marker = null;
    for (const [run, on] of runs) {
      if (!run) continue;
      if (!on) { for (const piece of pieces(run)) { const span = el('span', '', parent, piece.text); if (piece.tag) span.style.color = theme.tag; } continue; }
      // The marker goes over the words one after another, as a hand draws it, so over two lines it does the
      // first and then the second: every word with the space after it is a stroke, the ends of the whole round.
      const words = run.match(/\S+\s*|\s+/gu) ?? [run], whole = [...run].length, back = RTL.test(run);
      let done = 0;
      marker = words.map((word, i) => {
        const span = el('span', '', parent), from = done / whole;
        done += [...word].length;
        const first = i === 0, end = i === words.length - 1, near = pt(first ? 4 : 0), far = pt(end ? 4 : 0);
        set(span, {backgroundImage: `linear-gradient(${ink}, ${ink})`, backgroundRepeat: 'no-repeat', backgroundPosition: `${back ? '100%' : '0'} 50%`, backgroundSize: '0% 100%',
          padding: `${pt(1.5)} 0`, borderRadius: back ? `${far} ${near} ${near} ${far}` : `${near} ${far} ${far} ${near}`});
        for (const piece of pieces(word)) { const inner = el('span', '', span, piece.text); if (piece.tag) inner.style.color = theme.tag; }
        return {span, from, to: done / whole};
      });
    }
    return marker;
  };

  // Measure every post's words and the line of who writes at the width they have, then lay the card out.
  const made = items.map(item => {
    const post = {item, marker: null};
    if (item.text !== undefined) {
      post.words = el('div', '', card);
      post.words.setAttribute('dir', 'auto');
      set(post.words, {position: 'absolute', width: pt(wide), fontSize: pt(n.text), lineHeight: pt(n.line), fontWeight: '400', letterSpacing: '-0.005em', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere'});
      post.marker = write(post.words, String(item.text), item.highlight);
    }
    return post;
  });
  // How wide the words really are: a close-up frames the lines, not the column they may fill.
  const lines = node => {
    const range = document.createRange(); range.selectNodeContents(node);
    // The page may be shown scaled: what the browser measures on the screen is brought back to the card's points.
    const boxes = [...range.getClientRects()].filter(box => box.width > 0), whole = node.getBoundingClientRect(), shown = whole.width / node.offsetWidth || 1;
    if (!boxes.length) return {};
    const from = (Math.min(...boxes.map(box => box.left)) - whole.left) / shown;
    return {from, across: (Math.max(...boxes.map(box => box.right)) - whole.left) / shown - from};
  };
  made.forEach(post => {
    const item = post.item, head = post.head = el('div', '', card);
    // A long name gives way before the line runs under the network's mark: first the name after the @, then the name.
    set(head, {position: 'absolute', display: 'flex', alignItems: 'center', gap: pt(5), width: 'max-content', maxWidth: pt(wide - (post === made[0] ? CARD.mark + 10 : 0))});
    const short = shrink => ({flex: `0 ${shrink} auto`, minWidth: '0', overflow: 'hidden', textOverflow: 'ellipsis'});
    const handle = item.handle === undefined ? undefined : String(item.handle).replace(/^@/, '');
    type(el('div', '', head, n.handle || handle === undefined ? item.name : handle), n.name, 700, theme.ink, short(1));
    if (item.verified) { const tick = el('div', '', head); set(tick, {flex: 'none', width: pt(18), height: pt(18)}); tick.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" width="100%" height="100%" style="display:block">${badge(theme.badge)}</svg>`; }
    if (n.handle && handle !== undefined) type(el('div', '', head, `@${handle}`), n.name - 1, 400, theme.soft, short(8));
    if (item.time !== undefined) type(el('div', '', head, n.handle ? `· ${item.time}` : item.time), n.name - 1, 400, theme.soft, {flex: 'none'});
  });
  const {rows, height} = layoutPost(made.map(post => ({words: post.words ? post.words.offsetHeight : 0, media: post.item.images ? 2 : post.item.image ? 1 : 0,
    named: post.head.offsetWidth, ...(post.words ? lines(post.words) : {})})), network, across);
  // The whole card leaves the camera room to come closer: no wider than most of a tall frame, or of a wide frame's height.
  const k = Math.min((W * (W < H ? 0.72 : 0.8)) / across, (H * 0.9) / CARD.w, (H * 0.84) / height), x0 = (W - across * k) / 2, y0 = (H - height * k) / 2;
  set(body, {position: 'absolute', left: px(x0), top: px(y0), width: px(across * k), height: px(height * k), transformOrigin: '50% 50%'});
  set(card, {height: pt(height), transform: `scale(${k.toFixed(5)})`});

  const places = actionPlaces(network, wide);
  let heart = null;
  made.forEach((post, i) => {
    const row = rows[i], item = post.item;
    face(card, row.avatar, item);
    if (row.line) put(card, row.line.x, row.line.y, row.line.w, row.line.h, {borderRadius: pt(row.line.w / 2), background: theme.line});
    // Who writes stands in its line; the network's mark stands in the card's corner.
    set(post.head, {left: pt(row.head.x), top: pt(row.head.y), height: pt(row.head.h)});
    if (!i) draw(card, across - n.pad - CARD.mark, row.head.y, CARD.mark, `<path d="${markPath(network)}" fill="${theme.mark}"/>`, {}, 24);
    if (post.words) set(post.words, {left: pt(row.head.x), top: pt(row.words.y)});
    if (row.media) {
      const media = put(card, row.media.x, row.media.y, row.media.w, row.media.h, {borderRadius: pt(n.radius), overflow: 'hidden', display: 'flex', gap: pt(MEDIA.between), background: theme.media, boxShadow: `inset 0 0 0 1px ${theme.line}`});
      for (const path of item.images ?? [item.image]) { const tile = el('div', '', media); set(tile, {flex: '1 1 0', minWidth: '0', height: '100%'}); picture(tile, path); }
    }
    // What stands under the post: an icon each, with its count when one is given.
    for (const kind of n.actions) {
      const place = places[kind], x = row.actions.x + place.x, y = row.actions.y + (n.row - 20) / 2, liked = kind === 'likes' && i === last && t.like !== undefined;
      const icon = draw(card, x, y, 20, `<path d="${ICONS[kind]}" ${stroke(theme.soft)}/>`);
      const count = item[kind] === undefined ? null : put(card, x + 26, row.actions.y, undefined, n.row);
      if (count) type(el('div', '', count, item[kind]), n.count, 400, theme.soft, {lineHeight: pt(n.row)});
      if (liked) {
        // The heart as it is pressed: a ring goes out from it and it fills; a whole number counts one more.
        const ring = put(card, x - 6, y - 6, 32, 32, {borderRadius: '50%', boxShadow: `inset 0 0 0 2px ${theme.like}`, visibility: 'hidden'});
        const full = draw(card, x, y, 20, `<path d="${HEART}" fill="${theme.like}" stroke="${theme.like}" stroke-width="1.7" stroke-linejoin="round"/>`, {visibility: 'hidden', transformOrigin: '50% 55%'});
        const whole = /^\d+$/.test(String(item.likes ?? ''));
        heart = {icon, ring, full, label: count?.firstChild ?? null, before: whole ? String(Math.max(0, Number(item.likes) - 1)) : item.likes, after: item.likes};
      }
    }
  });

  // The edit: the shots of the camera over the card as it stands.
  const view = {w: W, h: H}, toPx = rect => ({x: x0 + rect.x * k, y: y0 + rect.y * k, w: rect.w * k, h: rect.h * k});
  const shots = shotsOf({rows, height, width: across, times: t, network, still: s.camera === 'still'});
  // A close-up keeps to the card and cuts no line by its side (poseOf); the whole card lies as it was laid.
  const laid = {rows, height, width: across};
  const close = shot => { const pose = poseOf(shot.rect, laid, view, {fill: shot.fill}); return {x: x0 + pose.x * k, y: y0 + pose.y * k, zoom: pose.zoom / k}; };
  const camera = createCamera({view, duration: len, stops: shots.map(shot => ({at: shot.at, cut: shot.cut, move: shot.move, pull: shot.pull, push: shot.push,
    pose: shot.whole ? lookAt(toPx(shot.rect), view, {fill: shot.fill, most: 1}) : close(shot)}))});

  return l => {
    const state = camera.at(l);
    set(world, {transform: camera.css(state), filter: state.blur > 0.4 ? `blur(${Math.min(state.blur, 16).toFixed(2)}px)` : 'none'});
    // The card is there from the first frame and comes up to its place.
    const up = smooth(l / 0.6);
    set(body, {transform: `translateY(${px((1 - up) * 14 * k)}) scale(${(0.975 + 0.025 * up).toFixed(4)})`});
    made.forEach((post, i) => {
      if (!post.marker) return;
      // A longer run of words takes the hand a little longer.
      const drawn = smooth((l - t.marks[i]) / Math.min(0.9, 0.35 + 0.12 * post.marker.length));
      for (const part of post.marker) part.span.style.backgroundSize = `${(100 * clamp((drawn - part.from) / (part.to - part.from))).toFixed(2)}% 100%`;
    });
    if (heart) {
      const since = l - t.like, on = since >= 0, beat = since > 0.3 && since < 0.62 ? Math.sin(Math.PI * (since - 0.3) / 0.32) * 0.14 : 0, out = smooth(since / 0.5);
      set(heart.full, {visibility: on ? 'visible' : 'hidden', transform: `scale(${(0.3 + 0.7 * land(since / 0.36) + beat).toFixed(4)})`});
      set(heart.ring, {visibility: on && out < 1 ? 'visible' : 'hidden', opacity: (1 - out).toFixed(3), transform: `scale(${(0.5 + 1.1 * out).toFixed(4)})`});
      if (heart.label) { const text = on ? heart.after : heart.before; if (heart.label.textContent !== text) heart.label.textContent = text; heart.label.style.color = on ? theme.like : theme.soft; }
    }
  };
};
