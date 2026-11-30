// A real phone from a model file. It lies on its side on a dark table under a
// camera that looks straight down; a hand comes in, takes it, turns it upright
// on a beat and holds it, and both go down out of the frame (`exit`), or the
// picture goes into the screen. The hand is a take kept as frames on a sheet,
// laid over the picture in the plane of the screen; the phone lies in every
// frame as it lay in the take (metadata `take`). With nobody seen it turns
// round from its back instead and faces the viewer on the same beat; two more
// may come out from behind it. Its screen shows the film's pictures, a video, a
// drawing of the film's own, or a home screen from which an app opens
// (phone-menu.mjs). The model and the hand are loaded from
// our public address (metadata `public`, SOURCE.json). Every frame is a pure
// function of the scene's clock (metadata `times`).
import * as THREE from '../../vendor/three/three.module.min.js';
import {GLTFLoader} from '../../vendor/three/GLTFLoader.js';
import metadata from '../metadata.mjs';
import {POINTS, drawOver, heroOf, menuOf, phoneMenu} from '../phone-menu.mjs';
import {coverOf, goInto, groundUnder, screenFace, screenPlane, wallpaper} from './device-screen.mjs';
import {renderer3d, output3d, lights3d, imageTexture} from './three.mjs';

// The phone's long side in the scene's units, and its screen's width by its height.
const LONG = 2.06, SCREEN_ASPECT = .0668 / .145;
const FOV = 30;
// How much of the frame's height and width the phones take, alone and under a caption.
const FILL = {tall: .78, captioned: .6, wide: .58, many: .8};
// The same in the hand: how much of the frame's height it takes held, alone and under a caption, and of its width lying.
const HELD = {tall: .7, captioned: .56, wide: .94};
// In a wide frame the caption stands on the left and the phone right of the middle: where, as shares of the frame's width.
const BESIDE = {text: .085, wide: .32, phone: .17};
// The hand's brightness in the scene's half darkness.
const HAND = .88;
// How far apart phones stand, how far the side ones are turned and stand back.
const APART = .98, ASIDE = .42, BACK = .34;
// Where it begins: turned with its back to the viewer, tilted, the camera near its lenses.
const FROM = {turn: Math.PI * 1.14, tilt: .24, roll: .2, near: .5, x: -.12, y: .46};
// What it is made of: the shell's and the back glass's colour.
const FINISHES = {silver: ['#d6d7da', '#b9babd'], graphite: ['#6c6d73', '#4a4b50'], orange: ['#c8622e', '#c86a38'], blue: ['#2c3a58', '#33425f']};

const inOut = x => (x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const soft = x => x * x * (3 - 2 * x);
const span = (t, at, d) => Math.min(1, Math.max(0, (t - at) / Math.max(1e-6, d)));

const models = new Map();
const modelAt = url => {
  if (!models.has(url)) models.set(url, new GLTFLoader().loadAsync(url).then(gltf => gltf.scene, error => {
    models.delete(url);
    throw new Error(`phone3d: unable to load the model ${url}: ${error?.message ?? error}`);
  }));
  return models.get(url);
};

// The model's materials as the light of a scene shows them: the file's own were made for another renderer.
function dressed(model, finish) {
  const [shell, back] = FINISHES[finish], made = new Map();
  const paint = {
    Anodized_aluminum: {color: shell, metalness: .88, roughness: .34}, Frosted_glass: {color: back, metalness: .12, roughness: .42}, Glass_tint: {color: back, metalness: .12, roughness: .42},
    Plastic_antena: {color: new THREE.Color(shell).lerp(new THREE.Color('#8b8c90'), .45), metalness: .1, roughness: .55},
    Display_Frame: {color: '#040405', metalness: 0, roughness: .16}, Camera_sapphire_miror: {color: '#0a0b12', metalness: .2, roughness: .04, transparent: true, opacity: .35},
    Camera_Lens: {color: '#05060c', metalness: .3, roughness: .05, transparent: true, opacity: .85},
  };
  model.traverse(node => {
    const name = node.material?.name;
    if (!node.isMesh || !paint[name]) return;
    if (!made.has(name)) made.set(name, new THREE.MeshPhysicalMaterial({...paint[name], ...(/glass|tint/i.test(name) ? {clearcoat: .35, clearcoatRoughness: .3} : {}), side: THREE.DoubleSide}));
    made.get(name).name = name;
    node.material = made.get(name);
  });
}

// The island over the picture: one black shape, whatever the light, over the file's own with its openings.
function island(box) {
  const size = box.getSize(new THREE.Vector3()), at = box.getCenter(new THREE.Vector3()), r = size.y / 2, half = size.x / 2 - r;
  const shape = new THREE.Shape();
  shape.absarc(half, 0, r, -Math.PI / 2, Math.PI / 2); shape.absarc(-half, 0, r, Math.PI / 2, Math.PI * 1.5);
  const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape, 24), new THREE.MeshBasicMaterial({color: 0x000000, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6}));
  mesh.position.set(at.x, at.y, box.min.z - size.y * .004);
  return mesh;
}

// The phone's shadow on the table: its footprint, blurred.
function shadow(w, h) {
  const canvas = document.createElement('canvas'), side = LONG * 1.7, k = 512 / side;
  canvas.width = 512; canvas.height = 512;
  const g = canvas.getContext('2d');
  g.filter = 'blur(14px)'; g.fillStyle = '#000';
  g.beginPath(); g.roundRect(256 - w * k / 2, 256 - h * k / 2, w * k, h * k, 30); g.fill();
  return new THREE.Mesh(new THREE.PlaneGeometry(side, side),
    new THREE.MeshBasicMaterial({map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false}));
}

// A scene of the `three` family: scenes/three.mjs lists it among its own.
export function phone3d({p, cam, fg, accent, palette, bg, K}) {
  const definition = metadata.phone3d, s = p.scene, errors = definition.validate(s);
  if (errors.length) throw new Error(`phone3d: ${errors.join('; ')}`);
  const {W, H} = K, len = p.ldur ?? p.dur, t = definition.times(s, len, p.beatLen), exit = definition.exitFor(s), into = exit === 'into', take = definition.handFor(s);
  const beside = Boolean(take && s.caption && W / H > 1.2);
  const pictures = (s.images ?? []).map(path => K.images[path]).filter(Boolean), n = definition.count(s);
  const scene = new THREE.Scene();
  lights3d(scene, palette, renderer3d(W, H).env);
  scene.environmentIntensity = .78;
  // The look's coloured lights would lie on the metal as blots: the phone is lit white.
  scene.traverse(node => { if (node.isPointLight || node.isSpotLight) node.intensity = 0; else if (node.isDirectionalLight) node.intensity *= .62; });
  // From behind on both sides: the shell's edges stand out on a dark ground.
  for (const [x, y, z, much] of [[-3, 2.2, -1.6, 1.3], [3.2, .8, -1.2, 1.1], [0, 4, -.6, .8]]) {
    const rim = new THREE.DirectionalLight(0xffffff, much);
    rim.position.set(x, y, z);
    scene.add(rim);
  }
  const camera = new THREE.PerspectiveCamera(FOV, W / H, .02, 200), tan = Math.tan(THREE.MathUtils.degToRad(FOV / 2)), ratio = W / H;

  const colours = [...new Set([accent, ...Object.values(palette ?? {}).filter(value => typeof value === 'string')])].filter(colour => colour !== bg);
  const [sw, sh] = [662, 1436], menu = definition.menuFor(s), single = s.image && !menu ? K.images[s.image] : null;
  const flat = map => { if (map) map.flipY = false; return map; };
  const screens = Array.from({length: n}, (_, i) => {
    // The first stands in the middle.
    const picture = pictures.length ? pictures[i % pictures.length] : single;
    const map = flat(picture ? imageTexture(K, picture, SCREEN_ASPECT) : i === 0 && (s.video || s.draw || menu) ? null : wallpaper(colours.length ? colours : [fg], bg === 'sky' ? '#0b0d14' : bg, sw, sh));
    return new THREE.MeshBasicMaterial({map, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide});
  });
  const lit = screens[0];
  const shown = element => {
    lit.map = flat(new THREE.CanvasTexture(element));
    lit.map.colorSpace = THREE.SRGBColorSpace; lit.map.anisotropy = 8; lit.needsUpdate = true;
  };
  // A video that fills the frame in the end is taken as large as the frame.
  const grown = into ? Math.max(1, coverOf(W, H, SCREEN_ASPECT).width / sw) : 1;
  // What a home screen's app shows, or the screen itself.
  let drawn = null, home = null, content = null;
  const given = element => { if (menu) content = element; else shown(element); };
  if (s.video) K.defer(K.videoSource(0, Math.round(sw * grown), Math.round(sh * grown)).then(video => given(video.element)));
  if (s.draw) K.defer(K.drawnScreen({path: s.draw, width: sw, height: sh, len, seen: menu ? t.tap : t.land}).then(screen => { drawn = screen; given(screen.element); }));
  let face = null, leaf = null;
  if (menu) K.defer(phoneMenu({doc: cam.ownerDocument, aspect: SCREEN_ASPECT, ...menuOf(s), image: s.image ? K.images[s.image] : null, tile: s.tile, colours, font: K.fontFamily}).then(made => {
    home = made;
    face = cam.ownerDocument.createElement('canvas');
    face.width = sw * 2; face.height = sh * 2;
    shown(face);
  }));

  // carried: the phone and the hand, moved as one.
  const carried = new THREE.Group();
  scene.add(carried);
  const phones = screens.map((_, i) => {
    const group = new THREE.Group(), side = i === 0 ? 0 : i === 1 ? -1 : 1;
    carried.add(group);
    return {group, side};
  });
  let size = null, pane = null, glasses = [], under = null, hand = null, unit = 1;
  // A sheet of the hand's frames: the frame that is shown, in the plane of the screen, where the take has it.
  const gloves = take ? [take, ...(menu ? [{...take.tap, screen: take.screen}] : [])].map(sheet => {
    const glove = {sheet, mesh: null, seen: 0};
    K.defer(new THREE.TextureLoader().loadAsync(`${definition.public}/${sheet.file}`).then(texture => {
      const [w, h] = sheet.cell;
      texture.colorSpace = THREE.SRGBColorSpace;
      // Half a pixel in from the frame's edges, so its neighbour on the sheet is never seen.
      texture.repeat.set((1 - 1 / w) / sheet.cols, (1 - 1 / h) / sheet.rows);
      texture.generateMipmaps = false; texture.minFilter = THREE.LinearFilter;
      glove.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({map: texture, transparent: true, toneMapped: false, depthTest: false, depthWrite: false, color: new THREE.Color().setScalar(HAND)}));
      glove.mesh.renderOrder = 999; glove.mesh.frustumCulled = false;
      carried.add(glove.mesh);
    }));
    return glove;
  }) : [];
  const gloveAt = ({sheet, mesh}, frame, visible) => {
    if (!mesh) return;
    mesh.visible = visible;
    if (!visible) return;
    const [w, h] = sheet.cell, [x, y] = sheet.at[frame] ?? sheet.at[0], [cx, cy] = sheet.screen;
    mesh.scale.setScalar(unit);
    mesh.position.set((x + w / 2 - cx) * unit, -(y + h / 2 - cy) * unit, size.d / 2);
    mesh.material.map.offset.set((frame % sheet.cols + .5 / w) / sheet.cols, 1 - (Math.floor(frame / sheet.cols) + 1 - .5 / h) / sheet.rows);
    hand = {sheet, mesh, frame};
  };
  K.defer(modelAt(`${definition.public}/${definition.model}`).then(source => {
    phones.forEach(({group}, i) => {
      const model = source.clone(true);
      dressed(model, s.finish ?? 'silver');
      model.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(model), full = box.getSize(new THREE.Vector3()), centre = box.getCenter(new THREE.Vector3()), scale = LONG / full.y;
      let face = null, cover = null, hole = null;
      model.traverse(node => { if (node.material?.name === 'OLED') face = node; else if (node.material?.name === 'Glass') cover = node; else if (node.material?.name === 'OLED_off') hole = node; });
      if (!face || !cover) throw new Error('phone3d: the model has no screen');
      screenFace(face, false).material = screens[i];
      if (hole) model.add(island(new THREE.Box3().setFromObject(hole)));
      // The glass over the picture: nothing of its own, only what it reflects.
      const glass = cover;
      glass.material = new THREE.MeshStandardMaterial({color: 0x000000, roughness: .1, metalness: 0, envMapIntensity: .55, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.FrontSide});
      glass.renderOrder = 3;
      glasses.push(glass.material);
      model.position.copy(centre).negate();
      const stand = new THREE.Group();
      stand.rotation.y = Math.PI; stand.scale.setScalar(scale);
      stand.add(model); group.add(stand);
      if (i !== 0) return;
      pane = screenPlane(face); size = {w: full.x * scale, h: full.y * scale, d: full.z * scale};
      // One pixel of the take in the scene's units: its screen is as wide as the model's.
      if (take) {
        unit = new THREE.Box3().setFromObject(face).getSize(new THREE.Vector3()).x * scale / take.screen[2];
        under = shadow(size.w, size.h);
        scene.add(under);
      }
    });
  }));

  const stage = K.el('div', '', cam);
  K.set(stage, {position: 'absolute', inset: '0'});
  stage.dataset.phone3d = menu ? 'menu' : s.draw ? 'draw' : s.video ? 'video' : pictures.length || single ? 'image' : 'wallpaper';
  if (take) stage.dataset.phone3dHand = take.file;
  // A dot screen is printed on the film's own ground.
  if (!s.halftone) groundUnder(K, stage);
  const paint = output3d(K, stage, s.halftone ? accent : null);
  if (menu) {
    leaf = K.el('canvas', '', stage);
    leaf.width = Math.round(W * (K.previewScale ?? 1)); leaf.height = Math.round(H * (K.previewScale ?? 1));
    K.set(leaf, {position: 'absolute', left: '0', top: '0', width: K.px(W), height: K.px(H), visibility: 'hidden'});
  }
  let glyphs = [];
  if (s.caption) {
    const line = K.el('div', 'display', stage);
    K.set(line, beside
      ? {position: 'absolute', left: K.px(W * BESIDE.text), top: '50%', width: K.px(W * BESIDE.wide), transform: 'translateY(-50%)', textAlign: 'start', color: '#fff'}
      : {position: 'absolute', left: '0', right: '0', top: K.px(H * (take ? .09 : .06)), textAlign: 'center', color: s.halftone ? fg : '#fff', margin: '0 auto'});
    glyphs = K.glyphText(line, s.caption).glyphs;
    K.design.fitSize(line, beside ? W * BESIDE.wide : W * .86, K.design.type('sceneTitle').lineHeight * 3, 'sceneTitle');
  }
  const look = new THREE.Vector3();
  // Through the middle app's icon: how much nearer than the whole screen the picture ends, the icon larger than the frame.
  const through = menu && into && !s.video && !s.draw;
  const tallest = POINTS / SCREEN_ASPECT, cover = coverOf(W, H, SCREEN_ASPECT).width;
  const nearer = through ? Math.hypot(W, H) * 1.7 / (heroOf(tallest).side / POINTS * cover) : 1;
  // What its screen shows at this moment, the camera in its place.
  const corners = new THREE.Vector3();
  const shows = l => {
    if (lit.map?.isCanvasTexture && (s.video || menu)) lit.map.needsUpdate = true;
    if (drawn?.at(l) && lit.map) lit.map.needsUpdate = true;
    const x = into ? span(l, t.go, t.full - t.go) : 0, state = home ? {
      // Nobody's thumb: a spot of light.
      touch: take ? 0 : soft(span(l, t.tap - .26, .16)) * (1 - soft(span(l, t.tap, .2))), press: soft(span(l, t.tap - .12, .12)) * (1 - soft(span(l, t.tap + .04, .2))),
      opened: span(l, t.tap, t.opened - t.tap), dive: through ? x : 0, content,
    } : null;
    if (home) {
      const g = face.getContext('2d', {alpha: false});
      g.setTransform(2 * sw / POINTS, 0, 0, 2 * sh / tallest, 0, 0);
      home(g, {...state, dive: 0});
    }
    if (into) {
      const gone = goInto(camera, pane, {W, H, x, nearer});
      // Near the screen there is nothing left for the glass to reflect: the picture is the film's own.
      glasses[0].opacity = through ? 1 - soft(span(l, t.go - .3, .3)) : 1 - soft(gone);
    }
    paint(scene, camera);
    if (!through) return;
    // The icon is gone into sharp: the screen is drawn in the frame itself, where the phone's screen stands in it.
    leaf.style.visibility = x > 0 ? 'visible' : 'hidden';
    if (x <= 0 || !home) return;
    camera.updateMatrixWorld(); pane.mesh.updateWorldMatrix(true, false);
    const at = local => { corners.copy(local).applyMatrix4(pane.mesh.matrixWorld).project(camera); return [(corners.x + 1) / 2 * W, (1 - corners.y) / 2 * H]; };
    const corner = at(pane.corner), right = at(pane.corner.clone().add(pane.right)), down = at(pane.corner.clone().add(pane.down)), g = leaf.getContext('2d'), k = leaf.width / W;
    g.setTransform(k, 0, 0, k, 0, 0);
    g.clearRect(0, 0, W, H);
    drawOver(g, home, SCREEN_ASPECT, {corner, right: [right[0] - corner[0], right[1] - corner[1]], down: [down[0] - corner[0], down[1] - corner[1]]}, state);
    // The hand stays over it.
    if (!hand?.mesh.visible) return;
    const {sheet, mesh, frame} = hand, [w, h] = sheet.cell;
    const put = ([px, py]) => { corners.set(px, py, 0).applyMatrix4(mesh.matrixWorld).project(camera); return [(corners.x + 1) / 2 * W, (1 - corners.y) / 2 * H]; };
    mesh.updateWorldMatrix(true, false);
    const a = put([-w / 2, h / 2]), b = put([w / 2, h / 2]), c = put([-w / 2, -h / 2]);
    g.save();
    g.transform((b[0] - a[0]) / w, (b[1] - a[1]) / w, (c[0] - a[0]) / h, (c[1] - a[1]) / h, a[0], a[1]);
    // As dark as it is under the scene's light (HAND is a linear share).
    g.filter = `brightness(${(HAND ** (1 / 2.2)).toFixed(4)})`;
    g.drawImage(mesh.material.map.image, frame % sheet.cols * w + .5, Math.floor(frame / sheet.cols) * h + .5, w - 1, h - 1, 0, 0, w, h);
    g.restore();
  };
  // It never stands quite still once it faces the viewer, and stands still before the picture goes into it.
  const aliveAt = l => soft(span(l, t.land - .1, .9)) * (into ? 1 - soft(span(l, t.go - .5, .5)) : 1);
  // Going down out of the frame, from 0 to 1.
  const awayAt = l => inOut(span(l, t.leave, t.gone - t.leave));

  // Nobody is seen: the phone turns round from its back, the others come out from behind it.
  const alone = l => {
    const come = inOut(span(l, 0, t.land)), opened = inOut(span(l, t.spread, t.spreadFor));
    // Where the camera stands when the phone faces it: by the frame's height, or by the row's width.
    const row = size.w + 2 * APART * (n > 1 ? 1 : 0) * .92;
    const near = Math.max(size.h / (2 * tan * (s.caption ? FILL.captioned : FILL.tall)), (n > 1 ? row / FILL.many : size.w / FILL.wide) / (2 * tan * ratio));
    const low = s.caption ? -near * tan * (ratio > 1 ? .1 : .04) : 0, alive = aliveAt(l), away = awayAt(l) * (near * tan + size.h * .6);
    phones.forEach(({group, side}, i) => {
      const out = side === 0 ? 1 : opened;
      group.visible = side === 0 || opened > .001;
      group.position.set(side * APART * out, low - away + .03 * alive * Math.sin(l * 1.3 + side * 2), -Math.abs(side) * (BACK + .5 * (1 - out)));
      group.rotation.set(FROM.tilt * (1 - come) + .03 * alive * Math.sin(l * .9 + side), FROM.turn * (1 - come) + -side * ASIDE * out + .13 * alive * Math.sin((l - t.land) * 1.05 + side * .8), FROM.roll * (1 - come) + .012 * alive * Math.sin(l * .7 + i));
    });
    const distance = near * (FROM.near + (1 - FROM.near) * come) * (1 - .035 * soft(span(l, t.land, Math.max(.6, len - t.land))));
    look.set(FROM.x * (1 - come), FROM.y * (1 - come), 0);
    camera.position.set(look.x, look.y, distance);
    camera.up.set(0, 1, 0);
    camera.lookAt(look);
  };

  // In the hand: frame by frame as the take has it, until it is upright; then the take's last frames and a slow sway.
  const inHand = l => {
    const frame = Math.min(take.frames - 1, l < t.land ? Math.max(0, (l - t.start) / (t.land - t.start)) * take.settled : take.settled + (l - t.land) * 30);
    // Then the thumb taps: that take begins and ends on the hand as the first one leaves it.
    const tapping = gloves[1]?.sheet, lead = tapping ? Math.min(tapping.touch / 30, t.tap - t.land) : 0;
    const tapFrame = !tapping ? 0 : l < t.tap ? (1 - (t.tap - l) / Math.max(.01, lead)) * tapping.touch : tapping.touch + (l - t.tap) * 30, taps = tapFrame > 0 && tapFrame < (tapping?.frames ?? 0) - 1;
    // The phone lies in the hand as that take has it, between two frames too.
    const lies = (sheet, at) => { const i = Math.floor(at), next = sheet.moves[Math.min(sheet.frames - 1, i + 1)]; return sheet.moves[i].map((v, n) => v + (next[n] - v) * (at - i)); };
    const [dx, dy, turn, larger] = taps ? lies(tapping, tapFrame) : lies(take, frame), {group} = phones[0];
    group.position.set(dx * unit, -dy * unit, 0);
    group.rotation.z = -turn;
    group.scale.setScalar(larger);
    const [cx, cy] = take.screen, [pw, ph] = take.plate, seen = Math.round(frame);
    gloveAt(gloves[0], seen, l >= t.start && !taps);
    if (tapping) gloveAt(gloves[1], Math.round(Math.max(0, taps ? tapFrame : 0)), taps);
    // Held, it is as tall as the frame lets it be; lying, it is never wider than a narrow frame, and grows as it turns.
    const up = inOut(span(l, t.start + (t.land - t.start) * .45, (t.land - t.start) * .5));
    const lying = take.moves[0][3] * Math.abs(Math.sin(take.moves[0][2])) * size.h + size.w * .25;
    const tall = size.h / (2 * tan * (s.caption && !beside ? HELD.captioned : HELD.tall)), least = Math.max(tall, lying / (2 * tan * ratio * HELD.wide));
    const near = least + (Math.max(tall, size.w * 1.4 / (2 * tan * ratio * HELD.wide)) - least) * up;
    const alive = aliveAt(l), away = awayAt(l), halfH = near * tan, halfW = halfH * ratio;
    // The arm always runs out of the frame: the take's right and lower edges are never inside it.
    const x = Math.max(beside ? BESIDE.phone * 2 * halfW : 0, halfW - (pw - cx) * unit) + (ratio < 1.2 ? -take.moves[0][0] * unit * (1 - up) : 0);
    const y = Math.min(s.caption && !beside ? -halfH * (ratio > 1 ? .12 : .06) : 0, (ph - cy - 16) * unit - halfH);
    carried.position.set(x + .012 * alive * Math.sin(l * 1.1), y + .012 * alive * Math.sin(l * 1.5) - away * (halfH + size.h * .55), 0);
    carried.rotation.z = .006 * alive * Math.sin(l * .8) - .06 * away;
    // The shadow goes off from under the phone as it rises and grows softer.
    under.position.set(carried.position.x + group.position.x + .02 + .12 * up, carried.position.y + group.position.y - .04 - .2 * up, -size.d / 2 - .01);
    under.rotation.z = carried.rotation.z + group.rotation.z;
    under.scale.setScalar(larger * (1.02 + .14 * up));
    under.material.opacity = .85 - .45 * up;
    // The camera looks straight down and comes a little nearer while the phone is held.
    camera.position.set(0, 0, size.d / 2 + near * (1.012 - .024 * soft(span(l, t.land, Math.max(.6, len - t.land)))));
    camera.lookAt(0, 0, 0);
  };
  return l => {
    if (glyphs.length) K.riseGlyphs(glyphs, l, {at: .02, stagger: .022, rot: -6});
    if (!size) return;
    if (take) inHand(l); else alone(l);
    shows(l);
  };
}
