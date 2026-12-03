// doc-open: a file opened on a computer's desktop and read.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {SHEET, viewerWindow, pageTops, leafStops, leafEvents, scrollAt, pageAt, windowAt, pointerAt, shotsOf} from '../source/lib/components/document.mjs';
import {DESK_APPS, deskLayout, deskPicture, deskScreen} from '../source/lib/components/desk.mjs';

const require = createRequire(import.meta.url);
const definitions = require('../source/lib/components/metadata.cjs'), scene = definitions['doc-open'];
const film = require('../source/lib/film.cjs'), {playedScenes} = require('../source/lib/compiler/plan.cjs');
const problems = extra => film.problems({aspect: '16:9', style: 'noir', brand: {name: 'Nook'}, scenes: [{...scene.sample, ...extra}]});
const FRAMES = [[1920, 1080], [1080, 1920], [1080, 1080]];

test('the sample is a film, in the UI section; pictures, a drawn page and any language are films too', () => {
  assert.deepEqual(problems({}), []);
  assert.equal(scene.section, 'UI');
  assert.deepEqual(problems({theme: 'light', pointer: false, enter: 'stood', app: 'Просмотр', clock: '18:05'}), []);
  assert.deepEqual(problems({mark: undefined, focus: {page: 2, x: 0.1, y: 0.3, w: 0.8, h: 0.3}, pages: [{image: 'assets/p1.png'}, {image: 'assets/p2.png'}]}), []);
  assert.deepEqual(problems({mark: undefined, pages: [{draw: 'assets/page.mjs'}]}), []);
  assert.deepEqual(problems({file: 'Отчёт.pdf', mark: 'выросла на 38%', beside: [{name: 'Проекты', kind: 'folder'}], pages: [{title: 'Отчёт'}, {text: 'Выручка выросла на 38% за год.'}]}), []);
  assert.deepEqual(problems({mark: 'The east shore', pages: [{title: 'Notes', figure: 'assets/shore.jpg', caption: 'The east shore at low tide'}]}), []);
});

test('what it cannot be is refused in words', () => {
  assert.match(problems({mark: 'down 38%'}).join(), /stands in no page/);
  assert.match(problems({mark: 'the board and the team.\nPrepared'}).join(), /stands in no page/);
  assert.match(scene.validate({...scene.sample, focus: {page: 1}}).join(), /give mark or focus/);
  assert.match(scene.validate({...scene.sample, mark: undefined, focus: {page: 4}}).join(), /has 3 pages/);
  assert.match(scene.validate({...scene.sample, mark: undefined, focus: {page: 1, x: 0.5, w: 0.8, y: 0, h: 0.2}}).join(), /within the sheet/);
  assert.match(scene.validate({...scene.sample, mark: undefined, focus: {page: 1, x: 0.5}}).join(), /together/);
  assert.match(scene.validate({...scene.sample, mark: undefined, pages: [{image: 'assets/a.png', title: 'A'}]}).join(), /whole page/);
  assert.match(scene.validate({...scene.sample, mark: undefined, pages: [{caption: 'Alone'}]}).join(), /give figure/);
  assert.match(scene.validate({...scene.sample, mark: undefined, pages: [{image: 'https://example.com/a.png'}]}).join(), /project-relative/);
  assert.match(scene.validate({...scene.sample, mark: undefined, pages: [{draw: 'assets/page.js'}]}).join(), /\.mjs/);
  assert.match(scene.validate({...scene.sample, beats: 10}).join(), /12 to 28/);
  assert.match(scene.validate({...scene.sample, beats: 12, mark: 'Here', pages: [{}, {}, {}, {}, {title: 'Here'}]}).join(), /at most 2/);
  assert.match(problems({theme: 'sepia'}).join(), /theme/);
  assert.match(problems({beside: [{name: 'Disk', kind: 'drive'}]}).join(), /kind/);
});

test('the marked words are found where they are written, and the document is leafed to their page', () => {
  assert.deepEqual(scene.markPlace(scene.sample), {page: 2, field: 'text.0', from: 34});
  assert.equal(scene.focusPage(scene.sample), 2);
  assert.deepEqual(scene.markPlace({...scene.sample, mark: 'Annual'}), {page: 0, field: 'title', from: 0});
  assert.deepEqual(scene.markPlace({...scene.sample, mark: 'Churn'}), {page: 2, field: 'list.1', from: 0});
  assert.equal(scene.markPlace({...scene.sample, mark: 'Prepared'}).field, 'text.1');
  // Without a mark or a focus: the last page that has something written on it.
  assert.equal(scene.focusPage({pages: [{title: 'A'}, {text: 'B'}, {}]}), 1);
  assert.equal(scene.focusPage({pages: [{image: 'a.png'}, {image: 'b.png'}]}), 1);
  assert.equal(scene.focusPage({focus: {page: 1}, pages: [{}, {}]}), 0);
});

test('the opening, every move of the document and the camera\'s arrival stand on the half beats', () => {
  for (const [beats, bpm] of [[16, 120], [16, 90], [20, 150], [12, 100], [28, 128]]) {
    const beat = 60 / bpm, len = beats * beat, half = beat / 2, t = scene.times({...scene.sample, beats}, len, beat);
    for (const at of [t.open, ...t.scrolls, t.arrive]) assert.ok(Math.abs(at / half - Math.round(at / half)) < 1e-6, `${at} at ${bpm}`);
    assert.equal(t.leafs, 2);
    assert.equal(t.scrolls.length, 2);
    assert.ok(t.click < t.open && t.open < t.opened && t.opened < t.scrolls[0], `${beats} beats at ${bpm}`);
    // The camera leaves once the last move has ended, and what is read is held.
    assert.ok(t.leave >= t.scrolls.at(-1) + t.step - 1e-9 && t.arrive - t.leave > 0.5 && t.marked > t.arrive && t.marked <= len - 0.3, `${beats} beats at ${bpm}`);
    const cues = [];
    scene.sounds({...scene.sample, beats}, len, (at, kind) => cues.push([at, kind]), beat);
    assert.ok(cues.every(([at]) => at >= 0 && at <= len));
    assert.equal(cues.filter(([, kind]) => kind === 'tick').length, 2);
    assert.equal(cues.filter(([, kind]) => kind === 'click').length, 2);
  }
  // Nobody seen: one click less. One page: the times still hold a move, for a line low on the sheet.
  const quiet = [];
  scene.sounds({...scene.sample, pointer: false}, 8, (at, kind) => quiet.push(kind), 0.5);
  assert.equal(quiet.filter(kind => kind === 'click').length, 1);
  const one = scene.times({file: 'A.pdf', pages: [{title: 'A'}]}, 6, 0.5);
  assert.equal(one.leafs, 0);
  assert.equal(one.scrolls.length, 1);
  // A scene too short for its pages leafs them faster and still arrives in time.
  const tight = scene.times({...scene.sample, mark: 'Here', pages: [{}, {}, {}, {}, {}, {}, {title: 'Here'}]}, 7, 0.5);
  assert.ok(tight.scrolls.every((at, i) => !i || at > tight.scrolls[i - 1]) && tight.arrive <= 7 - 1.2);
});

test('the window stands between the bar and the dock in every frame, a sheet inside it', () => {
  for (const [W, H] of FRAMES) {
    const win = viewerWindow(W, H), desk = deskLayout({W, H, file: 'Report.pdf'});
    assert.ok(win.x >= 0 && win.x + win.w <= W && win.y >= desk.bar.y + desk.bar.h, `${W}x${H}`);
    assert.ok(win.y + win.h <= desk.dock.y - desk.dock.h / 2, `${W}x${H}: the window stands over the dock`);
    assert.ok(win.sheet.x >= win.area.x && win.sheet.x + win.sheet.w <= win.area.x + win.area.w);
    assert.ok(Math.abs(win.sheet.h / win.sheet.w - SHEET.h / SHEET.w) < 1e-9);
    assert.equal(Boolean(win.side), W > H);
  }
});

test('the document is leafed a page a move, and the last move puts what is read in the middle', () => {
  const win = viewerWindow(1920, 1080), {tops, most} = pageTops(4, win);
  const focus = {page: 3, y: 300, h: 60}, stops = leafStops(4, win, focus);
  assert.equal(stops.length, 3);
  assert.ok(stops.every((to, i) => to > (i ? stops[i - 1] : 0) && to <= most + 1e-9));
  assert.ok(Math.abs(tops[3] + 330 - stops.at(-1) - win.area.h / 2) < 1e-6);
  // The first page: no move for a line at its top, one for a line low on it.
  assert.deepEqual(leafStops(2, win, {page: 0, y: 60, h: 40}), []);
  assert.equal(leafStops(2, win, {page: 0, y: win.sheet.h * 0.9, h: 40}).length, 1);
  const times = {scrolls: [2, 2.5, 3], step: 0.4, opened: 1.5}, events = leafEvents(stops, times);
  assert.equal(scrollAt(events, 1.9), 0);
  assert.ok(Math.abs(scrollAt(events, 2.4) - stops[0]) < 1e-9);
  assert.ok(Math.abs(scrollAt(events, 9) - stops[2]) < 1e-9);
  // It never goes back, and never jumps.
  let before = 0;
  for (let l = 1.8; l < 3.6; l += 1 / 60) { const now = scrollAt(events, l); assert.ok(now >= before - 1e-9 && now - before < win.sheet.h * 0.2); before = now; }
  assert.equal(pageAt(0, 4, win), 0);
  assert.equal(pageAt(stops[2], 4, win), 3);
});

test('the window grows out of the icon, the pointer presses it twice and is gone when the camera closes in', () => {
  for (const [W, H] of FRAMES) {
    const win = viewerWindow(W, H), icon = deskLayout({W, H, file: 'Report.pdf'}).files.find(item => item.own);
    const from = windowAt(win, icon, 0), to = windowAt(win, icon, 1);
    assert.ok(Math.abs(from.scale * win.w - icon.size) < 1e-6 && Math.abs(from.x + icon.size / 2 - icon.x - icon.size / 2) < 1e-6 && from.opacity === 0);
    assert.ok(Math.abs(to.scale - 1) < 1e-9 && Math.abs(to.x - win.x) < 1e-6 && Math.abs(to.y - win.y) < 1e-6 && to.opacity === 1);
    const times = scene.times(scene.sample, 8, 0.5), hand = l => pointerAt(l, {W, H, icon, win, times});
    assert.equal(hand(0).opacity, 0);
    const on = hand(times.click);
    assert.ok(on.x > icon.x && on.x < icon.x + icon.size && on.y > icon.y && on.y < icon.y + icon.size && on.opacity === 1, `${W}x${H}: on the icon`);
    assert.ok(hand(times.click).press > 0.5 && hand(times.open).press > 0.5 && hand((times.click + times.open) / 2 + 0.03).press < 0.5);
    assert.ok(hand(times.arrive).opacity === 0);
    // The camera: the whole desktop, a lean to the window, then what is read, inside the sheet's width.
    const focus = {x: win.sheet.x + win.sheet.w * 0.4, y: win.area.y + win.area.h / 2, w: win.sheet.w * 0.3, h: 30};
    const shots = shotsOf({W, H, win, focus, times});
    assert.deepEqual(shots[0].rect, {x: 0, y: 0, w: W, h: H});
    assert.ok(shots[1].rect.x >= 0 && shots[1].rect.x + shots[1].rect.w <= W + 1e-9 && shots[1].rect.w < W);
    const close = shots[2].rect;
    // A wide frame shows the column whole; a tall or square one comes closer, what is read whole in it and the sheet under all of it.
    assert.ok(close.w <= win.sheet.w * 1.04 + 1e-9 && close.x <= focus.x && close.x + close.w >= focus.x + focus.w, `${W}x${H}: what is read is whole`);
    if (win.wide) assert.ok(Math.abs(close.x + close.w / 2 - win.sheet.x - win.sheet.w / 2) < 1e-6 && close.w >= win.sheet.w * 0.85);
    else assert.ok(close.w < win.sheet.w * 0.8 && close.x >= win.sheet.x - 1e-6 && close.x + close.w <= win.sheet.x + win.sheet.w + 1e-6);
    assert.ok(Math.abs(close.w / close.h - W / H) < 1e-9 && shots.every((shot, i) => !i || shot.at > shots[i - 1].at));
    // Closer than the column is wide, the frame begins where the lines begin; from the right in a script read so.
    if (!win.wide) {
      const early = {...focus, x: win.sheet.x + win.sheet.w * 0.2}, start = win.sheet.x + SHEET.margin * win.sheet.k;
      const ltr = shotsOf({W, H, win, focus: early, times})[2].rect, rtl = shotsOf({W, H, win, focus: {...focus, x: win.sheet.x + win.sheet.w * 0.5}, times, rtl: true})[2].rect;
      assert.ok(ltr.x < start && ltr.x > win.sheet.x && rtl.x + rtl.w > win.sheet.x + win.sheet.w - SHEET.margin * win.sheet.k && rtl.x + rtl.w < win.sheet.x + win.sheet.w, `${W}x${H}: from the lines' start`);
    }
    // A part of a picture is come closer to, and stays on the sheet.
    const part = shotsOf({W, H, win, focus: {...focus, w: win.sheet.w * 0.2}, times, part: true})[2].rect;
    assert.ok(part.w < close.w && part.x >= win.sheet.x - 1e-6);
  }
});

test('the desktop: the opened file second in its column, the dock inside the frame, a laptop\'s screen around the frame', () => {
  for (const [W, H] of FRAMES) {
    const desk = deskLayout({W, H, file: 'Report.pdf'});
    assert.deepEqual(desk.files.map(item => item.own), [false, true, false, false]);
    assert.ok(desk.files.every(item => item.x > 0 && item.x + item.size < W && item.y > desk.bar.h));
    assert.equal(desk.labels.filter(label => label.file).length, 1);
    // Gone into, a laptop's screen is 16:10 and holds the frame; the files stay where the frame has them.
    const size = deskScreen(W, H), screen = {x: (W - size.width) / 2, y: (H - size.height) / 2, w: size.width, h: size.height};
    assert.ok(size.width >= W && size.height >= H && Math.abs(size.width / size.height - 1.6) < 1e-9);
    const stood = deskLayout({W, H, screen, file: 'Report.pdf'});
    assert.deepEqual(stood.files.map(item => [item.x, item.size]), desk.files.map(item => [item.x, item.size]));
    assert.ok(stood.dock.y + stood.dock.h / 2 <= H, `${W}x${H}: the dock is in the frame`);
    const svg = deskPicture({W, H, ...size, colours: ['#ffe500', '#3355ff'], file: 'Report.pdf'});
    assert.match(svg, /^<svg xmlns/);
    assert.ok(!/NaN|undefined/.test(svg));
  }
  assert.ok(DESK_APPS.every(name => definitions['dock-launch'].icons.includes(name)));
});

test('a laptop the picture goes into and the document opened after it are one desktop', () => {
  const laptop = {type: 'laptop3d', beats: 8, exit: 'into'}, doc = {...scene.sample, beside: [{name: 'Clients', kind: 'folder'}], clock: '18:05'};
  const [first, second] = playedScenes([laptop, doc]);
  assert.deepEqual(first.desk, {file: 'Report.pdf', beside: [{name: 'Clients', kind: 'folder'}], clock: '18:05'});
  assert.equal(second.enter, 'stood');
  assert.equal(second.in, 'cut');
  assert.deepEqual(film.problems({aspect: '16:9', style: 'noir', brand: {name: 'Nook'}, scenes: [laptop, doc]}), []);
  // A laptop that shows something of its own keeps it, and one that holds is no way in.
  assert.equal(playedScenes([{...laptop, image: 'assets/site.png'}, doc])[0].desk, undefined);
  assert.equal(playedScenes([{type: 'laptop3d', beats: 8}, doc])[1].enter, undefined);
  assert.match(definitions.laptop3d.validate({...laptop, desk: {file: 'A.pdf'}, video: 'assets/a.mp4'}).join(), /desk: the screen shows a desktop/);
  assert.deepEqual(definitions.laptop3d.validate({...laptop, desk: {file: 'A.pdf'}}), []);
});
