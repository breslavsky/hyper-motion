// A real tablet from a model file: a hand brings it in from the right and lays
// it on a dark table under a camera that looks straight down, lets go and
// leaves; its screen is on all the while, with the film's picture or video; the hand comes
// back and takes it away, or the picture goes into the screen (`exit`). The hand is a take kept as frames on a sheet, laid
// over the picture in the table's plane; the tablet lies in every frame as it
// lay in the take (metadata `hands`). The model and the hand are loaded from
// our public address. Every frame is a pure function of the scene's clock
// (metadata `times`).
import * as THREE from '../../vendor/three/three.module.min.js';
import {GLTFLoader} from '../../vendor/three/GLTFLoader.js';
import metadata from '../metadata.mjs';
import {coverOf, dockOnScreen, goInto, screenPlane} from './device-screen.mjs';
import {renderer3d, output3d, lights3d, imageTexture} from './three.mjs';

// The model's own nodes and materials: the screen is a mesh of its own, the
// shell is painted with three materials, its colour here is space grey.
const SCREEN = 'Screen', SHELL = /^BaseColor/;
const GREY = 0x6f7076;
// The tablet's long side in the scene's units, and the long and short side of its screen.
const LONG = 3, SCREEN_ASPECT = .9 / .596;
// The screen's long and short side in the file's units.
const SCREEN_SIZE = [.9, .596];
// The table: dark, a little lit in the middle, so the tablet's shadow is seen on it.
const TABLE = 'radial-gradient(62% 74% at 46% 42%, #3a3b44, #1d1e25 58%, #0b0b10)';
// How much of the frame's half-width and half-height the lying tablet takes.
const FILL = [.74, .68];
// In a narrow frame it is smaller and stands left of the middle, so the hand is seen and not only its fingertips.
const NARROW = {fill: .68, left: .075};
// What being carried adds to the tablet's place: how high it is held over the table, how it is turned.
const CARRY = {high: .55, roll: -.1, drop: .12};
// The part of the tablet's width that is in the frame before it moves: a film may open on it.
const PEEK = .22;
// The hand's brightness in the scene's half darkness.
const HAND = .86;

const inOut = x => (x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const soft = x => x * x * (3 - 2 * x);
const span = (t, at, d) => Math.min(1, Math.max(0, (t - at) / d));

// One model for every tablet on a page: parsed once, cloned per scene.
const models = new Map();
const modelAt = url => {
  if (!models.has(url)) models.set(url, new GLTFLoader().loadAsync(url).then(gltf => gltf.scene, error => {
    models.delete(url);
    throw new Error(`ipad3d: unable to load the model ${url}: ${error?.message ?? error}`);
  }));
  return models.get(url);
};

// The screen's rectangle gets texture coordinates that run from its top left
// corner as the viewer holds it. The file's screen looks to -z with the
// tablet's top at +y, so the viewer's right is -x; held sideways the tablet
// is turned a quarter, and the picture's width runs along the tablet's height.
function screenFace(mesh, sideways) {
  const geometry = mesh.geometry.clone();
  geometry.applyMatrix4(mesh.matrixWorld);
  geometry.computeBoundingBox();
  const {min, max} = geometry.boundingBox, size = max.clone().sub(min);
  const position = geometry.attributes.position, uv = new Float32Array(position.count * 2);
  for (let i = 0; i < position.count; i++) {
    const right = (max.x - position.getX(i)) / size.x, down = (max.y - position.getY(i)) / size.y;
    uv[i * 2] = sideways ? down : right;
    uv[i * 2 + 1] = sideways ? 1 - right : down;
  }
  mesh.geometry = mesh.geometry.clone();
  mesh.geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return mesh;
}

// A wallpaper where the film gave no picture: the look's colours in soft light.
function wallpaper(colours, bg, w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const g = canvas.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'screen';
  [[.2, .25, .75], [.82, .3, .6], [.55, .95, .8]].forEach(([x, y, r], i) => {
    const glow = g.createRadialGradient(x * w, y * h, 0, x * w, y * h, r * Math.max(w, h));
    glow.addColorStop(0, colours[i % colours.length]); glow.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = glow; g.fillRect(0, 0, w, h);
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// The tablet's shadow on the table: its footprint, blurred.
function shadow(w, h) {
  const canvas = document.createElement('canvas'), side = LONG * 1.7, k = 512 / side;
  canvas.width = 512; canvas.height = 512;
  const g = canvas.getContext('2d');
  g.filter = 'blur(14px)'; g.fillStyle = '#000';
  g.beginPath(); g.roundRect(256 - w * k / 2, 256 - h * k / 2, w * k, h * k, 20); g.fill();
  return new THREE.Mesh(new THREE.PlaneGeometry(side, side),
    new THREE.MeshBasicMaterial({map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false}));
}

// A scene of the `three` family: scenes/three.mjs lists it among its own.
export function ipad3d({p, cam, fg, accent, palette, bg, K}) {
  const definition = metadata.ipad3d, s = p.scene, errors = definition.validate(s);
  if (errors.length) throw new Error(`ipad3d: ${errors.join('; ')}`);
  const {W, H} = K, len = p.ldur ?? p.dur, way = definition.heldFor(s, W / H), t = definition.times({...s, held: way}, len, p.beatLen);
  const sideways = way === 'landscape', take = definition.hands[way] ?? null;
  const hand = s.hand === false ? null : take;
  const aspect = sideways ? SCREEN_ASPECT : 1 / SCREEN_ASPECT;
  const [sw, sh] = sideways ? [1440, Math.round(1440 / SCREEN_ASPECT)] : [Math.round(1440 / SCREEN_ASPECT), 1440];
  const scene = new THREE.Scene();
  lights3d(scene, palette, renderer3d(W, H).env);
  scene.environmentIntensity = .9;
  // The look's coloured lights would lie on the black glass as blots: here they are soft and white.
  scene.traverse(node => { if (node.isPointLight || node.isSpotLight) { node.color.set(0xffffff); node.intensity *= .12; } });
  const camera = new THREE.PerspectiveCamera(30, W / H, .1, 200);
  const tan = Math.tan(THREE.MathUtils.degToRad(15)), asp = W / H;
  // The tablet takes the frame by its width, with no room beside it.
  const narrow = Boolean(hand) && asp < (sideways ? 1.6 : .85);

  const colours = [...new Set([accent, ...Object.values(palette ?? {}).filter(value => typeof value === 'string')])].filter(colour => colour !== bg);
  const picture = s.image && !s.dock ? K.images[s.image] : null;
  const texture = picture ? imageTexture(K, picture, aspect) : s.video || s.draw || s.dock ? null : wallpaper(colours.length ? colours : [fg], bg, sw, sh);
  // The screen's own coordinates run from its top, as a picture's rows do.
  if (texture) texture.flipY = false;
  const lit = new THREE.MeshBasicMaterial({map: texture, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide});
  // A video that fills the frame in the end is taken as large as the frame.
  const grown = s.exit === 'into' ? Math.max(1, coverOf(W, H, aspect).width / sw) : 1;
  if (s.video) K.defer(K.videoSource(0, Math.round(sw * grown), Math.round(sh * grown)).then(video => {
    lit.map = new THREE.CanvasTexture(video.element);
    lit.map.colorSpace = THREE.SRGBColorSpace;
    lit.map.flipY = false;
    lit.needsUpdate = true;
  }));

  let drawn = null;
  if (s.draw) K.defer(K.drawnScreen({path: s.draw, width: sw, height: sh, len, seen: t.land}).then(screen => {
    drawn = screen;
    lit.map = new THREE.CanvasTexture(screen.element);
    lit.map.colorSpace = THREE.SRGBColorSpace;
    lit.map.flipY = false;
    lit.map.anisotropy = 8;
    lit.needsUpdate = true;
  }));

  // The picture goes into the screen (device-screen.mjs), the tablet stays, or the hand comes back for it.
  const into = s.exit === 'into';
  const dock = s.dock ? dockOnScreen({K, s, W, H, aspect, bg, material: lit}) : null;

  // carried: the tablet and the hand, moved as one. In it the tablet (device), lying as the take has it
  // in its frame; the model is upright inside it, its back on the table and its screen to the camera.
  const carried = new THREE.Group(), device = new THREE.Group(), held = new THREE.Group();
  device.add(held); carried.add(device); scene.add(carried);
  let size = null, pane = null, glass = null, under = null, glove = null, unit = 1;
  const sheet = hand && K.defer(new THREE.TextureLoader().loadAsync(`${definition.public}/${hand.file}`).then(texture => {
    texture.colorSpace = THREE.SRGBColorSpace;
    // Half a pixel in from the frame's edges, so its neighbour on the sheet is never seen.
    texture.repeat.set((1 - 1 / hand.crop[2]) / hand.cols, (1 - 1 / hand.crop[3]) / hand.rows);
    texture.generateMipmaps = false; texture.minFilter = THREE.LinearFilter;
    glove = new THREE.Mesh(new THREE.PlaneGeometry(hand.crop[2], hand.crop[3]), new THREE.MeshBasicMaterial({map: texture, transparent: true, toneMapped: false, depthTest: false, depthWrite: false, color: new THREE.Color().setScalar(HAND)}));
    glove.renderOrder = 999; glove.frustumCulled = false;
    carried.add(glove);
  }));
  void sheet;
  K.defer(modelAt(`${definition.public}/${definition.model}`).then(source => {
    const model = source.clone(true);
    model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model), full = box.getSize(new THREE.Vector3()), centre = box.getCenter(new THREE.Vector3());
    const scale = LONG / full.y;
    let face = null;
    model.traverse(node => {
      if (!node.isMesh) return;
      if (node.material?.name === SCREEN) face = node;
      else if (SHELL.test(node.material?.name ?? '')) {
        node.material = node.material.clone();
        node.material.color.setHex(GREY); node.material.metalness = .9; node.material.roughness = .38;
      }
    });
    if (!face) throw new Error('ipad3d: the model has no screen');
    screenFace(face, sideways).material = lit;
    // The glass over the picture: nothing of its own, only what it reflects.
    glass = new THREE.Mesh(face.geometry, new THREE.MeshStandardMaterial({color: 0x000000, roughness: .16, metalness: 0, envMapIntensity: .5, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: THREE.DoubleSide}));
    face.add(glass);
    // The middle of the screen is where the take counts from.
    const screen = new THREE.Box3().setFromObject(face).getCenter(new THREE.Vector3());
    model.position.set(-screen.x, -screen.y, -centre.z);
    const stand = new THREE.Group();
    stand.rotation.y = Math.PI; stand.scale.setScalar(scale);
    stand.add(model); held.add(stand);
    held.rotation.z = sideways ? Math.PI / 2 : 0;
    size = {w: (sideways ? full.y : full.x) * scale, h: (sideways ? full.x : full.y) * scale, d: full.z * scale};
    held.position.z = size.d / 2;
    // One pixel of the take in the scene's units: its screen is as wide as the model's.
    if (take) unit = SCREEN_SIZE[sideways ? 0 : 1] * scale / take.screen[2];
    pane = screenPlane(face);
    under = shadow(size.w, size.h);
    scene.add(under);
  }));

  const stage = K.el('div', '', cam);
  stage.dataset.ipad3d = s.dock ? 'dock' : s.draw ? 'draw' : s.video ? 'video' : s.image ? 'image' : 'wallpaper';
  stage.dataset.ipad3dHeld = way;
  if (hand) stage.dataset.ipad3dHand = hand.file;
  // The tablet lies on a dark table of its own, whatever the film's look: the lit screen needs the dark around it.
  const back = K.el('div', '', stage);
  K.set(back, {position: 'absolute', left: '0', top: '0', width: K.px(W), height: K.px(H), background: TABLE});
  const paint = output3d(K, stage);
  return l => {
    if (!size) return;
    // Taking it away is laying it down backwards: one clock for both, counted from the nearer end.
    const leaving = (s.exit ?? 'away') === 'away' && l > len / 2, u = leaving ? len - l : l;
    const away = 1 - inOut(span(u, t.lift, t.down - t.lift));
    const edge = t => near * tan * asp + size.w * t;
    const near = Math.max(size.h / 2 / (FILL[1] * tan), size.w / 2 / (narrow ? NARROW.fill : FILL[0]) / (tan * asp)) + size.d;
    const aside = narrow ? -NARROW.left * 2 * near * tan * asp : 0;
    carried.position.set(aside * (1 - away) + away * edge(leaving ? .62 : .5 - PEEK), -CARRY.drop * away, CARRY.high * away);
    carried.rotation.z = CARRY.roll * away;
    // The take: its first frame while the tablet is carried, then frame by frame until the hand is gone.
    const frame = take ? Math.min(take.frames - 1, Math.max(0, (u - t.start) / (t.off - t.start) * (take.frames - 1))) : 0;
    const i = Math.floor(frame), k = frame - i, [dx, dy, turn, grown] = take ? take.moves[i].map((v, n) => v + (take.moves[Math.min(take.frames - 1, i + 1)][n] - v) * k) : [0, 0, 0, 1];
    device.position.set(dx * unit, -dy * unit, 0);
    device.rotation.z = -turn;
    device.scale.setScalar(grown);
    if (glove) {
      const [cx, cy] = hand.screen, [x, y, w, h] = hand.crop, shown = Math.round(frame);
      glove.visible = u < t.off;
      glove.scale.setScalar(unit);
      glove.position.set((x + w / 2 - cx) * unit, -(y + h / 2 - cy) * unit, size.d + .004);
      glove.material.map.offset.set((shown % hand.cols + .5 / w) / hand.cols, 1 - (Math.floor(shown / hand.cols) + 1 - .5 / h) / hand.rows);
    }
    // The shadow goes off from under the tablet as it rises and grows softer.
    under.position.set(carried.position.x + device.position.x - .02 - .18 * away, carried.position.y + device.position.y - .05 - .3 * away, .001);
    under.rotation.z = carried.rotation.z + device.rotation.z;
    under.scale.setScalar(1.02 + .1 * away);
    under.material.opacity = .85 - .4 * away;
    if (lit.map?.isCanvasTexture && s.video) lit.map.needsUpdate = true;
    if (drawn?.at(l)) lit.map.needsUpdate = true;
    // The camera looks straight down and comes a little nearer while the tablet lies.
    const distance = near * (1.015 - .03 * soft(span(l, t.land, Math.max(.6, len - 2 * t.land))));
    camera.position.set(0, 0, distance + size.d);
    camera.lookAt(0, 0, 0);
    if (into) {
      const gone = goInto(camera, pane, {W, H, x: span(l, t.go, t.full - t.go)});
      // Near the screen there is nothing left for the glass to reflect: the picture is the film's own.
      glass.material.opacity = 1 - soft(gone);
      dock?.(gone);
    } else dock?.(0);
    paint(scene, camera);
  };
}
