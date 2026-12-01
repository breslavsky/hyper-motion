// A scene's video is seeked by the scene itself where HyperFrames does not feed it (a scene built alone):
// every frame of the film must land inside a frame of the video, never on the border of two.
import test from 'node:test';
import assert from 'node:assert/strict';
import {loadVideoSource} from '../source/lib/components/glass/background.mjs';

// A page with one decoder, which shows what a browser shows: the frame its time, cut to a microsecond, falls in.
function page(fps, duration) {
  const seen = [], listeners = new Map();
  const decoder = {duration, videoWidth: 1280, videoHeight: 720, seeking: false, now: 0, load() { queueMicrotask(() => { fire('loadeddata'); fire('canplaythrough'); }); }, removeAttribute() {},
    addEventListener(name, f) { listeners.set(name, [...(listeners.get(name) ?? []), f]); },
    removeEventListener(name, f) { listeners.set(name, (listeners.get(name) ?? []).filter(g => g !== f)); },
    get currentTime() { return this.now; },
    set currentTime(value) { this.now = Math.floor(value * 1e6) / 1e6; seen.push(Math.floor(this.now * fps)); queueMicrotask(() => fire('seeked')); }};
  const fire = name => { for (const f of listeners.get(name) ?? []) f(); };
  const win = {addEventListener() {}, removeEventListener() {}};
  const doc = {defaultView: win, baseURI: 'http://localhost/', getElementById: () => null,
    createElement: tag => (tag === 'video' ? decoder : {width: 0, height: 0, getContext: () => ({drawImage() {}})})};
  const waits = [];
  return {seen, waits, decoder, fire, context: {K: {waitFrame: p => waits.push(p), onDispose() {}}, stage: {ownerDocument: doc}, options: {}, frameWaits: new Set()}};
}

test('every frame of the film shows the next frame of a video of its rate, wherever the scene starts', async () => {
  for (const fps of [24, 25, 30, 60]) for (const start of [0, 1.5, 9.4333, 1.4667, 10.9333, 0.1]) {
    const {seen, waits, context} = page(fps, 100);
    const video = await loadVideoSource(context, {path: 'assets/a.mp4', inputId: 'none', width: 320, height: 180});
    const first = Math.ceil(start * fps - 1e-3) + 1;
    for (let i = first; i < first + 60; i++) { video.seek(i / fps - start); await waits.at(-1); }
    assert.deepEqual(seen.slice(1).map((n, i) => n - seen[i]).filter(step => step !== 1), [], `${fps} a second from ${start}: ${seen.join(' ')}`);
  }
});

test('a video is ready when it can play on, or when the browser has fetched all it will', async () => {
  for (const last of ['canplaythrough', 'suspend']) {
    const {context, decoder, fire} = page(30, 4);
    decoder.load = () => {};
    let ready = false;
    const video = loadVideoSource(context, {path: 'assets/a.mp4', inputId: 'none', width: 320, height: 180}).then(() => { ready = true; });
    fire('loadeddata');
    await new Promise(done => setTimeout(done));
    assert.equal(ready, false, 'its first frame alone is not enough');
    fire(last);
    await video;
    assert.equal(ready, true, last);
  }
});
