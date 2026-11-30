// The ipad3d scene: what it takes and refuses, which way it is held, and that
// its times keep their order at every length a film may give it.
import assert from 'node:assert/strict';
import test from 'node:test';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const scene = require('../source/lib/components/metadata.cjs').ipad3d;
const beats = require('../source/lib/beats.json');
const catalog = require('../source/lib/components/catalog.json');

test('ipad3d is a scene of the three family with a model at our public address', () => {
  assert.deepEqual(catalog.ipad3d, {family: 'three', renderMode: 'webgl'});
  assert.deepEqual(beats.ipad3d, [10, 18]);
  assert.equal(`${scene.public}/${scene.model}`, 'https://motion-fab-share.b-cdn.net/components/ipad3d/ipad-mini.glb');
});

test('the screen takes one picture or one video of the project', () => {
  for (const given of [{}, {image: 'assets/site.png'}, {video: 'assets/demo.mp4', held: 'portrait'}]) assert.deepEqual(scene.validate({type: 'ipad3d', ...given}), []);
  assert.match(scene.validate({type: 'ipad3d', image: 'a.png', video: 'b.mp4'}).join(), /not both/);
  assert.match(scene.validate({type: 'ipad3d', image: 'assets/demo.mp4'}).join(), /image must be a picture/);
  assert.match(scene.validate({type: 'ipad3d', video: 'assets/site.png'}).join(), /video must be a video/);
  assert.match(scene.validate({type: 'ipad3d', image: 'https://example.com/a.png'}).join(), /project-relative/);
});

test('it is held as the film says, else as its format asks', () => {
  assert.equal(scene.heldFor({}, 16 / 9), 'landscape');
  assert.equal(scene.heldFor({}, 1), 'portrait');
  assert.equal(scene.heldFor({}, 9 / 16), 'portrait');
  assert.equal(scene.heldFor({held: 'landscape'}, 9 / 16), 'landscape');
});

test('it is laid down on a beat, the hand leaves, comes back and lifts it on a beat', () => {
  for (const bpm of [90, 120, 128, 170]) for (let count = 10; count <= 18; count++) {
    const beat = 60 / bpm, len = count * beat, t = scene.times({}, len, beat);
    assert.ok(t.lift < t.start && t.start < t.down && t.down < t.land, `it is carried, then laid down, ${count} beats at ${bpm}`);
    assert.ok(t.start < t.land && t.land < t.off && t.off <= t.back && t.back < t.up, `the hand is gone before it comes back, ${count} beats at ${bpm}`);
    for (const at of [t.land, t.up]) assert.ok(Math.abs(at / (beat / 4) - Math.round(at / (beat / 4))) < 1e-6, `it lies and lifts on the beats, ${count} at ${bpm}`);
  }
});

test('it ends taken away, or gone into: laid down on a beat, the screen the whole frame as it ends', () => {
  for (const bpm of [90, 120, 128, 170]) for (let count = 4; count <= 12; count++) {
    const beat = 60 / bpm, len = count * beat, t = scene.times({exit: 'into'}, len, beat);
    assert.ok(t.lift < t.start && t.start < t.down && t.down < t.land && t.land - .07 < t.go && t.go < t.full && t.full < len, `${count} beats at ${bpm}: ${JSON.stringify(t)}`);
    assert.ok(t.full - t.go >= .25, `it has the time to go in, ${count} beats at ${bpm}`);
    assert.ok(Math.abs(t.land / (beat / 4) - Math.round(t.land / (beat / 4))) < 1e-6, `it lies on the beats, ${count} at ${bpm}`);
    const cues = [];
    scene.sounds({exit: 'into'}, len, (at, kind) => cues.push(kind, at), beat);
    assert.ok(cues.every(value => typeof value === 'string' || (value >= 0 && value <= len)));
  }
  assert.match(scene.validate({exit: 'into', beats: 14}).join(), /4 to 12/);
});

test('a dock on its screen is the dock the next scene launches', () => {
  const given = {type: 'ipad3d', dock: true, exit: 'into', apps: ['notes', 'photo', 'cube', 'chat'], open: 2};
  assert.deepEqual(scene.validate(given), []);
  assert.deepEqual(scene.validate({...given, exit: 'hold', stands: 'middle'}), [], 'a dock may just stand on the screen');
  assert.match(scene.validate({...given, exit: 'hold', comesTo: 'bottom'}).join(), /exit "into"/);
  assert.match(scene.validate({...given, video: 'assets/a.mp4'}).join(), /no video/);
  assert.match(scene.validate({...given, open: 4}).join(), /4 apps/);
  assert.match(scene.validate({open: 2}).join(), /dock: true/);
  assert.match(scene.note(given, {type: 'title'}), /dock-launch/);
  assert.equal(scene.note({...given, exit: 'hold'}, {type: 'title'}), '');
});

test('a device gone into and the dock after it are one: nothing is written twice', () => {
  const {playedScenes, compile} = require('../source/lib/compiler/plan.cjs'), {problems, notes} = require('../source/lib/film.cjs');
  const film = scenes => ({aspect: '16:9', style: 'noir', brand: {name: 'Nook'}, scenes: [...scenes, {type: 'title', beats: 4, text: 'Nook'}, {type: 'endcard', beats: 4, cta: 'Try it'}]});
  // The least a writer can say, in either device, and the icon named in either scene.
  for (const type of ['ipad3d', 'laptop3d', 'phone3d']) for (const [first, second] of [[{}, {}], [{dock: true, apps: ['notes', 'photo', 'cube', 'chat'], open: 1}, {}], [{}, {apps: ['notes', 'photo', 'cube', 'chat'], open: 1, stands: 'bottom'}], [{comesTo: 'bottom', dock: true}, {in: 'whip', enter: 'pour'}]]) {
    const [device, dock] = playedScenes([{type, beats: 8, exit: 'into', ...first}, {type: 'dock-launch', beats: 2, ...second}]);
    assert.equal(device.dock, true);
    assert.deepEqual([dock.enter, dock.in, dock.stands], ['stood', 'cut', first.comesTo ?? 'middle']);
    for (const field of ['apps', 'open', 'image', 'tile']) assert.deepEqual(device[field], dock[field], field);
    const whole = film([{type, beats: 8, exit: 'into', ...first}, {type: 'dock-launch', beats: 2, ...second}]);
    assert.deepEqual(problems(whole), []);
    assert.ok(!notes(whole).some(text => /dock/.test(text)), notes(whole).join());
    assert.equal(compile(whole).scenes[1].scene.enter, 'stood');
  }
  // A screen with a picture of its own stays that picture.
  for (const media of [{video: 'assets/a.mp4'}, {image: 'assets/a.png'}, {draw: 'assets/a.mjs'}]) assert.equal(playedScenes([{type: 'ipad3d', beats: 8, exit: 'into', ...media}, {type: 'dock-launch', beats: 4}])[1].enter, undefined);
});

test('the film says the beats it lies, is gone into and lands on', () => {
  const beat = .625, t = scene.times({exit: 'into', land: 2.8, full: 3.867}, 4 * beat, beat);
  assert.ok(Math.abs(t.land - 2.8 * beat) < 1e-9 && Math.abs(t.full - 3.867 * beat) < 1e-9 && t.go < t.full);
  assert.match(scene.validate({exit: 'into', beats: 4, land: 3, full: 3.2}).join(), /half a beat after land/);
  assert.match(scene.validate({beats: 10, full: 4}).join(), /exit "into"/);
  assert.match(scene.validate({beats: 10, land: 6}).join(), /too late/);
});

test('every device ends and shows a dock by the same fields', () => {
  const all = require('../source/lib/components/metadata.cjs');
  for (const type of ['ipad3d', 'laptop3d', 'phone3d']) {
    const device = all[type], {exit, ...rest} = Object.fromEntries(['exit', 'dock', 'apps', 'open', 'tile', 'stands', 'comesTo', 'full'].map(name => [name, device.fields[name]]));
    assert.ok(exit.values.includes('into') && exit.values.includes('hold') && Object.values(rest).every(Boolean), type);
    assert.equal(device.still({exit: 'into'}), true);
    assert.equal(device.still({}), false);
    assert.equal(device.groundOf({dock: true}), 'kinetic');
    assert.equal(device.groundOf({}), undefined);
    for (const word of ['exit', 'dock', 'stands', 'comesTo', 'full']) assert.ok(device.guide.includes(`${word}`), `${type} says ${word}`);
  }
  for (const bpm of [90, 120, 170]) for (let count = 6; count <= 12; count++) {
    const len = count * 60 / bpm * 1.25, t = all.laptop3d.times({exit: 'into'}, len, 1.25);
    assert.ok(t.go < t.full && t.full < len, `${count} at ${bpm}`);
  }
});

test('the dock on the screen is the dock of the scene: one picture, drawn in vectors', async () => {
  const {dockPicture, dockMeasures} = await import('../source/lib/components/dock.mjs');
  const row = require('../source/lib/components/metadata.cjs')['dock-launch'].row({}, 16 / 9);
  const svg = dockPicture({W: 1920, H: 1080, width: 1920, height: 1271, ...row});
  assert.ok(!/NaN|undefined|href|foreignObject/.test(svg));
  assert.equal(svg.match(/<svg /g).length, 1 + row.apps.length);
  assert.ok(svg.includes(`rx="${(dockMeasures(1920, 1080, row.apps.length).base * .27).toFixed(3)}"`));
});

test('the hand is a take of frames on a sheet, with the tablet\'s place in every frame', () => {
  for (const hand of Object.values(scene.hands)) {
    assert.equal(hand.moves.length, hand.frames);
    assert.ok(hand.frames <= hand.cols * hand.rows && hand.settled < hand.frames);
    for (const move of hand.moves.slice(hand.settled)) assert.deepEqual(move, [0, 0, 0, 1], 'the tablet lies still once it is laid down');
  }
});
