// Page Turn: a page that turns as a sheet of soft paper does. The free edge
// and the corner a hand would take lead, the paper by the spine follows, the
// sheet bends and never stretches, and it lands with its edge first.
//
// Everything on the screen is a pure function of the scene's time: `plan`
// checks the options, `stateAt` says which turn is on and how far it is,
// `sheetAt` where every point of the sheet stands. `mountTurn` (the browser)
// only paints that with WebGL. Node runs the same functions in build.mjs and
// in the tests.
//
// A sheet lying flat is drawn in the very colours of its picture, so a page
// of the film can hand over to the sheet, and the sheet back to a page, with
// nothing seen to change.

const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));
const round = value => Math.round(value * 1000) / 1000;
// Ken Perlin's smoother step: no speed and no acceleration at either end.
export const smooth = x => x * x * x * (x * (x * 6 - 15) + 10);
// A turn's own clock: it gathers speed and loses it.
export const ease = x => .5 - .5 * Math.cos(Math.PI * clamp(x));

export const LIMITS = {turns: 200, seconds: [.4, 12], softness: [0, 1]};
export const DEFAULTS = {seconds: 2.5, softness: .7, thickness: .0025, shadow: .6, gloss: .1, through: .4, paper: '#efe6d6', material: 'soft', relief: .5};
// What the paper is made of: its relief shows on the back, and on the front as the sheet bends.
export const MATERIALS = ['soft', 'linen', 'laid', 'smooth'];
// The frame a page of 9:16 turns in: the softness asked for is that frame's.
const TALL = 9 / 16;

// Options checked and filled in. Returns {errors} or {spec}: every length in
// pixels of the frame, every time in seconds of the scene. Pictures (a turn's
// `front`, `back`, `under`) are not looked at here: the page's side loads them.
export function plan(options) {
  const errors = [];
  const bad = message => { errors.push(message); };
  if (!options || typeof options !== 'object' || Array.isArray(options)) return {errors: ['the options must be an object']};
  const number = (value, fallback, low, high, name) => {
    if (value === undefined) return fallback;
    if (typeof value !== 'number' || !Number.isFinite(value) || value < low || value > high) {
      bad(`"${name}" must be a number from ${low} to ${high}`);
      return fallback;
    }
    return value;
  };
  const known = (object, keys, where) => {
    for (const key of Object.keys(object)) if (!keys.includes(key)) bad(`${where} has no field "${key}" (it has: ${keys.join(', ')})`);
  };
  known(options, ['width', 'height', 'duration', 'page', 'turns', 'seconds', 'softness', 'spine', 'corner', 'paper',
    'thickness', 'shadow', 'gloss', 'through', 'under', 'material', 'relief'], 'the options');

  const width = number(options.width, 0, 16, 16384, 'width'), height = number(options.height, 0, 16, 16384, 'height');
  if (options.width === undefined || options.height === undefined) bad('"width" and "height" are the frame in pixels');
  const page = {x: 0, y: 0, w: width, h: height};
  if (options.page !== undefined) {
    const given = options.page;
    if (!given || typeof given !== 'object') bad('"page" is {x, y, w, h} in pixels of the frame');
    else {
      known(given, ['x', 'y', 'w', 'h'], '"page"');
      page.x = number(given.x, 0, -16384, 16384, 'page.x'); page.y = number(given.y, 0, -16384, 16384, 'page.y');
      page.w = number(given.w, width, 16, 16384, 'page.w'); page.h = number(given.h, height, 16, 16384, 'page.h');
    }
  }
  const seconds = number(options.seconds, DEFAULTS.seconds, ...LIMITS.seconds, 'seconds');
  const softness = number(options.softness, DEFAULTS.softness, ...LIMITS.softness, 'softness');
  const spine = options.spine ?? 'left', corner = options.corner ?? 'bottom';
  if (!['left', 'right'].includes(spine)) bad('"spine" is "left" or "right": the side the page is bound on');
  if (!['bottom', 'top'].includes(corner)) bad('"corner" is "bottom" or "top": the corner that leads');
  const paper = options.paper ?? DEFAULTS.paper;
  if (typeof paper !== 'string' || !/^#[0-9a-f]{6}$/i.test(paper)) bad('"paper" is a colour as #rrggbb: the back of a sheet with no picture');

  const material = options.material ?? DEFAULTS.material;
  if (!MATERIALS.includes(material)) bad(`"material" is one of ${MATERIALS.join(', ')}: what the paper is made of`);
  const turns = [];
  if (!Array.isArray(options.turns) || !options.turns.length) bad('"turns" is a list of at least one turn: {at, seconds}');
  else if (options.turns.length > LIMITS.turns) bad(`"turns" holds ${LIMITS.turns} turns at most`);
  else {
    let free = 0;
    options.turns.forEach((turn, index) => {
      const where = `turn ${index + 1}`;
      if (!turn || typeof turn !== 'object') { bad(`${where} must be an object: {at, seconds}`); return; }
      known(turn, ['at', 'seconds', 'front', 'back', 'under', 'live'], where);
      if (typeof turn.at !== 'number' || !Number.isFinite(turn.at) || turn.at < 0) { bad(`${where}: "at" is the second of the scene it begins`); return; }
      const length = number(turn.seconds, seconds, ...LIMITS.seconds, `${where}: seconds`);
      if (turn.at < free - 1e-6) bad(`${where} begins at ${turn.at} s, before the turn before it has ended (${round(free)} s): one sheet turns at a time`);
      free = turn.at + length;
      turns.push({at: turn.at, seconds: length, end: round(turn.at + length), live: turn.live === true});
    });
  }
  const last = turns.length ? turns[turns.length - 1].end : 0;
  const duration = number(options.duration, last, .1, 36000, 'duration');
  if (turns.length && duration < last - 1e-6) bad(`the last turn ends at ${last} s, after the scene's ${duration} s`);
  if (errors.length) return {errors};
  return {spec: {
    width, height, duration, page, turns, softness, spine, corner, paper, material,
    relief: number(options.relief, DEFAULTS.relief, 0, 1, 'relief'),
    thickness: number(options.thickness, DEFAULTS.thickness, 0, .02, 'thickness'),
    shadow: number(options.shadow, DEFAULTS.shadow, 0, 1, 'shadow'),
    gloss: number(options.gloss, DEFAULTS.gloss, 0, 1, 'gloss'),
    through: number(options.through, DEFAULTS.through, 0, 1, 'through'),
  }};
}

// Which turn the scene is in at a time and how far it has gone: `turn` is
// the sheet in the air (-1 when none is), `p` its progress from 0 to 1 and
// `done` how many sheets have landed.
export function stateAt(spec, time) {
  let done = 0;
  for (const [index, turn] of spec.turns.entries()) {
    if (time >= turn.end) { done = index + 1; continue; }
    if (time > turn.at) return {turn: index, p: ease((time - turn.at) / turn.seconds), done};
    break;
  }
  return {turn: -1, p: 0, done};
}

// How a sheet of this shape bends: `along` is how far the free edge runs
// ahead of the spine, `across` how far the leading corner runs ahead of the
// other. The line the sheet folds along keeps one slant in every format, and
// a wide sheet curls a little less than a tall one.
export function bendOf(softness, width, height) {
  const aspect = width / height;
  const along = softness * Math.pow(TALL / aspect, .25);
  return {along, across: along * .5 * TALL / aspect};
}

// The tangent angle of the sheet at a point: 0 lying where it was, pi lying
// turned over. `u` runs from the spine (0) to the free edge (1), `v` from the
// leading corner's side (0) to the other (1).
export function angleAt(p, u, v, bend) {
  const span = 1 + bend.along + bend.across;
  return Math.PI * smooth(clamp(p * span - bend.along * (1 - u) - bend.across * v));
}

// The sheet at progress `p`, as a grid of (nx + 1) by (ny + 1) points: x from
// the spine (it goes negative as the sheet comes over), y down the page, z
// towards the viewer. Each row is laid out by steps of one length along its
// tangents, so the sheet is as wide at every moment as it is lying flat.
export function sheetAt(p, {width, height, nx, ny, bend, corner = 'bottom'}, into) {
  const points = into ?? new Float32Array((nx + 1) * (ny + 1) * 3);
  const step = width / nx;
  for (let j = 0; j <= ny; j++) {
    const down = j / ny, v = corner === 'bottom' ? 1 - down : down;
    let x = 0, z = 0;
    for (let i = 0; i <= nx; i++) {
      if (i) {
        // The angle in the middle of the step: the row's length is exact.
        const a = angleAt(p, (i - .5) / nx, v, bend);
        x += Math.cos(a) * step; z += Math.sin(a) * step;
      }
      const at = (j * (nx + 1) + i) * 3;
      points[at] = x; points[at + 1] = down * height; points[at + 2] = z;
    }
  }
  return points;
}

// The grid a sheet of this size is drawn with: fine enough for its tightest curl.
export function gridFor(width, height) {
  return {nx: Math.round(clamp(width / 7, 64, 220)), ny: Math.round(clamp(height / 22, 24, 96))};
}

// The moments of a scene worth a sound, in the scene's seconds: the sheet
// leaving the page (`lift`, with the turn's length), the paper passing over
// (`swish`) and its edge touching down (`land`).
export function cuesOf(spec) {
  return spec.turns.flatMap(turn => [
    {at: round(turn.at + turn.seconds * .12), kind: 'lift', length: turn.seconds},
    {at: round(turn.at + turn.seconds * .5), kind: 'swish'},
    {at: round(turn.at + turn.seconds * .86), kind: 'land'},
  ]);
}

// ---------------------------------------------------------------- the page's side

const SHEET_VS = `#version 300 es
in vec3 aPos; in vec3 aNor; in vec2 aUv; in float aKind;
uniform vec4 uView; uniform vec3 uDepth;
out vec3 vPos; out vec3 vNor; out vec2 vUv; out float vKind;
void main() {
  float d = uDepth.x - aPos.z;
  gl_Position = vec4((aPos.x - uView.x) * uView.z, -(aPos.y - uView.y) * uView.w, uDepth.y * d + uDepth.z, d);
  vPos = aPos; vNor = aNor; vUv = aUv; vKind = aKind;
}`;
// A point of the sheet is its picture's colour times how the light falls on
// it there, over how it falls on the sheet lying flat: flat is the picture.
const SHEET_FS = `#version 300 es
precision highp float;
in vec3 vPos; in vec3 vNor; in vec2 vUv; in float vKind;
uniform sampler2D uFront; uniform sampler2D uBack;
uniform vec3 uEye; uniform vec3 uLight; uniform vec4 uPaper; uniform vec3 uRim; uniform vec2 uFeel;
uniform vec4 uGrain; uniform vec2 uPage;
out vec4 colour;
float lit(float c) { return .46 + .54 * clamp((c + .32) / 1.32, 0., 1.); }
float hash(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float cloud(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), u.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), u.x), u.y);
}
vec2 spun(vec2 p, float a) { return vec2(cos(a) * p.x - sin(a) * p.y, sin(a) * p.x + cos(a) * p.y); }
// How high the paper stands at a point, 0 to 1: fibres lying every way, a weave, or the ribs of laid paper.
float relief(vec2 p) {
  if (uGrain.x < .5) return .42 * cloud(spun(p, .6) * vec2(.05, .55)) + .38 * cloud(spun(p, -1.1) * vec2(.5, .045)) + .2 * cloud(p * .8);
  if (uGrain.x < 1.5) return .38 * (.5 + .5 * sin(p.x * .82)) + .38 * (.5 + .5 * sin(p.y * .82)) + .24 * cloud(p * .35);
  return .7 * (.5 + .5 * sin(p.y * .5)) + .12 * (.5 + .5 * sin(p.x * .045)) + .18 * cloud(p * .5);
}
void main() {
  vec3 n = normalize(vNor), v = normalize(uEye - vPos), s = n, base;
  float facing = dot(n, v);
  if (vKind < .5) { if (facing <= 0.) discard; base = texture(uFront, vUv).rgb; }
  else if (vKind < 1.5) { if (facing >= 0.) discard; s = -n; base = uPaper.a > .5 ? texture(uBack, vec2(1. - vUv.x, vUv.y)).rgb : uPaper.rgb; }
  else { base = uRim; }
  // The paper's relief leans the light a little. Lying level it leans it as much, so flat is still the picture.
  vec3 level = vec3(0., 0., 1.);
  float tone = 0.;
  if (uGrain.y > 0. && vKind < 1.5) {
    vec2 p = vUv * uPage * uGrain.z;
    float fine = clamp(1.7 - length(fwidth(p)) * .6, 0., 1.), h = relief(p);
    vec2 slope = vec2(relief(p + vec2(1., 0.)) - h, relief(p + vec2(0., 1.)) - h) * uGrain.y * uGrain.w * fine;
    vec3 along = normalize(vec3(n.z, 0., -n.x) + vec3(1e-5, 0., 0.)), down = cross(n, along);
    float turned = vKind < .5 ? 1. : -1.;
    s = normalize(s - turned * (slope.x * along + slope.y * down));
    level = normalize(level - vec3(slope, 0.));
    tone = (h - .5) * uGrain.y * fine;
  }
  if (vKind > .5 && vKind < 1.5) base *= 1. + .09 * tone;
  vec3 c = base * (lit(dot(s, uLight)) / lit(dot(level, uLight)));
  if (vKind > .5 && vKind < 1.5) c += base * uFeel.y * max(0., dot(n, uLight));
  if (vKind < .5) {
    vec3 h = normalize(uLight + v), h0 = normalize(uLight + vec3(0., 0., 1.));
    c += uFeel.x * max(0., pow(max(dot(s, h), 0.), 26.) - pow(max(dot(level, h0), 0.), 26.));
  }
  colour = vec4(c, 1.);
}`;
// The sheet as the light sees it, laid on the page under it: how close to the
// page each point is (red) and that it is in the air at all (green).
const CAST_VS = `#version 300 es
in vec3 aPos;
uniform vec4 uFrame; uniform vec2 uSlant; uniform vec2 uFall;
out vec2 vCast;
void main() {
  vec2 at = aPos.xy - uSlant * aPos.z;
  gl_Position = vec4(at.x / uFrame.x * 2. - 1., 1. - at.y / uFrame.y * 2., 0., 1.);
  float up = max(aPos.z, 0.), air = 1. - exp(-up / uFall.y);
  vCast = vec2(air * exp(-up / uFall.x), air);
}`;
const CAST_FS = `#version 300 es
precision highp float;
in vec2 vCast; out vec4 colour;
void main() { colour = vec4(vCast, 0., 1.); }`;
const QUAD_VS = `#version 300 es
in vec2 aAt; out vec2 vAt;
void main() { vAt = aAt * .5 + .5; gl_Position = vec4(aAt, 0., 1.); }`;
const BLUR_FS = `#version 300 es
precision highp float;
in vec2 vAt; uniform sampler2D uFrom; uniform vec2 uStep; out vec4 colour;
void main() {
  vec4 sum = texture(uFrom, vAt) * .2270270;
  sum += (texture(uFrom, vAt + uStep * 1.3846154) + texture(uFrom, vAt - uStep * 1.3846154)) * .3162162;
  sum += (texture(uFrom, vAt + uStep * 3.2307692) + texture(uFrom, vAt - uStep * 3.2307692)) * .0702703;
  colour = sum;
}`;
// The page under the sheet (when the component draws it) and the shadow on it.
const UNDER_FS = `#version 300 es
precision highp float;
in vec2 vAt; uniform sampler2D uNear; uniform sampler2D uFar; uniform sampler2D uPicture;
uniform vec4 uRect; uniform vec2 uSize; uniform vec2 uMode; out vec4 colour;
void main() {
  vec2 px = vec2(vAt.x, 1. - vAt.y) * uSize, inside = (px - uRect.xy) / uRect.zw;
  float on = step(0., inside.x) * step(inside.x, 1.) * step(0., inside.y) * step(inside.y, 1.);
  float shade = uMode.y * clamp(.55 * texture(uNear, vAt).r + .8 * texture(uFar, vAt).g, 0., 1.) * on;
  if (uMode.x > .5) colour = vec4(texture(uPicture, inside).rgb * (1. - shade), 1.) * on;
  else colour = vec4(0., 0., 0., shade);
}`;

function program(gl, vertex, fragment) {
  const made = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source); gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(`Page Turn: ${gl.getShaderInfoLog(shader)}`);
    gl.attachShader(made, shader);
  }
  gl.linkProgram(made);
  if (!gl.getProgramParameter(made, gl.LINK_STATUS)) throw new Error(`Page Turn: ${gl.getProgramInfoLog(made)}`);
  const uniforms = {};
  for (let i = 0; i < gl.getProgramParameter(made, gl.ACTIVE_UNIFORMS); i++) {
    const {name} = gl.getActiveUniform(made, i);
    uniforms[name] = gl.getUniformLocation(made, name);
  }
  return {made, uniforms, attribute: name => gl.getAttribLocation(made, name)};
}

const rgb = hex => [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16) / 255);

// What a video shows now, as something a canvas can draw: the element in a
// preview, the frame HyperFrames puts beside it in a render.
export function frameOf(video) {
  const injected = video?.nextElementSibling;
  if (injected?.classList?.contains('__render_frame__') && injected.complete && injected.naturalWidth) return injected;
  return video;
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Page Turn could not load ${src}`));
    image.src = src;
  });
}

/**
 * A turning page over `host`, an element that covers the frame. `options` are
 * `plan`'s (`width`, `height`, `turns`, `seconds`, `softness`, `page`,
 * `spine`, `corner`, `paper`, `material`, `relief`, `thickness`, `shadow`,
 * `gloss`, `through`),
 * and each turn names its pictures:
 *   front   what the sheet shows as it leaves: an address, an image, a canvas,
 *           a video, or a function (context, width, height) that paints it
 *   back    the sheet's other side, the same ways; left out, plain paper
 *   under   the page under the sheet. Left out, the component draws only the
 *           sheet and its shadow, and whatever the film shows there is seen
 *   live    true paints `front` and `back` again on every frame of the turn
 * `under` on the options is the page shown when no sheet is in the air: the
 * component then draws a whole scene, and each turn's `under` follows it.
 * Returns {ready, draw(seconds), attach(timeline, start), canvas, spec,
 * dispose}: `attach` puts the turn on the page's own GSAP timeline.
 */
export function mountTurn(host, options) {
  if (!host) throw new Error('Page Turn needs the element it is drawn over');
  const {spec, errors} = plan(options);
  if (errors) throw new Error(`Page Turn: ${errors.join('; ')}`);
  const {width, height, page} = spec;
  options.turns.forEach((turn, index) => { if (turn.front === undefined) throw new Error(`Page Turn: turn ${index + 1} has no "front", the picture the sheet shows as it leaves`); });
  const whole = options.under !== undefined;
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  canvas.setAttribute('aria-hidden', 'true');
  Object.assign(canvas.style, {position: 'absolute', left: '0', top: '0', width: `${width}px`, height: `${height}px`, display: 'block', pointerEvents: 'none'});
  host.append(canvas);
  const gl = canvas.getContext('webgl2', {alpha: true, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: true});
  if (!gl) throw new Error('Page Turn needs WebGL 2');

  // A camera far away and straight on: what lies in the frame's plane is
  // drawn pixel for pixel, and what rises towards the viewer grows a little.
  const far = height / (2 * Math.tan(4.5 * Math.PI / 180));
  const eye = [width / 2, height / 2, far];
  const near = Math.max(far - page.w * 1.15, far * .05), end = far + Math.max(width, height);
  const depth = [far, (end + near) / (end - near), -2 * end * near / (end - near)];
  // A window to the upper left of whoever looks at the page.
  const light = (() => { const l = [spec.spine === 'left' ? -.52 : .52, -.3, .8], n = Math.hypot(...l); return l.map(value => value / n); })();
  const grid = gridFor(page.w, page.h), {nx, ny} = grid;
  const shape = {width: page.w, height: page.h, nx, ny, bend: bendOf(spec.softness, page.w, page.h), corner: spec.corner};
  const thick = spec.thickness * Math.max(page.w, page.h);

  const count = (nx + 1) * (ny + 1);
  const edge = (ny + 1) + 2 * (nx + 1);
  const total = count * 2 + edge * 2;
  const local = new Float32Array(count * 3), normals = new Float32Array(count * 3);
  const positions = new Float32Array(total * 3), shading = new Float32Array(total * 3);
  const uvs = new Float32Array(total * 2), kinds = new Float32Array(total);
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const at = j * (nx + 1) + i;
    // A picture is read from the frame's left whichever side the page is bound on.
    for (const base of [at, count + at]) { uvs[base * 2] = spec.spine === 'left' ? i / nx : 1 - i / nx; uvs[base * 2 + 1] = j / ny; }
    kinds[count + at] = 1;
  }
  kinds.fill(2, count * 2);
  // The cut edge along the three free sides: pairs of a front and a back point.
  const sides = [
    Array.from({length: ny + 1}, (_, j) => j * (nx + 1) + nx),
    Array.from({length: nx + 1}, (_, i) => i),
    Array.from({length: nx + 1}, (_, i) => ny * (nx + 1) + i),
  ];
  const index = [];
  for (const base of [0, count]) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const a = base + j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
    index.push(a, c, b, b, c, d);
  }
  const faces = index.length / 2;
  let run = count * 2;
  for (const side of sides) {
    for (let n = 0; n < side.length - 1; n++) { const q = run + n * 2; index.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
    run += side.length * 2;
  }
  const indices = new Uint32Array(index);

  const sheet = program(gl, SHEET_VS, SHEET_FS), cast = program(gl, CAST_VS, CAST_FS);
  const blur = program(gl, QUAD_VS, BLUR_FS), ground = program(gl, QUAD_VS, UNDER_FS);
  const buffer = (data, usage = gl.STATIC_DRAW, target = gl.ARRAY_BUFFER) => {
    const made = gl.createBuffer();
    gl.bindBuffer(target, made); gl.bufferData(target, data, usage);
    return made;
  };
  const stream = {positions: buffer(positions, gl.DYNAMIC_DRAW), shading: buffer(shading, gl.DYNAMIC_DRAW), uvs: buffer(uvs), kinds: buffer(kinds)};
  const bind = (made, name, from, size) => {
    const slot = made.attribute(name);
    if (slot < 0) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, from);
    gl.enableVertexAttribArray(slot); gl.vertexAttribPointer(slot, size, gl.FLOAT, false, 0, 0);
  };
  const sheetArray = gl.createVertexArray();
  gl.bindVertexArray(sheetArray);
  bind(sheet, 'aPos', stream.positions, 3); bind(sheet, 'aNor', stream.shading, 3);
  bind(sheet, 'aUv', stream.uvs, 2); bind(sheet, 'aKind', stream.kinds, 1);
  buffer(indices, gl.STATIC_DRAW, gl.ELEMENT_ARRAY_BUFFER);
  const castArray = gl.createVertexArray();
  gl.bindVertexArray(castArray);
  bind(cast, 'aPos', stream.positions, 3);
  buffer(indices, gl.STATIC_DRAW, gl.ELEMENT_ARRAY_BUFFER);
  const quadArray = gl.createVertexArray();
  gl.bindVertexArray(quadArray);
  const corners = buffer(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]));
  for (const made of [blur, ground]) bind(made, 'aAt', corners, 2);
  gl.bindVertexArray(null);

  // The shadow is drawn small and blurred twice: close to the page it is
  // tight and dark, under a sheet high in the air wide and faint.
  const small = [Math.max(64, Math.round(width / 4)), Math.max(64, Math.round(height / 4))];
  const target = () => {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, small[0], small[1], 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, name, value);
    const frame = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    return {texture, frame};
  };
  const raw = target(), spare = target(), tight = target(), wide = target();
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  const sharp = gl.getExtension('EXT_texture_filter_anisotropic');
  const picture = () => {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
    return {texture, holds: null};
  };
  const slots = {front: picture(), back: picture(), under: picture()};
  const scratch = {};
  // A picture into its texture. A function paints a canvas of the page's size first.
  function fill(slot, source, key, name) {
    if (slot.holds === key) return;
    let from = source;
    if (typeof source === 'function') {
      const sized = scratch[name] ??= Object.assign(document.createElement('canvas'), {width: Math.round(page.w), height: Math.round(page.h)});
      const context = sized.getContext('2d');
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.clearRect(0, 0, sized.width, sized.height);
      source(context, sized.width, sized.height);
      from = sized;
    } else if (source?.tagName === 'VIDEO') from = frameOf(source);
    if (from?.tagName === 'VIDEO' ? from.readyState < 2 : from?.tagName === 'IMG' && !(from.complete && from.naturalWidth)) return;
    gl.bindTexture(gl.TEXTURE_2D, slot.texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, from);
    gl.generateMipmap(gl.TEXTURE_2D);
    for (const [param, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, param, value);
    if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(sharp.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    slot.holds = key;
  }

  // The pictures the options name, with an address loaded once.
  const given = options.turns.map(turn => ({front: turn.front, back: turn.back, under: turn.under}));
  const pending = [];
  const settle = (holder, key) => {
    if (typeof holder[key] !== 'string') return;
    pending.push(loadImage(holder[key]).then(image => { holder[key] = image; }));
  };
  for (const turn of given) for (const key of ['front', 'back', 'under']) settle(turn, key);
  const resting = {under: options.under};
  settle(resting, 'under');

  const sign = spec.spine === 'left' ? 1 : -1, spineX = spec.spine === 'left' ? page.x : page.x + page.w;
  // The sheet's points in the frame, its back a card's thickness behind, and its cut edge.
  function shapeSheet(p) {
    sheetAt(p, shape, local);
    for (let n = 0; n < count; n++) {
      positions[n * 3] = spineX + sign * local[n * 3]; positions[n * 3 + 1] = page.y + local[n * 3 + 1]; positions[n * 3 + 2] = local[n * 3 + 2];
    }
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const at = j * (nx + 1) + i;
      const left = (j * (nx + 1) + Math.max(i - 1, 0)) * 3, right = (j * (nx + 1) + Math.min(i + 1, nx)) * 3;
      const above = (Math.max(j - 1, 0) * (nx + 1) + i) * 3, below = (Math.min(j + 1, ny) * (nx + 1) + i) * 3;
      const ax = positions[right] - positions[left], ay = positions[right + 1] - positions[left + 1], az = positions[right + 2] - positions[left + 2];
      const bx = positions[below] - positions[above], by = positions[below + 1] - positions[above + 1], bz = positions[below + 2] - positions[above + 2];
      let x = (ay * bz - az * by) * sign, y = (az * bx - ax * bz) * sign, z = (ax * by - ay * bx) * sign;
      const length = Math.hypot(x, y, z) || 1;
      x /= length; y /= length; z /= length;
      normals[at * 3] = x; normals[at * 3 + 1] = y; normals[at * 3 + 2] = z;
      shading.set([x, y, z], at * 3); shading.set([x, y, z], (count + at) * 3);
      positions[(count + at) * 3] = positions[at * 3] - x * thick;
      positions[(count + at) * 3 + 1] = positions[at * 3 + 1] - y * thick;
      positions[(count + at) * 3 + 2] = positions[at * 3 + 2] - z * thick;
    }
    let write = count * 2;
    sides.forEach((side, which) => {
      for (const n of side) {
        // The edge looks out of the sheet: along the paper at its free side, up and down at the others.
        let out;
        if (which === 0) {
          const before = n - 1;
          out = [positions[n * 3] - positions[before * 3], 0, positions[n * 3 + 2] - positions[before * 3 + 2]];
          const length = Math.hypot(...out) || 1;
          out = out.map(value => value / length);
        } else out = [0, which === 1 ? -1 : 1, 0];
        for (const from of [n, count + n]) {
          positions.set(positions.subarray(from * 3, from * 3 + 3), write * 3);
          shading.set(out, write * 3);
          write += 1;
        }
      }
    });
    gl.bindBuffer(gl.ARRAY_BUFFER, stream.positions); gl.bufferSubData(gl.ARRAY_BUFFER, 0, positions);
    gl.bindBuffer(gl.ARRAY_BUFFER, stream.shading); gl.bufferSubData(gl.ARRAY_BUFFER, 0, shading);
  }

  const use = (made, textures = {}) => {
    gl.useProgram(made.made);
    Object.entries(textures).forEach(([name, texture], unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.uniform1i(made.uniforms[name], unit);
    });
  };
  const paper = rgb(spec.paper);
  let loaded = false, now = 0, disposed = false;

  function draw(seconds) {
    now = clamp(seconds, 0, spec.duration);
    if (disposed || !loaded) return null;
    const state = stateAt(spec, now);
    const flying = state.turn >= 0;
    canvas.style.visibility = flying || whole ? 'visible' : 'hidden';
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, width, height);
    gl.clearColor(0, 0, 0, 0); gl.clearDepth(1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (!flying && !whole) return state;

    const turn = flying ? given[state.turn] : null;
    // The page that lies there: under a sheet in the air its own, else the last sheet's.
    const lying = flying ? turn.under : (state.done ? given[state.done - 1].under : resting.under);
    if (lying !== undefined) fill(slots.under, lying, `${flying ? state.turn : `after ${state.done}`}`, 'under');
    if (flying) {
      const live = spec.turns[state.turn].live;
      const key = live ? `${state.turn} at ${now}` : `${state.turn}`;
      fill(slots.front, turn.front, key, 'front');
      if (turn.back !== undefined) fill(slots.back, turn.back, key, 'back');
      shapeSheet(state.p);
      // The sheet as the light sees it, then blurred.
      gl.viewport(0, 0, small[0], small[1]);
      gl.disable(gl.DEPTH_TEST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, raw.frame);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE);
      use(cast);
      gl.uniform4f(cast.uniforms.uFrame, width, height, 0, 0);
      gl.uniform2f(cast.uniforms.uSlant, light[0] / light[2], light[1] / light[2]);
      gl.uniform2f(cast.uniforms.uFall, page.w * .16, page.w * .012);
      gl.bindVertexArray(castArray);
      gl.drawElements(gl.TRIANGLES, faces, gl.UNSIGNED_INT, 0);
      gl.disable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD);
      gl.bindVertexArray(quadArray);
      const short = Math.min(small[0], small[1]);
      const pass = (from, to, x, y) => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, to.frame);
        use(blur, {uFrom: from.texture});
        gl.uniform2f(blur.uniforms.uStep, x / small[0], y / small[1]);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      };
      const tightStep = short * .007, wideStep = short * .02;
      pass(raw, spare, tightStep, 0); pass(spare, tight, 0, tightStep);
      pass(tight, spare, wideStep, 0); pass(spare, wide, 0, wideStep);
      pass(wide, spare, wideStep, 0); pass(spare, wide, 0, wideStep);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, width, height);
    }
    // The page under the sheet, or only the shadow on whatever the film shows there.
    gl.bindVertexArray(quadArray);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    use(ground, {uNear: tight.texture, uFar: wide.texture, uPicture: slots.under.texture});
    gl.uniform4f(ground.uniforms.uRect, page.x, page.y, page.w, page.h);
    gl.uniform2f(ground.uniforms.uSize, width, height);
    gl.uniform2f(ground.uniforms.uMode, lying !== undefined ? 1 : 0, flying ? spec.shadow : 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disable(gl.BLEND);
    if (flying) {
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
      use(sheet, {uFront: slots.front.texture, uBack: slots.back.texture});
      gl.uniform4f(sheet.uniforms.uView, eye[0], eye[1], 2 * far / width, 2 * far / height);
      gl.uniform3f(sheet.uniforms.uDepth, ...depth);
      gl.uniform3f(sheet.uniforms.uEye, ...eye);
      gl.uniform3f(sheet.uniforms.uLight, ...light);
      gl.uniform4f(sheet.uniforms.uPaper, ...paper, turn.back !== undefined ? 1 : 0);
      gl.uniform3f(sheet.uniforms.uRim, ...paper.map(value => Math.min(1, value * 1.04)));
      gl.uniform2f(sheet.uniforms.uFeel, spec.gloss, spec.through);
      const kind = MATERIALS.indexOf(spec.material);
      gl.uniform4f(sheet.uniforms.uGrain, kind, kind === 3 ? 0 : spec.relief, 1080 / Math.min(width, height), [2.6, 1.5, 1.7, 0][kind]);
      gl.uniform2f(sheet.uniforms.uPage, page.w, page.h);
      gl.bindVertexArray(sheetArray);
      gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_INT, 0);
      gl.bindVertexArray(null);
    }
    return state;
  }

  const ready = Promise.all(pending).then(() => {
    loaded = true;
    draw(now);
  });
  // The clock is a function GSAP calls with the time, so a seek draws the
  // sheet too, whether or not the seek lets callbacks run.
  const attach = (timeline, start = 0) => {
    const clock = {time(value) { if (value === undefined) return now; draw(value); }};
    timeline.to(clock, {time: spec.duration, duration: spec.duration, ease: 'none'}, start);
    draw(0);
    return timeline;
  };
  // A render seeks its videos after the timeline: what was painted from one is painted again.
  const again = () => { if (!loaded) return; for (const slot of Object.values(slots)) slot.holds = null; draw(now); };
  window.addEventListener('hf-seek', again);
  return {ready, draw, attach, canvas, spec,
    dispose() { disposed = true; window.removeEventListener('hf-seek', again); canvas.remove(); gl.getExtension('WEBGL_lose_context')?.loseContext(); }};
}
