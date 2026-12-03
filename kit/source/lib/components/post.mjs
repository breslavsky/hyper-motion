// A post of a social network as a screenshot of it, as a model with no page in it: where
// every part of every post stands on the card and what the camera looks at. Every measure
// is in the points of a card 600 wide, from its top left corner; a scene multiplies them
// by its own scale. The measures are ours, taken by eye from how such a post reads on a
// screen; the marks of the networks are simple-icons' (upstream/simple-icons).
//
// Every answer is a pure function of what it is given, so it is tested in Node
// (kit/tools/social-post.test.mjs) and a scene draws the same frame at any moment asked.

// The card is as wide as a post on a desktop in a wide or square frame and as wide as a phone's in a tall one,
// where the same words take more lines and the card stands taller.
export const CARD = {w: 600, tall: 420, radius: 18, mark: 22};
/** How wide the card is, in its points, for a frame `W` by `H`. */
export const cardWidth = (W, H) => W < H ? CARD.tall : CARD.w;
// A network's own measures: the picture of who writes, the sizes of its words, what stands under a post
// (in order; `spread` lays them out across the post's width, otherwise they stand in a row from the left).
export const NETWORKS = {
  x: {pad: 20, avatar: 44, gap: 12, name: 16, text: 17, line: 24, head: 22, after: 4, media: 14, radius: 16,
    actions: ['replies', 'reposts', 'likes', 'views'], spread: true, row: 22, above: 14, count: 14, between: 26, thread: 2, handle: true},
  threads: {pad: 20, avatar: 40, gap: 12, name: 16, text: 16.5, line: 23, head: 22, after: 3, media: 12, radius: 12,
    actions: ['likes', 'replies', 'reposts', 'shares'], spread: false, row: 22, above: 13, count: 14, between: 26, thread: 2, handle: false},
};
// The colours of each network by theme. `like` is the heart once it is pressed, `tag` a name, a tag or a link in the words.
export const THEMES = {
  x: {
    light: {card: '#FFFFFF', ink: '#0F1419', soft: '#536471', line: '#CFD9DE', tag: '#1D9BF0', badge: '#1D9BF0', like: '#F91880', mark: '#000000', media: '#EFF3F4'},
    dark: {card: '#000000', ink: '#E7E9EA', soft: '#71767B', line: '#333639', tag: '#1D9BF0', badge: '#1D9BF0', like: '#F91880', mark: '#FFFFFF', media: '#16181C'},
  },
  threads: {
    light: {card: '#FFFFFF', ink: '#000000', soft: '#999999', line: '#E0E0E0', tag: '#0095F6', badge: '#0095F6', like: '#FF3040', mark: '#000000', media: '#F2F2F2'},
    dark: {card: '#101010', ink: '#F3F5F7', soft: '#777777', line: '#333638', tag: '#0095F6', badge: '#0095F6', like: '#FF3040', mark: '#FFFFFF', media: '#1E1E1E'},
  },
};
// A picture under the words: how tall it is for the width it has (one picture, or two side by side).
export const MEDIA = {one: 9 / 16, two: 0.5, between: 3};

/** How wide the words of a post may be: the card without its margins and the column of the picture. */
export const textWidth = (network, width = CARD.w) => { const n = NETWORKS[network]; return width - 2 * n.pad - n.avatar - n.gap; };

/**
 * The words of a post in pieces: `[{text, tag}]`, where `tag` is a name (@somebody), a tag (#word) or a
 * link, which a network writes in its own colour. The pieces joined are the text again.
 */
export function pieces(text) {
  const out = [], found = /(^|[\s(])((?:[@#][\p{L}\p{N}_]+)|(?:https?:\/\/[^\s]*[^\s.,;:!?)]))/gu, value = String(text);
  let from = 0;
  for (const match of value.matchAll(found)) {
    const at = match.index + match[1].length;
    if (at > from) out.push({text: value.slice(from, at), tag: false});
    out.push({text: match[2], tag: true});
    from = at + match[2].length;
  }
  if (from < value.length) out.push({text: value.slice(from), tag: false});
  return out;
}

/**
 * Where the posts stand on the card. `items`: `{words, media, across?, from?, named?}` in order: the height
 * its words were measured at (0 without words), how many pictures it shows (0, 1 or 2), and, when measured,
 * how wide its longest line is (`across`, from `from` of the column's left: a line written from the right
 * begins further in) and how wide the line of who writes is (`named`). Returns `rows`, for every
 * post its boxes in the card's points (`box` the whole post, `avatar`, `head` the line of who writes,
 * `words`, `media`, `actions`, and `line`, the stroke that ties it to the post under it), and the card's
 * `height` and `width` (600 unless told).
 */
export function layoutPost(items, network = 'x', width = CARD.w) {
  const n = NETWORKS[network];
  if (!n) throw new Error(`post: there is no network "${network}" (there are ${Object.keys(NETWORKS).join(', ')})`);
  const left = n.pad + n.avatar + n.gap, wide = textWidth(network, width), rows = [];
  let y = n.pad;
  items.forEach((item, i) => {
    const top = y, row = {avatar: {x: n.pad, y: top, w: n.avatar, h: n.avatar}, head: {x: left, y: top, w: Math.min(wide, item.named ?? wide), h: n.head}};
    y = top + n.head + n.after;
    if (item.words > 0) { row.words = {x: left + (item.from ?? 0), y, w: Math.min(wide, item.across ?? wide), h: item.words}; y += item.words; }
    if (item.media > 0) {
      const h = Math.round(wide * (item.media > 1 ? MEDIA.two : MEDIA.one));
      y += row.words ? n.media : 2;
      row.media = {x: left, y, w: wide, h}; y += h;
    }
    y += n.above;
    row.actions = {x: left, y, w: wide, h: n.row}; y += n.row;
    y = Math.max(y, top + n.avatar);
    row.box = {x: 0, y: top - n.pad / 2, w: width, h: y - top + n.pad};
    if (i < items.length - 1) { row.line = {x: n.pad + n.avatar / 2 - n.thread / 2, y: top + n.avatar + 6, w: n.thread, h: y + n.pad - 6 - (top + n.avatar + 6)}; y += n.pad; }
    rows.push(row);
  });
  return {rows, height: y + n.pad, width};
}

/** Where what stands under a post stands: `{kind: {x, w}}` from the left edge of the row. */
export function actionPlaces(network, width) {
  const n = NETWORKS[network], each = n.spread ? width / n.actions.length : n.row + n.between + 30;
  return Object.fromEntries(n.actions.map((kind, i) => [kind, {x: i * each, w: each}]));
}

const union = (a, b) => { const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y); return {x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y}; };
const grown = (rect, by) => ({x: rect.x - by, y: rect.y - by, w: rect.w + 2 * by, h: rect.h + 2 * by});

/**
 * The edit of a post: the shots of its camera, each `{at, rect, fill, cut?, move?, pull?, whole?}` with
 * `rect` in the card's points. `times` are the scene's: `looks`, the moments the camera comes to each
 * thing looked at, `like` (when the heart is pressed, or undefined) and `out`. The rules:
 *   the whole card first and last, as it lies, with the ground around it;
 *   one post alone: a cut close to who wrote it with the words, then a glide to its picture;
 *   several posts: a cut to the first with its words, then a glide to each under it;
 *   as the heart is pressed, the heart itself with its neighbours, close;
 * `still` holds the whole card, closing in a little. `width` is the card's.
 */
export function shotsOf({rows, height, width = CARD.w, times, network = 'x', still = false}) {
  const card = {x: 0, y: 0, w: width, h: height}, whole = at => ({at, rect: card, fill: 0.86, cut: at > 0, whole: true});
  const shots = [{...whole(0), push: 0.04}];
  if (still) return shots;
  // A glide goes straight to the next thing: standing back on so short a way reads as a twitch of the camera.
  const glide = (at, rect, fill = 0.8) => { const room = at - shots.at(-1).at; if (room >= 0.5) shots.push({at, rect, fill, move: Math.min(0.75, room * 0.6), pull: 0}); };
  const read = row => union(union(row.avatar, row.head), row.words ?? row.head);
  if (rows.length > 1) {
    rows.forEach((row, i) => {
      const at = times.looks[i], rect = grown(row.media ? union(read(row), row.media) : read(row), 14);
      if (i) glide(at, rect); else shots.push({at, rect, fill: 0.8, cut: true});
    });
  } else {
    // Who wrote it and the words together: a frame on the name alone would cut the lines under it by its side.
    const row = rows[0];
    shots.push({at: times.looks[0], rect: grown(row.media && !row.words ? union(read(row), row.media) : read(row), 14), fill: 0.84, cut: true});
    if (row.media && row.words && times.looks[1] !== undefined) glide(times.looks[1], grown(row.media, 12), 0.84);
  }
  if (times.like !== undefined) {
    const under = rows.at(-1).actions, place = actionPlaces(network, under.w).likes;
    glide(times.like - 0.45, {x: under.x + place.x - 70, y: under.y - 34, w: 210, h: under.h + 60}, 0.9);
  }
  if (times.out - shots.at(-1).at >= 0.5) shots.push(whole(times.out));
  return shots;
}

/**
 * Where the camera stands to show `rect` of the card: `{x, y, zoom}`, the point of the card in the middle
 * of the frame and how many px of the frame a point of the card takes. `view` is the frame in px, `fill`
 * the share of it the rectangle takes, `most` the closest it comes. Two rules keep a close-up from looking
 * like a slip:
 *   it keeps to the card: where the frame holds the card's whole width or height, the card stands in its
 *   middle, and otherwise the frame shows no more of the ground than `edge` of its height beside the card;
 *   it cuts no line by its side: the words, the names and the faces that stand in the band of the card it
 *   shows are whole, and the frame stands back until they are (a picture and the row under a post may be cut).
 */
export function poseOf(rect, {rows, height, width = CARD.w}, view, {fill = 0.8, most = 4.6, edge = 0.07} = {}) {
  const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
  let wide = rect, pose;
  for (let pass = 0; pass < 4; pass++) {
    const zoom = Math.min(view.w * fill / wide.w, view.h * fill / wide.h, most), halfW = view.w / zoom / 2, halfH = view.h / zoom / 2, e = edge * view.h / zoom;
    const x = 2 * halfW >= width + 2 * e ? width / 2 : clamp(wide.x + wide.w / 2, halfW - e, width + e - halfW);
    const y = 2 * halfH >= height + 2 * e ? height / 2 : clamp(wide.y + wide.h / 2, halfH - e, height + e - halfH);
    pose = {x, y, zoom};
    let cut = false;
    for (const row of rows) for (const box of [row.avatar, row.head, row.words]) {
      if (!box || Math.min(box.y + box.h, y + halfH) - Math.max(box.y, y - halfH) < 6) continue;
      if (box.x - 8 >= x - halfW && box.x + box.w + 8 <= x + halfW) continue;
      const from = Math.min(wide.x, box.x - 8), to = Math.max(wide.x + wide.w, box.x + box.w + 8);
      wide = {...wide, x: from, w: to - from}; cut = true;
    }
    if (!cut) break;
  }
  return pose;
}

/** How many things the camera comes to for these rows: the parts of one post, or every post of several. */
export const looksOf = rows => rows.length > 1 ? rows.length : 1 + (rows[0].media && rows[0].words ? 1 : 0);

/** How many things the camera looks at for these posts (`{text, image, images}` each), before any is measured. */
export const looksCount = posts => posts.length > 1 ? posts.length : 1 + (posts[0]?.text !== undefined && (posts[0]?.image !== undefined || posts[0]?.images !== undefined) ? 1 : 0);
