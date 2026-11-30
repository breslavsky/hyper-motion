// A line thrown away: it stands over a bin that comes out of the dark, is
// crumpled into a ball of paper and dropped in, and other sheets follow until
// the bin is full. The bin is a real one, of frosted plastic with a wall, a
// brim and a floor, and what lies in it is seen through its wall; the paper is
// a sheet that does not stretch, folded by a closing ball, and the balls fall
// and come to rest by physics (crumple.mjs). Ours, after one move of Apple's
// Creator Studio film (SOURCE.json). Every frame is a pure function of the
// scene's clock.
import * as THREE from '../../vendor/three/three.module.min.js';
import metadata from '../metadata.mjs';
import {binInside, crumpleSheet, fillBin, seeded} from '../crumple.mjs';
import {renderer3d, output3d} from './three.mjs';

const inOut = x => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const soft = x => x * x * (3 - 2 * x);
const span = (t, from, to) => Math.min(1, Math.max(0, (t - from) / Math.max(1e-6, to - from)));

// The bin, a unit high: half its length and half its depth at the foot and at the brim, its wall, its brim's roundness.
const FOOT = [0.35, 0.2], BRIM = [0.455, 0.265], WALL = 0.02, LIP = 0.013;
const FOV = 24, ELEVATION = 13;
// What the bin is made of.
const BINS = {
  frosted: {wall: '#f6f5f3', inside: '#e9e8e6', brim: '#ffffff', transmission: 0.7, rough: 0.4},
  graphite: {wall: '#a3a6ad', inside: '#7d8087', brim: '#b9bcc4', transmission: 0.62, rough: 0.36},
};

// A long way round: straight sides, round ends; `half` and `deep` its half length and half depth.
const RING = 144;
function ringAt(half, deep) {
  const straight = Math.max(0, half - deep), arc = Math.PI * deep, whole = 4 * straight + 2 * arc, points = [];
  for (let i = 0; i < RING; i++) {
    let s = i / RING * whole;
    if (s < 2 * straight) { points.push([straight - s, deep, 0, 1]); continue; }
    s -= 2 * straight;
    if (s < arc) { const a = Math.PI / 2 + s / deep; points.push([-straight + deep * Math.cos(a), deep * Math.sin(a), Math.cos(a), Math.sin(a)]); continue; }
    s -= arc;
    if (s < 2 * straight) { points.push([-straight + s, -deep, 0, -1]); continue; }
    s -= 2 * straight;
    const a = -Math.PI / 2 + s / deep;
    points.push([straight + deep * Math.cos(a), deep * Math.sin(a), Math.cos(a), Math.sin(a)]);
  }
  return points;
}
// A skin over rings: [height, how far in from the outer wall] from one end to the other. `close`: a floor at the last ring.
function skin(profile, close = false) {
  const at = y => [0, 1].map(k => FOOT[k] + (BRIM[k] - FOOT[k]) * y), position = [], index = [];
  for (const [y, inset] of profile) { const [half, deep] = at(y); for (const [x, z] of ringAt(half - inset, deep - inset)) position.push(x, y, z); }
  for (let j = 0; j < profile.length - 1; j++) for (let i = 0; i < RING; i++) {
    const a = j * RING + i, b = j * RING + (i + 1) % RING, c = a + RING, d = b + RING;
    index.push(a, c, b, b, c, d);
  }
  if (close) {
    const centre = position.length / 3, base = (profile.length - 1) * RING;
    position.push(0, profile.at(-1)[0], 0);
    for (let i = 0; i < RING; i++) index.push(base + (i + 1) % RING, base + i, centre);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}
const arcOf = (from, to, steps) => Array.from({length: steps + 1}, (_, i) => from + (to - from) * i / steps);
function binParts() {
  const round = 0.07, top = 1 - LIP;
  // The outer wall with its round foot, the brim's half circle, the inner wall and the floor.
  const outer = [...arcOf(0, 1, 8).map(k => { const a = k * Math.PI / 2; return [round * (1 - Math.sin(a)), round * (1 - Math.cos(a))]; }).reverse().map(([y, inset]) => [y, inset]).sort((a, b) => a[0] - b[0]), ...arcOf(round, top, 14).slice(1).map(y => [y, 0])];
  const brim = arcOf(0, 1, 14).map(k => { const a = k * Math.PI; return [top + Math.sin(a) * LIP * 1.15, WALL / 2 - Math.cos(a) * (WALL / 2 + 0.003)]; });
  const inner = [...arcOf(top, 0.1, 14).map(y => [y, WALL]), ...arcOf(0, 1, 6).slice(1).map(k => { const a = k * Math.PI / 2; return [0.1 - 0.07 * Math.sin(a), WALL + 0.07 * (1 - Math.cos(a))]; })];
  return {outer: skin(outer), brim: skin(brim), inner: skin(inner, true)};
}

// What was on the other sheets: lines of writing, a plan, a picture, a note, colours.
function sheetOf(kind, seed) {
  const canvas = document.createElement('canvas'), random = seeded(seed), S = 256;
  canvas.width = canvas.height = S;
  const g = canvas.getContext('2d');
  const ground = {note: '#f6d365', blue: '#6fb2ea'}[kind] ?? '#f2f1ec';
  g.fillStyle = ground; g.fillRect(0, 0, S, S);
  if (kind === 'photo') {
    const sky = g.createLinearGradient(0, 0, S, S);
    for (const [at, colour] of [[0, '#3f86e8'], [0.3, '#8a63e0'], [0.5, '#ea5a8c'], [0.72, '#f0964a'], [1, '#f4d774']]) sky.addColorStop(at, colour);
    g.fillStyle = sky; g.fillRect(0, 0, S, S);
  } else if (kind === 'lines' || kind === 'note') {
    g.fillStyle = kind === 'note' ? 'rgba(90,60,0,.75)' : 'rgba(40,44,54,.8)';
    for (let y = 26; y < S - 16; y += 18) g.fillRect(20, y, (0.45 + random() * 0.5) * (S - 40), 3);
  } else if (kind === 'plan') {
    g.strokeStyle = 'rgba(40,44,54,.75)'; g.lineWidth = 4;
    for (let k = 0; k < 7; k++) g.strokeRect(14 + random() * 150, 14 + random() * 150, 30 + random() * 70, 24 + random() * 60);
    g.beginPath(); g.moveTo(16, 210); for (let x = 16; x < S - 10; x += 26) g.lineTo(x, 190 + (random() - 0.5) * 60); g.stroke();
  }
  return canvas;
}
const KINDS = ['lines', 'photo', 'plan', 'lines', 'note', 'plan', 'blue', 'lines', 'photo', 'lines', 'plan', 'note'];

const textureOf = canvas => {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
};
// The sheet as a mesh, its picture on both sides: every triangle has its own corners, so a fold is an edge.
function sheetGeometry({cols, rows, frames}) {
  const geometry = new THREE.BufferGeometry(), uv = [], corners = [];
  const corner = (i, j) => { corners.push(j * (cols + 1) + i); uv.push(i / cols, 1 - j / rows); };
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    // The folds run both ways.
    const rows2 = (i * 7 + j * 13) % 5 < 2 ? [[0, 0], [0, 1], [1, 0], [1, 0], [0, 1], [1, 1]] : [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]];
    for (const [a, b] of rows2) corner(i + a, j + b);
  }
  const n = corners.length;
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.userData = {corners, points: frames[0].length / 3, faces: new Float32Array(n)};
  return geometry;
}
// Puts the sheet's points into its mesh: smooth where the paper bends, an edge where it is folded, dark deep in its folds.
function shape(geometry, frame, reach, much) {
  const {corners, points, faces} = geometry.userData, position = geometry.attributes.position.array, normal = geometry.attributes.normal.array, colour = geometry.attributes.color.array;
  // A loose corner is pressed in with the rest: it would stand out through the bin's wall.
  if (much > 0) for (let i = 0; i < frame.length; i += 3) {
    const d = Math.hypot(frame[i], frame[i + 1], frame[i + 2]), most = reach * (1.04 + 0.08 * Math.tanh((d / reach - 1.04) * 2));
    if (d > reach * 1.04) { const k = 1 + (most / d - 1) * much; frame[i] *= k; frame[i + 1] *= k; frame[i + 2] *= k; }
  }
  const around = Array.from({length: points}, () => []);
  for (let k = 0; k < corners.length; k += 3) {
    const [a, b, c] = [corners[k] * 3, corners[k + 1] * 3, corners[k + 2] * 3];
    const ux = frame[b] - frame[a], uy = frame[b + 1] - frame[a + 1], uz = frame[b + 2] - frame[a + 2], vx = frame[c] - frame[a], vy = frame[c + 1] - frame[a + 1], vz = frame[c + 2] - frame[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, d = Math.hypot(x, y, z) || 1;
    faces[k] = x / d; faces[k + 1] = y / d; faces[k + 2] = z / d;
    for (let m = 0; m < 3; m++) around[corners[k + m]].push(k);
  }
  for (let k = 0; k < corners.length; k++) {
    const own = k - k % 3, o = corners[k] * 3;
    let x = 0, y = 0, z = 0;
    for (const face of around[corners[k]]) {
      if (faces[face] * faces[own] + faces[face + 1] * faces[own + 1] + faces[face + 2] * faces[own + 2] < FOLD) continue;
      x += faces[face]; y += faces[face + 1]; z += faces[face + 2];
    }
    const d = Math.hypot(x, y, z) || 1, deep = Math.hypot(frame[o], frame[o + 1], frame[o + 2]) / reach, q = soft(Math.min(1, Math.max(0, (deep - 0.3) / 0.6))), w = k * 3;
    normal[w] = x / d; normal[w + 1] = y / d; normal[w + 2] = z / d;
    position[w] = frame[o]; position[w + 1] = frame[o + 1]; position[w + 2] = frame[o + 2];
    colour[w] = colour[w + 1] = colour[w + 2] = 1 - much * 0.66 * (1 - q);
  }
  for (const name of ['position', 'normal', 'color']) geometry.attributes[name].needsUpdate = true;
}
// Two triangles whose angle is more than this are a fold.
const FOLD = Math.cos(38 * Math.PI / 180);
// The farthest of a crumpled sheet's points, all but its few loose corners.
const reachOf = frame => { const far = []; for (let i = 0; i < frame.length; i += 3) far.push(Math.hypot(frame[i], frame[i + 1], frame[i + 2])); far.sort((a, b) => a - b); return far[Math.floor(far.length * 0.92)]; };
// Every other sheet's ball, crumpled once for the page.
const crumpled = new Map();
const ballOf = seed => {
  if (!crumpled.has(seed)) crumpled.set(seed, crumpleSheet({width: 1, height: 0.8, radius: 0.14, seed, across: 30, steps: 90, keep: 2}));
  return crumpled.get(seed);
};

export function trashDrop({p, cam, fg, bg, K}) {
  const def = metadata['trash-drop'], s = p.scene, errors = def.validate(s);
  if (errors.length) throw new Error(`trash-drop: ${errors.join('; ')}`);
  const {W, H, el, set, px} = K, len = p.ldur ?? p.dur, t = def.times(s, len, p.beatLen);
  const seed = Array.from(String(s.text)).reduce((sum, ch) => (Math.imul(sum, 31) + ch.codePointAt(0)) >>> 0, 11);
  const random = seeded(seed), look = BINS[s.bin ?? 'frosted'], tall = W <= H * 1.2;

  // The line, text of the film's font, fitted as any other.
  const stage = el('div', '', cam);
  set(stage, {position: 'absolute', inset: '0'});
  const holder = el('div', '', stage);
  set(holder, {position: 'absolute', left: px(W / 2), top: px(H / 2), width: '0', height: '0'});
  const line = el('div', 'bold', holder);
  set(line, {position: 'absolute', color: fg, textAlign: 'center', width: 'max-content'});
  line.setAttribute('dir', 'auto');
  const words = String(s.text).trim().split(/\s+/u).map((word, i) => {
    if (i) line.append(' ');
    const node = el('span', '', line, word);
    set(node, {display: 'inline-block', whiteSpace: 'pre'});
    return {word, node};
  });
  const widest = K.safe.w * (tall ? 0.8 : 0.5), tallest = K.safe.h * (tall ? 0.2 : 0.26), scale = K.scale || 1;
  set(line, {maxWidth: px(widest)});
  K.design.fitSize(line, widest, tallest, 'display');
  {
    // The ladder of sizes stops short of a short line's room: it is then set as large as its length lets it be.
    const range = document.createRange(), fitted = line.getBoundingClientRect(), stepped = parseFloat(getComputedStyle(line).fontSize) || 48;
    range.selectNodeContents(line);
    const grown = Math.max(1, Math.min((tall ? W * 0.15 : H * 0.15) / stepped, widest / (range.getBoundingClientRect().width / scale), tallest / (fitted.height / scale)));
    K.design.forSurface(grown).apply(line, 'display', {step: Number(line.dataset.designStep)});
    set(line, {maxWidth: px(widest * 1.04)});
  }
  const box = line.getBoundingClientRect(), style = getComputedStyle(line), em = parseFloat(style.fontSize) || 48;
  const tw = box.width / scale, th = box.height / scale;
  for (const one of words) {
    const probe = el('span', '', one.node);
    set(probe, {display: 'inline-block', width: '0', height: '0', verticalAlign: 'baseline'});
    const r = one.node.getBoundingClientRect(), base = probe.getBoundingClientRect();
    Object.assign(one, {x: (r.left - box.left) / scale, y: (base.bottom - box.top) / scale, wide: r.width / scale});
    probe.remove();
  }
  set(line, {left: px(-tw / 2), top: px(-th / 2), width: px(tw + 1), maxWidth: 'none'});

  // The camera looks a little down at the bin; the bin takes its share of the frame.
  const tan = Math.tan(THREE.MathUtils.degToRad(FOV / 2)), binPx = Math.min(H * (tall ? 0.24 : 0.36), W * 0.34 / (2 * BRIM[0]));
  const depth = H / binPx / (2 * tan), up = THREE.MathUtils.degToRad(ELEVATION), camera = new THREE.PerspectiveCamera(FOV, W / H, 0.05, depth * 4);
  // The line and the bin under it stand in the middle of the frame together.
  const gap = binPx * 0.3, block = th + gap + binPx, lineY = -block / 2 + th / 2, binY = block / 2 - binPx / 2;
  const look0 = new THREE.Vector3(0, 0.5 + binY / binPx * Math.cos(up), 0);
  camera.position.set(0, look0.y + depth * Math.sin(up), depth * Math.cos(up));
  camera.lookAt(look0);
  camera.updateMatrixWorld(true);
  // The point over the bin's middle that is seen `y` px down from the frame's middle, and how much of the world a pixel is there.
  const forward = new THREE.Vector3(), upward = new THREE.Vector3();
  camera.getWorldDirection(forward); upward.setFromMatrixColumn(camera.matrixWorld, 1);
  const over = y => {
    const d = forward.clone().addScaledVector(upward, -y / (H / 2) * tan), k = -camera.position.z / d.z;
    return {y: camera.position.y + d.y * k, px: 2 * tan * k / H};
  };
  const hold = over(lineY);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(/^#[0-9a-f]{6}$/i.test(bg) ? bg : '#000000');
  const engine = renderer3d(W, H);
  scene.environment = engine.env;
  // From above, into the bin; then from the front, for the paper and the wall.
  const above = new THREE.SpotLight(0xffffff, 0, 0, 0.5, 0.9, 0);
  above.position.set(0.25, 4.2, 0.9); above.target.position.set(0, 0.6, 0);
  const key = new THREE.DirectionalLight(0xffffff, 0);
  key.position.set(-1.8, 3.4, 3.2); key.target.position.set(0, 0.7, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0012; key.shadow.normalBias = 0.012; key.shadow.radius = 5;
  Object.assign(key.shadow.camera, {left: -1.1, right: 1.1, top: 1.6, bottom: -1.1, near: 0.5, far: 9});
  const side = new THREE.DirectionalLight(0xf2f5ff, 0);
  side.position.set(3, 1.2, 1.4);
  scene.add(above, above.target, key, key.target, side);

  const bin = new THREE.Group(), parts = binParts();
  const inner = new THREE.Mesh(parts.inner, new THREE.MeshStandardMaterial({color: look.inside, roughness: 0.7, side: THREE.FrontSide}));
  const outer = new THREE.Mesh(parts.outer, new THREE.MeshPhysicalMaterial({color: look.wall, roughness: look.rough, transmission: look.transmission, thickness: 0.06, ior: 1.3, clearcoat: 0.25, clearcoatRoughness: 0.35, attenuationColor: new THREE.Color(look.wall), attenuationDistance: 1.4, specularIntensity: 0.7}));
  const brim = new THREE.Mesh(parts.brim, new THREE.MeshPhysicalMaterial({color: look.brim, roughness: 0.28, clearcoat: 0.5, clearcoatRoughness: 0.25}));
  inner.receiveShadow = true;
  bin.add(inner, outer, brim);
  scene.add(bin);

  // The line's own sheet: flat it is the line as it stands, in the same place and size.
  const margin = em * 0.34, sheetW = tw + 2 * margin, sheetH = Math.max(th + margin * 0.5, sheetW / 1.75), r0 = 0.17;
  const sim = crumpleSheet({width: 1, height: sheetH / sheetW, radius: 0.15, seed, across: 46});
  const reach = reachOf(sim.frames.at(-1)), flat = sheetW * hold.px, ball = r0 / reach;
  const density = Math.min(2, 2048 / sheetW);
  const written = (paper, ink) => {
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(sheetW * density); canvas.height = Math.ceil(sheetH * density);
    const g = canvas.getContext('2d');
    if (paper) { g.fillStyle = paper; g.fillRect(0, 0, canvas.width, canvas.height); }
    g.setTransform(density, 0, 0, density, margin * density, (sheetH - th) / 2 * density);
    g.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    if ('letterSpacing' in g) g.letterSpacing = style.letterSpacing === 'normal' ? '0px' : style.letterSpacing;
    g.fillStyle = ink; g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.direction = style.direction;
    for (const {word, x, y} of words) g.fillText(word, x, y);
    return textureOf(canvas);
  };
  const geometry = sheetGeometry(sim), ours = new THREE.Group();
  const letters = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({map: written(null, fg), transparent: true, toneMapped: false, side: THREE.DoubleSide, depthWrite: false}));
  const paper = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({map: written('#f1f1ee', '#141416'), roughness: 0.92, side: THREE.DoubleSide, vertexColors: true, transparent: true}));
  paper.castShadow = paper.receiveShadow = true; letters.renderOrder = 3;
  letters.frustumCulled = paper.frustumCulled = false;
  ours.add(paper, letters);
  scene.add(ours);

  // The others: they come from over the frame, one after another.
  const count = s.heap ?? 8, high = over(-H / 2).y + 0.3, pictures = (s.images ?? []).map(path => K.images[path]).filter(Boolean);
  const spread = i => ((i * 0.618034) % 1) * 2 - 1;
  const balls = [{r: r0, x: 0, y: hold.y, z: 0, from: 0}, ...Array.from({length: count}, (_, i) => ({
    r: 0.145 + 0.05 * random(), x: spread(i + 1) * 0.26, y: high + 0.1 * random(), z: spread(i * 3 + 2) * 0.08,
    vy: -(high - 0.6) / 0.3, from: t.fall + t.pour * (0.06 + 0.94 * i / Math.max(1, count - 1 || 1)), turn: [random() * 6, random() * 6, random() * 6]}))];
  const inside = binInside({foot: FOOT.map(v => v - WALL), brim: BRIM.map(v => v - WALL), height: 1});
  const drop = hold.y - (0.03 + r0 * 0.99), gravity = 2 * drop / t.fall ** 2;
  const physics = fillBin({balls, inside, floor: 0.03, gravity, seconds: Math.max(0.4, len - t.release + 0.05), seed});
  const others = balls.slice(1).map((one, i) => {
    const made = ballOf(1 + i % 3), last = Float32Array.from(made.frames.at(-1)), own = sheetGeometry(made), far = reachOf(last);
    shape(own, last, far, 1);
    const picture = pictures.length ? pictures[i % pictures.length] : null;
    const material = new THREE.MeshStandardMaterial({roughness: 0.9, side: THREE.DoubleSide, vertexColors: true, map: picture ? null : textureOf(sheetOf(KINDS[(i + seed) % KINDS.length], seed + i))});
    if (picture) {
      const image = new Image();
      if (/^https?:/.test(picture.src)) image.crossOrigin = 'anonymous';
      image.src = picture.src;
      K.defer(image.decode().then(() => { const c = document.createElement('canvas'); c.width = c.height = 256; const k = 256 / Math.min(picture.w, picture.h); c.getContext('2d').drawImage(image, (256 - picture.w * k) / 2, (256 - picture.h * k) / 2, picture.w * k, picture.h * k); material.map = textureOf(c); material.needsUpdate = true; }));
    }
    const mesh = new THREE.Mesh(own, material);
    mesh.scale.setScalar(one.r * 1.02 / far);
    mesh.castShadow = mesh.receiveShadow = true;
    bin.add(mesh);
    return mesh;
  });

  const paint = output3d(K, stage), canvas = stage.lastElementChild;
  stage.insertBefore(canvas, holder);
  const turned = new THREE.Vector3(), q = new THREE.Quaternion();
  const place = (mesh, i, at) => {
    const f = Math.min(physics.frames.length - 1.001, Math.max(0, at * physics.fps)), k = Math.floor(f), u = f - k, a = physics.frames[k], b = physics.frames[k + 1] ?? a, c = physics.turns[k], d = physics.turns[k + 1] ?? c;
    mesh.position.set(...[0, 1, 2].map(n => a[i * 3 + n] + (b[i * 3 + n] - a[i * 3 + n]) * u));
    turned.set(...[0, 1, 2].map(n => c[i * 3 + n] + (d[i * 3 + n] - c[i * 3 + n]) * u));
    const angle = turned.length();
    q.setFromAxisAngle(angle ? turned.divideScalar(angle) : turned.set(0, 1, 0), angle);
    return q;
  };
  const now = new Float32Array(sim.frames[0].length);
  let shown = -1;
  return l => {
    // The line comes up from the middle as the bin comes out of the dark under it.
    const come = inOut(span(l, 0, t.stands));
    const crush = span(l, t.crumple, t.release), gone = l >= t.crumple;
    set(holder, {translate: `0 ${px(lineY * come)}`});
    set(line, {visibility: gone ? 'hidden' : 'visible'});
    const lit = soft(span(l, t.stands * 0.5, t.stands * 1.25)), full = inOut(span(l, t.crumple - 0.1, t.land));
    above.intensity = 1.7 * lit + 0.4 * full;
    key.intensity = 1.5 * full; side.intensity = 0.15 * lit + 0.3 * full;
    scene.environmentIntensity = 0.13 * lit + 0.2 * full;
    // It is pressed evenly by a hand that closes; a hold, and it falls.
    ours.visible = gone;
    if (gone) {
      const f = soft(crush) * (sim.frames.length - 1), k = Math.min(sim.frames.length - 2, Math.floor(f)), u = f - k;
      if (f !== shown) {
        const a = sim.frames[k], b = sim.frames[k + 1], target = now;
        for (let i = 0; i < target.length; i++) target[i] = a[i] + (b[i] - a[i]) * u;
        shape(geometry, target, reach, soft(span(crush, 0.35, 0.9)));
        shown = f;
      }
      const page = crush < 0.24 ? 0 : 1;
      paper.material.opacity = page; paper.material.transparent = page < 1; paper.visible = page > 0; paper.material.depthWrite = page > 0.5;
      letters.material.opacity = 1 - page; letters.visible = page < 1;
      ours.scale.setScalar(flat + (ball - flat) * soft(span(crush, 0, 0.66)));
      const turn = place(ours, 0, l - t.release);
      ours.quaternion.copy(camera.quaternion).premultiply(turn);
    }
    others.forEach((mesh, i) => { mesh.visible = l - t.release >= balls[i + 1].from; mesh.quaternion.copy(place(mesh, i + 1, l - t.release)); });
    // What falls in is felt: a light bin gives way and stands again.
    let sway = 0, give = 0;
    for (const {ball: i, at} of physics.hits) {
      const since = l - t.release - at;
      if (since < 0 || since > 1.2) continue;
      const much = (i ? 0.45 : 1) * Math.exp(-7 * since);
      sway += (i % 2 ? -1 : 1) * 0.011 * much * Math.sin(34 * since); give += 0.012 * much * Math.sin(40 * since);
    }
    bin.rotation.z = sway; bin.position.y = -0.05 * (1 - come) - give;
    // What has landed goes with it.
    if (l >= t.land) { ours.position.y -= give; ours.position.applyAxisAngle(turned.set(0, 0, 1), sway); }
    bin.visible = lit > 0.002;
    const {r} = engine, shadows = r.shadowMap.enabled, type = r.shadowMap.type;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    paint(scene, camera);
    r.shadowMap.enabled = shadows; r.shadowMap.type = type;
  };
}
