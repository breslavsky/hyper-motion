// What the scenes of a device with a screen have in common (a tablet, a
// laptop): where the screen's picture lies in the world, the way into it, and
// a dock of apps on it. One mechanism for every device: a scene hands over its
// own screen's mesh, whose texture coordinates run 0..1 across the picture from
// its top left corner.
import * as THREE from '../../vendor/three/three.module.min.js';
import {GLTFLoader} from '../../vendor/three/GLTFLoader.js';
import {dockCanvas, dockMeasures} from '../dock.mjs';
import metadata from '../metadata.mjs';

export const inOut = x => (x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
export const soft = x => x * x * (3 - 2 * x);
export const span = (t, at, d) => Math.min(1, Math.max(0, (t - at) / Math.max(1e-6, d)));

// One model of a file for every device on a page: parsed once, cloned per scene.
const models = new Map();
export const modelAt = url => {
  if (!models.has(url)) models.set(url, new GLTFLoader().loadAsync(url).then(gltf => gltf.scene, error => {
    models.delete(url);
    throw new Error(`unable to load the model ${url}: ${error?.message ?? error}`);
  }));
  return models.get(url);
};

// A device's shadow on the table it lies on: its footprint, blurred, its corners as round as it.
export function layShadow(w, h, long, corner) {
  const canvas = document.createElement('canvas'), side = long * 1.7, k = 512 / side;
  canvas.width = 512; canvas.height = 512;
  const g = canvas.getContext('2d');
  g.filter = 'blur(14px)'; g.fillStyle = '#000';
  g.beginPath(); g.roundRect(256 - w * k / 2, 256 - h * k / 2, w * k, h * k, corner); g.fill();
  return new THREE.Mesh(new THREE.PlaneGeometry(side, side),
    new THREE.MeshBasicMaterial({map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false}));
}

// The film's own colours, for a wallpaper: its accent and its look's, but not the ground.
export const filmColours = ({accent, palette, bg, fg}) => {
  const colours = [...new Set([accent, ...Object.values(palette ?? {}).filter(value => typeof value === 'string')])].filter(colour => colour !== bg);
  return colours.length ? colours : [fg];
};

// The ground of every device, whatever the film's look: near black with a blue light from the right and a warm
// one low on the left. The lit screen needs the dark around it, and the hands were cut out for it. It reaches
// a little past the frame, so the film's own ground is never seen beside it.
const GROUND = 'radial-gradient(70% 90% at 82% 38%, rgba(91,91,255,.2), rgba(91,91,255,0) 70%), radial-gradient(55% 70% at 14% 78%, rgba(255,111,181,.12), rgba(255,111,181,0) 70%), #050509';
const PAST = .03;
export function groundUnder(K, stage) {
  const {W, H} = K, ground = K.el('div', '', stage);
  K.set(ground, {position: 'absolute', left: K.px(-W * PAST), top: K.px(-H * PAST), width: K.px(W * (1 + 2 * PAST)), height: K.px(H * (1 + 2 * PAST)), background: GROUND});
  return ground;
}

// How large the screen's picture is when the frame, W x H, stands inside it.
export const coverOf = (W, H, aspect) => { const width = Math.max(W, H * aspect); return {width, height: width / aspect}; };

// The screen's rectangle, read from its texture coordinates: its corner and its two sides, in the mesh's own units.
export function screenPlane(mesh) {
  const {position, uv} = mesh.geometry.attributes;
  const best = [[-1, -1], [1, -1], [-1, 1]].map(([a, b]) => {
    let at = 0, most = -Infinity;
    for (let i = 0; i < uv.count; i++) { const value = a * uv.getX(i) + b * uv.getY(i); if (value > most) { most = value; at = i; } }
    return {point: new THREE.Vector3().fromBufferAttribute(position, at), u: uv.getX(at), v: uv.getY(at)};
  });
  const [a, b, c] = best, u1 = b.u - a.u, v1 = b.v - a.v, u2 = c.u - a.u, v2 = c.v - a.v, d = u1 * v2 - u2 * v1;
  const e1 = b.point.clone().sub(a.point), e2 = c.point.clone().sub(a.point);
  const right = e1.clone().multiplyScalar(v2).addScaledVector(e2, -v1).divideScalar(d), down = e2.clone().multiplyScalar(u1).addScaledVector(e1, -u2).divideScalar(d);
  return {mesh, corner: a.point.clone().addScaledVector(right, -a.u).addScaledVector(down, -a.v), right, down};
}

// The screen's rectangle gets texture coordinates that run from its top left
// corner as the viewer holds it. A file's screen looks to -z with the
// device's top at +y, so the viewer's right is -x; held sideways the device
// is turned a quarter, and the picture's width runs along its height.
export function screenFace(mesh, sideways) {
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
export function wallpaper(colours, bg, w, h) {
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

// The camera, standing where its scene put it, is taken into the screen: `x` 0 leaves it there, 1 puts it
// where the frame is all screen. It comes as much nearer every moment as it is far, so the screen grows
// evenly, and turns to face it on the way. Returns how far it has gone.
// `nearer`: how many times nearer than that it ends, for a picture that goes on into a thing on the screen.
export function goInto(camera, plane, {W, H, x, nearer = 1}) {
  const gone = inOut(x);
  if (!gone) return 0;
  const {mesh} = plane;
  mesh.updateWorldMatrix(true, false);
  const world = local => local.clone().applyMatrix4(mesh.matrixWorld);
  const corner = world(plane.corner), right = world(plane.corner.clone().add(plane.right)).sub(corner), down = world(plane.corner.clone().add(plane.down)).sub(corner);
  const centre = corner.clone().addScaledVector(right, .5).addScaledVector(down, .5), w = right.length(), h = down.length();
  const across = right.clone().normalize(), up = down.clone().normalize().negate(), face = new THREE.Vector3().crossVectors(across, up);
  const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), end = Math.min(h / (2 * tan), w / (2 * tan * W / H)) / nearer;
  const from = camera.position.clone().sub(centre), far = from.length();
  const turn = new THREE.Quaternion().setFromUnitVectors(from.clone().divideScalar(far), face), facing = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(across, up, face));
  from.applyQuaternion(new THREE.Quaternion().slerp(turn, gone)).setLength(far * (end / far) ** gone);
  camera.position.copy(centre).add(from);
  camera.quaternion.slerp(facing, gone);
  return gone;
}

// A dock on the screen, where the recipe puts it (`stands`), which comes to its place in the frame (`comesTo`)
// as the camera goes in: the dock of the scene after it, as large as it will be there. Its ground is one
// colour, so the picture is moved on the screen and its edge goes on. Returns what moves it.
export function dockOnScreen({K, s, W, H, aspect, bg, material}) {
  const {width, height} = coverOf(W, H, aspect), row = metadata['dock-launch'].row(s, W / H);
  const {low} = dockMeasures(W, H, row.apps.length);
  const from = (s.stands ?? 'bottom') === 'bottom' ? (height / 2 - low) / height : 0, to = s.comesTo === 'bottom' ? (H / 2 - low) / height : 0;
  K.defer(dockCanvas({W, H, width: Math.round(width), height: Math.round(height), ...row, ground: bg === 'sky' ? '#000000' : bg, image: s.image ? K.images[s.image] : null, tile: s.tile}).then(canvas => {
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.flipY = false;
    map.anisotropy = 8;
    material.map = map;
    material.needsUpdate = true;
  }));
  return gone => { if (material.map) material.map.offset.y = -(from + (to - from) * gone); };
}
