// A line that stands plain and is then made of one matter after another, each in
// a cut on a hit: flowers, water, stone. The line is text of the film's font,
// fitted and measured as any other; what it is made of is worked out from its
// own picture (matter.mjs), so any words of any script can be. The flowers are
// solids under a light, the water and the stone are lit from the depth of the
// letters. Ours, after one move of Apple's Creator Studio film (SOURCE.json).
// Every frame is a pure function of the scene's clock.
import * as THREE from '../../vendor/three/three.module.min.js';
import metadata from '../metadata.mjs';
import {seeded} from '../crumple.mjs';
import {cracked, depthOf, softened, strewn, strokeOf} from '../matter.mjs';
import {renderer3d, output3d} from './three.mjs';

const inOut = x => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const soft = x => x * x * (3 - 2 * x);
const span = (t, from, to) => Math.min(1, Math.max(0, (t - from) / Math.max(1e-6, to - from)));
const FOV = 20;
// How finely the line's picture is kept (cells to an em) and how much room there is round it, in ems.
const GRAIN = 190, ROOM = 0.3;

// A field of numbers as a texture: one, two or four a cell.
function fieldTexture(data, w, h, parts, smooth = true) {
  const half = new Uint16Array(data.length);
  for (let i = 0; i < data.length; i++) half[i] = THREE.DataUtils.toHalfFloat(data[i]);
  const texture = new THREE.DataTexture(half, w, h, {1: THREE.RedFormat, 2: THREE.RGFormat, 4: THREE.RGBAFormat}[parts], THREE.HalfFloatType);
  texture.magFilter = texture.minFilter = smooth ? THREE.LinearFilter : THREE.NearestFilter;
  texture.unpackAlignment = 1;
  texture.needsUpdate = true;
  return texture;
}

const NOISE = `
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,v=0.;for(int i=0;i<5;i++){v+=a*noise(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return v;}`;

// ---- water ---------------------------------------------------------------

// The light on water, of its normal: a blue body, dark where it turns away, a bright inner rim, two windows, and the light
// that has gone through it and gathers on the far side.
const WET = `
vec3 wet(vec3 n,float thick){
  float away=1.-n.z;
  vec3 c=mix(vec3(.19,.50,.79),vec3(.52,.80,.96),.5+.5*n.y);
  c=mix(c,vec3(.50,.78,.95),.45*thick*thick);
  c*=mix(1.,.84,smoothstep(.06,.30,away));
  c+=vec3(.30,.36,.32)*pow(max(0.,dot(n.xy,normalize(vec2(.55,-.83)))),2.5)*smoothstep(.02,.4,away);
  c=mix(c,vec3(.10,.33,.62),smoothstep(.30,.62,away)*.92);
  c+=vec3(.42,.55,.62)*smoothstep(.10,.0,abs(away-.80))*.75;
  vec2 r=n.xy;
  float window=smoothstep(.05,.0,abs(r.x+.52)-.09)*smoothstep(.10,.0,abs(r.y-.16)-.40);
  float small=smoothstep(.05,.0,abs(r.x-.40)-.05)*smoothstep(.05,.0,abs(r.y-.46)-.09);
  float low=smoothstep(.05,.0,abs(r.x-.56)-.035)*smoothstep(.06,.0,abs(r.y+.30)-.14);
  c=mix(c,vec3(.95,.95,1.),clamp(window*.92+small*.75+low*.45,0.,1.));
  return c;
}`;

function water({field, w, h, em, size, random, depth, grain}) {
  const group = new THREE.Group(), time = {value: 0}, texture = fieldTexture(field, w, h, 1);
  const body = new THREE.Mesh(new THREE.PlaneGeometry(size[0], size[1]), new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, uniforms: {map: {value: texture}, time, size: {value: new THREE.Vector2(...size)}, round: {value: em.round}},
    vertexShader: 'varying vec2 at;uniform vec2 size;void main(){at=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 at;uniform sampler2D map;uniform vec2 size;uniform float time,round;${NOISE}${WET}
vec2 wobble(vec2 p){return .011*vec2(sin(p.y*7.+time*5.1)+sin(p.y*15.-time*7.3+p.x*4.)*.5,sin(p.x*6.-time*4.3)+sin(p.x*13.+time*6.7+p.y*5.)*.5);}
float depth(vec2 p){p+=wobble(p);return texture2D(map,p/size+.5).r;}
float high(float d){float x=clamp(d/round,0.,1.);return round*sqrt(max(0.,1.-(1.-x)*(1.-x)));}
void main(){
  float d=depth(at),edge=fwidth(d);
  float a=smoothstep(-edge*.5,edge*.9,d);if(a<.003)discard;
  float e=.010;
  vec2 g=vec2(high(depth(at+vec2(e,0)))-high(depth(at-vec2(e,0))),high(depth(at+vec2(0,e)))-high(depth(at-vec2(0,e))))/(2.*e);
  g+=.15*(vec2(noise(at*9.+time*.7),noise(at*9.+31.-time*.6))-.5);
  vec3 n=normalize(vec3(-g*1.12,1.));
  vec3 c=wet(n,clamp(d/round,0.,1.));
  c*=.94+.10*noise(at*26.+vec2(0.,-time*.8));
  gl_FragColor=vec4(c,a);
}`}));
  body.renderOrder = 1;
  group.add(body);
  // Beads that cling and fly, and the bubbles inside: one quad each, lit as a drop of the same water.
  const edges = [], insides = [];
  for (let i = 0; i < depth.length; i += 3) { if (Math.abs(depth[i] - grain * 0.02) < 1.2) edges.push(i); else if (depth[i] > em.round * grain * 0.28) insides.push(i); }
  const place = i => [((i % w) + 0.5) / w * size[0] - size[0] / 2, (Math.floor(i / w) + 0.5) / h * size[1] - size[1] / 2];
  const beads = [], BEADS = Math.round(60 + 26 * em.wide), BUBBLES = Math.round(95 * em.wide);
  for (let k = 0; k < BEADS && edges.length; k++) {
    const i = edges[Math.floor(random() * edges.length)], [x, y] = place(i), clings = k % 5 === 0;
    const turn = Math.atan2(y * 1.6 + 0.12, x) + (random() - 0.5) * 1.5, lift = random() ** 1.6;
    beads.push({x, y, r: 0.010 + 0.056 * random() ** 3 + (clings ? 0.014 : 0), dx: clings ? 0 : Math.cos(turn) * (0.1 + 1.05 * lift), dy: clings ? 0 : Math.sin(turn) * (0.1 + 0.62 * lift) + 0.16 * lift, in: 0, late: random()});
  }
  for (let k = 0; k < BUBBLES && insides.length; k++) {
    const [x, y] = place(insides[Math.floor(random() * insides.length)]);
    beads.push({x, y, r: 0.0035 + 0.008 * random() ** 2 + (k % 14 === 0 ? 0.012 : 0), dx: 0, dy: 0.018 + 0.03 * random(), in: 1, late: random()});
  }
  const quad = new THREE.InstancedBufferGeometry(), plane = new THREE.PlaneGeometry(2, 2);
  quad.index = plane.index; quad.setAttribute('position', plane.attributes.position);
  const attribute = (name, parts, of) => quad.setAttribute(name, new THREE.InstancedBufferAttribute(Float32Array.from(beads.flatMap(of)), parts));
  attribute('home', 4, b => [b.x, b.y, b.r, b.in]); attribute('way', 3, b => [b.dx, b.dy, b.late]);
  quad.instanceCount = beads.length;
  const flow = {value: 0}, drops = new THREE.Mesh(quad, new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, uniforms: {flow, time},
    vertexShader: `attribute vec4 home;attribute vec3 way;varying vec2 at;varying float within;varying float size;uniform float flow,time;void main(){at=position.xy;within=home.w;size=home.z;
float k=home.w>.5?flow:min(1.,flow*(.75+.5*way.z));
float lean=.09*sin(time*6.+way.z*40.);
vec2 p=home.xy+way.xy*k+vec2(0.,.012*sin(time*3.+way.z*20.));
gl_Position=projectionMatrix*modelViewMatrix*vec4(p+position.xy*home.z*vec2(1.+lean,1.-lean),0.,1.);}`,
    fragmentShader: `varying vec2 at;varying float within;varying float size;${WET}
void main(){
  float d=length(at),edge=fwidth(d),a=1.-smoothstep(1.-edge*1.4,1.,d);if(a<.003)discard;
  if(within>.5){
    float ring=smoothstep(.45,.95,d);
    vec3 c=mix(vec3(.60,.85,.98),vec3(.10,.36,.66),ring*smoothstep(.7,-.6,at.y+at.x*.4));
    c=mix(c,vec3(1.),smoothstep(.24,.10,length(at-vec2(-.34,.40))));
    gl_FragColor=vec4(c,a*(.18+.62*ring));return;
  }
  vec3 n=vec3(at,sqrt(max(0.,1.-d*d)));
  gl_FragColor=vec4(wet(n,.6),a);
}`}));
  drops.frustumCulled = false; drops.renderOrder = 2;
  group.add(drops);
  return {group, pose: (since, long) => { time.value = since; flow.value = 0.22 + 0.78 * inOut(span(since, -long * 0.9, Math.max(0.7, long) * 1.15)); }};
}

// ---- stone ---------------------------------------------------------------

function stone({depth, w, h, em, size, random, grain, frame}) {
  const group = new THREE.Group(), time = {value: 0};
  const points = strewn(depth, w, h, Math.max(grain * 0.1, em.stroke * grain * 2.5), random).map(([x, y]) => [x + (random() - 0.5) * em.stroke * grain * 2.2, y + (random() - 0.5) * em.stroke * grain * 2.2]);
  const {of, crack, pieces} = cracked(depth, w, h, points, grain * 0.2);
  const fields = new Float32Array(w * h * 2);
  for (let i = 0; i < depth.length; i++) { fields[i * 2] = depth[i] / grain; fields[i * 2 + 1] = crack[i] / grain; }
  const map = fieldTexture(fields, w, h, 2), ids = fieldTexture(Float32Array.from(of), w, h, 1, false);
  const parts = pieces.map((p, id) => ({...p, id})).filter(p => p.x1 >= p.x0).map(p => {
    const pad = grain * 0.05, x0 = p.x0 - pad, x1 = p.x1 + pad, y0 = p.y0 - pad, y1 = p.y1 + pad, cx = (x0 + x1) / 2 / w * size[0] - size[0] / 2, cy = (y0 + y1) / 2 / h * size[1] - size[1] / 2;
    // What stands high falls from higher, and some do not fall at all.
    const up = cy / Math.max(0.1, size[1] / 2), drop = random() < 0.2 + 0.5 * Math.max(0, up + 0.35) ? (0.05 + 0.28 * random()) * (0.6 + Math.max(0, up)) : 0;
    return {id: p.id, cx, cy, hw: (x1 - x0) / 2 / w * size[0], hh: (y1 - y0) / 2 / h * size[1], drop, turn: drop ? (random() - 0.5) * 0.9 : 0, aside: drop ? (random() - 0.5) * 0.12 : 0, late: random(), slip: random() < 0.22 ? (random() - 0.5) * 0.03 : 0, tone: random()};
  });
  const quad = new THREE.InstancedBufferGeometry(), plane = new THREE.PlaneGeometry(2, 2);
  quad.index = plane.index; quad.setAttribute('position', plane.attributes.position);
  const attribute = (name, count, value) => quad.setAttribute(name, new THREE.InstancedBufferAttribute(Float32Array.from(parts.flatMap(value)), count));
  attribute('box', 4, p => [p.cx, p.cy, p.hw, p.hh]); attribute('own', 4, p => [p.id, p.tone, p.drop, p.late]); attribute('move', 3, p => [p.turn, p.aside, p.slip]);
  quad.instanceCount = parts.length;
  const fall = {value: 0}, late = {value: 0};
  const rocks = new THREE.Mesh(quad, new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, uniforms: {map: {value: map}, ids: {value: ids}, size: {value: new THREE.Vector2(...size)}, fall, late},
    vertexShader: `attribute vec4 box;attribute vec4 own;attribute vec3 move;uniform float fall,late;varying vec2 at;varying vec2 me;varying float turned;
float ease(float x){x=clamp(x,0.,1.);return x<.5?4.*x*x*x:1.-pow(2.-2.*x,3.)/2.;}
void main(){at=box.xy+position.xy*box.zw;me=own.xy;
float k=1.-ease((fall-own.w*.25)/.75),a=move.x*k+move.z*late*4.;turned=a;
vec2 p=position.xy*box.zw;p=mat2(cos(a),sin(a),-sin(a),cos(a))*p;
p+=box.xy+vec2(move.y*k+move.z*late,own.z*k-abs(move.z)*late*.8);
gl_Position=projectionMatrix*modelViewMatrix*vec4(p,0.,1.);}`,
    fragmentShader: `varying vec2 at;varying vec2 me;varying float turned;uniform sampler2D map,ids;uniform vec2 size;${NOISE}
float solid(vec2 p){
  vec2 q=p/size+.5;
  if(abs(texture2D(ids,q).r-me.x)>.5)return -.02;
  vec2 f=texture2D(map,q).rg;
  float rough=noise(p*34.+me.x*7.)*.007+noise(p*90.)*.003;
  return min(f.r-rough*.8+.003,f.g*.92-.0012-rough*.30*noise(p*11.+3.));
}
float high(vec2 p){
  float d=solid(p),b=clamp(d/.017,0.,1.);
  return .0135*(1.-(1.-b)*(1.-b))+.011*fbm(p*15.+me.x*3.1)+.0045*fbm(p*52.)+.0035*abs(sin((p.y+p.x*.35)*46.+me.x*2.+3.*noise(p*8.)));
}
void main(){
  float d=solid(at),edge=max(fwidth(d),.0015),a=smoothstep(0.,edge,d);
  // A little of the piece's own side under it and to the right of it.
  float side=smoothstep(0.,.004,solid(at+vec2(-.007,.015)));
  if(max(a,side)<.01)discard;
  float e=.0045;
  vec2 g=vec2(high(at+vec2(e,0))-high(at-vec2(e,0)),high(at+vec2(0,e))-high(at-vec2(0,e)))/(2.*e);
  vec3 n=normalize(vec3(-g,1.));
  n.xy=mat2(cos(turned),sin(turned),-sin(turned),cos(turned))*n.xy;
  float key=max(0.,dot(n,normalize(vec3(-.45,.72,.62)))),fill=max(0.,dot(n,normalize(vec3(.75,-.2,.6))));
  vec3 c=mix(vec3(.47,.30,.23),vec3(.84,.63,.51),clamp(fbm(at*7.+me.x*1.7)*1.25-.12+(me.y-.5)*.22,0.,1.));
  c*=.86+.28*noise(at*130.);
  c=c*(.20+.92*key+.20*fill*vec3(.8,.75,.9));
  c*=mix(.5,1.,smoothstep(0.,.010,d));
  // Hairlines that go nowhere.
  float hair=abs(noise(at*vec2(5.,6.5)+me.x*13.)-.5);c*=1.-.42*smoothstep(.020,.004,hair)*smoothstep(.35,.6,noise(at*9.+me.x));
  c+=vec3(.95,.8,.68)*.16*pow(key,6.);
  vec3 under=vec3(.12,.075,.055)*(.7+.6*noise(at*60.));
  gl_FragColor=vec4(mix(under,c,a),max(a,side));
}`}));
  rocks.frustumCulled = false; rocks.renderOrder = 2;
  // Dust behind: blown out to both sides, thinning as it goes.
  const blown = {value: 0}, dust = new THREE.Mesh(new THREE.PlaneGeometry(frame[0], frame[1]), new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, uniforms: {time, blown, half_: {value: new THREE.Vector2(size[0] / 2, size[1] / 2)}, frame: {value: new THREE.Vector2(...frame)}},
    vertexShader: 'varying vec2 at;void main(){at=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 at;uniform float time,blown;uniform vec2 half_,frame;${NOISE}
void main(){
  float way=at.x<0.?-1.:1.,out_=abs(at.x);
  vec2 p=vec2(out_*.55-blown*2.6,at.y*1.15+way*7.);
  float f=fbm(p*1.15+vec2(0.,time*.12));f=fbm(p*1.5+f*1.4+vec2(-blown*.7,time*.1));
  float band=exp(-pow(at.y/(half_.y*(.55+.28*smoothstep(0.,frame.x*.5,out_))),2.));
  float middle=mix(1.-smoothstep(half_.x*.2,half_.x*1.25,out_)*.35,smoothstep(0.,half_.x,out_),smoothstep(.05,.5,blown));
  float a=smoothstep(.34,.86,f)*band*middle;
  gl_FragColor=vec4(mix(vec3(.23,.13,.10),vec3(.42,.28,.24),f),a*(.95*(1.-smoothstep(.2,1.3,blown))+.16));
}`}));
  dust.renderOrder = 0;
  group.add(dust, rocks);
  return {group, pose: (since, long) => { time.value = since; fall.value = span(since, 0, Math.min(0.3, long * 0.6)); late.value = inOut(span(since, long * 0.35, long)); blown.value = 0.12 + 1.1 * soft(span(since, -0.12, Math.max(0.8, long * 1.3))); }};
}

// ---- flowers -------------------------------------------------------------

// A petal a unit long, lying along x, broad and notched at its end, a little hollow along its middle.
function petalGeometry() {
  const geometry = new THREE.PlaneGeometry(1, 1, 8, 4), p = geometry.attributes.position, colour = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const s = p.getX(i) + 0.5, v = p.getY(i) * 2, broad = 0.135 * Math.sin(Math.PI * Math.min(1, 0.16 + s * 0.74)) ** 0.75;
    const notch = s > 0.98 ? 0.06 * (1 - Math.abs(Math.cos(v * 2.6))) - 0.05 * v * v : 0;
    p.setXYZ(i, s + notch, v * broad, 0.05 * v * v * Math.sin(Math.PI * s) - 0.05 * s * s + 0.012 * Math.cos(v * 9) * s);
    const shade = 0.62 + 0.38 * soft(Math.min(1, s * 1.9)), ridge = 1 - 0.07 * (0.5 + 0.5 * Math.cos(v * 12));
    colour.set([shade * ridge, shade * ridge * 1.005, shade * ridge * (0.95 + 0.05 * s)], i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colour, 3));
  geometry.computeVertexNormals();
  return geometry;
}
// The yellow heart: half a ball of small florets on the spiral they grow in.
function heartGeometry() {
  const geometry = new THREE.SphereGeometry(1, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), p = geometry.attributes.position, colour = new Float32Array(p.count * 3);
  const florets = Array.from({length: 90}, (_, k) => { const r = Math.sqrt((k + 0.5) / 90), a = k * 2.399963; return [r * Math.cos(a), r * Math.sin(a)]; });
  geometry.rotateX(Math.PI / 2);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    let near = 1;
    for (const [a, b] of florets) near = Math.min(near, Math.hypot(a - x, b - y));
    const bump = Math.max(0, 1 - (near / 0.085) ** 2), r = Math.hypot(x, y);
    p.setXYZ(i, x * (1 + bump * 0.03), y * (1 + bump * 0.03), z * 0.5 + bump * 0.1 - 0.12 * Math.max(0, 1 - r * 1.8));
    const light = 0.5 + 0.5 * bump;
    colour.set([light * 0.98, light * (0.47 + 0.1 * r), light * 0.012], i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colour, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function flowers({depth, w, h, em, size, random, grain}) {
  const group = new THREE.Group(), radius = Math.min(0.15, Math.max(0.06, em.stroke * 1.4));
  const points = strewn(depth, w, h, radius * 1.0 * grain, random);
  const all = points.map(([x, y], i) => {
    const lean = random() < 0.12 ? 0.8 + 0.4 * random() : 0.55 * random() ** 0.8, toward = random() * Math.PI * 2, count = 15 + Math.floor(random() * 6);
    return {x: (x + 0.5) / w * size[0] - size[0] / 2, y: (y + 0.5) / h * size[1] - size[1] / 2, z: (random() - 0.5) * radius * 0.55, r: radius * (0.82 + 0.34 * random()), lean, toward, spin: random() * 6.28, count, cup: 0.06 + 0.34 * random() ** 1.7, late: random(), i,
      petals: Array.from({length: count}, (_, k) => ({a: (k + 0.35 * (random() - 0.5)) / count * Math.PI * 2, long: 0.9 + 0.16 * random(), lift: (k % 2 ? 0.1 : 0) + 0.13 * (random() - 0.5), roll: (random() - 0.5) * 0.4}))};
  });
  const total = all.reduce((sum, one) => sum + one.count, 0);
  const petals = new THREE.InstancedMesh(petalGeometry(), new THREE.MeshStandardMaterial({color: 0xffffff, vertexColors: true, roughness: 0.62, side: THREE.DoubleSide, emissive: 0xffffff, emissiveIntensity: 0.015}), Math.max(1, total));
  const hearts = new THREE.InstancedMesh(heartGeometry(), new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.75}), Math.max(1, all.length));
  for (const mesh of [petals, hearts]) { mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; group.add(mesh); }
  const key = new THREE.DirectionalLight(0xffffff, 3.1);
  key.position.set(-2, 3.7, 4.9);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0008; key.shadow.normalBias = 0.004; key.shadow.radius = 2.5;
  const reach = Math.hypot(size[0], size[1]) * 0.5 + 0.4;
  Object.assign(key.shadow.camera, {left: -reach, right: reach, top: reach, bottom: -reach, near: 0.1, far: 14});
  group.add(key, key.target, new THREE.HemisphereLight(0xffffff, 0x868c94, 0.62));
  const base = new THREE.Matrix4(), one = new THREE.Matrix4(), q = new THREE.Quaternion(), tilt = new THREE.Quaternion(), spun = new THREE.Quaternion(), own = new THREE.Quaternion(), axis = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), Y = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0), where = new THREE.Vector3(), scale = new THREE.Vector3();
  return {group, shadows: true, pose: (since, long) => {
    let n = 0;
    for (const f of all) {
      const open = inOut(span(since, -0.22 - 0.1 * f.late, Math.max(0.35, long * 0.8)));
      const r = f.r * (0.78 + 0.22 * open), sway = 0.1 * Math.sin(since * 2.4 + f.late * 9);
      axis.set(Math.cos(f.toward), Math.sin(f.toward), 0);
      tilt.setFromAxisAngle(axis, f.lean * (1.1 - 0.1 * open) + sway * 0.4);
      spun.setFromAxisAngle(Z, f.spin + sway * 0.5 + 0.25 * open);
      q.copy(tilt).multiply(spun);
      where.set(f.x, f.y, f.z);
      base.compose(where, q, scale.setScalar(r));
      const cup = f.cup + (1 - open) * 0.55;
      for (const p of f.petals) {
        spun.setFromAxisAngle(Z, p.a); own.setFromAxisAngle(Y, -(cup + p.lift)); spun.multiply(own); own.setFromAxisAngle(X, p.roll); spun.multiply(own);
        where.set(0.17, 0, 0).applyAxisAngle(Z, p.a);
        one.compose(where, spun, scale.set(p.long * 0.84, p.long, p.long));
        petals.setMatrixAt(n++, one.premultiply(base));
      }
      one.compose(where.set(0, 0, 0.0), own.identity(), scale.setScalar(0.27));
      hearts.setMatrixAt(f.i, one.premultiply(base));
    }
    petals.instanceMatrix.needsUpdate = hearts.instanceMatrix.needsUpdate = true;
  }};
}

const MAKES = {flowers, water, stone};

export function kineticMatterWords({p, cam, fg, K}) {
  const def = metadata['kinetic-matter-words'], s = p.scene, errors = def.validate(s);
  if (errors.length) throw new Error(`kinetic-matter-words: ${errors.join('; ')}`);
  const {W, H, el, set, px} = K, len = p.ldur ?? p.dur, t = def.times(s, len, p.beatLen), tall = W <= H * 1.2;
  const seed = Array.from(String(s.text)).reduce((sum, ch) => (Math.imul(sum, 31) + ch.codePointAt(0)) >>> 0, 17);

  // The line, text of the film's font, fitted as any other; a word is never broken.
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
  const widest = K.safe.w * (tall ? 0.82 : 0.62), tallest = K.safe.h * (tall ? 0.34 : 0.4), scale = K.scale || 1;
  // Matter swells past its letters: they stand a little apart, but where a script joins them.
  const apart = /[\u0590-\u08ff\u0900-\u0dff\ufb1d-\ufdff\ufe70-\ufefb]/u.test(s.text) ? '' : '0.012em';
  // Straight into its style: the ladder of sizes writes a spacing of its own every time.
  const spaced = () => { if (apart) line.style.letterSpacing = apart; };
  set(line, {maxWidth: px(widest)});
  // Fitted with a little to spare for them.
  K.design.fitSize(line, widest * (apart ? 0.93 : 1), tallest, 'display');
  spaced();
  {
    // The ladder of sizes stops short of a short line's room: it is then set as large as its length lets it be.
    const range = document.createRange(), fitted = line.getBoundingClientRect(), stepped = parseFloat(getComputedStyle(line).fontSize) || 48;
    range.selectNodeContents(line);
    const grown = Math.max(1, Math.min((tall ? W * 0.21 : H * 0.23) / stepped, widest / (range.getBoundingClientRect().width / scale), tallest / (fitted.height / scale)));
    K.design.forSurface(grown).apply(line, 'display', {step: Number(line.dataset.designStep)});
    set(line, {maxWidth: px(widest * 1.12)});
  }
  spaced();
  const box = line.getBoundingClientRect(), style = getComputedStyle(line), em = parseFloat(style.fontSize) || 48;
  const tw = box.width / scale, th = box.height / scale;
  for (const one of words) {
    const probe = el('span', '', one.node);
    set(probe, {display: 'inline-block', width: '0', height: '0', verticalAlign: 'baseline'});
    const r = one.node.getBoundingClientRect(), base = probe.getBoundingClientRect();
    Object.assign(one, {x: (r.left - box.left) / scale, y: (base.bottom - box.top) / scale});
    probe.remove();
  }
  set(line, {left: px(-tw / 2), top: px(-th / 2), width: px(tw + 1), maxWidth: 'none'});

  // The line's own picture, from its foot up as the world is, in cells of the same size whatever the frame's.
  const grain = Math.min(GRAIN, 2000 / (tw / em + 2 * ROOM)), cell = grain / em, w = Math.ceil((tw / em + 2 * ROOM) * grain), h = Math.ceil((th / em + 2 * ROOM) * grain);
  const picture = document.createElement('canvas');
  picture.width = w; picture.height = h;
  const g = picture.getContext('2d', {willReadFrequently: true});
  g.setTransform(cell, 0, 0, cell, (w - tw * cell) / 2, (h - th * cell) / 2);
  g.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  if ('letterSpacing' in g) g.letterSpacing = style.letterSpacing === 'normal' ? '0px' : style.letterSpacing;
  g.fillStyle = '#fff'; g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.direction = style.direction;
  for (const {word, x, y} of words) g.fillText(word, x, y);
  const {data} = g.getImageData(0, 0, w, h), cover = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) cover[(h - 1 - y) * w + x] = data[(y * w + x) * 4 + 3];
  const depth = depthOf(cover, w, h), stroke = strokeOf(depth, w, h) / grain, size = [w / grain, h / grain];
  // Water swells past the letters and runs together: the field is soft, and its edge lies outside the ink.
  const swollen = softened(depth, w, h, Math.max(1, Math.round(stroke * grain * 0.4))), over = Math.min(0.032, stroke * 0.5);
  const field = Float32Array.from(swollen, d => d / grain + over);
  const sizes = {stroke, round: Math.max(0.06, (stroke + over) * 1.45), wide: size[0]};

  // The camera sees the frame's own pixels at the line's depth: an em of the world is an em of the line.
  const tan = Math.tan(THREE.MathUtils.degToRad(FOV / 2)), far = H / em / (2 * tan), camera = new THREE.PerspectiveCamera(FOV, W / H, 0.1, far * 3);
  camera.position.set(0, 0, far);
  const engine = renderer3d(W, H), made = {};
  const given = {depth, field, w, h, grain, em: sizes, size, frame: [W / em * 1.1, H / em * 1.1]};
  for (const {matter} of t.parts) made[matter] ??= (() => {
    const scene = new THREE.Scene(), part = MAKES[matter]({...given, random: seeded(seed + matter.length * 101)});
    scene.add(part.group);
    return {...part, scene};
  })();

  const paint = output3d(K, stage), canvas = stage.lastElementChild;
  stage.insertBefore(canvas, holder);
  return l => {
    const now = t.parts.findLast(part => l >= part.from - 1e-6);
    // The whole line keeps coming nearer, a little, from its first frame to its last.
    const near = 1 + 0.055 * inOut(span(l, 0, len));
    set(line, {visibility: now ? 'hidden' : 'visible'});
    set(holder, {scale: near.toFixed(4)});
    set(canvas, {visibility: now ? 'visible' : 'hidden'});
    if (!now) return;
    const {scene, pose, group, shadows} = made[now.matter];
    pose(l - now.from, now.to - now.from);
    group.scale.setScalar(near);
    const {r} = engine, on = r.shadowMap.enabled, type = r.shadowMap.type;
    r.shadowMap.enabled = Boolean(shadows); r.shadowMap.type = THREE.PCFSoftShadowMap;
    paint(scene, camera);
    r.shadowMap.enabled = on; r.shadowMap.type = type;
  };
}
