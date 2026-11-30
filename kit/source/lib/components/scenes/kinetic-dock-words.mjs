import metadata from '../metadata.mjs';
import {DOCK_ICONS, dockIcon} from '../dock-icons.mjs';

const inOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const soft = (x) => x * x * (3 - 2 * x);
// Past its place and back, slow at both ends.
const over = (x) => inOut(x) + 0.09 * Math.sin(Math.PI * x) * x;

// The two colours of a picture: its strongest one, lighter and deeper. White and grey when it has none.
function coloursOf(image) {
	const canvas = document.createElement("canvas");
	canvas.width = canvas.height = 32;
	const g = canvas.getContext("2d", { willReadFrequently: true });
	g.drawImage(image, 0, 0, 32, 32);
	const { data } = g.getImageData(0, 0, 32, 32);
	let sum = [0, 0, 0], weight = 0;
	for (let i = 0; i < data.length; i += 4) {
		const [r, v, b, a] = data.subarray(i, i + 4), most = Math.max(r, v, b), w = most ? ((most - Math.min(r, v, b)) / most) ** 2 * most * a : 0;
		sum = [sum[0] + r * w, sum[1] + v * w, sum[2] + b * w];
		weight += w;
	}
	if (weight < 32 * 32 * 255) return ["#ffffff", "#9aa0ac"];
	const deep = sum.map((c) => c / weight), hex = (rgb) => `#${rgb.map((c) => Math.round(c).toString(16).padStart(2, "0")).join("")}`;
	return [hex(deep.map((c) => c + (255 - c) * 0.55)), hex(deep)];
}

/**
 * A dock of apps: the icons pour out of one another and the bar opens under
 * them, a pointer runs along it, every icon growing as it passes, clicks the app
 * it stops at, and that icon hops, the dock closes in behind that icon, and the picture goes
 * into it, through a ring of its light, to a line of text. All of it is vector:
 * elements and SVG (components/dock-icons.mjs, Phosphor's icons), and the launched
 * app's icon can be the film's own. Ours, after one move of Apple's Creator
 * Studio film (SOURCE.json). Every frame comes from the scene's time alone.
 */
export const factory = ({ p, cam, fg, K }) => {
	const { W, H, el, set, px, clamp } = K;
	const s = p.scene, def = metadata["kinetic-dock-words"];
	const t = def.times(s, p.ldur ?? p.dur, p.beatLen);
	const { apps, open } = def.row(s, W / H);
	const n = apps.length;
	const span = (l, from, to) => clamp((l - from) / Math.max(1e-6, to - from), 0, 1);
	// The dock's measures: at rest it takes most of the frame's width.
	const GAP = 0.24, PAD = 0.3, RISE = 0.62;
	const base = Math.min((W * 0.9) / (n + (n - 1) * GAP + 2 * PAD + RISE * 2.1), H * 0.17);
	const gap = base * GAP, pad = base * PAD;
	const stage = el("div", "", cam);
	set(stage, { position: "absolute", left: px(W / 2), top: px(H / 2), width: "0", height: "0" });
	const bar = el("div", "", stage);
	set(bar, { position: "absolute", background: "linear-gradient(180deg, rgba(64,62,66,.62), rgba(34,33,36,.72))", boxShadow: `inset 0 ${px(base * 0.012)} 0 rgba(255,255,255,.2), inset 0 0 0 ${px(base * 0.01)} rgba(255,255,255,.1)` });
	const image = s.image ? K.images[s.image] : null;
	const glowOf = (colour) => `radial-gradient(circle at 50% 56%, ${colour}88, ${colour}00 62%)`;
	const paintOwn = (colours) => { set(tiles[open].glow, { background: glowOf(colours[1]) }); lightOf(colours); };
	const tiles = apps.map((name, i) => {
		const node = el("div", "", stage), colours = DOCK_ICONS[name].colours;
		// Dark glass with a lit rim.
		set(node, { position: "absolute", background: `linear-gradient(160deg, color-mix(in srgb, #454246, ${colours[1]} 26%) 0%, color-mix(in srgb, #232225, ${colours[1]} 14%) 46%, #131315 100%)`, overflow: "hidden" });
		const glow = el("div", "", node);
		set(glow, { position: "absolute", inset: "-20%", background: glowOf(colours[1]), opacity: "0" });
		const art = el("div", "", node);
		set(art, { position: "absolute", left: "9.5%", top: "9.5%", width: "81%", height: "81%" });
		if (i === open && image) {
			const picture = el("img", "", art);
			picture.alt = "";
			picture.src = image.src;
			K.defer(picture.decode().then(() => paintOwn(coloursOf(picture)), () => {}));
			set(art, s.tile === "full" ? { left: "0", top: "0", width: "100%", height: "100%" } : { left: "17%", top: "17%", width: "66%", height: "66%" });
			set(picture, { width: "100%", height: "100%", objectFit: s.tile === "full" ? "cover" : "contain", display: "block" });
		} else art.innerHTML = dockIcon(name, `${K.uid("dock")}-${i}`);
		const rim = el("div", "", node);
		set(rim, { position: "absolute", inset: "0", pointerEvents: "none" });
		return { node, glow, art, rim, colours };
	});
	// The way through the launched icon: a hole of black that opens in its middle, with a ring of its light round it.
	const target = tiles[open];
	const ring = el("div", "", target.node);
	set(ring, { position: "absolute", left: "50%", top: "50%", borderRadius: "50%", translate: "-50% -50%" });
	const band = el("div", "", ring);
	set(band, { position: "absolute", inset: "4.5%", borderRadius: "50%" });
	// The light of the way through is the icon's own: of the set's icon at once, of the film's picture when it is there.
	const lightOf = ([light, deep]) => {
		set(ring, { background: `conic-gradient(from 210deg, #fff, ${light}, ${deep}, ${light}, #fff)` });
		set(band, { background: `linear-gradient(200deg, ${deep}, #0b0b0d 82%)` });
	};
	lightOf(target.colours);
	const hole = el("div", "", ring);
	set(hole, { position: "absolute", inset: "17%", borderRadius: "50%", background: "#000" });
	// The pointer that runs along the dock and clicks: a vector, its tip at the node's own corner.
	let pointer = null, tip = base * 0.42;
	if (s.pointer !== false) {
		pointer = el("div", "", stage);
		set(pointer, { position: "absolute", width: px(tip), height: px(tip * 1.5), zIndex: "60", opacity: "0", transformOrigin: "0 0", filter: `drop-shadow(0 ${px(tip * 0.06)} ${px(tip * 0.1)} rgba(0,0,0,.55))` });
		pointer.innerHTML = '<svg viewBox="0 0 24 36" width="100%" height="100%" aria-hidden="true" style="display:block;overflow:visible"><path d="M1 1v25.500l6-5.700 4.300 10.200 5-2.100-4.300-10h8.500z" fill="#0c0c0e" stroke="#fff" stroke-width="2" stroke-linejoin="round"/></svg>';
	}
	// The line that is read through it.
	let line = null;
	if (s.text) {
		const wrap = el("div", "center", cam);
		line = el("div", "bold", wrap, s.text);
		set(line, { color: fg, textAlign: "center", opacity: "0" });
		K.design.fitSize(line, K.safe.w * 0.8, K.safe.h * (W > H * 1.2 ? 0.3 : 0.26), "display");
	}
	// Where every icon stands when the hover is at `at` (its index, or far away) with `lift` of its strength.
	// It runs to the app from the end of the dock that is farther from it.
	const starts = open >= (n - 1) / 2 - 0.6 ? 0 : n - 1;
	const laid = (at, lift) => {
		const sizes = apps.map((_, i) => base * (1 + RISE * lift * Math.exp(-(((i - at) / 1.25) ** 2))));
		const wide = sizes.reduce((sum, size) => sum + size, 0) + gap * (n - 1);
		let x = -wide / 2;
		return { wide, rows: sizes.map((size) => { const row = { x: x + size / 2, size }; x += size + gap; return row; }) };
	};
	const middle = (n - 1) / 2, floor = base * 0.5;
	return (l) => {
		// The hover comes in over the first icon and runs to the one it opens.
		const along = inOut(span(l, t.hover, t.launch)), lift = soft(span(l, t.hover - (t.launch - t.hover) * 0.25, t.hover + (t.launch - t.hover) * 0.25));
		const at = starts + (open - starts) * along;
		const { wide, rows } = laid(at, lift);
		const gather = inOut(span(l, t.land, t.land + (t.through - t.land) * 0.5)), dive = span(l, t.land + (t.through - t.land) * 0.26, t.through);
		const hop = Math.sin(Math.PI * span(l, t.launch, t.land)), squash = Math.sin(Math.PI * span(l, t.land, t.land + (t.through - t.land) * 0.28)) * 0.05;
		// A slow push towards it all, from a wider view while the icons pour.
		const near = (1.16 - 0.16 * inOut(span(l, 0, t.poured * 1.4))) * (1 + 0.1 * gather);
		const own = rows[open];
		if (pointer) {
			// On the icons' middles, between them as it passes; it comes from below and leaves as the dock closes.
			const i = Math.min(n - 2, Math.max(0, Math.floor(at))), k = clamp(at - i, 0, 1), over0 = rows[i].x + (rows[i + 1].x - rows[i].x) * k;
			const come = inOut(span(l, t.poured * 0.75, t.hover + (t.launch - t.hover) * 0.08)), leave = inOut(span(l, t.land, t.land + (t.through - t.land) * 0.4));
			const press = Math.sin(Math.PI * span(l, t.launch - 0.09, t.launch + 0.09));
			const x = over0 + base * (starts ? -1.1 : 1.1) * (1 - come) + base * 0.5 * leave, y = floor - base * 0.34 + base * 2.1 * (1 - come) + base * 1.3 * leave;
			set(pointer, { left: px(x), top: px(y), opacity: (soft(clamp(come * 2.4, 0, 1)) * (1 - soft(leave))).toFixed(3), scale: (1 - 0.16 * press).toFixed(4) });
		}
		// The launched icon goes to the middle of the frame as the dock closes, and the picture goes into it.
		const full = Math.hypot(W, H) * 1.7, size = own.size * (1 + 0.5 * gather), grown = size * (full / size) ** (inOut(dive));
		const y0 = floor - own.size / 2 - hop * base * 0.5;
		const cx = own.x * (1 - gather), cy = y0 * (1 - gather);
		set(stage, { scale: near.toFixed(4) });
		const opened = over(span(l, 0, t.poured)), gone = span(gather, 0.35, 0.95);
		const barWide = (wide + 2 * pad) * (0.35 + 0.65 * opened) * (1 - 0.72 * gather) , barTall = base + 2 * pad * 0.72;
		set(bar, { left: px(cx * gather - barWide / 2 + 0), top: px(floor - base - pad * 0.72), width: px(barWide), height: px(barTall), borderRadius: px(base * 0.3), opacity: (soft(span(l, 0, t.poured * 0.6)) * (1 - gone)).toFixed(3) });
		tiles.forEach((tile, i) => {
			const row = rows[i], far = Math.abs(i - middle) / Math.max(1, middle);
			// Poured out of the middle, the outer ones a little later.
			const out = over(span(l, t.poured * (0.18 * far - 0.16), t.poured * (0.72 + 0.28 * far)));
			const is = i === open;
			const closing = is ? 0 : inOut(clamp(gather * 1.5 - 0.12 * (n - Math.abs(i - open)) / n, 0, 1));
			let x = row.x * out, side = row.size;
			if (is) { x = cx * (gather ? 1 : out); side = grown; }
			else { x += (cx - x) * closing; side *= 1 - 0.22 * closing; }
			const y = is ? (gather || hop ? cy : floor - side / 2) : floor - side / 2 - (floor - base * 0.5) * closing + cy * 0.6 * closing;
			const radius = side * 0.27;
			set(tile.node, { left: px(x - side / 2), top: px(y - side / 2), width: px(side), height: px(side), borderRadius: px(radius), zIndex: is ? "40" : String(30 - Math.round(Math.abs(i - (gather ? open : middle)) * 2)),
				scale: is && squash ? `${(1 + squash).toFixed(4)} ${(1 - squash).toFixed(4)}` : "none",
				opacity: (soft(span(l, t.poured * (0.1 * far - 0.3), t.poured * (0.14 + 0.1 * far))) * (is ? 1 : 1 - soft(span(closing, 0.7, 1)))).toFixed(3),
				boxShadow: `0 ${px(side * 0.05)} ${px(side * 0.16)} rgba(0,0,0,.45)` });
			// Lit while the icons pour and while a hover is on it; the launched one at its hop.
			const lit = Math.max(1 - span(l, t.poured * 0.5, t.poured * 1.5), is ? hop : 0, 0.5 * lift * Math.exp(-(((i - at) / 0.8) ** 2)));
			set(tile.glow, { opacity: clamp(lit, 0, 1).toFixed(3) });
			set(tile.rim, { borderRadius: px(radius), boxShadow: `inset 0 0 0 ${px(Math.max(1, side * 0.011))} rgba(255,255,255,${(0.16 + 0.12 * lit).toFixed(3)}), inset 0 ${px(side * 0.022)} ${px(side * 0.03)} rgba(255,255,255,${(0.14 + 0.2 * lit).toFixed(3)})` });
		});
		// Into the icon: its own hole opens faster than it grows, until the frame is inside it.
		// The hole is the size of the icon's picture, and a little more as the frame comes into it.
		const through = inOut(span(dive, 0.1, 0.8)), hoop = grown * (0.74 + 0.24 * dive) * through;
		set(ring, { width: px(hoop), height: px(hoop), opacity: through > 0.001 ? "1" : "0" });
		set(target.art, { opacity: (1 - soft(span(through, 0.5, 0.9))).toFixed(3) });
		if (line) {
			const seen = inOut(span(l, t.through - (t.through - t.land) * 0.44, t.through));
			set(line, { opacity: seen.toFixed(3), scale: (0.62 + 0.38 * seen + 0.03 * inOut(span(l, t.through, p.ldur ?? p.dur))).toFixed(4) });
		}
	};
};
