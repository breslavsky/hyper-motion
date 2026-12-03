// chat-thread: a conversation in a messenger on a phone, cut like an edit.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {THREAD, COMPOSER, bubblePath, layoutThread, scrollEvents, scrollAt, shotsOf} from '../source/lib/components/thread.mjs';
import {PHONE_FINISHES} from '../source/lib/components/phone-frame.mjs';
import {AVATARS, avatarFor, avatarsFor, avatarPicture, isAvatar} from '../source/lib/components/avatars.mjs';

const require = createRequire(import.meta.url);
const scene = require('../source/lib/components/metadata.cjs')['chat-thread'];
const film = require('../source/lib/film.cjs');
const problems = extra => film.problems({aspect: '16:9', style: 'noir', brand: {name: 'Nook'}, scenes: [{...scene.sample, ...extra}]});
const phone = {x: -15.5, y: -15.5, w: 424, h: 883};
const sized = (messages, h = 40) => messages.map(item => ({...item, w: 180, h}));

test('the sample is a film, in the UI section; a group, a dark bare screen and any language are films too', () => {
  assert.deepEqual(problems({}), []);
  assert.equal(scene.section, 'UI');
  assert.deepEqual(problems({theme: 'dark', frame: 'none', camera: 'still', react: 'none', typed: false}), []);
  assert.deepEqual(problems({name: 'Team', avatar: 'assets/team.jpg', people: [{name: 'Ann', avatar: 'assets/ann.jpg'}], messages: [{from: 'Ann', text: 'In'}, {from: 'Bo', text: 'In too'}, {me: true, text: 'Go'}]}), []);
  assert.deepEqual(problems({finish: 'graphite', messages: [{text: 'Dinner?'}, {place: {name: 'Juniper', address: '214 Alder Street'}}, {me: true, text: 'Yes'}]}), []);
  assert.deepEqual(problems({name: 'Запуск', status: 'Доставлено', messages: [{from: 'Аня', text: 'Вышло!'}, {from: 'مريم', text: 'مبروك'}, {me: true, text: 'Спасибо всем'}]}), []);
});

test('what it cannot be is refused in words', () => {
  assert.match(problems({messages: [{text: 'One'}]}).join(), /messages/);
  assert.match(scene.validate({...scene.sample, messages: [{text: 'a', image: 'assets/a.jpg'}, {me: true, text: 'b'}]}).join(), /one of them/);
  assert.match(scene.validate({...scene.sample, messages: [{from: 'Ann', text: 'a'}, {text: 'b'}, {me: true, text: 'c'}]}).join(), /every message that is not mine/);
  assert.match(scene.validate({...scene.sample, messages: [{me: true, from: 'Me', text: 'a'}, {text: 'b'}]}).join(), /has no name/);
  assert.match(scene.validate({...scene.sample, messages: [{text: 'a'}, {image: 'https://example.com/a.jpg'}]}).join(), /project-relative/);
  assert.match(scene.validate({...scene.sample, beats: 8}).join(), /at most 4/);
  assert.match(scene.validate({...scene.sample, typed: true, messages: [{me: true, text: 'a'}, {text: 'b'}]}).join(), /typed/);
  assert.match(problems({react: 'fire'}).join(), /react/);
  assert.match(problems({finish: 'gold'}).join(), /finish/);
  assert.match(scene.validate({...scene.sample, finish: 'blue', frame: 'none'}).join(), /there is no phone/);
  assert.match(scene.validate({...scene.sample, messages: [{text: 'a', place: {name: 'Juniper', address: '214 Alder Street'}}, {me: true, text: 'b'}]}).join(), /one of them/);
  assert.match(problems({messages: [{place: {name: 'Juniper'}}, {me: true, text: 'b'}]}).join(), /address/);
  assert.match(scene.validate({...scene.sample, people: [{name: 'Zed', avatar: 'assets/zed.jpg'}]}).join(), /nobody writes as Zed/);
});

test('messages land a steady step apart on the beats, and the end has its room', () => {
  for (const [beats, bpm] of [[24, 120], [24, 90], [16, 150], [32, 100], [10, 120]]) {
    const beat = 60 / bpm, len = beats * beat, t = scene.times({...scene.sample, beats}, len, beat), n = scene.sample.messages.length;
    assert.equal(t.at.length, n);
    for (const at of [...t.at, t.react]) assert.ok(Math.abs(at / (beat / 2) - Math.round(at / (beat / 2))) < 1e-6, `${at} is on the half-beat grid`);
    assert.ok(t.at.every((at, i) => !i || (t.typed && i === n - 1 ? at - t.at[i - 1] >= t.every - 1e-9 : Math.abs(at - t.at[i - 1] - t.every) < 1e-9)));
    assert.ok(t.status > t.at.at(-1) && t.react > t.status && t.out > t.react && t.out <= len - 0.4 + 1e-9, `${beats} beats at ${bpm}`);
    t.dots.forEach((from, i) => { if (from !== undefined) { assert.ok(!scene.sample.messages[i].me && from < t.at[i] && from > (i ? t.at[i - 1] : 0)); } });
    // A typed reply waits until the picture before it has been looked at, and is typed at the pace of a hand.
    if (t.typed) {
      assert.ok(t.typeFrom - 0.3 - t.at.at(-2) >= 1.4 - 1e-9 && t.typeTo < t.at.at(-1) && t.every >= 1 - 1e-9, `${beats} beats at ${bpm}`);
      assert.ok(Math.abs((t.typeTo - t.typeFrom) - scene.sample.messages.at(-1).text.length / 16) < 1e-9);
    }
    assert.equal(t.typed, beats >= 24, `${beats} beats at ${bpm}: typed only with room for it`);
    const cues = [];
    scene.sounds({...scene.sample, beats}, len, (at, kind) => cues.push([at, kind]), beat);
    assert.ok(cues.every(([at]) => at >= 0 && at <= len));
    assert.equal(cues.filter(([, kind]) => kind === 'pop').length, 3);
    assert.equal(cues.filter(([, kind]) => kind === 'whoosh').length, 2);
  }
  assert.equal(scene.times({...scene.sample, react: 'none'}, 12, 0.5).react, undefined);
  assert.equal(scene.times({...scene.sample, typed: false}, 12, 0.5).typed, false);
});

test('a bubble is one outline: its tail hooks under its corner, and without one the corner is round', () => {
  const tailed = bubblePath(180, 40), round = bubblePath(180, 40, false);
  assert.match(tailed, /^M20,0H160A20,20 0 0 1 180,20V20C/);
  assert.match(tailed, /C172\.7,46\.4 171\.6,46\.6 170\.6,46\.1/, 'the tip of the tail, 6.6 under the bubble');
  assert.match(round, /A20,20 0 0 1 160,40H20/);
  assert.match(bubblePath(30, 40), /^M15,0H15/, 'a bubble narrower than its corners keeps them inside it');
});

test('messages stand on their sides, runs close up, and a group names who writes', () => {
  const {rows} = layoutThread(sized([{}, {}, {me: true}, {me: true}, {}]));
  assert.deepEqual(rows.map(row => row.x), [15, 15, 198, 198, 15]);
  assert.deepEqual(rows.map(row => row.tail), [false, true, false, true, true], 'the tail is on the last of a run');
  assert.equal(rows[1].y - rows[0].y, 40 + THREAD.run);
  assert.equal(rows[2].y - rows[1].y, 40 + THREAD.gap);
  const group = layoutThread(sized([{from: 'Ann'}, {from: 'Ann'}, {from: 'Bo'}, {me: true}]), {group: true}).rows;
  assert.deepEqual(group.map(row => row.label !== undefined), [true, false, true, false], 'a name over the first of each run');
  assert.deepEqual(group.map(row => Boolean(row.face)), [false, true, true, false], 'a picture beside the last of each run');
  assert.equal(group[0].x, THREAD.left + THREAD.inset);
  assert.equal(group[2].y - group[1].y, 40 + THREAD.gap + THREAD.name);
  assert.equal(layoutThread(sized([{}, {}]).map(item => ({...item, tail: false}))).rows[1].tail, false, 'a picture has no tail');
});

test('the thread scrolls so the newest message stands on the floor, in moves that never jump', () => {
  const messages = sized(Array.from({length: 9}, (_, i) => ({me: i % 2 === 1})), 84);
  const {rows, scroll} = layoutThread(messages);
  assert.equal(scroll[0], 0);
  assert.ok(scroll.every((value, i) => !i || value >= scroll[i - 1]));
  rows.forEach((row, i) => assert.ok(row.y + row.h + THREAD.tail - scroll[i] <= THREAD.floor + (i === rows.length - 1 ? 0 : 1e-9) + (row.me && i === rows.length - 1 ? 0 : 0)));
  assert.ok(Math.abs(rows.at(-1).y + rows.at(-1).h + THREAD.tail - scroll.at(-1) - THREAD.floor) < 1e-9 || rows.at(-1).me);
  const times = {at: rows.map((_, i) => 1 + i * 2), dots: rows.map((row, i) => (row.me ? undefined : i * 2))};
  const events = scrollEvents(rows, scroll, times);
  assert.ok(events.some(event => event.time === 0.3), 'the dots of a message under the floor bring the thread up first');
  let before = 0;
  for (let l = 0; l <= 20; l += 0.01) { const now = scrollAt(events, l); assert.ok(now >= before - 1e-9 && now - before < 5, `no jump at ${l.toFixed(2)}`); before = now; }
  assert.ok(Math.abs(scrollAt(events, 30) - scroll.at(-1)) < 1e-6);
  assert.equal(scrollAt(events, 0), 0);
});

test('the edit: whole phone first and last, cuts before arrivals, a glide to the reply, the field while typing', () => {
  const messages = sized([{}, {me: true}, {}, {}, {me: true}]);
  const {rows, scroll} = layoutThread(messages);
  const times = scene.times(scene.sample, 14, 0.5);
  const shots = shotsOf({rows, scroll, times, phone});
  assert.ok(shots[0].whole && shots[0].at === 0 && !shots[0].cut);
  assert.ok(shots.at(-1).whole && shots.at(-1).cut && shots.at(-1).at === times.out);
  assert.ok(shots.every((shot, i) => !i || (shot.cut ? shot.at : shot.at - shot.move) - (shots[i - 1].move && !shot.cut ? shots[i - 1].at - shots[i - 1].move : shots[i - 1].at) >= 0.9 - 1e-9), 'no shot shorter than it can be read');
  const glide = shots.find(shot => shot.move);
  assert.ok(glide && glide.pull === 0 && glide.rect.w > 300, 'the reply is glided to, and both messages are in the shot');
  const field = shots.find(shot => shot.cut && shot.rect.y > COMPOSER.y - 100 && !shot.whole);
  assert.ok(field && field.at < times.typeFrom, 'the camera is on the field before the first letter');
  // The camera does not leave a message before it has been looked at: a second from when it landed.
  shots.forEach((shot, i) => { const before = shots[i - 1]; if (shot.cut && before?.shows !== undefined) assert.ok(shot.at - before.shows >= 1 - 1e-9, `the cut at ${shot.at} leaves what landed at ${before.shows}`); });
  // Whatever the edit, the shot on screen as the reaction lands holds the reply and the room over it.
  const reply = rows.at(-1);
  for (const own of [times, scene.times({...scene.sample, typed: false}, 14, 0.5)]) {
    const onReply = shotsOf({rows, scroll, times: own, phone}).filter(shot => (shot.cut ? shot.at : shot.at - shot.move) <= own.react).at(-1);
    assert.ok(!onReply.whole && onReply.rect.y <= reply.y - 29 && onReply.rect.y + onReply.rect.h >= reply.y + reply.h, 'the reply and its reaction are in the shot');
  }
  for (const shot of shots.filter(item => item.cut && !item.whole)) assert.ok(times.at.some(at => at > shot.at) || shot.at < times.react, 'a cut comes before what it shows');
  // Too quick for close-ups, or asked to stand: the whole phone, closing in.
  assert.equal(shotsOf({rows, scroll, times: {...times, every: 0.5}, phone}).length, 1);
  assert.deepEqual(shotsOf({rows, scroll, times, phone, still: true}).map(shot => [shot.whole, shot.push]), [[true, 0.02]]);
  // In a frame the close-up never cuts a message by its side: every message in the band it shows is whole in it.
  for (const frame of [{w: 1920 / 1.1, h: 1080 / 1.1}, {w: 1080 / 1.96, h: 1920 / 1.96}]) {
    const mixed = layoutThread([{w: 250, h: 40}, {me: true, w: 260, h: 62}, {w: 60, h: 40}, {me: true, w: 90, h: 40}, {w: 240, h: 40}], {react: true});
    const own = scene.times({...scene.sample, typed: false}, 14, 0.5);
    for (const shot of shotsOf({rows: mixed.rows, scroll: mixed.scroll, times: own, phone, view: frame, most: 7.2 / 1.1}).filter(item => !item.whole)) {
      const zoom = Math.min((frame.w * shot.fill) / shot.rect.w, (frame.h * shot.fill) / shot.rect.h, 7.2 / 1.1), half = frame.h / zoom / 2, middle = shot.rect.y + shot.rect.h / 2, side = frame.w / zoom / 2, centre = shot.rect.x + shot.rect.w / 2;
      const landed = mixed.rows.filter((row, i) => own.at[i] <= shot.at + 0.01 && row.y < middle + half && row.y + row.h > middle - half);
      for (const row of landed) assert.ok(row.x >= centre - side - 1e-6 && row.x + row.w <= centre + side + 1e-6, `the shot at ${shot.at} cuts a message by its side`);
    }
  }
  // A close-up is closer than the whole phone, in every frame; a tall frame, which the phone fills, has none:
  // a message as wide as the thread cannot be shown larger there, and its "close-up" would stand further back.
  for (const [w, h] of [[1920, 1080], [1080, 1080], [1080, 1350], [1080, 1920]]) {
    const k = Math.min((h * 0.9) / 883, (w * 0.9) / 424), frame = {w: w / k, h: h / k};
    const made = shotsOf({rows, scroll, times, phone, view: frame, most: 7.2 / k});
    const zoom = shot => Math.min((frame.w * shot.fill) / shot.rect.w, (frame.h * shot.fill) / shot.rect.h, shot.whole ? Infinity : 7.2 / k);
    assert.ok(Math.abs(zoom(made[0]) - 1) < 1e-9, 'the whole phone is the measure');
    for (const shot of made.filter(item => !item.whole)) assert.ok(zoom(shot) >= 1.3 - 1e-9, `${w}x${h}: a close-up at ${zoom(shot).toFixed(2)} of the whole phone`);
    assert.ok(made.some(item => !item.whole), `${w}x${h}: there are close-ups`);
    // Two shots of nearly one size whose pictures overlap are never cut between: that reads as a jolt.
    made.forEach((shot, i) => {
      const before = made[i - 1];
      if (!shot.cut || shot.whole || !before || before.whole) return;
      const apart = Math.abs(shot.rect.y + shot.rect.h / 2 - before.rect.y - before.rect.h / 2);
      assert.ok(Math.abs(zoom(shot) / zoom(before) - 1) >= 0.15 || apart >= 0.6 * frame.h / zoom(shot), `${w}x${h}: a jolt at ${shot.at}`);
    });
    // The camera is on the field while the reply is typed, in every frame.
    const typing = made.filter(item => (item.cut ? item.at : item.at - item.move) <= times.typeFrom).at(-1), half = frame.h / zoom(typing) / 2, middle = typing.rect.y + typing.rect.h / 2;
    assert.ok(typing.whole || (774 >= middle - half && 812 <= middle + half), `${w}x${h}: the field is in the shot while the reply is typed`);
  }
  // A frame so narrow that even the thread's width is no nearer than the whole phone has no close-ups at all.
  assert.deepEqual(shotsOf({rows, scroll, times, phone, view: {w: 424 / 0.9, h: 2000}, most: 7}).map(item => [item.whole, item.push]), [[true, 0.02]]);
  // A reaction has room over the last message, and a message with no dots is never cut to alone.
  assert.equal(layoutThread(sized([{}, {me: true}]), {react: true}).rows[1].y - layoutThread(sized([{}, {me: true}])).rows[1].y, THREAD.lift);
  const noDots = shotsOf({rows, scroll, times: {...times, dots: times.dots.map(() => undefined), typed: false}, phone});
  for (const shot of noDots.filter(item => item.cut && !item.whole && item.shows !== undefined)) { const i = times.at.indexOf(shot.shows); if (i > 0) assert.ok(shot.rect.y <= rows[i - 1].y + 1e-9, 'the message before it is in the shot'); }
  // When the thread scrolls the camera stands back.
  const long = layoutThread(sized(Array.from({length: 8}, (_, i) => ({me: i % 2 === 1})), 106));
  const at = long.rows.map((_, i) => 1 + i * 2.5), scrolled = shotsOf({rows: long.rows, scroll: long.scroll, times: {every: 2.5, at, dots: at.map(() => undefined), out: 22}, phone});
  const first = long.scroll.findIndex(value => value > 0);
  assert.ok(scrolled.some(shot => shot.whole && shot.at > 0 && shot.at < at[first]), 'whole before the first scroll');
});

test('the phone has the finishes of the 3D phone', () => {
  assert.deepEqual(PHONE_FINISHES, ['silver', 'graphite', 'orange', 'blue']);
});

test('everybody has a face: the kit\'s 24, picked by name, the same for the same name and no two alike in a group', () => {
  assert.equal(AVATARS.length, 24);
  assert.deepEqual([...AVATARS].sort(), [...Array.from({length: 12}, (_, i) => `m${i + 1}`), ...Array.from({length: 12}, (_, i) => `w${i + 1}`)].sort());
  for (const id of AVATARS) { const {src, ground} = avatarPicture(id); assert.match(src, /^data:image\/svg\+xml;charset=utf-8,%3Csvg/); assert.match(ground, /^#[0-9a-f]{6}$/); }
  assert.equal(avatarFor('Maya'), avatarFor(' maya '));
  assert.ok(isAvatar(avatarFor('Аня')) && isAvatar(avatarFor('مريم')) && isAvatar(avatarFor('')));
  // A first name people are often given picks a face drawn with the hair it is usually drawn with, in any script;
  // a name nobody listed picks from all of them; a group's clash is settled among faces of the same hair.
  for (const name of ['Maya', 'Emma', 'Anna', 'Priya', 'Аня', 'مريم', 'Nora Lind', ' zoe ']) assert.equal(avatarFor(name)[0], 'w', name);
  for (const name of ['Tom', 'Leo', 'Sam', 'Kenji', 'Антон', 'محمد', 'Max Weber']) assert.equal(avatarFor(name)[0], 'm', name);
  assert.ok(isAvatar(avatarFor('Nook')) && isAvatar(avatarFor('Xq')));
  assert.deepEqual(Object.values(avatarsFor(['Tom', 'Leo', 'Sam', 'Max', 'Ben', 'Noah'])).map(id => id[0]).join(''), 'mmmmmm');
  // A name never picks a beard by chance.
  for (const name of ['Maya', 'Leo', 'Priya', 'Sam', 'Ana', 'Noor', 'Kenji', 'Zoe', 'Olga', 'Tom']) assert.doesNotMatch(decodeURIComponent(avatarPicture(avatarFor(name)).src), /beard/i);
  const group = avatarsFor(['Priya', 'Sam', 'Leo', 'Ana', 'Noor', 'Kenji', 'Zoe', 'Olga'], ['w5']);
  assert.equal(new Set(Object.values(group)).size, 8);
  assert.ok(!Object.values(group).includes('w5'), 'a face given by hand is not given again');
  assert.throws(() => avatarPicture('w30'), /no face/);
  // In a film: a face by its name or a picture, nothing else.
  assert.deepEqual(scene.validate({...scene.sample, avatar: 'm7'}), []);
  assert.match(scene.validate({...scene.sample, avatar: 'w30'}).join(), /one of the kit's faces/);
  assert.deepEqual(scene.validate({...scene.sample, avatar: 'assets/maya.jpg'}), []);
});
