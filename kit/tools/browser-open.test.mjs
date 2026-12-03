// browser-open: a browser launched on a computer's desktop or a phone's home screen and an address typed into it.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {browserWindow, deviceOf, fieldAt, hopAt, hostOf, inFrame, keyboardAt, phoneBrowser, phoneShotsOf, pointerAt, scrollAt, shotsOf} from '../source/lib/components/browser.mjs';
import {KEYBOARD, LAYERS, keyboardKeys, keyOf, keyPresses, keysAt} from '../source/lib/components/keyboard.mjs';
import {SCREEN} from '../source/lib/components/thread.mjs';
import {DESK_APPS, DESK_BROWSERS, deskApp, deskApps, deskLayout, deskPicture} from '../source/lib/components/desk.mjs';
import {dockPicture, dockTile} from '../source/lib/components/dock.mjs';

const require = createRequire(import.meta.url);
const definitions = require('../source/lib/components/metadata.cjs'), scene = definitions['browser-open'];
const film = require('../source/lib/film.cjs'), {playedScenes} = require('../source/lib/compiler/plan.cjs');
const problems = extra => film.problems({aspect: '16:9', style: 'noir', brand: {name: 'Nook'}, scenes: [{...scene.sample, ...extra}]});
const FRAMES = [[1920, 1080], [1080, 1920], [1080, 1080]];
const onGrid = (value, beat) => Math.abs(value / (beat / 2) - Math.round(value / (beat / 2))) < 1e-6;

test('the sample is a film, in the UI section; both layouts, a screenshot, a window open already and any language are films too', () => {
  assert.deepEqual(problems({}), []);
  assert.equal(scene.section, 'UI');
  assert.deepEqual(problems({browser: 'chrome', theme: 'dark', pointer: false, enter: 'stood', image: 'assets/site.png'}), []);
  assert.deepEqual(problems({launch: false, beats: 7}), []);
  assert.deepEqual(problems({device: 'phone', browser: 'chrome', theme: 'dark'}), []);
  assert.deepEqual(problems({device: 'computer'}), []);
  assert.deepEqual(problems({url: 'https://www.nook.app/pricing', tab: 'Новая вкладка', placeholder: 'Поиск или адрес', app: 'Браузер', title: 'Столик за два касания'}), []);
  assert.deepEqual(problems({image: 'https://motion-fab-share.b-cdn.net/components/glass/bahamas.webp'}), []);
});

test('what it cannot be is refused in words', () => {
  assert.match(scene.validate({...scene.sample, url: 'my site'}).join(), /no address/);
  assert.match(scene.validate({...scene.sample, url: 'nook'}).join(), /no address/);
  assert.match(scene.validate({...scene.sample, image: 'https://example.com/site.png'}).join(), /project-relative/);
  assert.match(scene.validate({...scene.sample, image: 'assets/site.mp4'}).join(), /must be a picture/);
  assert.match(scene.validate({...scene.sample, beats: 6}).join(), /9 to 18/);
  assert.match(scene.validate({...scene.sample, launch: false, beats: 14}).join(), /6 to 12 with launch false/);
  assert.match(scene.validate({...scene.sample, launch: false, apps: ['mail', 'photo', 'music']}).join(), /no dock/);
  assert.match(scene.validate({...scene.sample, apps: ['mail', 'mail', 'photo']}).join(), /every icon once/);
  assert.match(problems({browser: 'edge'}).join(), /browser/);
});

test('an address shows its site once the page is in', () => {
  assert.equal(hostOf('nook.app'), 'nook.app');
  assert.equal(hostOf('https://www.nook.app/pricing?x=1'), 'nook.app');
  assert.equal(hostOf('help.nook.app/articles'), 'help.nook.app');
});

test('the click, the opening, the click into the bar, the Enter, the page and the camera\'s arrival stand on the half beats', () => {
  for (const beat of [0.5, 0.42, 0.6]) for (const extra of [{}, {launch: false}, {enter: 'stood'}, {url: 'help.nook.app/articles/move-a-booking'}]) {
    const s = {...scene.sample, ...extra}, t = scene.times(s, 12 * beat, beat), launch = s.launch !== false;
    for (const name of [...(launch ? ['click', 'open'] : []), 'focus', 'enter', 'shown', 'arrive']) assert.ok(onGrid(t[name], beat), `${name} ${t[name]} at a beat of ${beat}`);
    assert.ok(t.typeFrom > t.focus && t.typeTo > t.typeFrom && t.enter > t.typeTo && t.shown > t.enter && t.leave > t.shown && t.arrive > t.leave);
    if (launch) assert.ok(t.open > t.click && t.opened > t.open && t.focus > t.opened);
    assert.ok(t.arrive < 12 * beat, 'the camera is back before the scene ends');
  }
  // At its fewest beats on a fast tempo the scene takes its pauses shorter, and the page is in and seen before it ends.
  for (const [extra, beats] of [[{}, 9], [{launch: false}, 6]]) {
    const s = {...scene.sample, ...extra}, beat = 0.4, len = beats * beat, t = scene.times(s, len, beat);
    assert.ok(t.arrive <= len - 0.4 + 1e-9 && t.shown > t.enter && t.leave > t.shown, `${beats} beats of ${beat}: ${JSON.stringify(t)}`);
  }
  // A long address is typed in the time a hand takes, and quicker in a short scene than a long one.
  const long = {...scene.sample, url: 'help.nook.app/articles/move-a-booking'};
  const slow = scene.times(long, 16 * 0.5, 0.5), quick = scene.times(long, 9 * 0.42, 0.42);
  assert.ok(quick.typeTo - quick.typeFrom < slow.typeTo - slow.typeFrom);
  // Every letter sounds; the moments that are not letters stand on beats or a move's length from one.
  const cues = [];
  scene.sounds(scene.sample, 6, (at, kind) => cues.push([at, kind]), 0.5);
  assert.equal(cues.filter(([, kind]) => kind === 'type').length, [...scene.sample.url].length);
  assert.deepEqual(cues.filter(([, kind]) => kind !== 'type').map(([, kind]) => kind), ['click', 'whoosh', 'click', 'click', 'pop', 'whoosh']);
});

test('the browser\'s icon stands in the dock where the picture paints it, and the picture leaves its place empty while it hops', () => {
  assert.deepEqual(deskApps(undefined, 'safari'), {apps: [DESK_APPS[0], 'compass', ...DESK_APPS.slice(1)], index: 1});
  assert.deepEqual(deskApps(['globe', 'mail', 'photo'], 'chrome'), {apps: ['globe', 'mail', 'photo'], index: 0});
  assert.deepEqual(deskApps(['mail', 'photo'], undefined), {apps: ['mail', 'photo'], index: -1});
  assert.deepEqual(Object.values(DESK_BROWSERS), ['compass', 'globe']);
  for (const [W, H] of FRAMES) {
    const {apps, index} = deskApps(undefined, 'safari'), desk = deskLayout({W, H}), icon = deskApp(desk, apps, index);
    assert.ok(icon.x > 0 && icon.x + icon.size < W && icon.y + icon.size < H, `${W}x${H}: the icon is in the frame`);
    assert.ok(Math.abs(icon.size - desk.dock.base) < 1e-9);
    // The picture drawn whole and drawn with the icon left out differ by that one tile.
    const whole = deskPicture({W, H, apps}), left = deskPicture({W, H, apps, hide: index});
    assert.ok(whole.includes('id="g1"') && !left.includes('id="g1"') && left.includes('id="g0"') && left.includes('id="g2"'));
  }
  // The dock with nothing left out is the same picture as before `hide` was there.
  const given = {W: 1920, H: 1080, width: 1920, height: 1080, apps: ['notes', 'photo', 'globe'], open: 1};
  assert.equal(dockPicture({...given, hide: -1}), dockPicture(given));
  assert.match(dockTile({name: 'compass', base: 60, id: 'b'}), /^<svg[^>]+width="60\.000"/);
  assert.match(dockTile({name: 'compass', base: 60, id: 'b'}), /id="bdrop"/);
});

test('the window stands between the bar and the dock in every frame, its address inside its bar', () => {
  for (const [W, H] of FRAMES) for (const kind of ['safari', 'chrome']) {
    const desk = deskLayout({W, H}), win = browserWindow({W, H, desk, kind}), field = inFrame(win, win.field);
    assert.ok(win.x >= 0 && win.x + win.w <= W + 1e-6, `${W}x${H} ${kind}: within the frame's width`);
    assert.ok(win.y >= desk.bar.y + desk.bar.h && win.y + win.h <= desk.dock.y - desk.dock.h / 2 + 1e-6, `${W}x${H} ${kind}: between the bar and the dock`);
    assert.ok(win.field.y >= win.bar.tabs && win.field.y + win.field.h <= win.bar.h, `${kind}: the address in its row`);
    assert.ok(field.x > win.x && field.x + field.w < win.x + win.w);
    assert.equal(win.page.y, win.bar.h);
    if (kind === 'safari') assert.ok(Math.abs(win.field.x + win.field.w / 2 - win.w / 2) < 1e-6, 'one row: the address in its middle');
    else assert.ok(win.tab && win.field.x < win.w * 0.2, 'tabs over the address at the left');
    // In a tall or square frame the bar is drawn larger, so the address reads when the camera comes to it.
    if (W < H * 1.2) assert.ok(win.k > win.u * 1.3);
  }
});

test('the icon hops twice, the pointer presses it and the bar and is gone as the typing begins', () => {
  const t = scene.times(scene.sample, 6, 0.5);
  assert.equal(hopAt(t.click - 0.01, t.click), 0);
  assert.ok(hopAt(t.click + 0.9 * 0.25, t.click) > hopAt(t.click + 0.9 * 0.75, t.click));
  assert.equal(hopAt(t.click + 0.95, t.click), 0);
  const [W, H] = [1920, 1080], desk = deskLayout({W, H}), win = browserWindow({W, H, desk}), {apps, index} = deskApps(undefined, 'safari'), icon = deskApp(desk, apps, index);
  const at = l => pointerAt(l, {W, H, icon, win, times: t}), field = inFrame(win, win.field);
  const near = (point, box) => point.x >= box.x && point.x <= box.x + (box.w ?? box.size) && point.y >= box.y && point.y <= box.y + (box.h ?? box.size);
  assert.ok(near(at(t.click), icon), 'on the icon at the click');
  assert.ok(near(at(t.focus), field), 'in the field at the click into it');
  assert.ok(at(t.click).press > 0.9 && at(t.focus).press > 0.9 && at((t.click + t.focus) / 2).press < 0.05);
  assert.equal(at(t.typeFrom + 0.4).opacity, 0);
  // Open already, the pointer goes straight to the bar.
  const open = scene.times({...scene.sample, launch: false}, 3.5, 0.5);
  assert.ok(near(pointerAt(open.focus, {W, H, icon: null, win, times: open}), field));
});

test('the camera: the desktop, the window, the address while it is typed, and the window again with its page', () => {
  for (const [W, H] of FRAMES) for (const launch of [true, false]) {
    const t = scene.times({...scene.sample, launch}, 6, 0.5), desk = deskLayout({W, H}), win = browserWindow({W, H, desk}), shots = shotsOf({W, H, win, times: t, launch});
    shots.forEach((shot, i) => { if (i) assert.ok(shot.at > shots[i - 1].at); });
    const close = shots.find(shot => shot.at === t.focus).rect, field = inFrame(win, win.field), zoom = W / close.w;
    assert.ok(close.x <= field.x && close.y <= win.y && close.y > win.y - win.k * 10, 'the address from its start, the window\'s top at the frame\'s');
    assert.ok(Math.abs(close.w / close.h - W / H) < 1e-9, 'in the frame\'s shape');
    assert.ok(win.field.size * zoom >= Math.min(W, H) / 24 - 1e-6, `${W}x${H}: the words read`);
    if (W >= H * 1.2) assert.ok(close.x + close.w >= field.x + field.w, 'a wide frame holds the whole address');
    assert.equal(shots.at(-1).at, t.arrive);
  }
  // A page taller than the window is read down once it is seen whole, never before.
  const t = scene.times(scene.sample, 6, 0.5);
  assert.equal(scrollAt(t.arrive, {times: t, most: 300, len: 6}), 0);
  assert.ok(Math.abs(scrollAt(6, {times: t, most: 300, len: 6}) - 300) < 1e-6);
  assert.equal(scrollAt(6, {times: t, most: 0, len: 6}), 0);
});

test('a laptop the picture goes into and the browser opened after it are one desktop, the browser\'s icon in its dock', () => {
  const laptop = {type: 'laptop3d', beats: 8, exit: 'into'}, browser = {...scene.sample, browser: 'chrome', clock: '18:05'};
  const [first, second] = playedScenes([laptop, browser]);
  assert.deepEqual(first.desk, {clock: '18:05', browser: 'chrome'});
  assert.equal(second.enter, 'stood');
  assert.equal(second.in, 'cut');
  assert.deepEqual(film.problems({aspect: '16:9', style: 'noir', brand: {name: 'Nook'}, scenes: [laptop, browser]}), []);
  assert.deepEqual(definitions.laptop3d.validate({...laptop, desk: {browser: 'safari'}}), []);
  // A window open already launches nothing: the laptop's desktop has no browser to show.
  assert.deepEqual(playedScenes([laptop, {...browser, launch: false}])[0].desk, {clock: '18:05'});
});

test('a tall frame plays it on a phone and any other on a computer, unless it says; a laptop\'s desktop is a computer\'s', () => {
  assert.equal(deviceOf({}, 1080, 1920), 'phone');
  assert.equal(deviceOf({}, 1080, 1350), 'phone');
  assert.equal(deviceOf({}, 1080, 1080), 'computer');
  assert.equal(deviceOf({}, 1920, 1080), 'computer');
  assert.equal(deviceOf({device: 'computer'}, 1080, 1920), 'computer');
  assert.equal(deviceOf({device: 'phone'}, 1920, 1080), 'phone');
  assert.equal(deviceOf({device: 'phone', enter: 'stood'}, 1080, 1920), 'computer');
});

test('the keyboard: every key of each layer inside the screen and on its own, every key of an address there to be pressed', () => {
  for (const layer of LAYERS) {
    const keys = keyboardKeys(SCREEN.w, 'go', layer);
    for (const key of keys) assert.ok(key.x >= 0 && key.x + key.w <= SCREEN.w + 1e-9 && key.y + key.h <= KEYBOARD.h, `${layer} ${key.id}`);
    for (const a of keys) for (const b of keys) if (a !== b) assert.ok(a.x + a.w <= b.x + 1e-9 || b.x + b.w <= a.x + 1e-9 || a.y + a.h <= b.y || b.y + b.h <= a.y, `${layer}: ${a.id} on ${b.id}`);
    assert.equal(new Set(keys.map(key => key.id)).size, keys.length, `${layer}: an id twice`);
    assert.ok(keys.some(key => key.id === 'go') && keys.some(key => key.id === '.com'));
  }
  const ids = Object.fromEntries(LAYERS.map(layer => [layer, new Set(keyboardKeys(SCREEN.w, 'go', layer).map(key => key.id))]));
  for (const ch of 'help.nook-24.app/articles/move-a-booking?id=7&x:1') {
    const key = keyOf(ch);
    if (key) for (const layer of key.layer ? [key.layer] : LAYERS) assert.ok(ids[layer].has(key.id), `${ch} on ${layer}`);
  }
  assert.deepEqual(keyOf('N'), {id: 'n', layer: 'letters'});
  assert.deepEqual(keyOf('-'), {id: '-', layer: 'numbers'});
  assert.deepEqual(keyOf('7'), {id: '7', layer: 'numbers'});
  assert.deepEqual(keyOf('/'), {id: '/', layer: null});
  assert.equal(keyOf('_'), null);
  assert.equal(keyOf('ж'), null);
});

test('a typed address presses the other layer\'s key before a digit or a hyphen after letters, and back', () => {
  const steps = keyPresses('ab-12.c');
  assert.deepEqual(steps.map(s => `${s.layer}:${s.id}@${s.slot}`),
    ['letters:a@0', 'letters:b@1', 'letters:numbers@1.5', 'numbers:-@2', 'numbers:1@3', 'numbers:2@4', 'numbers:.@5', 'numbers:letters@5.5', 'letters:c@6']);
  // Every press is a key of the layer shown then, and the layer changes only after its key is pressed.
  for (const s of steps) assert.ok(keyboardKeys(SCREEN.w, 'go', s.layer).some(key => key.id === s.id), `${s.layer} ${s.id}`);
  const at = (l) => keysAt(l, steps, {from: 1, step: 0.1});
  assert.equal(at(1.12).layer, 'letters');
  assert.ok(at(1.152).pressed.numbers > 0 && at(1.152).layer === 'letters');
  assert.equal(at(1.25).layer, 'numbers');
  assert.ok(at(1.31).pressed['1'] > 0);
  assert.equal(at(1.6).layer, 'letters');
  assert.ok(at(1.61).pressed.c > 0);
  // However fast the typing, a key is pressed on the board it belongs to: each press is lit for a moment.
  for (const step of [0.04, 0.065, 0.1]) for (const s of steps) {
    const time = 1 + step * s.slot, seen = [0, 0.01, 0.03].some(d => (keysAt(time + d, steps, {from: 1, step}).pressed[s.id] ?? 0) > 0);
    assert.ok(seen, `${s.id} at ${step}`);
  }
  assert.equal(keyPresses('nook.app').length, 8);
  assert.ok(keyPresses('nook.app').every(s => s.layer === 'letters'));
});

test('on a phone the address stands at rest, goes over the keyboard while it is typed, and comes back', () => {
  for (const kind of ['safari', 'chrome']) {
    const mobile = phoneBrowser({kind, screen: SCREEN, keyboard: KEYBOARD.h}), times = scene.times({...scene.sample, browser: kind}, 6, 0.5);
    for (const box of [mobile.field, mobile.editing]) assert.ok(box.x >= 0 && box.x + box.w <= SCREEN.w && box.y >= mobile.status && box.y + box.h <= SCREEN.h, kind);
    assert.ok(mobile.editing.y + mobile.editing.h <= mobile.keys, `${kind}: the address over the keyboard`);
    assert.equal(mobile.keys, SCREEN.h - KEYBOARD.h);
    assert.deepEqual(fieldAt(times.focus - 0.1, {mobile, times}).y, mobile.field.y);
    assert.ok(Math.abs(fieldAt((times.typeFrom + times.typeTo) / 2, {mobile, times}).y - mobile.editing.y) < 1e-6);
    assert.ok(Math.abs(fieldAt(times.shown, {mobile, times}).y - mobile.field.y) < 1e-6);
    assert.equal(keyboardAt(times.focus, times), 0);
    assert.ok(keyboardAt(times.typeFrom + 0.2, times) > 0.99);
    assert.ok(keyboardAt(times.shown, times) < 0.01);
  }
});

test('the camera on a phone: the whole phone with room under it, the address as wide as the screen, the whole phone again', () => {
  const inset = 15.5, phone = {x: -inset, y: -inset, w: SCREEN.w + 2 * inset, h: SCREEN.h + 2 * inset, inset};
  for (const kind of ['safari', 'chrome']) for (const [W, H] of [[1080, 1920], [1080, 1350], [1920, 1080], [1080, 1080]]) {
    const mobile = phoneBrowser({kind, screen: SCREEN, keyboard: KEYBOARD.h}), times = scene.times(scene.sample, 6, 0.5);
    const view = {w: W, h: H}, shots = phoneShotsOf({mobile, phone, view, times});
    assert.equal(shots.length, 3);
    assert.ok(shots[0].rect.h > phone.h, 'room under the phone');
    const close = shots[1].rect;
    assert.ok(Math.abs(close.h / close.w - H / W) < 1e-9, 'in the frame\'s shape');
    if (H > W) assert.ok(Math.abs(close.w - SCREEN.w) < 1e-9, 'as wide as the screen in a tall frame');
    assert.ok(close.y <= mobile.editing.y && close.y + close.h >= mobile.editing.y + mobile.editing.h, `${kind} ${W}x${H}: the address in the close shot`);
    assert.ok(close.y >= -inset && close.y + close.h <= SCREEN.h + inset, 'no ground round the phone');
    assert.ok(shots[1].at > times.focus && shots[2].at === times.arrive);
  }
});
