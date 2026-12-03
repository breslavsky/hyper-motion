// Real 3D scenes (three.js, vendored in ../vendor so the app works offline): a glassy app-icon
// hero with orbiting shapes, and the devices and scenes of the files beside this one. One shared WebGL renderer draws whichever 3D scene is on
// screen and copies the frame into that scene's own canvas, so any number of 3D scenes use one
// GPU context. Like everything else, every frame is a pure function of the scene clock.
import * as THREE from "../../vendor/three/three.module.min.js";
import { RoomEnvironment } from "../../vendor/three/RoomEnvironment.js";
import { RoundedBoxGeometry } from "../../vendor/three/RoundedBoxGeometry.js";
import { laptop3d } from "./laptop3d.mjs";
import { ipad3d } from "./ipad3d.mjs";
import { phone3d } from "./phone3d.mjs";
import { trashDrop } from "./trash-drop.mjs";
import { kineticMatterWords } from "./kinetic-matter-words.mjs";
import { synth3d } from "./synth3d.mjs";

const sceneFactories = {};

// Raster textures use the same semantic ladder in a 360-unit local surface.
// The canvas receipt makes painted typography inspectable by the native audit.
function canvasType(K,g,copy,role,w,h,{surfaceWidth=360,truncate=false}={}) {
  const D=K.design.forSurface(g.canvas.width/(surfaceWidth*K.design.unit));
  const family=K.plan.look.display.family;
  for(const spec of truncate?[D.type(role)]:D.steps(role)) {
    const step=spec.step;
    g.font=`${spec.weight} ${spec.size}px ${family}`;
    if('letterSpacing' in g)g.letterSpacing=`${Number.parseFloat(spec.tracking)*spec.size}px`;
    const painted=truncate?D.truncateCanvasLine(g,copy,w):null;
    const metrics=painted??g.measureText(copy);
    if(metrics.width<=w+1&&spec.lineHeight<=h+1){
      const rows=JSON.parse(g.canvas.dataset.designRaster??'[]');
      rows.push({text:copy,role,step,unit:D.unit,size:spec.size,lineHeight:spec.lineHeight,tracking:spec.tracking,weight:spec.weight,width:metrics.width,
        ...(painted?{paintedText:painted.text,truncated:painted.truncated,overflowPolicy:'ellipsis',maxWidth:w}:{})});
      g.canvas.dataset.designRaster=JSON.stringify(rows);
      (K.rasterTypography??=[]).push(rows.at(-1));
      return {...spec,...(painted?{paintedText:painted.text}:{})};
    }
  }
  throw new Error(`Texture text cannot fit ${role}: ${copy}`);
}

let R = null;
const shared = (W, H) => {
	if (!R) {
		const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: "high-performance" });
		r.setPixelRatio(1);
		r.outputColorSpace = THREE.SRGBColorSpace;
		// Neutral keeps brand colours true (ACES washes saturated colours toward pastel).
		r.toneMapping = THREE.NeutralToneMapping;
		r.toneMappingExposure = 1;
		const pm = new THREE.PMREMGenerator(r);
		const env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
		R = { r, env, w: 0, h: 0 };
	}
	if (R.w !== W || R.h !== H) {
		R.r.setSize(W, H, false);
		R.w = W;
		R.h = H;
	}
	return R;
};

/** The scene's own 2D canvas; paint() renders a three scene into it. With `halftone` (a colour),
 *  the render is printed as a dot screen in that one colour instead: bright, solid parts get big dots,
 *  shadows small ones, like a duotone print of a 3D object (Higgsfield's "rastr" film). */
const output = (K, cam, halftone) => {
	const { W, H, S, el, set, px } = K;
	const out = el("canvas", "", cam);
	out.width = W;
	out.dataset.designRaster=JSON.stringify(K.rasterTypography??[]);
	out.height = H;
	set(out, { position: "absolute", left: "0", top: "0", width: px(W), height: px(H) });
	const g = out.getContext("2d");
	const cell = Math.max(5, Math.round(12 * S));
	const cols = Math.ceil(W / cell);
	const rows = Math.ceil(H / cell);
	const small = halftone ? document.createElement("canvas") : null;
	if (small) {
		small.width = cols;
		small.height = rows;
	}
	const sg = small?.getContext("2d", { willReadFrequently: true });
	const ownedScenes = new Set();
	K.onDispose?.(() => {
		const resources = new Set();
		for (const scene of ownedScenes) scene.traverse(node => {
			if (node.geometry) resources.add(node.geometry);
			for (const material of Array.isArray(node.material) ? node.material : node.material ? [node.material] : []) {
				resources.add(material);
				for (const value of Object.values(material)) if (value?.isTexture && value !== R?.env) resources.add(value);
			}
		});
		for (const resource of resources) resource.dispose();
		ownedScenes.clear();
	});
	return (scene, camera) => {
		ownedScenes.add(scene);
		const { r } = shared(W, H);
		r.setClearColor(0x000000, 0);
		r.render(scene, camera);
		g.clearRect(0, 0, W, H);
		if (!halftone) {
			g.drawImage(r.domElement, 0, 0, W, H);
			return;
		}
		sg.clearRect(0, 0, cols, rows);
		sg.drawImage(r.domElement, 0, 0, cols, rows);
		const d = sg.getImageData(0, 0, cols, rows).data;
		g.fillStyle = halftone;
		g.beginPath();
		for (let y = 0; y < rows; y++)
			for (let x = 0; x < cols; x++) {
				const i = (y * cols + x) * 4;
				const a = d[i + 3] / 255;
				if (a < 0.05) continue;
				const lumi = (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
				const rr = cell * 0.6 * Math.sqrt(a * (0.06 + 0.94 * lumi * lumi));
				if (rr < 0.4) continue;
				const cx = (x + 0.5) * cell + (y % 2 ? cell * 0.5 : 0);
				const cy = (y + 0.5) * cell;
				g.moveTo(cx + rr, cy);
				g.arc(cx, cy, rr, 0, Math.PI * 2);
			}
		g.fill();
	};
};

/** A camera far enough back that `halfW` world units fit across half the frame. */
const lens = (W, H, halfW, halfH) => {
	const camera = new THREE.PerspectiveCamera(30, W / H, 0.1, 200);
	const t = Math.tan((15 * Math.PI) / 180);
	const dist = Math.max(halfH / t, halfW / (t * (W / H)));
	camera.position.set(0, 0, dist);
	return { camera, dist };
};

const loadImg = (K, src) =>
	new Promise((res) => {
		const img = new Image();
		// A picture from another origin (our CDN) is asked for with CORS, or WebGL refuses it as a texture.
		if (/^https?:/.test(src)) img.crossOrigin = "anonymous";
		img.onload = () => res(img);
		img.onerror = () => res(null);
		img.src = src;
	});

/** A texture filled once its image arrives; the engine waits for it before the first frame. */
const imageTexture = (K, pic, faceAsp) => {
	const t = new THREE.Texture();
	t.colorSpace = THREE.SRGBColorSpace;
	t.anisotropy = 8;
	// Cover-crop the picture onto the face.
	const ia = pic.w / pic.h;
	if (ia > faceAsp) {
		t.repeat.set(faceAsp / ia, 1);
		t.offset.set((1 - faceAsp / ia) / 2, 0);
	} else {
		t.repeat.set(1, ia / faceAsp);
		t.offset.set(0, (1 - ia / faceAsp) / 2);
	}
	K.defer(
		loadImg(K, pic.src).then((img) => {
			if (img) {
				t.image = img;
				t.needsUpdate = true;
			}
		}),
	);
	return t;
};

const canvasTexture = (draw, w = 1024, h = 640) => {
	const cv = document.createElement("canvas");
	cv.width = w;
	cv.height = h;
	draw(cv.getContext("2d"), w, h);
	const t = new THREE.CanvasTexture(cv);
	t.colorSpace = THREE.SRGBColorSpace;
	t.anisotropy = 8;
	return t;
};

/** A flat rounded rectangle whose UVs run 0..1 across it (for a slab's printed face). */
const roundedFace = (w, h, rad) => {
	const s = new THREE.Shape();
	const x = -w / 2;
	const y = -h / 2;
	s.moveTo(x + rad, y);
	s.lineTo(x + w - rad, y);
	s.quadraticCurveTo(x + w, y, x + w, y + rad);
	s.lineTo(x + w, y + h - rad);
	s.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
	s.lineTo(x + rad, y + h);
	s.quadraticCurveTo(x, y + h, x, y + h - rad);
	s.lineTo(x, y + rad);
	s.quadraticCurveTo(x, y, x + rad, y);
	const geo = new THREE.ShapeGeometry(s, 16);
	const pos = geo.attributes.position;
	const uv = geo.attributes.uv;
	for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) - x) / w, (pos.getY(i) - y) / h);
	return geo;
};

const glossy = (color, extra = {}) => new THREE.MeshPhysicalMaterial({ color: new THREE.Color(color), metalness: 0.05, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.08, ...extra });

const accentsOf = (palette, bg) => [palette.electric, palette.coral, palette.peach, palette.lilac, palette.lime, palette.butter].filter((c) => c && String(c).toLowerCase() !== String(bg).toLowerCase());

const lights = (scene, palette, env) => {
	scene.environment = env;
	scene.environmentIntensity = 0.55;
	const key = new THREE.DirectionalLight(0xffffff, 1.6);
	key.position.set(3, 5, 6);
	scene.add(key);
	const rim = new THREE.PointLight(new THREE.Color(palette.electric ?? "#4f6bff"), 40, 0, 1.6);
	rim.position.set(-4, -2, 3);
	scene.add(rim);
	const warm = new THREE.PointLight(new THREE.Color(palette.coral ?? "#ff5c7a"), 30, 0, 1.6);
	warm.position.set(4, 3, -1);
	scene.add(warm);
	scene.add(new THREE.AmbientLight(0xffffff, 0.25));
};

const spring = (K, t, f, d) => K.spring(t, f, d);

// ---- icon3d: a glassy app icon with orbiting shapes ------------------------------------------------
sceneFactories.icon3d = ({ p, cam, fg, accent, palette, bg, K }) => {
	const { W, H, S, el, set, px, images, textOn, mixHex, plan, glyphText, riseGlyphs, hash, beatKick } = K;
	const s = p.scene;
	const scene = new THREE.Scene();
	lights(scene, palette, shared(W, H).env);
	const portrait = W < H;
	const { camera } = lens(W, H, portrait ? 1.7 : 2.6, 2.3);
	const brandC = palette.brand ?? accent;
	const size = 1.6;
	const tile = new THREE.Group();
	scene.add(tile);
	const body = new THREE.Mesh(new RoundedBoxGeometry(size, size, 0.42, 6, 0.36), glossy(brandC, { roughness: 0.18 }));
	tile.add(body);
	const logo = plan.brand?.logo ? images[plan.brand.logo] : null;
	const letter = (plan.brand?.name ?? "K").trim().charAt(0).toUpperCase();
	const faceTex = canvasTexture(
		(g, w, h) => {
			const gr = g.createLinearGradient(0, 0, w, h);
			gr.addColorStop(0, mixHex(brandC, "#ffffff", 0.22));
			gr.addColorStop(1, mixHex(brandC, "#000000", 0.1));
			g.fillStyle = gr;
			g.fillRect(0, 0, w, h);
			if (!logo) {
				g.fillStyle = textOn(brandC);
				canvasType(K,g,letter,'hero',w*.75,h*.75,{surfaceWidth:180});
				const ink = g.measureText(letter);
				g.textAlign = "left";
				g.textBaseline = "alphabetic";
				g.fillText(letter, (w + ink.actualBoundingBoxLeft - ink.actualBoundingBoxRight) / 2,
					(h + ink.actualBoundingBoxAscent - ink.actualBoundingBoxDescent) / 2);
			}
		},
		1024,
		1024,
	);
	if (logo)
		K.defer(
			loadImg(K, logo.src).then((img) => {
				if (!img) return;
				const g = faceTex.image.getContext("2d");
				const k = Math.min(1, 1) * 0.92;
				const a = img.naturalWidth / img.naturalHeight;
				const w = a >= 1 ? 1024 * k : 1024 * k * a;
				const h = a >= 1 ? (1024 * k) / a : 1024 * k;
				g.drawImage(img, (1024 - w) / 2, (1024 - h) / 2, w, h);
				faceTex.needsUpdate = true;
			}),
		);
	const face = new THREE.Mesh(roundedFace(size - 0.02, size - 0.02, 0.35), new THREE.MeshPhysicalMaterial({ map: faceTex, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05 }));
	face.position.z = 0.213;
	tile.add(face);
	// Orbiting glossy shapes in the palette: balls, rings and a star-ish octahedron.
	const cols = accentsOf(palette, bg);
	const geos = [new THREE.SphereGeometry(0.16, 32, 16), new THREE.TorusGeometry(0.15, 0.06, 16, 40), new THREE.OctahedronGeometry(0.17), new THREE.SphereGeometry(0.1, 24, 12)];
	const orbs = Array.from({ length: 7 }, (_, i) => {
		const m = new THREE.Mesh(geos[i % geos.length], glossy(cols[i % cols.length] ?? accent, { roughness: 0.15 }));
		scene.add(m);
		return { m, a: (i / 7) * Math.PI * 2 + hash(i + p.index) * 0.6, r: 1.45 + hash(i * 3.3) * 0.5, tilt: (hash(i * 5.1) - 0.5) * 0.9, sp: 0.35 + hash(i * 2.7) * 0.3, at: p.at.land + i * p.at.every };
	});
	const paint = output(K, cam, p.scene.halftone ? accent : null);
	// The name under the icon, in the style's display type.
	const name = (s.text ?? plan.brand?.name ?? "").trim();
	let glyphs = [];
	if (name) {
		const t = el("div", "display", cam);
		set(t, { position: "absolute", left: "0", right: "0", top: px(H * (portrait ? 0.66 : 0.74)), textAlign: "center", color: fg, margin: "0 auto", whiteSpace: "nowrap" });
		glyphs = glyphText(t, name).glyphs;
		K.design.fitSize(t, W * 0.8, K.design.type('display').lineHeight * 2, 'display');
	}
	const lift = portrait ? 0.35 : 0.42;
	return (l) => {
		// The icon flies in for 0.3 s and lands on its moment.
		const k = spring(K, l - (p.at.land - 0.3), 1.5, 0.55);
		const kick = beatKick(p.start + l) * 0.025 * K.clamp((l - 0.8) / 0.3);
		tile.position.set(0, lift + (1 - k) * -0.6 + Math.sin(l * 1.4) * 0.05, (1 - k) * -7);
		tile.rotation.set(0.12 + Math.sin(l * 0.9) * 0.06, (1 - k) * -Math.PI * 3 - 0.32 + Math.sin(l * 0.6) * 0.18, (1 - k) * 0.4);
		tile.scale.setScalar((0.4 + 0.6 * K.clamp(k, 0, 1.2)) * (1 + kick));
		for (const o of orbs) {
			const e = spring(K, l - o.at, 2.4, 0.5);
			const a = o.a + l * o.sp;
			o.m.position.set(Math.cos(a) * o.r, lift + Math.sin(a) * o.r * 0.35 + Math.sin(a) * o.tilt, Math.sin(a) * 0.9);
			o.m.rotation.set(l * 1.3 + o.a, l * 0.9, 0);
			o.m.scale.setScalar(Math.max(0.001, e));
		}
		if (glyphs.length) riseGlyphs(glyphs, l, { at: 0.55, stagger: 0.03 });
		paint(scene, camera);
	};
};

// A laptop and a tablet from model files have files of their own (./laptop3d.mjs,
// ./ipad3d.mjs), which
// draw with the helpers exported below.
sceneFactories.laptop3d = (given) => laptop3d(given);
sceneFactories.ipad3d = (given) => ipad3d(given);
sceneFactories.phone3d = (given) => phone3d(given);
sceneFactories["trash-drop"] = (given) => trashDrop(given);
sceneFactories["kinetic-matter-words"] = (given) => kineticMatterWords(given);
sceneFactories.synth3d = (given) => synth3d(given);

export {sceneFactories};
// What a scene of another file needs to draw in the same WebGL context
// (scenes/laptop3d.mjs): the shared renderer, a scene's own canvas, the lights.
export {shared as renderer3d, output as output3d, lights as lights3d, imageTexture};
export default sceneFactories;
