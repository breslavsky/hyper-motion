// A profile of a social network on a phone's screen, as a model with no page in it: where
// every part of the profile stands, how far the page scrolls to show its pictures and what
// the camera looks at. Every measure is in the points of a 393 x 852 screen, from its top
// left corner; a scene multiplies them by its own scale. The measures are ours, taken by
// eye from how such a profile reads on a phone.
//
// Every answer is a pure function of what it is given, so it is tested in Node
// (kit/tools/social-profile.test.mjs) and a scene draws the same frame at any moment asked.
import {SCREEN} from './thread.mjs';

export {SCREEN};
export const NETWORKS = ['instagram', 'facebook'];
// The page scrolls in a window between the app's bar at the top and its tabs at the foot.
export const WINDOW = {top: 98, floor: 769, bar: 54};
export const PAD = 16;
// The words of the app, in English unless a film says them in its own language (`words`).
export const WORDS = {posts: 'posts', followers: 'followers', following: 'following', follow: 'Follow', followed: 'Following', message: 'Message', about: 'About', photos: 'Photos'};
// What an introduction's line may be about: the icon that stands before it.
export const DETAILS = ['work', 'study', 'home', 'place', 'heart', 'clock'];
// The ring around the picture of somebody who has a story, from its lower left to its upper right.
export const STORY = {instagram: ['#FEDA75', '#FA7E1E', '#D62976', '#962FBF', '#4F5BD5'], facebook: ['#0866FF', '#0866FF']};
// The colours of each network by theme. `tag` is a name, a tag or a link in the words; `quiet` a button
// that is not the one to press; `media` what stands where a picture is not there yet.
export const THEMES = {
  instagram: {
    light: {screen: '#FFFFFF', ink: '#000000', soft: '#737373', line: '#DBDBDB', quiet: '#EFEFEF', press: '#0095F6', onPress: '#FFFFFF', tag: '#00376B', badge: '#0095F6', media: '#EFEFEF'},
    dark: {screen: '#000000', ink: '#F5F5F5', soft: '#A8A8A8', line: '#262626', quiet: '#262626', press: '#0095F6', onPress: '#FFFFFF', tag: '#E0F1FF', badge: '#0095F6', media: '#1C1C1C'},
  },
  facebook: {
    light: {screen: '#FFFFFF', ink: '#080809', soft: '#65686C', line: '#CED0D4', quiet: '#E2E5E9', press: '#0866FF', onPress: '#FFFFFF', tag: '#0064D1', badge: '#0866FF', media: '#F0F2F5', pill: '#EBF5FF', pillInk: '#0064D1'},
    dark: {screen: '#1C1C1D', ink: '#E2E5E9', soft: '#B0B3B8', line: '#3E4042', quiet: '#3B3D3E', press: '#0866FF', onPress: '#FFFFFF', tag: '#75B6FF', badge: '#2D88FF', media: '#2A2B2D', pill: '#243A52', pillInk: '#75B6FF'},
  },
};

const clamp = (value, low = 0, high = 1) => Math.max(low, Math.min(high, value));
const union = (a, b) => { const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y); return {x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y}; };
const grown = (rect, by) => ({x: rect.x - by, y: rect.y - by, w: rect.w + 2 * by, h: rect.h + 2 * by});

/**
 * Where everything of a profile stands. `category`, `link`: whether there is one; `bio`: the height its
 * words were measured at, 361 points wide (0 without a bio); `details`, `highlights`, `photos`: how many.
 * Returns the boxes in the screen's points, before any scroll: `ring` (the circle around the picture:
 * `cx, cy, r`) and `face` (the radius of the picture in it, smaller under a story's ring), `stats` (one
 * box a count on instagram, one line on facebook), `name`, `category`, `bio`, `link`, `details`,
 * `follow`, `message`, `more`, `highlights`, `tabs`, `tiles`, `cover` (facebook), the page's `height`
 * and `scroll`: how far it moves up to show its pictures, the tabs never going under the bar.
 */
export function layoutProfile({network = 'instagram', story = true, category = false, bio = 0, link = false, details = 0, highlights = 0, photos = 6} = {}) {
  if (!NETWORKS.includes(network)) throw new Error(`profile: there is no network "${network}" (there are ${NETWORKS.join(', ')})`);
  const wide = SCREEN.w - 2 * PAD, out = {network, details: [], highlights: []}, line = (y, h) => ({x: PAD, y, w: wide, h});
  let y;
  if (network === 'instagram') {
    out.ring = {cx: 59, cy: 151, r: 43}; out.face = story ? 38 : 43;
    out.stats = [0, 1, 2].map(i => ({x: 122 + i * 85, y: 129, w: 85, h: 44}));
    y = 206;
    out.name = line(y, 18.5); y += 18.5;
    if (category) { out.category = line(y, 18.5); y += 18.5; }
    if (bio > 0) { out.bio = line(y, bio); y += bio; }
    if (link) { out.link = line(y, 18.5); y += 18.5; }
    y += 12;
    out.follow = {x: PAD, y, w: 157.5, h: 32}; out.message = {x: 179.5, y, w: 157.5, h: 32}; out.more = {x: 343, y, w: 34, h: 32};
    y += 32;
    if (highlights) {
      out.highlights = Array.from({length: highlights}, (_, i) => ({x: PAD + i * 74.25, y: y + 16, w: 64, h: 64}));
      y += 16 + 64 + 22;
    }
    y += 12;
    out.tabs = {x: 0, y, w: SCREEN.w, h: 44}; y += 44;
    const side = (SCREEN.w - 3) / 3, tall = side * 4 / 3;
    out.tiles = Array.from({length: photos}, (_, i) => ({x: (i % 3) * (side + 1.5), y: y + Math.floor(i / 3) * (tall + 1.5), w: side, h: tall}));
    out.height = y + Math.max(0, Math.ceil(photos / 3) * (tall + 1.5) - 1.5);
  } else {
    out.cover = {x: 0, y: WINDOW.top, w: SCREEN.w, h: 152};
    out.ring = {cx: 84, cy: 250, r: 66}; out.face = story ? 58 : 62;
    out.name = line(324, 30);
    out.stats = [line(356, 20)];
    y = 380;
    if (category) { out.category = line(y, 20); y += 20; }
    if (bio > 0) { out.bio = line(y, bio); y += bio; }
    y += 12;
    out.follow = {x: PAD, y, w: 152, h: 36}; out.message = {x: 174, y, w: 152, h: 36}; out.more = {x: 332, y, w: 45, h: 36};
    y += 36 + 14;
    out.tabs = {x: 0, y, w: SCREEN.w, h: 48}; y += 48;
    const rows = Array.from({length: details + (link ? 1 : 0)}, (_, i) => line(y + 10 + i * 30, 30));
    if (link) out.link = rows.pop();
    out.details = rows;
    if (details || link) y += 10 + (details + (link ? 1 : 0)) * 30 + 4;
    y += 12;
    const side = (wide - 8) / 3;
    out.tiles = Array.from({length: photos}, (_, i) => ({x: PAD + (i % 3) * (side + 4), y: y + Math.floor(i / 3) * (side + 4), w: side, h: side}));
    out.height = y + Math.max(0, Math.ceil(photos / 3) * (side + 4) - 4) + PAD;
  }
  out.scroll = clamp(out.height - WINDOW.floor, 0, out.tabs.y - WINDOW.top);
  return out;
}

/**
 * The edit of a profile: the shots of its camera, each `{at, rect, fill, cut?, move?, pull?, whole?}`
 * with `rect` in the screen's points. `kinds` is what the camera reads, in order, and `times.at` the
 * moment it comes to each (`times.out`: when it stands back). The rules:
 *   the whole phone first and last;
 *   a cut to a close-up of who it is (`head`: the picture, the counts and the name), then a glide to each
 *   thing under it: the words (`bio`), the button as it is pressed (`follow`), the introduction (`about`);
 *   a cut to the pictures (`grid`) as the page scrolls up to them: the part of the screen they stand in,
 *   where the frame is wide enough for that to be closer than the whole phone (`view`, the frame in the
 *   screen's points), otherwise the whole phone;
 * `still` holds the whole phone, closing in a little.
 */
export function shotsOf({layout, kinds, times, phone, view, still = false}) {
  const whole = at => ({at, rect: phone, fill: 0.9, cut: at > 0, whole: true});
  const shots = [{...whole(0), push: still ? 0.03 : 0.02}];
  if (still) return shots;
  const looks = looksOf(layout), zoom = (rect, fill) => view ? Math.min(view.w * fill / rect.w, view.h * fill / rect.h) : 1;
  for (const kind of kinds) {
    const at = times.at[kind], before = shots.at(-1);
    if (kind === 'grid') {
      const top = Math.max(WINDOW.top, (layout.highlights[0]?.y ?? layout.tabs.y) - layout.scroll) - 6, pictures = {x: 0, y: top, w: SCREEN.w, h: WINDOW.floor - top};
      if (zoom(pictures, 0.92) >= 1.3 * zoom(phone, 0.9)) shots.push({at, rect: pictures, fill: 0.92, cut: true});
      else if (!before.whole) shots.push(whole(at));
      continue;
    }
    shots.push(before.whole ? {at, rect: looks[kind], fill: 0.8, cut: true} : {at, rect: looks[kind], fill: 0.8, move: Math.min(0.7, (at - before.at) * 0.6), pull: 0.06});
  }
  if (!shots.at(-1).whole && times.out - shots.at(-1).at >= 0.5) shots.push(whole(times.out));
  return shots;
}

/** What the camera looks at for each thing it reads: `{head, bio, follow, about}`, those the profile has. */
export function looksOf(layout) {
  const {ring} = layout, picture = {x: ring.cx - ring.r, y: ring.cy - ring.r, w: 2 * ring.r, h: 2 * ring.r}, all = boxes => boxes.filter(Boolean).reduce(union);
  const instagram = layout.network === 'instagram', buttons = all([layout.follow, layout.message, layout.more]);
  const looks = {head: grown(all([picture, layout.name, ...layout.stats]), 12), follow: grown({...buttons, y: buttons.y - 22, h: buttons.h + 22}, 14)};
  const words = [instagram ? layout.name : layout.stats[0], layout.category, layout.bio, instagram ? layout.link : undefined];
  if (words.slice(1).some(Boolean)) looks.bio = grown(all(words), 12);
  const about = [...layout.details, instagram ? undefined : layout.link];
  if (about.some(Boolean)) looks.about = grown(all(about), 12);
  return looks;
}

/**
 * A count on its way up, written as the count it runs to is written (`like`): 9870 on the way to
 * 12.4K is 9,870, 11980 is 11.9K; on the way to 1 204 it is 987, then 1 020.
 */
export function countText(value, like) {
  const text = String(like).trim(), unit = /([KkMmBb])$/.exec(text)?.[1], size = unit ? {k: 1e3, m: 1e6, b: 1e9}[unit.toLowerCase()] : 1;
  if (unit && value >= size) {
    const places = /[.,](\d+)\s*[KkMmBb]$/.exec(text)?.[1].length ?? 0, mark = /,\d+\s*[KkMmBb]$/.test(text) ? ',' : '.';
    return (Math.floor(value / size * 10 ** places + 1e-9) / 10 ** places).toFixed(places).replace('.', mark) + unit;
  }
  const digits = String(Math.round(value)), between = unit ? ',' : /\d([.,  ])\d{3}(?!\d)/.exec(text)?.[1] ?? '';
  return between ? digits.replace(/\B(?=(\d{3})+$)/g, between) : digits;
}
