// Independent component support. Adapted with preserved source mathematics; see SOURCE.json.
export function createLayers({ maths, dom, moves }) {
const { clamp, hash, lum, alpha } = maths;
	const { el, set } = dom;
	const { frac } = moves;

	/**
	 * The layers of a film. `film` is { W, H, S, plan, M }: its size in px and its scale, its plan
	 * (the palette, the beat) and its feel, read when a layer is built; `M` is read again at
	 * every frame, since a scene in a look of its own has a feel of its own.
	 */
	const of = (film) => {
		const { W, H, S, plan } = film;
		const canvasLayer = (parent, z) => moves.canvasLayer(parent, z, W, H);
		const beatKick = (t, k = 8) => moves.beatKick(t, k, plan.beat);

		/** Particle field: stars warping toward the lens, embers rising, dust motes, a confetti burst,
		 *  soft bokeh, or chrome glints. Brightens on every beat. */
		const particleField = (root, ps, kind, bgHex, burst) => {
			const { g, clear } = canvasLayer(root);
			const pal = plan.palette;
			const dark = lum(bgHex) < 0.3;
			const N = { stars: 150, embers: 70, dust: 90, confetti: 110, bokeh: 20, sparks: 46 }[kind] ?? 60;
			const cols = {
				stars: ["#ffffff", "#ffffff", pal.lime, pal.coral, pal.lilac],
				embers: [pal.peach, pal.butter, pal.coral, pal.lime],
				dust: [dark ? "#ffffff" : pal.ink],
				confetti: [pal.coral, pal.electric, pal.butter, pal.lime, pal.lilac, pal.peach].filter((c) => c && c !== bgHex),
				bokeh: [pal.coral, pal.electric, pal.lilac, pal.butter, "#ffffff"],
				sparks: ["#ffffff", pal.lime, pal.electric],
			}[kind];
			const P = Array.from({ length: N }, (_, i) => {
				const h = (k) => hash(i * 17.31 + k * 3.77 + ps.index * 101.3);
				return { a: h(1), b: h(2), c: h(3), d: h(4), e: h(5), col: cols[Math.floor(h(6) * cols.length)] ?? "#fff", i };
			});
			return (l) => {
				const t = ps.start + l;
				const kick = beatKick(t);
				clear();
				if (kind === "stars") {
					const R = Math.hypot(W, H) * 0.6;
					for (const p of P) {
						const z = frac(p.b + l * 0.09 * (0.6 + p.c));
						const ang = p.a * Math.PI * 2;
						const r = z * z * R + 6 * S;
						const x = W / 2 + Math.cos(ang) * r;
						const y = H / 2 + Math.sin(ang) * r * 0.8;
						const tw = 0.6 + 0.4 * Math.sin(t * (2 + p.d * 5) + p.e * 9);
						const s = (0.6 + 2.6 * z) * S * (1 + kick * 0.6);
						g.globalAlpha = clamp(z * 2.2) * tw * (0.55 + 0.45 * kick);
						g.fillStyle = p.col;
						g.beginPath();
						g.arc(x, y, s, 0, Math.PI * 2);
						g.fill();
						if (z > 0.55) {
							// Streaks toward the edges as they rush past.
							const len = (z - 0.55) * 60 * S * (1 + kick * 2);
							g.strokeStyle = p.col;
							g.lineWidth = s * 0.9;
							g.beginPath();
							g.moveTo(x, y);
							g.lineTo(x - Math.cos(ang) * len, y - Math.sin(ang) * len * 0.8);
							g.stroke();
						}
					}
				} else if (kind === "embers") {
					for (const p of P) {
						const u = frac(p.b + l * (0.06 + 0.08 * p.c));
						const x = p.a * W + Math.sin(l * (0.8 + p.d) + p.e * 6) * 50 * S;
						const y = H * (1.08 - u * 1.25);
						const s = (1.5 + p.c * 3.5) * S;
						const fade = Math.sin(u * Math.PI);
						g.fillStyle = p.col;
						g.globalAlpha = fade * 0.18 * (1 + kick);
						g.beginPath();
						g.arc(x, y, s * 4, 0, Math.PI * 2);
						g.fill();
						g.globalAlpha = fade * 0.9;
						g.beginPath();
						g.arc(x, y, s, 0, Math.PI * 2);
						g.fill();
					}
				} else if (kind === "dust") {
					g.fillStyle = cols[0];
					for (const p of P) {
						const x = frac(p.a + l * 0.012 * (p.c - 0.5)) * W;
						const y = frac(p.b - l * 0.01 * (0.3 + p.d)) * H;
						g.globalAlpha = (0.12 + 0.35 * p.e) * (0.6 + 0.4 * Math.sin(t * (1 + p.c * 3) + p.d * 7));
						g.beginPath();
						g.arc(x, y, (0.8 + p.c * 2.2) * S, 0, Math.PI * 2);
						g.fill();
					}
				} else if (kind === "confetti") {
					// Two party cannons fire from the bottom corners (drag + gravity, closed form), then a
					// light drift keeps falling.
					const kD = 1.7;
					const grav = 1.6 * H;
					const vt = grav / kD;
					for (const p of P) {
						let x, y, rot, flip;
						if (burst && p.i < N * 0.7) {
							const dt = l - p.c * 0.18;
							if (dt < 0) continue;
							const side = p.i % 2 ? 1 : -1;
							const vx = -side * (0.25 + 0.55 * p.a) * W;
							const vy = -(1.1 + 0.9 * p.b) * H;
							const e = (1 - Math.exp(-kD * dt)) / kD;
							x = (side > 0 ? W * 1.02 : -W * 0.02) + vx * e;
							y = H * 1.02 + (vy - vt) * e + vt * dt;
							rot = p.d * 6 + dt * (3 + p.e * 8);
							flip = Math.cos(dt * (5 + p.c * 7) + p.a * 6);
						} else {
							const u = frac(p.b + l * (0.07 + 0.06 * p.c));
							x = p.a * W + Math.sin(l * 1.3 + p.d * 6) * 40 * S;
							y = -0.05 * H + u * 1.1 * H;
							rot = p.d * 6 + l * (1 + p.e * 2);
							flip = Math.cos(l * (3 + p.c * 4) + p.a * 6);
							g.globalAlpha = burst ? 0 : 0.85;
							if (burst) continue;
						}
						if (y > H + 40 * S) continue;
						g.globalAlpha = 0.95;
						g.fillStyle = p.col;
						g.save();
						g.translate(x, y);
						g.rotate(rot);
						g.scale(1, flip);
						if (p.e > 0.7) {
							g.beginPath();
							g.arc(0, 0, 6 * S, 0, Math.PI * 2);
							g.fill();
						} else g.fillRect(-9 * S, -5 * S, 18 * S, 10 * S);
						g.restore();
					}
				} else if (kind === "bokeh") {
					g.globalCompositeOperation = dark ? "screen" : "source-over";
					for (const p of P) {
						const r = (50 + p.c * 150) * S;
						const x = (p.a * 1.2 - 0.1) * W + Math.sin(l * 0.25 + p.d * 6) * 80 * S;
						const y = (p.b * 1.2 - 0.1) * H + Math.cos(l * 0.2 + p.e * 6) * 60 * S;
						const gr = g.createRadialGradient(x, y, 0, x, y, r);
						gr.addColorStop(0, alpha(p.col, 0.42));
						gr.addColorStop(0.7, alpha(p.col, 0.22));
						gr.addColorStop(1, alpha(p.col, 0));
						g.globalAlpha = (0.55 + 0.45 * Math.sin(t * 0.8 + p.d * 9)) * (dark ? 0.8 : 0.65);
						g.fillStyle = gr;
						g.beginPath();
						g.arc(x, y, r, 0, Math.PI * 2);
						g.fill();
					}
					g.globalCompositeOperation = "source-over";
				} else if (kind === "sparks") {
					g.globalCompositeOperation = "lighter";
					for (const p of P) {
						const x = (p.a + l * 0.006 * (p.c - 0.5)) * W;
						const y = (p.b + l * 0.004 * (p.d - 0.5)) * H;
						const glint = Math.max(0, Math.sin(t * (0.9 + p.c * 1.6) + p.e * 12)) ** 8 + kick * 0.35 * (p.d > 0.6 ? 1 : 0);
						if (glint < 0.02) continue;
						const s = (10 + p.c * 26) * S * glint;
						g.globalAlpha = clamp(glint);
						g.strokeStyle = p.col;
						g.lineWidth = 1.6 * S;
						g.beginPath();
						g.moveTo(x - s, y);
						g.lineTo(x + s, y);
						g.moveTo(x, y - s);
						g.lineTo(x, y + s);
						g.stroke();
						g.fillStyle = "#ffffff";
						g.beginPath();
						g.arc(x, y, 2.2 * S * glint, 0, Math.PI * 2);
						g.fill();
					}
					g.globalCompositeOperation = "source-over";
				}
				g.globalAlpha = 1;
			};
		};

		return { particleField };
	};


return { of };
}
