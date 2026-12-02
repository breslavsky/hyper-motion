// social-profile: somebody's profile in a social network on a phone, read by a camera.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {SCREEN, WINDOW, NETWORKS, THEMES, WORDS, DETAILS, layoutProfile, looksOf, shotsOf, countText} from '../source/lib/components/profile.mjs';

const require = createRequire(import.meta.url);
const scene = require('../source/lib/components/metadata.cjs')['social-profile'];
const film = require('../source/lib/film.cjs');
const problems = extra => film.problems({aspect: '16:9', style: 'noir', brand: {name: 'Nook'}, scenes: [{...scene.sample, ...extra}]});
const phone = {x: -15.5, y: -15.5, w: 424, h: 883};
const inside = (box, by) => box.x >= by.x - 1e-6 && box.y >= by.y - 1e-6 && box.x + box.w <= by.x + by.w + 1e-6 && box.y + box.h <= by.y + by.h + 1e-6;
const apart = (a, b) => a.x + a.w <= b.x + 1e-6 || b.x + b.w <= a.x + 1e-6 || a.y + a.h <= b.y + 1e-6 || b.y + b.h <= a.y + 1e-6;

test('the sample is a film, in the UI section; either network, a name alone and any language are films too', () => {
  assert.deepEqual(problems({}), []);
  assert.equal(scene.section, 'UI');
  // The same profile is shown in either app: what only the other has is left out, never refused.
  assert.deepEqual(problems({network: 'facebook'}), []);
  assert.deepEqual(problems({network: 'facebook', cover: 'assets/cover.jpg', details: [{icon: 'work', text: 'Founder at Nook'}], theme: 'dark', frame: 'none', camera: 'still'}), []);
  assert.deepEqual(problems({cover: 'assets/cover.jpg', details: [{icon: 'home', text: 'Lives in Porto'}]}), []);
  assert.deepEqual(film.problems({aspect: '9:16', style: 'noir', brand: {name: 'Nook'}, scenes: [{type: 'social-profile', beats: 8, name: 'Zoe Lind'}]}), []);
  assert.deepEqual(problems({name: 'Аня Соколова', bio: 'Снимаю короткие фильмы', highlight: 'короткие фильмы', followers: '12,4K', rise: '9 870', words: {follow: 'Подписаться', followed: 'Подписки'}}), []);
  assert.deepEqual(problems({avatar: 'w3', story: false, follow: false, finish: 'graphite'}), []);
});

test('what it cannot be is refused in words', () => {
  assert.match(problems({network: 'tiktok'}).join(), /network/);
  assert.match(problems({finish: 'gold'}).join(), /finish/);
  assert.match(scene.validate({...scene.sample, finish: 'blue', frame: 'none'}).join(), /there is no phone/);
  assert.match(scene.validate({...scene.sample, highlight: 'in private'}).join(), /words of the bio/);
  assert.match(scene.validate({...scene.sample, handle: 'maya builds'}).join(), /no spaces/);
  assert.match(scene.validate({...scene.sample, avatar: 'maya'}).join(), /one of the kit's faces/);
  assert.match(scene.validate({...scene.sample, bio: 'a\nb\nc\nd\ne'}).join(), /four lines/);
  assert.match(scene.validate({...scene.sample, photos: ['https://example.com/a.jpg', 'assets/b.jpg', 'assets/c.jpg']}).join(), /project-relative/);
  assert.match(scene.validate({...scene.sample, rise: '20K'}).join(), /less than followers/);
  assert.match(scene.validate({...scene.sample, rise: 'a few'}).join(), /in digits/);
  assert.match(scene.validate({...scene.sample, followers: undefined}).join(), /give followers too/);
  assert.match(scene.validate({...scene.sample, beats: 8}).join(), /11 beats at least/);
  assert.match(problems({details: [{icon: 'rocket', text: 'To the moon'}]}).join(), /icon/);
  assert.match(problems({photos: ['assets/a.jpg']}).join(), /photos/);
  assert.match(problems({words: {follow: 'Subscribe to this account'}}).join(), /follow/);
});

test('the camera reads what the profile has, in the page\'s order', () => {
  assert.deepEqual(scene.kinds(scene.sample), ['head', 'bio', 'follow', 'grid']);
  assert.deepEqual(scene.kinds({name: 'Zoe'}), ['head', 'follow']);
  assert.deepEqual(scene.kinds({name: 'Zoe', follow: false}), ['head']);
  assert.deepEqual(scene.kinds({name: 'Zoe', link: 'zoe.app'}), ['head', 'bio', 'follow']);
  // On facebook a link is a line of the introduction, and kept stories are not shown.
  assert.deepEqual(scene.kinds({name: 'Zoe', network: 'facebook', link: 'zoe.app', highlights: [{title: 'New'}]}), ['head', 'follow', 'about']);
  assert.deepEqual(scene.kinds({name: 'Zoe', network: 'facebook', category: 'Chef', details: [{icon: 'work', text: 'Chef'}], photos: ['a.jpg', 'b.jpg', 'c.jpg']}), ['head', 'bio', 'follow', 'about', 'grid']);
  assert.deepEqual(scene.kinds({name: 'Zoe', highlights: [{title: 'New'}]}), ['head', 'follow', 'grid']);
});

test('the moments stand on the beats, in order, with room at the end', () => {
  for (const [beats, bpm] of [[20, 120], [20, 90], [12, 150], [32, 100], [11, 120]]) {
    for (const extra of [{}, {network: 'facebook', details: [{icon: 'work', text: 'Founder'}]}, {rise: undefined, highlights: undefined}]) {
      const s = {...scene.sample, ...extra, beats}, beat = 60 / bpm, len = beats * beat, t = scene.times(s, len, beat), kinds = scene.kinds(s);
      const onGrid = (at, part = beat / 2) => Math.abs(at / part - Math.round(at / part)) < 1e-6;
      assert.deepEqual(t.kinds, kinds);
      kinds.forEach((kind, i) => { assert.ok(onGrid(t.at[kind]), `${kind} at ${t.at[kind]}`); if (i) assert.ok(Math.abs(t.at[kind] - t.at[kinds[i - 1]] - t.every) < 1e-9); });
      for (const at of [t.ring, t.riseTo, t.mark, t.press]) if (at !== undefined) assert.ok(onGrid(at, beat / 4), `${at} is on the beats (${beats} at ${bpm})`);
      assert.ok(t.ring > t.at.head && t.ring <= t.at.head + t.every);
      if (t.riseTo !== undefined) assert.ok(t.riseFrom > t.at.head && t.riseFrom < t.riseTo && t.riseTo <= t.at.head + t.every + 1e-9);
      assert.ok(t.press > t.at.follow && t.press < t.at.follow + t.every);
      // The kept stories land before the pictures, all of them before the camera stands back.
      const landing = [...t.pops.highlights, ...t.pops.tiles];
      assert.equal(t.pops.tiles.length, s.photos.length);
      assert.equal(t.pops.highlights.length, s.network === 'facebook' ? 0 : s.highlights?.length ?? 0);
      landing.forEach((at, i) => { assert.ok(onGrid(at, beat / 16)); assert.ok(at > t.at.grid && (!i || at > landing[i - 1])); });
      assert.ok(landing.at(-1) <= t.out + 1e-9 && t.out <= len - 0.5 + 1e-9, `${beats} beats at ${bpm}`);
      const cues = [];
      scene.sounds(s, len, (at, kind) => cues.push([at, kind]), beat);
      assert.ok(cues.every(([at]) => at >= 0 && at <= len));
      assert.equal(cues.filter(([, kind]) => kind === 'whoosh').length, kinds.length);
      assert.equal(cues.filter(([, kind]) => kind === 'click').length, 1);
      assert.equal(cues.filter(([, kind]) => kind === 'chime').length, s.rise === undefined ? 0 : 1);
    }
  }
  // A camera at rest makes no sound of its own, and nobody presses a button that is not to be pressed.
  const cues = [];
  scene.sounds({...scene.sample, camera: 'still', follow: false}, 10, (at, kind) => cues.push(kind), 0.5);
  assert.ok(!cues.includes('whoosh') && !cues.includes('click'));
});

test('everything of a profile stands on the screen, nothing on anything else', () => {
  const page = {x: 0, y: WINDOW.top, w: SCREEN.w, h: 4000};
  for (const network of NETWORKS) for (const given of [{}, {category: true, bio: 74, link: true, details: 3, highlights: 5, photos: 9}, {bio: 18.5, photos: 3, story: false}]) {
    const L = layoutProfile({network, ...given}), picture = {x: L.ring.cx - L.ring.r, y: L.ring.cy - L.ring.r, w: 2 * L.ring.r, h: 2 * L.ring.r};
    const rows = [L.name, L.category, L.bio, network === 'instagram' ? L.link : undefined, L.follow, ...L.details, network === 'facebook' ? L.link : undefined].filter(Boolean);
    const all = [picture, ...L.stats, ...rows, L.message, L.more, ...L.highlights, L.tabs, ...L.tiles];
    for (const box of all) assert.ok(inside(box, page), `${network}: ${JSON.stringify(box)} is on the page`);
    // The rows of words and buttons stand under each other, in order.
    const order = [...rows.filter(row => row !== L.follow && row.y < L.follow.y), L.follow, L.tabs, ...rows.filter(row => row.y > L.tabs.y), L.tiles[0]];
    order.forEach((box, i) => { if (i) assert.ok(box.y >= order[i - 1].y + order[i - 1].h - 1e-6, `${network}: a row stands under the one before it`); });
    for (const [a, b] of [[L.follow, L.message], [L.message, L.more], [picture, L.name], ...L.tiles.slice(1).map((tile, i) => [L.tiles[i], tile]), ...L.highlights.slice(1).map((item, i) => [L.highlights[i], item])]) assert.ok(apart(a, b));
    assert.ok(L.face <= L.ring.r && (given.story === false || L.ring.r - L.face >= 5), 'a story\'s ring has room around the picture');
    assert.equal(L.details.length, network === 'facebook' ? given.details ?? 0 : 0);
    assert.equal(L.tiles.length, given.photos ?? 6);
    // The page scrolls no further than its tabs come under the bar, and never down.
    assert.ok(L.scroll >= 0 && L.scroll <= L.tabs.y - WINDOW.top + 1e-6 && L.scroll <= Math.max(0, L.height - WINDOW.floor) + 1e-6);
  }
  assert.throws(() => layoutProfile({network: 'tiktok'}), /there is no network/);
  assert.ok(layoutProfile({bio: 74}).follow.y - layoutProfile({bio: 18.5}).follow.y === 55.5, 'a longer bio moves what is under it down by its lines');
});

test('the edit: the whole phone first and last, a cut to who it is, glides down the page', () => {
  const s = scene.sample, t = scene.times(s, 10, 0.5), L = layoutProfile({category: true, bio: 37, link: true, highlights: 4, photos: 6});
  const wide = shotsOf({layout: L, kinds: t.kinds, times: t, phone, view: {w: 1744, h: 981}});
  assert.ok(wide[0].whole && wide[0].at === 0 && !wide[0].cut && wide.at(-1).whole && wide.at(-1).at === t.out);
  assert.ok(wide[1].cut && wide[1].at === t.at.head);
  assert.ok(wide[2].move > 0 && wide[2].move <= 0.7 && !wide[2].cut && wide[3].move > 0, 'what stands under is glided to');
  wide.forEach((shot, i) => { if (i) assert.ok(shot.at > wide[i - 1].at); });
  // In a wide frame the pictures are closer than the whole phone; in a tall one the whole phone is as close as it gets.
  const pictures = wide[4];
  assert.ok(pictures.cut && !pictures.whole && pictures.rect.y + pictures.rect.h === WINDOW.floor && pictures.rect.y >= WINDOW.top - 6);
  const tall = shotsOf({layout: L, kinds: t.kinds, times: t, phone, view: {w: 552, h: 981}});
  assert.ok(tall[4].whole && tall.length === 5, 'the whole phone holds from the pictures to the end');
  // Every close-up holds what it is a close-up of, on the screen.
  const looks = looksOf(L), screen = {x: -12, y: 0, w: SCREEN.w + 24, h: SCREEN.h};
  for (const kind of ['head', 'bio', 'follow']) assert.ok(inside(looks[kind], screen), kind);
  assert.ok(inside(L.follow, looks.follow) && inside(L.bio, looks.bio) && inside(L.stats[1], looks.head) && looks.about === undefined);
  const about = looksOf(layoutProfile({network: 'facebook', details: 2, link: true})).about;
  assert.ok(about.h >= 90 && about.h <= 120);
  // A camera at rest holds the whole phone.
  assert.deepEqual(shotsOf({layout: L, kinds: t.kinds, times: t, phone, still: true}).map(shot => shot.whole), [true]);
});

test('a count runs up written as the count it runs to', () => {
  assert.equal(scene.count('12.4K'), 12400);
  assert.equal(scene.count('9,870'), 9870);
  assert.equal(scene.count('9 870'), 9870);
  assert.equal(scene.count('12,4K'), 12400);
  assert.equal(scene.count('1M'), 1e6);
  assert.ok(Number.isNaN(scene.count('many')) && Number.isNaN(scene.count('12 тыс.')));
  assert.equal(countText(9870, '12.4K'), '9.8K');
  assert.equal(countText(987, '12.4K'), '987');
  assert.equal(countText(12399, '12.4K'), '12.3K');
  assert.equal(countText(12400, '12.4K'), '12.4K');
  assert.equal(countText(11980, '12,4K'), '11,9K');
  assert.equal(countText(640000, '1M'), '640,000');
  assert.equal(countText(1e6, '1M'), '1M');
  assert.equal(countText(1020, '1 204'), '1 020');
  assert.equal(countText(3480, '3,481'), '3,480');
  assert.equal(countText(99, '100'), '99');
});

test('each network has both themes, every word and every sign a line can take', () => {
  for (const network of NETWORKS) for (const theme of ['light', 'dark']) for (const role of ['screen', 'ink', 'soft', 'line', 'quiet', 'press', 'onPress', 'tag', 'badge', 'media']) assert.match(THEMES[network][theme][role], /^#[0-9A-F]{6}$/);
  assert.deepEqual(Object.keys(WORDS).sort(), Object.keys(scene.fields.words.fields).sort());
  assert.deepEqual(DETAILS, scene.fields.details.of.fields.icon.values);
  assert.deepEqual(scene.fields.network.values, NETWORKS);
});
