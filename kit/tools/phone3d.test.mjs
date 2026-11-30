// The phone3d scene: what it takes and refuses, when a hand holds it, and that
// its times keep their order at every length a film may give it.
import assert from 'node:assert/strict';
import test from 'node:test';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const scene = require('../source/lib/components/metadata.cjs').phone3d;
const beats = require('../source/lib/beats.json');
const catalog = require('../source/lib/components/catalog.json');

test('phone3d is a scene of the three family with a model at our public address', () => {
  assert.deepEqual(catalog.phone3d, {family: 'three', renderMode: 'webgl'});
  assert.deepEqual(beats.phone3d, [6, 10]);
  assert.equal(`${scene.public}/${scene.model}`, 'https://motion-fab-share.b-cdn.net/components/phone3d/iphone.glb');
});

test('the screen takes one picture, one video, a module or a home screen, or a phone for each picture', () => {
  for (const given of [{}, {image: 'assets/site.png'}, {video: 'assets/demo.mp4', caption: 'Hi'}, {draw: 'assets/a.mjs', exit: 'hold'}, {menu: true, exit: 'into', video: 'assets/a.mp4', image: 'assets/icon.svg'}, {images: ['assets/a.png', 'assets/b.png', 'assets/c.png'], finish: 'blue'}]) assert.deepEqual(scene.validate({type: 'phone3d', ...given}), []);
  assert.match(scene.validate({image: 'a.png', video: 'b.mp4'}).join(), /not both/);
  assert.match(scene.validate({images: ['a.png'], video: 'b.mp4'}).join(), /one phone for each/);
  assert.match(scene.validate({images: ['a.png', 'b.png'], exit: 'into'}).join(), /one phone/);
  assert.match(scene.validate({exit: 'into', caption: 'Hi'}).join(), /no caption/);
  assert.match(scene.validate({beats: 8, land: 7.5}).join(), /at least a beat before/);
});

test('a hand holds one phone, when there is the time for it', () => {
  for (const given of [{}, {beats: 8}, {images: ['a.png']}, {exit: 'into'}]) assert.ok(scene.handFor(given), JSON.stringify(given));
  for (const given of [{hand: false}, {beats: 4}, {halftone: true}, {images: ['a.png', 'b.png']}]) assert.equal(scene.handFor(given), null, JSON.stringify(given));
  assert.match(scene.validate({hand: true, beats: 4}).join(), /5 beats or more/);
  assert.equal(scene.exitFor({}), 'away');
  assert.equal(scene.exitFor({hand: false}), 'hold');
  assert.equal(scene.exitFor({menu: true}), 'into', 'the way out is the middle app');
  assert.equal(scene.exitFor({menu: true, video: 'assets/a.mp4'}), 'away');
});

test('it stands upright on a beat, and then leaves, or is gone into', () => {
  for (const bpm of [90, 120, 128, 170]) for (const exit of ['away', 'hold', 'into']) for (const hand of [true, false]) for (let count = hand ? 5 : 4; count <= 14; count++) {
    const beat = 60 / bpm, len = count * beat, s = {exit, hand, beats: count}, t = scene.times(s, len, beat), said = `${count} beats at ${bpm}, ${JSON.stringify(s)}: ${JSON.stringify(t)}`;
    assert.ok(t.start >= 0 && t.start < t.land && t.land < len, said);
    if (exit === 'away') assert.ok(t.land < t.leave && t.gone <= len + 1e-9, said);
    if (exit === 'into') assert.ok(t.land - .07 < t.go && t.full - t.go >= .25 && t.full < len, said);
    if (count >= 6) assert.ok(Math.abs(t.land / (beat / 4) - Math.round(t.land / (beat / 4))) < 1e-6, said);
    const cues = [];
    scene.sounds(s, len, (at, kind) => cues.push(kind, at), beat);
    assert.ok(cues.every(value => typeof value === 'string' || (value >= 0 && value <= len)), said);
  }
});

test('the film says the beats it stands upright on and is gone into', () => {
  const t = scene.times({exit: 'into', land: 3.3, full: 6}, 4, .5);
  assert.ok(Math.abs(t.land - 1.65) < 1e-9 && Math.abs(t.full - 3) < 1e-9 && t.go < t.full);
});

test('the hand is a take of frames on a sheet, with the phone\'s place in every frame', () => {
  const {take} = scene;
  assert.equal(take.moves.length, take.frames);
  assert.equal(take.at.length, take.frames);
  assert.ok(take.frames <= take.cols * take.rows && take.settled < take.frames);
  assert.ok(take.cols * take.cell[0] <= 8192 && take.rows * take.cell[1] <= 8192, 'a sheet every GPU takes');
  const {tap} = take;
  assert.ok(tap.moves.length === tap.frames && tap.touch < tap.frames && tap.frames <= tap.cols * tap.rows && tap.rows * tap.cell[1] <= 8192);
  for (const move of [tap.moves[0], tap.moves.at(-1)]) assert.ok(move.slice(0, 3).every(v => Math.abs(v) < .01), 'it begins and ends on the hand as it holds the phone');
  for (const move of take.moves.slice(take.settled)) assert.deepEqual(move, [0, 0, 0, 1], 'the phone lies still once it is upright');
});

test('its home screen: the film names the icons and the app, the rest is filled up', async () => {
  const {MENU_APPS, PLACES, heroOf, menuOf, placeOf} = await import('../source/lib/components/phone-menu.mjs');
  assert.equal(new Set(MENU_APPS).size, PLACES);
  for (const given of [{}, {apps: ['rocket', 'terminal']}, {icon: 'chat'}, {icon: 'rocket', apps: ['rocket', 'chat']}]) {
    const {middle, apps} = menuOf(given);
    assert.equal(new Set(apps).size, PLACES, JSON.stringify(given));
    assert.ok(!apps.includes(middle));
  }
  assert.deepEqual(menuOf({apps: ['rocket', 'terminal']}).apps.slice(0, 2), ['rocket', 'terminal']);
  // Nothing of it runs off the screen, and no two things of it stand on one place.
  const tall = 402 / (.0668 / .145), {cx, cy, side} = heroOf(tall), boxes = [[cx - side / 2, cy - side / 2, side], ...Array.from({length: PLACES}, (_, i) => { const {x, y} = placeOf(i, tall); return [x, y, 66]; })];
  boxes.forEach(([x, y, w], i) => {
    assert.ok(x >= 20 && x + w <= 382 && y > 60 && y + w < tall - 14, `${i}: ${x}, ${y}`);
    boxes.slice(i + 1).forEach(([a, b, c]) => assert.ok(a >= x + w || a + c <= x || b >= y + w || b + c <= y, `${i}`));
  });
  for (const given of [{menu: true}, {apps: ['chat']}, {icon: 'chat'}]) assert.equal(scene.menuFor(given), true);
  assert.equal(scene.menuFor({video: 'a.mp4'}), null);
  assert.match(scene.validate({menu: false, apps: ['chat']}).join(), /menu: true/);
  assert.match(scene.validate({menu: true, beats: 5}).join(), /6 beats or more/);
  assert.match(scene.validate({menu: true, images: ['a.png', 'b.png']}).join(), /one phone for each/);
  assert.match(scene.validate({menu: true, beats: 8, land: 4, tap: 3}).join(), /stands upright/);
});

test('the app is touched once the phone stands upright, opens, and only then is gone', () => {
  for (const bpm of [90, 120, 128, 170]) for (const exit of ['away', 'hold', 'into']) for (const hand of [true, false]) for (let count = 6; count <= 14; count++) {
    const beat = 60 / bpm, len = count * beat, s = {menu: true, exit, hand, beats: count}, t = scene.times(s, len, beat), said = `${count} beats at ${bpm}, ${JSON.stringify(s)}: ${JSON.stringify(t)}`;
    assert.ok(t.start < t.land && t.land < t.tap && t.opened - t.tap >= .25, said);
    if (exit === 'away') assert.ok(t.opened <= t.leave + 1e-9, said);
    for (const video of [undefined, 'assets/a.mp4']) { const m = scene.times({...s, video}, len, beat); if (exit === 'into') assert.ok(m.go > m.tap && m.full - m.go >= .3, said); }
    assert.equal(scene.videoFrom(s, len, beat), t.tap);
  }
});
