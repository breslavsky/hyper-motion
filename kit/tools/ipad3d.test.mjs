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
    assert.ok(t.start <= t.wake && t.wake < t.land && t.land < t.off && t.off <= t.back && t.back < t.up, `the hand is gone before it comes back, ${count} beats at ${bpm}`);
    for (const at of [t.land, t.up]) assert.ok(Math.abs(at / (beat / 4) - Math.round(at / (beat / 4))) < 1e-6, `it lies and lifts on the beats, ${count} at ${bpm}`);
  }
});

test('the hand is a take of frames on a sheet, with the tablet\'s place in every frame', () => {
  for (const hand of Object.values(scene.hands)) {
    assert.equal(hand.moves.length, hand.frames);
    assert.ok(hand.frames <= hand.cols * hand.rows && hand.settled < hand.frames);
    for (const move of hand.moves.slice(hand.settled)) assert.deepEqual(move, [0, 0, 0, 1], 'the tablet lies still once it is laid down');
  }
});
