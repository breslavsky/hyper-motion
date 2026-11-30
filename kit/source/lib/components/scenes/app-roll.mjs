import metadata from '../metadata.mjs';
import {DOCK_COLOURS, dockIcon} from '../dock-icons.mjs';
import {coloursOf, tileGlass} from '../dock.mjs';

const soft = (x) => x * x * (3 - 2 * x);
// The angle between two rows of the drum, and how fast what turns away grows small.
// The size the rows are measured at, before they are all made one size that fits.
const STEP_SIZE = 4;
const STEP = (34 * Math.PI) / 180, AWAY = 2;
// The rows' colours round the wheel when nothing else says them, in the order they come.
const RUN = ["#a24dff", "#ff4fd0", "#ff3d5e", "#ff7a2f", "#ffd93d", "#4fd83a", "#22e0a6", "#2fd8ff", "#3d8bff", "#8fb4ff"];

/**
 * A drum of names: the apps, the features or the people of something roll up
 * past the middle of the frame, each with its icon and in a colour of its own,
 * the one in the middle large and bright and its neighbours turning away over
 * the drum's edge; the drum starts slowly, runs, slows down and stops on the
 * line they are all part of. Ours, after one move of Apple's Creator Studio film
 * (SOURCE.json). Every frame comes from the scene's time alone.
 */
export const factory = ({ p, cam, fg, accent, palette, K }) => {
	const { W, H, el, set, px, clamp } = K;
	const s = p.scene, def = metadata["app-roll"];
	const t = def.times(s, p.ldur ?? p.dur, p.beatLen);
	const tall = W <= H * 1.2, scale = K.scale || 1;
	const stage = el("div", "", cam);
	set(stage, { position: "absolute", left: px(W / 2), top: px(H / 2), width: "0", height: "0" });
	const items = def.items(s), pictures = s.images ?? [];
	// A palette without the family's lights is one the film chose.
	const chosen = palette && !palette.signTaken ? [...new Set([accent, ...Object.values(palette).filter((value) => typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value))])].filter((colour) => colour !== fg).slice(0, 6) : null;
	const run = chosen?.length ? chosen : RUN;
	// A name is the colour its icon is, unless the film has colours of its own.
	const colourOf = (item, i) => item.color ?? (item.icon && !chosen?.length && !pictures[i] ? DOCK_COLOURS[item.icon][1] : chosen?.length ? run[i % run.length] : run[(def.items(s).length > RUN.length ? i : Math.floor((i * RUN.length) / Math.max(1, def.items(s).length))) % RUN.length]);
	const rowOf = (text, colour, { icon, picture, plain, own } = {}, i = 0) => {
		const node = el("div", "bold", stage);
		set(node, { position: "absolute", display: "flex", alignItems: "center", gap: "0.2em", whiteSpace: "nowrap", color: colour, width: "max-content", lineHeight: "1.2" });
		node.setAttribute("dir", "auto");
		if (icon || picture) {
			const tile = el("span", "", node);
			set(tile, { display: "inline-block", position: "relative", flex: "none", width: "0.92em", height: "0.92em", borderRadius: "0.25em", overflow: "hidden" });
			const glass = (deep) => { const [lit, body, dark] = tileGlass(deep); set(tile, { background: `linear-gradient(160deg, ${lit} 0%, ${body} 46%, ${dark} 100%)`, boxShadow: "inset 0 0 0 0.012em rgba(255,255,255,.2), inset 0 0.02em 0.03em rgba(255,255,255,.18)" }); };
			const art = el("span", "", tile);
			set(art, { position: "absolute", left: "12%", top: "12%", width: "76%", height: "76%" });
			if (picture) {
				const img = el("img", "", art);
				img.alt = ""; img.src = K.images[picture]?.src ?? picture;
				set(img, { width: "100%", height: "100%", objectFit: "contain", display: "block" });
				if (plain) set(tile, { borderRadius: "0", overflow: "visible" }); else K.defer(img.decode().then(() => { const [, deep] = coloursOf(img); glass(deep); if (own) set(node, { color: deep }); }, () => {}));
				if (plain) set(art, { left: "0", top: "0", width: "100%", height: "100%" });
			} else { glass(DOCK_COLOURS[icon][1]); art.innerHTML = dockIcon(icon, `${K.uid("roll")}-${i}`); }
		}
		el("span", "", node, text);
		return node;
	};
	const rows = items.map((item, i) => ({ node: rowOf(item.text, colourOf(item, i), { icon: item.icon, picture: pictures[i], own: !item.color && !chosen?.length }, i), at: i }));
	if (s.text) rows.push({ node: rowOf(s.text, fg, { picture: s.image, plain: true }, items.length), at: t.end, last: true });
	// One size for every row: the widest of them fits the frame in the middle, and three rows stand in its height.
	const widest = K.safe.w * (tall ? 0.94 : 0.72), tallest = K.safe.h * (tall ? 0.115 : 0.26);
	let em = Infinity;
	for (const row of rows) {
		K.design.apply(row.node, "display", { step: STEP_SIZE });
		const size = parseFloat(getComputedStyle(row.node).fontSize) || 48, box = row.node.getBoundingClientRect();
		em = Math.min(em, (size * widest) / (box.width / scale), (size * tallest) / (box.height / scale));
		row.size = size;
	}
	for (const row of rows) {
		K.design.forSurface(em / row.size).apply(row.node, "display", { step: STEP_SIZE });
		const box = row.node.getBoundingClientRect();
		row.w = box.width / scale; row.h = box.height / scale;
		set(row.node, { left: px(-row.w / 2), top: px(-row.h / 2) });
	}
	const radius = (1.02 * em * 1.2) / (Math.sin(STEP) / (1 + AWAY * (1 - Math.cos(STEP))));
	return (l) => {
		const at = def.turnedTo(t, l);
		for (const row of rows) {
			const a = (row.at - at) * STEP, front = Math.cos(clamp(a, -Math.PI / 2, Math.PI / 2));
			const shown = Math.abs(a) < Math.PI / 2 ? front ** 4.4 : 0;
			const near = 1 / (1 + AWAY * (1 - front));
			set(row.node, { opacity: shown < 0.004 ? "0" : shown.toFixed(3), transform: `translateY(${px(Math.sin(a) * radius * near)}) scale(${near.toFixed(4)}, ${(near * (0.35 + 0.65 * front)).toFixed(4)})` });
		}
	};
};
