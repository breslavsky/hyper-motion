// A thread of messages on a phone's screen, as a model with no page in it: where every
// message stands, when the thread scrolls and what the camera looks at. Every measure is
// in the points of a 393 x 852 screen, from its top left corner; a scene multiplies them
// by its own scale. The measures, the tail of a bubble and the rules of the edit are
// ported from Tella's iMessage skills (SOURCE.json); the code is ours.
//
// Every answer is a pure function of what it is given, so it is tested in Node
// (kit/tools/chat-thread.test.mjs) and a scene draws the same frame at any moment asked.

export const SCREEN = {w: 393, h: 852, radius: 55};
// The thread's own measures: its margins, the room a message may take, where it is cut
// off above and where the newest message may stand lowest.
export const THREAD = {left: 15, right: 378, gap: 10, run: 3, most: 283, pad: 14.6, line: 22, one: 40, radius: 20,
  top: 151, first: 192, floor: 757, bottom: 767, tail: 6.6, status: 21.4, name: 17, avatar: 28, inset: 36, lift: 16};
export const PHOTO = {w: 240, h: 160, pair: 118.2, between: 3.6, radius: 17.9};
export const COMPOSER = {x: 67.7, y: 774, w: 310, h: 38, text: 83.6, send: {x: 359.9, y: 793, r: 14.5}, plus: {x: 35, y: 793, r: 19}};
export const HEADER = {avatar: {x: 196.5, y: 87.3, r: 29.6}, pill: {top: 112.5, h: 32.5, pad: 13}, back: {x: 38, y: 80.5, r: 22}};

/**
 * The outline of a bubble `w` by `h` whose tail hooks under its bottom right corner (a sent
 * one; a received one is the same outline mirrored). Without `tail` the corner is round.
 * The path stands in a box `w` wide and `h + THREAD.tail` tall.
 */
export function bubblePath(w, h, tail = true) {
  const r = Math.min(THREAD.radius, h / 2, w / 2), R = w, B = h, n = value => +value.toFixed(3);
  const corner = tail
    ? `C${n(R)},${n(B - r + 9)} ${n(R - 2.6)},${n(B - 4.2)} ${n(R - 8.3)},${n(B - 1.4)}C${n(R - 9.6)},${n(B + 0.6)} ${n(R - 9.4)},${n(B + 3.6)} ${n(R - 7.9)},${n(B + 5.6)}`
      + `C${n(R - 7.3)},${n(B + 6.4)} ${n(R - 8.4)},${n(B + 6.6)} ${n(R - 9.4)},${n(B + 6.1)}C${n(R - 12.5)},${n(B + 4.6)} ${n(R - 15.5)},${n(B + 1.2)} ${n(R - 21)},${n(B)}`
    : `A${n(r)},${n(r)} 0 0 1 ${n(R - r)},${n(B)}`;
  return `M${n(r)},0H${n(R - r)}A${n(r)},${n(r)} 0 0 1 ${n(R)},${n(r)}V${n(B - r)}${corner}H${n(r)}A${n(r)},${n(r)} 0 0 1 0,${n(B - r)}V${n(r)}A${n(r)},${n(r)} 0 0 1 ${n(r)},0Z`;
}

/**
 * Where the messages stand. `items`: `{me, from?, w, h}` in order, each with the size its
 * content was measured at. With `group` a received run shows who writes: a name over its
 * first message and a small picture beside its last. Returns for every item its box
 * (`x, y, w, h`, before any scroll), whether it has the tail (`tail`: the last of a run),
 * `label` (the y of the name over it) and `face` (the picture beside it), and `scroll`:
 * how far the thread has moved up once item i has landed, so its foot stands on the floor.
 * With `react` the last message stands a little lower, for what lands on its corner.
 */
export function layoutThread(items, {group = false, status = true, react = false} = {}) {
  let y = THREAD.first, scrolled = 0;
  const rows = [], scroll = [];
  items.forEach((item, i) => {
    const before = items[i - 1], after = items[i + 1];
    const same = (a, b) => a && b && Boolean(a.me) === Boolean(b.me) && (a.me || (a.from ?? '') === (b.from ?? ''));
    const starts = !same(before, item), ends = !same(item, after), named = group && !item.me;
    if (i) y += starts ? THREAD.gap : THREAD.run;
    // What lands on the last message stands over its corner: room for it, so it covers no words above.
    if (i && react && i === items.length - 1) y += THREAD.lift;
    const label = named && starts ? y : undefined;
    if (label !== undefined) y += THREAD.name;
    const x = item.me ? THREAD.right - item.w : THREAD.left + (named ? THREAD.inset : 0);
    const row = {x, y, w: item.w, h: item.h, me: Boolean(item.me), tail: ends && item.tail !== false, label,
      face: named && ends ? {x: THREAD.left, y: y + item.h - THREAD.avatar, size: THREAD.avatar} : undefined};
    rows.push(row);
    y += item.h;
    // What stands under a message counts as its foot: its tail, and the word under the last sent one.
    const foot = y + (row.tail ? THREAD.tail : 0) + (status && row.me && i === items.length - 1 ? THREAD.status : 0);
    scrolled = Math.max(scrolled, foot - THREAD.floor);
    scroll.push(scrolled);
  });
  return {rows, scroll, height: y};
}

const clamp = (value, low = 0, high = 1) => Math.max(low, Math.min(high, value));
const smooth = u => { const k = clamp(u); return k * k * (3 - 2 * k); };

/**
 * When the thread moves up and how far: as each message lands, and before that as its
 * typing dots appear when they would stand under the floor. `{at, to, time}` in order.
 */
export function scrollEvents(rows, scroll, times, {dots = 38} = {}) {
  const events = [];
  rows.forEach((row, i) => {
    const before = i ? scroll[i - 1] : 0, early = clamp(row.y + dots + THREAD.tail - THREAD.floor, before, scroll[i]);
    if (times.dots?.[i] !== undefined && early > before) events.push({at: times.dots[i], to: early, time: 0.3});
    if (scroll[i] > before) events.push({at: times.at[i], to: scroll[i], time: 0.45});
  });
  return events;
}

/** How far the thread is scrolled at a moment: each move speeds up and slows down, and none jumps. */
export function scrollAt(events, l) {
  return events.reduce((now, event) => now + (event.to - now) * smooth((l - event.at) / event.time), 0);
}

const union = (a, b) => { const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y); return {x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y}; };

/**
 * The edit of a thread: the shots of its camera, each `{at, rect, fill, cut?, move?, pull?}`
 * with `rect` in the screen's points as the thread stands at that moment. `view` is the
 * frame in those points and `most` the closest zoom, for the sums of what a shot shows. The rules:
 *   the whole phone first and last, and whenever the thread scrolls;
 *   a cut to a close-up of a message a little before it lands (before its dots);
 *   a glide, not a cut, to the message right under the one in the shot;
 *   the field while the reply is typed, then up with it as it is sent;
 *   the reply with its reaction.
 * A shot that is not at least `closer` times nearer than the whole phone is left out, so in a
 * tall frame, which the phone fills, the camera stands on the whole phone and only closes in.
 * A shot shorter than `least` seconds is left out: the camera stays where it was, and it
 * does not leave a message sooner than `rest` seconds after the message landed. With
 * `still`, or a thread too quick for close-ups, the whole phone holds, closing in a little.
 */
export function shotsOf({rows, scroll, times, phone, view, still = false, least = 0.9, reach = 150, rest = 1, most = Infinity, closer = 1.3}) {
  const whole = at => ({at, rect: phone, fill: 0.9, cut: at > 0, whole: true});
  const shots = [{...whole(0), push: 0.02}];
  if (still || times.every < least) return shots;
  // A message with what belongs to it: its tail, and in a group the name over it and the picture beside it.
  const boxOf = (i, moved = scroll[i]) => {
    const row = rows[i], named = row.label !== undefined ? THREAD.name : 0, x = row.me || !(row.face || named) && row.x === THREAD.left ? row.x : THREAD.left;
    return {x, y: row.y - moved - named, w: row.x + row.w - x, h: row.h + named + THREAD.tail};
  };
  // No message is cut by the side of the frame: a close-up grows sideways to hold every message, landed by
  // then, that stands in the band of the thread it shows. `view` is the frame in the screen's points.
  const widen = (rect, i, fill) => {
    if (!view) return rect;
    let wide = rect;
    for (let pass = 0; pass < 3; pass++) {
      const zoom = Math.min((view.w * fill) / wide.w, (view.h * fill) / wide.h, most), half = view.h / zoom / 2, middle = wide.y + wide.h / 2;
      for (let j = 0; j <= i; j++) {
        const other = boxOf(j, scroll[i]);
        if (other.y < middle + half && other.y + other.h > middle - half) { const x = Math.min(wide.x, other.x); wide = {...wide, x, w: Math.max(wide.x + wide.w, other.x + other.w) - x}; }
      }
    }
    return wide;
  };
  // A cut waits until what the shot before it shows has been looked at (`rest` seconds from when it
  // landed), as long as it still comes before what it is a cut to (`by`).
  // A close-up is closer: a shot that would show its thing no larger than `closer` times the whole phone is
  // left out, and the camera stays. In a tall frame the phone already fills the frame, a message as wide as
  // the thread cannot be shown larger, and a "close-up" of it would stand further back than the whole.
  const zoomOf = (rect, fill) => Math.min((view.w * fill) / rect.w, (view.h * fill) / rect.h);
  const nearEnough = view ? zoomOf(phone, 0.9) * closer : 0;
  const add = (shot, by = shot.at) => {
    const last = shots.at(-1);
    if (view && !shot.whole) {
      // Where the thread's width, not the thing, is what limits a shot, it may stand right up to the frame's sides.
      if (Math.min(zoomOf(shot.rect, shot.fill), most) < nearEnough * 1.15) shot.fill = Math.max(shot.fill, 0.94);
      const zoom = Math.min(zoomOf(shot.rect, shot.fill), most);
      if (zoom < nearEnough) return false;
      // A cut between two shots of nearly one size whose pictures overlap reads as a jolt, not as a cut:
      // the camera glides there instead, arriving just after what it goes to has landed.
      if (shot.cut && !last.whole) {
        const before = Math.min(zoomOf(last.rect, last.fill), most), apart = Math.abs(shot.rect.y + shot.rect.h / 2 - last.rect.y - last.rect.h / 2);
        if (Math.abs(zoom / before - 1) < 0.15 && apart < 0.6 * view.h / zoom) Object.assign(shot, {cut: false, move: 0.65, pull: 0, at: shot.shows === undefined ? by : shot.shows + 0.5});
      }
    }
    if (shot.cut && last.shows !== undefined) shot.at = Math.max(shot.at, Math.min(last.shows + rest, by));
    // How long the shot before has been looked at: a glide shows its thing from the moment it sets out.
    const from = shot.cut ? shot.at : shot.at - (shot.move ?? 0), since = last.move && !shot.cut ? last.at - last.move : last.at;
    if (from - since < least || from < last.at || shot.whole && last.whole) return false;
    shots.push(shot);
    return true;
  };
  // A message with the reaction that lands on its upper corner.
  const over = i => union(boxOf(i), {x: rows[i].x - 18, y: rows[i].y - scroll[i] - 30, w: rows[i].w + 36, h: 30});
  let seen = -1;   // the message the camera is close on
  rows.forEach((row, i) => {
    const at = times.at[i], typed = times.typed && i === rows.length - 1;
    if (scroll[i] > (i ? scroll[i - 1] : 0) && !typed) { if (add(whole(Math.max(0.01, (times.dots[i] ?? at) - 0.3)))) seen = -1; return; }
    if (typed) {
      const field = {x: COMPOSER.x - 40, y: COMPOSER.y - 60, w: COMPOSER.w + 55, h: COMPOSER.h + 80};
      add({at: times.typeFrom - 0.3, rect: field, fill: 0.86, cut: true}, times.typeFrom - 0.1);
      // Up with the reply as it is sent, with room over it for what lands on it.
      if (add({at: at + 0.55, rect: widen(union(times.react === undefined ? boxOf(i) : over(i), {x: COMPOSER.x, y: COMPOSER.y - 30, w: COMPOSER.w, h: 30}), i, 0.8), fill: 0.8, move: 0.65, pull: 0, shows: at})) seen = i;
      return;
    }
    // A neighbour is glided to as it lands; anything else is cut to before it does. The message before a
    // typed reply is cut to: a glide would still be on its way when the camera is wanted on the field.
    const near = seen === i - 1 && seen >= 0 && scroll[i] === scroll[seen] && rows[i].y + rows[i].h - rows[seen].y < reach && !(times.typed && i === rows.length - 2);
    // The last message is framed with room for what lands on it, so its reaction needs no cut of its own.
    const box = i === rows.length - 1 && times.react !== undefined ? over(i) : boxOf(i);
    // A message that comes with no dots is cut to with the one before it: never a cut onto an empty screen.
    const alone = times.dots[i] !== undefined || !i ? box : union(boxOf(i - 1, scroll[i]), box);
    const shot = near ? {at: at + 0.5, rect: widen(union(boxOf(seen), box), i, 0.74), fill: 0.74, move: 0.65, pull: 0, shows: at}
      : {at: Math.max(0.01, (times.dots[i] ?? at) - clamp(times.every * 0.3, 0.3, 0.8)), rect: widen(alone, i, 0.62), fill: 0.62, cut: true, shows: at};
    // A cut there is no time for becomes a move that arrives just after the message: nothing lands unseen.
    if (add(shot, (times.dots[i] ?? at) - 0.1) || shot.cut && add({at: at + 0.5, rect: widen(box, i, 0.62), fill: 0.62, move: 0.65, pull: 0.04, shows: at})) seen = i;
  });
  const last = rows.length - 1;
  if (times.react !== undefined && seen !== last) add({at: times.react - 0.5, rect: widen(over(last), last, 0.7), fill: 0.7, cut: true, shows: times.react}, times.react - 0.15);
  add(whole(times.out), Infinity);
  return shots;
}
