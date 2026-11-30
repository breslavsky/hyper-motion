import metadata from '../metadata.mjs';
import {CRAFTS, chance, letterShape} from '../kinetic-craft.mjs';

const inOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const soft = (x) => x * x * (3 - 2 * x);
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/**
 * A line whose every letter is made by a creative tool of its own: one is
 * drawn by a pencil, one is a sticker, one is modelled in clay, one is a
 * sound between two handles (components/kinetic-craft.mjs). They come in out
 * of order, live for a moment all together, and out of order again turn into
 * the plain letters of the line, the last of them on a beat. The line itself
 * is text of the film's font, fitted and measured as any other; the crafts are
 * painted over it from each glyph's own shape, so any words of any script can
 * be dressed. Ours, after the opening of Apple's Creator Studio film
 * (SOURCE.json). Every frame comes from the scene's time alone.
 */
export const factory = ({ p, cam, fg, K }) => {
	const { W, H, el, set, px, clamp } = K;
	const s = p.scene, def = metadata["kinetic-craft-words"];
	const t = def.times(s, p.ldur ?? p.dur, p.beatLen);
	const wrap = el("div", "center", cam);
	const line = el("div", "bold", wrap);
	set(line, { position: "relative", color: fg, textAlign: "center" });
	// The words stand in their own script's order.
	line.setAttribute("dir", "auto");
	// A word is never broken: its letters stand in a block of their own.
	const parts = def.dress(s.text).map((unit) => ({ ...unit }));
	let word = null;
	for (const part of parts) {
		if (part.unit === " ") { word = null; line.append(" "); continue; }
		if (!word) { word = el("span", "", line); set(word, { display: "inline-block", whiteSpace: "nowrap" }); }
		part.node = el("span", "", word, part.unit);
		set(part.node, { display: "inline-block", whiteSpace: "pre" });
	}
	const tall = W <= H * 1.2, widest = K.safe.w * (tall ? 0.84 : 0.7), tallest = K.safe.h * (tall ? 0.3 : 0.34), scale = K.scale || 1;
	K.design.fitSize(line, widest, tallest, "display");
	// The ladder stops short of a short line's room: it is then set as large as its length lets it be.
	const stepped = parseFloat(getComputedStyle(line).fontSize) || 48, fitted = line.getBoundingClientRect(), range = document.createRange();
	range.selectNodeContents(line);
	const inked = range.getBoundingClientRect();
	const most = (tall ? W * 0.2 : H * 0.23) / stepped;
	const grown = Math.max(1, Math.min(most, widest / (inked.width / scale), tallest / (fitted.height / scale)));
	K.design.forSurface(grown).apply(line, "display", { step: Number(line.dataset.designStep) });
	set(line, { maxWidth: px(widest * 1.04) });
	const style = getComputedStyle(line), em = parseFloat(style.fontSize) || stepped * grown;
	const font = `${style.fontStyle} ${style.fontWeight} 100px ${style.fontFamily}`;
	// Where every letter stands when the line is plain: its left edge and its baseline, from the line's corner.
	const corner = line.getBoundingClientRect();
	const letters = parts.filter((part) => part.node);
	for (const part of letters) {
		const probe = el("span", "", part.node);
		set(probe, { display: "inline-block", width: "0", height: "0", verticalAlign: "baseline" });
		const box = part.node.getBoundingClientRect(), base = probe.getBoundingClientRect();
		Object.assign(part, { x: (box.left - corner.left) / scale, y: (base.bottom - corner.top) / scale, wide: box.width / scale });
		probe.remove();
	}
	const width = corner.width / scale, height = corner.height / scale;
	for (const part of letters) { part.shape = letterShape(line.ownerDocument, part.unit, font); part.random = Math.floor(chance(part.n * 7919 + 17)() * 1e9); }
	// The crafts are painted on one canvas over the line, with room around it for what runs over its letters.
	const room = em * 0.75, k = (K.previewScale ?? 1);
	const canvas = document.createElement("canvas");
	canvas.width = Math.ceil((width + 2 * room) * k); canvas.height = Math.ceil((height + 2 * room) * k);
	canvas.setAttribute("aria-hidden", "true");
	set(canvas, { position: "absolute", left: px(-room), top: px(-room), width: px(width + 2 * room), height: px(height + 2 * room), maxWidth: "none", pointerEvents: "none", zIndex: "-1" });
	// Under the letters: a letter stands up in its craft's colour before the craft is gone.
	set(line, { isolation: "isolate" });
	line.prepend(canvas);
	const g = canvas.getContext("2d"), plain = rgb(/^#[0-9a-f]{6}$/i.test(fg) ? fg : "#f5f5f7");
	// While it is dressed the line is a little wider, letter from letter; it closes as it is undressed.
	const middle = width / 2;
	return (l) => {
		const closed = inOut(clamp((l - t.undress) / Math.max(1e-6, t.land - t.undress), 0, 1));
		const apart = 0.07 * (1 - closed), near = 1 + 0.05 * (1 - inOut(clamp(l / Math.max(1e-6, t.land), 0, 1)));
		set(line, { scale: near.toFixed(4) });
		g.setTransform(1, 0, 0, 1, 0, 0);
		g.clearRect(0, 0, canvas.width, canvas.height);
		for (const part of letters) {
			const { in: from, dressed, out, plain: done } = t.letters[part.n], craft = CRAFTS[part.craft];
			const come = clamp((l - from) / Math.max(1e-6, dressed - from), 0, 1), go = clamp((l - out) / Math.max(1e-6, done - out), 0, 1);
			const shift = (part.x + part.wide / 2 - middle) * apart;
			// Undressing: the craft draws in and goes, the letter stands up in the craft's colour, the colour goes.
			const q = clamp((go - 0.1) / 0.42, 0, 1), stand = soft(clamp(go / 0.22, 0, 1)), white = inOut(clamp((go - 0.35) / 0.65, 0, 1));
			const ink = rgb(craft.ink).map((c, i) => Math.round(c + (plain[i] - c) * white));
			const over = 1 + 0.14 * Math.sin(Math.PI * clamp(go / 0.6, 0, 1));
			set(part.node, { opacity: stand.toFixed(3), color: `rgb(${ink.join(" ")})`, translate: `${px(shift)} 0`, scale: over.toFixed(4) });
			if (come <= 0 || q >= 1) continue;
			const unit = em / 100;
			g.setTransform(k * unit, 0, 0, k * unit, (room + part.x + shift) * k, (room + part.y) * k);
			g.font = font; g.textBaseline = "alphabetic"; g.textAlign = "left"; g.direction = "ltr"; g.lineJoin = "round"; g.lineCap = "butt"; g.setLineDash([]); g.filter = "none";
			const [mx, my] = part.shape.mid, shrink = 1 - 0.14 * soft(q);
			g.translate(mx, my); g.scale(shrink, shrink); g.translate(-mx, -my);
			g.globalAlpha = 1;
			g.save();
			craft.draw(layered(g, 1 - soft(q)), part.shape, { p: come, t: Math.max(0, l - from), q, unit: unit * k, random: chance(part.random) });
			g.restore();
		}
	};
};

// The same context, whose every alpha is taken a share of: a craft sets its own as it likes and still goes out as one.
function layered(g, share) {
	if (share >= 1) return g;
	let own = 1;
	g.globalAlpha = share;
	return new Proxy(g, {
		get: (target, name) => {
			if (name === "globalAlpha") return own;
			if (name === "restore") return () => { target.restore(); own = target.globalAlpha / share; };
			const value = target[name];
			return typeof value === "function" ? value.bind(target) : value;
		},
		set: (target, name, value) => {
			if (name === "globalAlpha") { own = value; target.globalAlpha = value * share; } else target[name] = value;
			return true;
		},
	});
}
