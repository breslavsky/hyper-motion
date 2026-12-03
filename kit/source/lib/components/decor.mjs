// Independent component support. Adapted with preserved source mathematics; see SOURCE.json.
export function createDecor({ maths, dom, moves, layers }) {
const { clamp, expoOut, hash, lum, alpha } = maths;
	const { el, set, px, plain } = dom;

	/**
	 * The decoration of a film. `film` is { W, H, S, plan, stage, M }: its size and scale, its plan
	 * (the look of the scene being built, the palette, the beat), the stage element the overlays
	 * are added to, and its feel. Returns decorate(root, ps) -> draw(l), letterboxBar() and
	 * buildOverlays() -> the overlays as functions (t, ps) to call at every frame.
	 */
	const of = (film) => {
		const { W, H, S, plan, stage } = film;
		const beatKick = (t, k = 8) => moves.beatKick(t, k, plan.beat);
		const { particleField } = layers.of(film);

		/** Style decorations behind a scene's content. Returns a draw(l) for any that move. */
		const decorate = (root, ps) => {
			const look = plan.look ?? {};
			// A plain scene keeps the style's colours and type but none of its decoration.
			const deco = ps.scene.plain ? {} : (look.deco ?? {});
			const bgHex = ps.bg === "sky" ? plan.palette.sky : ps.bg;
			const dark = lum(bgHex) < 0.18;
			const draws = [];
			if (deco.grid) {
				// Drafting grid: 60 px cells, every fifth line stronger. Ink depends on the paper.
				const g = el("div", "deco", root);
				const blue = lum(bgHex) < 0.3 && !dark;
				const ink = dark ? plan.palette.lime : blue ? "#ffffff" : plan.palette.electric;
				const cell = 60 * S;
				set(g, {
					backgroundImage: [
						`linear-gradient(${alpha(ink, 0.26)} 1px, transparent 1px)`,
						`linear-gradient(90deg, ${alpha(ink, 0.26)} 1px, transparent 1px)`,
						`linear-gradient(${alpha(ink, 0.12)} 1px, transparent 1px)`,
						`linear-gradient(90deg, ${alpha(ink, 0.12)} 1px, transparent 1px)`,
					].join(","),
					backgroundSize: `${px(cell * 5)} ${px(cell * 5)}, ${px(cell * 5)} ${px(cell * 5)}, ${px(cell)} ${px(cell)}, ${px(cell)} ${px(cell)}`,
					backgroundPosition: "center center",
				});
			}
			if (deco.glow && dark) {
				// Luminous light behind dark scenes: soft blobs in the style's accents, drifting.
				const cols = [plan.palette.electric, plan.palette.lilac, plan.palette.coral];
				const blobs = cols.map((c, i) => {
					const b = el("div", "deco", root);
					const r = (0.55 + hash(i + ps.index * 3) * 0.35) * Math.max(W, H);
					set(b, { inset: "auto", width: px(r), height: px(r), borderRadius: "50%", background: `radial-gradient(circle, ${alpha(c, 0.5)} 0%, ${alpha(c, 0)} 65%)` });
					return { b, r, x: hash(i * 7.3 + ps.index) * W, y: hash(i * 3.9 + ps.index * 2) * H, sp: (hash(i * 2.2) - 0.5) * 120 * S };
				});
				draws.push((l) => {
					for (const k of blobs) set(k.b, { left: px(k.x - k.r / 2 + l * k.sp), top: px(k.y - k.r / 2 - l * k.sp * 0.5) });
				});
			}
			const typeLed = ["title", "fullbleed", "endcard", "logo3d", "icon3d", "slam", "counter", "swap", "highlight"].includes(ps.scene.type);
			if (deco.sunburst && typeLed) {
				// Op-art sunburst turning continuously behind type-led scenes.
				const sb = el("div", "deco", root);
				const ray = lum(bgHex) < 0.4 ? "rgba(255,255,255,0.09)" : "rgba(0,0,0,0.07)";
				const d = Math.hypot(W, H) * 1.1;
				set(sb, { inset: "auto", left: px(W / 2 - d / 2), top: px(H / 2 - d / 2), width: px(d), height: px(d), borderRadius: "50%", background: `repeating-conic-gradient(${ray} 0deg 6deg, transparent 6deg 15deg)` });
				draws.push((l) => set(sb, { transform: `rotate(${(l * 9 + ps.index * 17).toFixed(3)}deg)` }));
			}
			if (deco.mesh) {
				// Mesh-gradient light, the way a studio lights a dark set: a few wide fields of light held
				// at the edges of the frame (a cool key high on one side, a fill on the other, a small warm
				// one low), each fading out over a long eased ramp so no circle or rim is ever seen, a soft
				// sheen from above on paper and corners that fall away. On a dark ground the fields add up as light
				// does (screen), so where two meet the colour stays clean instead of turning grey. They
				// drift a little on the film's own clock, the same for every scene: a cut keeps the light
				// where it was.
				const M = Math.max(W, H);
				const lit = lum(bgHex);
				// A coloured dark ground (the look's electric) takes the light more softly than ink does.
				const k = dark ? clamp(1 - lit * 3, 0.45, 1) : 1;
				const pal = plan.palette;
				const fields = [
					// colour, centre (share of W, H), size (share of M), peak alpha on dark / light, phase
					[pal.electric, 0.2, 0.06, 1.45, 1.05, 0.95, 0.3, 0.4],
					[pal.lilac, 0.92, 0.36, 1.0, 0.9, 0.62, 0.32, 2.1],
					[pal.coral ?? pal.peach, 0.62, 1.04, 1.0, 0.62, 0.58, 0.22, 4.3],
				];
				const ramp = (c, a) => `radial-gradient(closest-side, ${alpha(c, a)} 0%, ${alpha(c, a * 0.74)} 20%, ${alpha(c, a * 0.42)} 44%, ${alpha(c, a * 0.15)} 70%, ${alpha(c, 0)} 100%)`;
				const lights = fields.map(([c, fx, fy, sw, sh, ad, al, ph]) => {
					const b = el("div", "deco", root);
					const w = sw * M, h = sh * M;
					set(b, { inset: "auto", left: px(fx * W - w / 2), top: px(fy * H - h / 2), width: px(w), height: px(h), background: ramp(c, dark ? ad * k : al), mixBlendMode: dark ? "screen" : "normal", willChange: "transform" });
					return { b, ph };
				});
				// Paper takes a soft white light from above; on a dark ground a white haze would only grey it.
				if (!dark) set(el("div", "deco", root), { background: "radial-gradient(ellipse 70% 50% at 50% -6%, rgba(255,255,255,0.5) 0%, rgba(255,255,255,0) 100%)" });
				const fall = el("div", "deco", root);
				const corner = dark ? "rgba(0,0,0,0.55)" : alpha(pal.ink, 0.07);
				set(fall, { background: `radial-gradient(ellipse 85% 80% at 50% 45%, rgba(0,0,0,0) 55%, ${corner} 100%)` });
				draws.push((l) => {
					const t = ps.start + l;
					for (const { b, ph } of lights) {
						const x = Math.sin(t * 0.19 + ph) * 0.05 * W;
						const y = Math.cos(t * 0.16 + ph * 1.3) * 0.05 * H;
						const s = 1 + 0.04 * Math.sin(t * 0.13 + ph * 0.7);
						set(b, { transform: `translate(${px(x)}, ${px(y)}) scale(${s.toFixed(4)})` });
					}
				});
			}
			if (deco.spotlight) {
				// Premium dark: one soft overhead light, a faint floor glow and a dotted grid fading
				// out from the centre, so dark scenes have depth instead of flat black.
				const beam = el("div", "deco", root);
				set(beam, { background: `radial-gradient(ellipse 55% 60% at 50% -8%, ${alpha("#ffffff", 0.13)} 0%, ${alpha(plan.palette.electric, 0.08)} 38%, transparent 70%)` });
				const floor = el("div", "deco", root);
				set(floor, { background: `radial-gradient(ellipse 60% 35% at 50% 108%, ${alpha(plan.palette.lilac, 0.16)} 0%, transparent 70%)` });
				const dots = el("div", "deco", root);
				set(dots, { backgroundImage: `radial-gradient(circle, ${alpha("#ffffff", 0.09)} 1px, transparent 1.5px)`, backgroundSize: `${px(34 * S)} ${px(34 * S)}`, maskImage: "radial-gradient(ellipse 70% 60% at 50% 45%, #000 0%, transparent 75%)", webkitMaskImage: "radial-gradient(ellipse 70% 60% at 50% 45%, #000 0%, transparent 75%)" });
				draws.push((l) => {
					set(beam, { opacity: (0.85 + 0.15 * Math.sin(l * 1.3 + ps.index)).toFixed(3) });
					set(dots, { backgroundPosition: `${px(l * 6 * S)} ${px(l * -4 * S)}` });
				});
			}
			if (deco.aurora) {
				// Premium light: two big soft lights in the accent colours, drifting slowly.
				const cols = [plan.palette.electric, plan.palette.lilac];
				const blobs = cols.map((c, i) => {
					const b = el("div", "deco", root);
					const r = (0.75 + hash(i * 3.1 + ps.index) * 0.3) * Math.max(W, H);
					set(b, { inset: "auto", width: px(r), height: px(r), borderRadius: "50%", background: `radial-gradient(circle, ${alpha(c, 0.32)} 0%, ${alpha(c, 0)} 62%)` });
					const side = (i + ps.index) % 2 ? 1 : -1;
					return { b, r, x: W / 2 + side * W * 0.42, y: H * (i ? 0.85 : 0.1) };
				});
				draws.push((l) => {
					for (const [i, k] of blobs.entries()) set(k.b, { left: px(k.x - k.r / 2 + Math.sin(l * 0.5 + i) * 60 * S), top: px(k.y - k.r / 2 + Math.cos(l * 0.4 + i) * 40 * S) });
				});
			}
			if (deco.halftone) {
				// Print dots, biggest in one corner and fading out across the frame.
				const h = el("div", "deco", root);
				const ink = lum(bgHex) < 0.35 ? "rgba(255,255,255,0.22)" : alpha(plan.palette.ink, 0.16);
				const cell = 26 * S;
				const corner = ["135deg", "315deg", "45deg", "225deg"][ps.index % 4];
				set(h, {
					backgroundImage: `radial-gradient(circle, ${ink} 34%, transparent 36%)`,
					backgroundSize: `${px(cell)} ${px(cell)}`,
					maskImage: `linear-gradient(${corner}, transparent 35%, #000 100%)`,
					webkitMaskImage: `linear-gradient(${corner}, transparent 35%, #000 100%)`,
				});
				draws.push((l) => set(h, { backgroundPosition: `${px(l * 14 * S)} ${px(l * 9 * S)}` }));
			}
			if (deco.scanlines) {
				const sl = el("div", "deco", root);
				set(sl, {
					zIndex: "800",
					backgroundImage: `repeating-linear-gradient(0deg, rgba(0,0,0,0.22) 0 ${px(2 * S)}, transparent ${px(2 * S)} ${px(5 * S)}), radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,0.55) 100%)`,
				});
				const bar = el("div", "deco", root);
				set(bar, { zIndex: "801", inset: "auto", left: "0", width: px(W), height: px(H * 0.18), background: `linear-gradient(transparent, ${alpha(plan.palette.lime, 0.05)}, transparent)` });
				draws.push((l) => {
					set(bar, { top: px(((l * 0.35 + ps.index * 0.3) % 1.2) * H * 1.1 - H * 0.2) });
					set(sl, { opacity: (0.85 + 0.15 * Math.sin(l * 40)).toFixed(3) });
				});
			}
			if (deco.numeral && ps.scene.type !== "fullbleed") {
				const n = el("div", "deco", root, String(ps.index + 1).padStart(2, "0"));
				const ink = lum(bgHex) < 0.4 ? "rgba(255,255,255,0.14)" : "rgba(0,0,0,0.08)";
				set(n, { inset: "auto", left: px(-0.04 * H), bottom: px(-0.12 * H), fontFamily: '"Archivo", sans-serif', fontWeight: "900", fontSize: px(H * 0.62), lineHeight: "1", letterSpacing: "-0.06em", color: ink, fontVariationSettings: '"wdth" 90' });
				draws.push((l) => set(n, { transform: `translateY(${px((1 - expoOut(clamp(l / 0.7))) * H * 0.25)})` }));
			}
			if (deco.leak) {
				// Light leaks: two warm, blown-out blobs sweeping across the frame, breathing.
				const cols = [plan.palette.lime, plan.palette.coral];
				const leaks = cols.map((c, i) => {
					const b = el("div", "deco", root);
					const r = (0.8 + hash(i * 4.3 + ps.index) * 0.5) * Math.max(W, H);
					set(b, { inset: "auto", width: px(r), height: px(r * 0.7), borderRadius: "50%", mixBlendMode: "screen", background: `radial-gradient(ellipse, ${alpha(c, 0.55)} 0%, ${alpha(c, 0.18)} 35%, ${alpha(c, 0)} 68%)` });
					return { b, r, y: (i ? 0.9 : 0.05) * H, dir: (ps.index + i) % 2 ? 1 : -1, ph: hash(i + ps.index * 2.7) * 6 };
				});
				draws.push((l) => {
					for (const k of leaks) {
						const x = W / 2 + k.dir * (-0.75 + ((l * 0.11 + k.ph * 0.1) % 1.5)) * W;
						set(k.b, { left: px(x - k.r / 2), top: px(k.y - k.r * 0.35), opacity: (0.55 + 0.45 * Math.sin(l * 1.7 + k.ph)).toFixed(3) });
					}
				});
			}
			if (deco.sheen) {
				// A soft, wide light drifting slowly across flat paper, the way a lit set breathes, so a
				// plain background is never a frozen frame.
				const sh = el("div", "deco", root);
				const r = Math.max(W, H) * 1.3;
				const glow = dark ? "rgba(255,255,255,0.08)" : lum(bgHex) > 0.7 ? "rgba(255,255,255,0.75)" : "rgba(255,255,255,0.32)";
				const shade = dark ? "rgba(0,0,0,0)" : alpha(plan.palette.ink, lum(bgHex) > 0.7 ? 0.11 : 0.12);
				set(sh, { inset: "auto", width: px(r), height: px(r), borderRadius: "50%", background: `radial-gradient(circle, ${glow} 0%, transparent 55%)` });
				const sd = el("div", "deco", root);
				set(sd, { inset: "auto", width: px(r), height: px(r), borderRadius: "50%", background: `radial-gradient(circle, ${shade} 0%, transparent 60%)` });
				const ph = hash(ps.index * 3.7) * 6.28;
				draws.push((l) => {
					const t = ps.start + l;
					set(sh, { left: px(W * (0.5 + 0.42 * Math.sin(t * 0.55 + ph)) - r / 2), top: px(H * (0.35 + 0.3 * Math.cos(t * 0.47 + ph)) - r / 2) });
					set(sd, { left: px(W * (0.5 - 0.45 * Math.sin(t * 0.5 + ph)) - r / 2), top: px(H * (0.7 - 0.3 * Math.cos(t * 0.53 + ph)) - r / 2) });
				});
			}
			if (deco.rays && (typeLed || ps.scene.type === "endcard" || ps.scene.type === "tiles")) {
				// Saturated rays bursting from the centre, white-hot in the middle, turning slowly.
				const pal = plan.palette;
				const cols = [pal.electric, pal.peach, pal.lilac, pal.coral, pal.sky, pal.butter].filter(Boolean);
				const stops = [];
				const n = 14;
				for (let i = 0; i < n; i++) {
					const a0 = (i * 360) / n;
					const w = 360 / n;
					const c = cols[i % cols.length];
					stops.push(`${c} ${a0.toFixed(2)}deg ${(a0 + w * 0.55).toFixed(2)}deg`, `transparent ${(a0 + w * 0.55).toFixed(2)}deg ${(a0 + w).toFixed(2)}deg`);
				}
				const d = Math.hypot(W, H) * 1.2;
				const r = el("div", "deco", root);
				const mask = "radial-gradient(circle, transparent 9%, rgba(0,0,0,0.35) 18%, #000 42%)";
				set(r, { inset: "auto", left: px(W / 2 - d / 2), top: px(H / 2 - d / 2), width: px(d), height: px(d), borderRadius: "50%", background: `conic-gradient(${stops.join(",")})`, maskImage: mask, webkitMaskImage: mask });
				const glow = el("div", "deco", root);
				set(glow, { background: `radial-gradient(circle at 50% 50%, ${dark ? alpha(pal.butter, 0.5) : "rgba(255,255,255,0.95)"} 0%, transparent 30%)` });
				draws.push((l) => {
					const k = expoOut(clamp(l / 0.6));
					set(r, { opacity: (0.92 * k).toFixed(3), transform: `rotate(${(l * 7 + ps.index * 11).toFixed(3)}deg) scale(${(0.6 + 0.4 * k + 0.03 * beatKick(ps.start + l)).toFixed(4)})` });
				});
			}
			if (deco.particles) draws.push(particleField(root, ps, deco.particles, bgHex, typeLed || ps.scene.type === "endcard"));
			if (deco.fog && dark) {
				// Moody atmosphere: cold haze and a warm one drifting through the dark, and a dim
				// horizon glow low in the frame, so black never reads as empty.
				const fogs = [[plan.palette.electric, 0.13, 0.25, 0.3], [plan.palette.lime, 0.09, 0.75, 0.62], [plan.palette.peach, 0.06, 0.4, 0.85]].map(([c, a, fx, fy], i) => {
					const f = el("div", "deco", root);
					const r = Math.max(W, H) * (0.9 + i * 0.2);
					set(f, { inset: "auto", width: px(r), height: px(r * 0.55), borderRadius: "50%", background: `radial-gradient(ellipse, ${alpha(c, a)} 0%, ${alpha(c, a * 0.4)} 35%, transparent 70%)` });
					return { f, r, fx, fy, ph: hash(i * 7.7 + ps.index) * 6.28 };
				});
				const horizon = el("div", "deco", root);
				set(horizon, { background: `radial-gradient(ellipse 80% 22% at 50% 100%, ${alpha(plan.palette.lime, 0.12)} 0%, transparent 70%)` });
				draws.push((l) => {
					const t = ps.start + l;
					for (const k of fogs) set(k.f, { left: px(W * k.fx + Math.sin(t * 0.13 + k.ph) * W * 0.12 - k.r / 2), top: px(H * k.fy + Math.cos(t * 0.11 + k.ph) * H * 0.06 - k.r * 0.275) });
				});
			}
			const vig = look.post?.vignette;
			if (vig) {
				const v = el("div", "deco", root);
				set(v, { zIndex: "799", background: `radial-gradient(ellipse 75% 70% at 50% 50%, transparent 45%, rgba(0,0,0,${(vig * (dark ? 0.85 : 0.35)).toFixed(3)}) 100%)` });
			}
			return (l) => {
				for (const d of draws) d(l);
			};
		};

		/** Cinema bar height: 2:1 scope on landscape, thin bars on square and vertical. */
		const letterboxBar = () => (W / H > 1.3 ? (H - W / 2) / 2 : H * 0.05);

		/** Overlays on every scene: figure labels and a beat counter, poster crumbs. */
		let overlays = [];
		const buildOverlays = () => {
			overlays = [];
			const deco = plan.look?.deco ?? {};
			const label = (pos) => {
				const n = el("div", "overlay-label", stage);
				const m = 54 * S;
				set(n, { fontSize: px(19 * S), ...(pos.includes("t") ? { top: px(m * 0.8) } : { bottom: px(m * 0.8) }), ...(pos.includes("l") ? { left: px(m) } : { right: px(m) }) });
				return n;
			};
			const total = Math.round(plan.duration / plan.beat);
			const two = (x) => String(x).padStart(2, "0");
			if (deco.corners) {
				const tl = label("tl");
				const br = label("br");
				overlays.push((t, ps) => {
					tl.textContent = `FIG. ${two(ps.index + 1)} — ${ps.scene.type.replace("-", " ")}`;
					br.textContent = `BEAT ${two(Math.min(total, Math.floor(t / plan.beat) + 1))} / ${total}`;
					for (const n of [tl, br]) set(n, { color: alpha(ps.fg, 0.75) });
				});
			}
			if (deco.crumbs) {
				const tl = label("tl");
				const tr = label("tr");
				const bl = label("bl");
				const br = label("br");
				overlays.push((t, ps) => {
					tl.textContent = (plan.brand?.name ?? "").toUpperCase();
					tr.textContent = `${two(ps.index + 1)} / ${two(plan.scenes.length)}`;
					bl.textContent = (plan.brand?.url ?? "").toUpperCase();
					br.textContent = `00:${two(Math.floor(t))}:${two(Math.floor(t * 30) % 30)}`;
					for (const n of [tl, tr, bl, br]) set(n, { color: alpha(ps.fg, 0.7) });
				});
			}
			if (deco.letterbox) {
				// Scope bars that slide in as the film starts.
				const bar = letterboxBar();
				const bars = ["top", "bottom"].map((side) => {
					const b = el("div", "", stage);
					set(b, { position: "absolute", left: "0", width: px(W), height: px(bar), [side]: "0", background: "#000", zIndex: "945", transformOrigin: side === "top" ? "50% 0" : "50% 100%" });
					return b;
				});
				overlays.push((t) => {
					const k = expoOut(clamp(t / 0.9)).toFixed(4);
					for (const b of bars) set(b, { transform: `scaleY(${k})` });
				});
			}
		};

		return { decorate, letterboxBar, buildOverlays: () => (buildOverlays(), overlays) };
	};


return { of };
}
