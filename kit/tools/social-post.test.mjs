// social-post: a post of a social network as a screenshot of it, read by a camera.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {cameraPath} from '../source/lib/components/camera/camera.mjs';
import {CARD, NETWORKS, THEMES, cardWidth, textWidth, pieces, layoutPost, actionPlaces, shotsOf, looksOf, poseOf} from '../source/lib/components/post.mjs';

const require = createRequire(import.meta.url);
const scene = require('../source/lib/components/metadata.cjs')['social-post'];
const film = require('../source/lib/film.cjs');
const problems = extra => film.problems({aspect: '16:9', style: 'noir', brand: {name: 'Nook'}, scenes: [{...scene.sample, ...extra}]});
const post = scene.sample.posts[0];
const thread = [{name: 'Nook', handle: 'nookapp', text: 'Live today'}, {name: 'Priya', text: 'Booked already', highlight: 'already'}, {name: 'Sam', text: 'Same here'}];

test('the sample is a film, in the UI section; each network, a thread, a still camera and any language are films too', () => {
  assert.deepEqual(problems({}), []);
  assert.equal(scene.section, 'UI');
  assert.deepEqual(problems({network: 'threads', theme: 'dark', camera: 'still', like: false, posts: [{...post, views: undefined, shares: '12'}]}), []);
  assert.deepEqual(problems({beats: 24, posts: thread}), []);
  // A count the network does not show is left out, not refused: the same post is a film on either.
  assert.deepEqual(problems({network: 'threads'}), []);
  assert.deepEqual(problems({posts: [{...post, shares: '4'}]}), []);
  assert.deepEqual(problems({posts: [{name: 'Аня Орлова', handle: 'anya.orlova', time: '1 ч', text: 'Собрали ролик за вечер', highlight: 'за вечер', avatar: 'w3'}]}), []);
  assert.deepEqual(problems({posts: [{name: 'Studio', avatar: 'assets/logo.png', images: ['assets/a.jpg', 'assets/b.jpg']}]}), []);
});

test('what it cannot be is refused in words', () => {
  assert.match(scene.validate({...scene.sample, posts: [{name: 'Ann'}]}).join(), /text or a picture/);
  assert.match(scene.validate({...scene.sample, posts: [{...post, images: ['assets/a.jpg', 'assets/b.jpg']}]}).join(), /one of them/);
  assert.match(scene.validate({...scene.sample, posts: [{...post, highlight: 'in a morning'}]}).join(), /exactly as written/);
  assert.match(scene.validate({...scene.sample, posts: [{...post, handle: 'maya builds'}]}).join(), /no spaces/);
  assert.match(scene.validate({...scene.sample, posts: [{...post, avatar: 'maya'}]}).join(), /one of the kit's faces/);
  assert.match(scene.validate({...scene.sample, posts: [{...post, image: 'https://example.com/a.jpg'}]}).join(), /project-relative/);
  assert.match(scene.validate({...scene.sample, beats: 6}).join(), /9 beats at least/);
  assert.match(scene.validate({...scene.sample, beats: 10, posts: thread}).join(), /12 beats at least/);
  assert.match(problems({network: 'bluesky'}).join(), /network/);
  assert.match(problems({posts: []}).join(), /posts/);
});

test('the guide says whose words a post may show', () => {
  assert.match(scene.guide, /never make up a post of a real person/);
});

test('the camera comes to each thing a steady step apart on the half beats, and the end has its room', () => {
  for (const [beats, bpm, extra] of [[16, 120, {}], [16, 90, {}], [12, 150, {}], [24, 100, {posts: thread}], [9, 120, {}], [8, 120, {like: false, posts: [{name: 'Ann', text: 'One line'}]}]]) {
    const beat = 60 / bpm, len = beats * beat, s = {...scene.sample, ...extra, beats}, t = scene.times(s, len, beat), n = scene.looks(s);
    assert.equal(t.looks.length, n);
    for (const at of [...t.looks, ...(t.like === undefined ? [] : [t.like])]) assert.ok(Math.abs(at / (beat / 2) - Math.round(at / (beat / 2))) < 1e-6, `${at} is on the half-beat grid`);
    assert.ok(t.looks.every((at, i) => !i || Math.abs(at - t.looks[i - 1] - t.every) < 1e-9));
    assert.ok(t.every >= 0.9, `${beats} beats at ${bpm}: ${t.every} s on each thing`);
    assert.ok(t.looks[0] >= 0.7 - 1e-9 && t.out <= len - 0.5 + 1e-9 && t.out > (t.like ?? t.looks.at(-1)), `${beats} beats at ${bpm}`);
    assert.equal(t.like === undefined, s.like === false);
    t.marks.forEach((at, i) => { if (at !== undefined) { const look = t.looks[s.posts.length > 1 ? i : 0]; assert.ok(at > look && at < look + t.every); } });
    const cues = [];
    scene.sounds(s, len, (at, kind) => cues.push([at, kind]), beat);
    assert.ok(cues.every(([at]) => at >= 0 && at <= len));
    assert.equal(cues.filter(([, kind]) => kind === 'pop').length, s.like === false ? 0 : 1);
    assert.equal(cues.filter(([, kind]) => kind === 'whoosh').length, n);
  }
});

test('a name, a tag and a link in the words are pieces of their own, and the pieces are the words again', () => {
  const text = 'Thanks @nookapp for this (#launch) https://nook.app/x, mail a@b.co';
  const parts = pieces(text);
  assert.equal(parts.map(part => part.text).join(''), text);
  assert.deepEqual(parts.filter(part => part.tag).map(part => part.text), ['@nookapp', '#launch', 'https://nook.app/x']);
  assert.deepEqual(pieces('plain words'), [{text: 'plain words', tag: false}]);
});

test('the card is laid out post under post, nothing on anything else, and tied by a line', () => {
  for (const network of Object.keys(NETWORKS)) {
    const n = NETWORKS[network], {rows, height} = layoutPost([{words: 48, media: 1}, {words: 24, media: 0}, {words: 0, media: 2}], network);
    assert.equal(rows.length, 3);
    rows.forEach((row, i) => {
      const parts = [row.head, row.words, row.media, row.actions].filter(Boolean);
      parts.forEach((part, j) => { if (j) assert.ok(part.y >= parts[j - 1].y + parts[j - 1].h, `${network} post ${i}: part ${j} under the one before`); });
      for (const part of parts) assert.ok(part.x >= n.pad + n.avatar && part.x + part.w <= CARD.w - n.pad + 1e-9);
      assert.equal(Boolean(row.line), i < 2);
      if (row.line) assert.ok(row.line.y > row.avatar.y + row.avatar.h && row.line.y + row.line.h < rows[i + 1].avatar.y);
      if (i) assert.ok(row.avatar.y >= rows[i - 1].actions.y + rows[i - 1].actions.h);
    });
    assert.ok(height >= rows.at(-1).actions.y + rows.at(-1).actions.h + n.pad - 1e-9);
    assert.equal(textWidth(network), CARD.w - 2 * n.pad - n.avatar - n.gap);
    const places = actionPlaces(network, textWidth(network));
    assert.deepEqual(Object.keys(places), n.actions);
    assert.ok(Object.values(places).every((place, i, all) => place.x + 20 <= textWidth(network) && (!i || place.x > all[i - 1].x + 40)));
    for (const theme of ['light', 'dark']) assert.ok(/^#[0-9A-F]{6}$/.test(THEMES[network][theme].card));
  }
  assert.throws(() => layoutPost([{words: 20, media: 0}], 'bluesky'), /there is no network/);
});

test('the edit: the whole card first and last, a cut to the words, glides after it, the heart close', () => {
  const one = layoutPost([{words: 48, media: 1, across: 380, named: 240}], 'x');
  assert.equal(looksOf(one.rows), 2);
  const times = {looks: [1, 4], like: 7, out: 8};
  const shots = shotsOf({...one, times});
  assert.deepEqual(shots.map(shot => Boolean(shot.whole)), [true, false, false, false, true]);
  assert.ok(shots[1].cut && shots.slice(2, 4).every(shot => !shot.cut && shot.move > 0) && shots[4].cut);
  assert.deepEqual(shots.slice(1, 4).map(shot => shot.at), [1, 4, 6.55]);
  // Each close-up is of one thing: the lines as wide as they are with who wrote them, the picture, the heart.
  assert.ok(shots[1].rect.w < CARD.w * 0.8 && shots[3].rect.w < 220);
  assert.ok(shots.slice(1, 4).every(shot => shot.rect.x >= 0 && shot.rect.x + shot.rect.w <= CARD.w));
  assert.equal(shotsOf({...one, times, still: true}).length, 1);
  const several = layoutPost([{words: 24, media: 0}, {words: 48, media: 0}, {words: 24, media: 1}], 'threads');
  assert.equal(looksOf(several.rows), 3);
  assert.equal(looksOf(layoutPost([{words: 0, media: 1}], 'x').rows), 1);
  const without = shotsOf({...several, network: 'threads', times: {looks: [1, 3, 5], like: undefined, out: 7}});
  assert.deepEqual(without.map(shot => Boolean(shot.whole)), [true, false, false, false, true]);
  assert.ok(without[1].cut && !without[2].cut && !without[3].cut);
});

test('in a tall frame the card is as wide as a phone, and everything keeps to it', () => {
  assert.equal(cardWidth(1080, 1920), CARD.tall);
  assert.equal(cardWidth(1920, 1080), CARD.w);
  assert.equal(cardWidth(1080, 1080), CARD.w);
  for (const network of Object.keys(NETWORKS)) {
    const n = NETWORKS[network], laid = layoutPost([{words: 96, media: 1}, {words: 48, media: 0}], network, CARD.tall);
    assert.equal(laid.width, CARD.tall);
    for (const row of laid.rows) for (const part of [row.head, row.words, row.media, row.actions].filter(Boolean)) assert.ok(part.x + part.w <= CARD.tall - n.pad + 1e-9);
    const places = Object.values(actionPlaces(network, textWidth(network, CARD.tall)));
    assert.ok(places.every((place, i, all) => place.x + 20 + 50 <= textWidth(network, CARD.tall) + 50 && (!i || place.x - all[i - 1].x >= 70)), `${network}: an icon and its count have their room`);
    const shots = shotsOf({...laid, network, times: {looks: [1, 3], like: 5, out: 6}});
    assert.ok(shots.every(shot => shot.rect.x >= 0 && shot.rect.x + shot.rect.w <= CARD.tall));
  }
});

test('a close-up keeps to the card and cuts no line by its side, in every format', () => {
  for (const [W, H] of [[1920, 1080], [1080, 1080], [1080, 1920]]) {
    const width = cardWidth(W, H), view = {w: W, h: H};
    for (const network of Object.keys(NETWORKS)) {
      const column = textWidth(network, width);
      const cards = [
        layoutPost([{words: 48, media: 1, across: column - 20, named: 220}], network, width),
        layoutPost([{words: 24, media: 0, across: 150, named: 120}, {words: 72, media: 0, across: column, named: 260}, {words: 24, media: 1, across: 200, named: 160}], network, width),
      ];
      for (const laid of cards) {
        const times = {looks: laid.rows.length > 1 ? [1, 3, 5] : [1, 3], like: 8, out: 9};
        for (const shot of shotsOf({...laid, network, times}).filter(item => !item.whole)) {
          const pose = poseOf(shot.rect, laid, view, {fill: shot.fill}), halfW = W / pose.zoom / 2, halfH = H / pose.zoom / 2, e = 0.07 * H / pose.zoom;
          assert.ok(pose.zoom > 0 && pose.zoom <= 4.6 + 1e-9);
          // Where the frame holds the card's width or height the card stands in its middle; otherwise little ground shows.
          if (2 * halfW >= width + 2 * e) assert.ok(Math.abs(pose.x - width / 2) < 1e-9); else assert.ok(pose.x - halfW >= -e - 1e-6 && pose.x + halfW <= width + e + 1e-6);
          if (2 * halfH >= laid.height + 2 * e) assert.ok(Math.abs(pose.y - laid.height / 2) < 1e-9); else assert.ok(pose.y - halfH >= -e - 1e-6 && pose.y + halfH <= laid.height + e + 1e-6);
          for (const row of laid.rows) for (const box of [row.avatar, row.head, row.words]) {
            if (!box || Math.min(box.y + box.h, pose.y + halfH) - Math.max(box.y, pose.y - halfH) < 6) continue;
            assert.ok(box.x >= pose.x - halfW - 1e-6 && box.x + box.w <= pose.x + halfW + 1e-6, `${W}x${H} ${network}: a line is cut by the frame's side`);
          }
        }
      }
    }
  }
});

test('a glide goes straight: on its way the camera never stands back and comes again', () => {
  for (const [W, H] of [[1920, 1080], [1080, 1920]]) {
    const width = cardWidth(W, H), column = textWidth('x', width);
    for (const laid of [layoutPost([{words: 48, media: 1, across: column - 20, named: 220}], 'x', width),
      layoutPost([{words: 24, media: 0, across: 150, named: 120}, {words: 72, media: 0, across: column, named: 260}, {words: 24, media: 1, across: 200, named: 160}], 'x', width)]) {
      const times = {looks: laid.rows.length > 1 ? [1, 3.5, 6] : [1, 3.5], like: 8.5, out: 9.5};
      const shots = shotsOf({...laid, times});
      const way = cameraPath(shots.map(shot => ({at: shot.at, cut: shot.cut, move: shot.move, pull: shot.pull, push: 0, dip: 0,
        pose: shot.whole ? {x: width / 2, y: laid.height / 2, zoom: 1} : poseOf(shot.rect, laid, {w: W, h: H}, {fill: shot.fill})})), {end: 10.5});
      shots.forEach((shot, i) => {
        if (!i || shot.cut) return;
        const from = way(shot.at - shot.move), to = way(shot.at);
        for (let step = 1; step < 20; step++) {
          const now = way(shot.at - shot.move + shot.move * step / 20);
          for (const key of ['x', 'y', 'zoom']) assert.ok(now[key] >= Math.min(from[key], to[key]) - 1e-9 && now[key] <= Math.max(from[key], to[key]) + 1e-9, `${W}x${H} shot ${i}: ${key} leaves the way between its ends`);
        }
      });
    }
  }
});
