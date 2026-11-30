// A letter made by a creative tool (scenes/kinetic-craft-words.mjs): drawn by a
// pencil, cut out as a sticker, modelled in clay, framed, sprayed. Everything is
// drawn from the glyph itself, whatever the letter, the font and the script: its
// shape is read from a picture of it (how deep inside every point is, and the
// line a pen would follow), and a craft paints that. Units are hundredths of an
// em from the letter's origin on its baseline, y down. Every frame is a pure
// function of its arguments: chance is a seeded generator.

const RASTER = 1.6, PAD = 22;
const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const span = (t, from, long) => clamp((t - from) / long);
const inOut = x => (x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const soft = x => x * x * (3 - 2 * x);
// Up past its size and back: gathers speed, lands, settles.
const pop = x => (x <= 0 ? 0 : x >= 1 ? 1 : x < .62 ? 1.12 * soft(x / .62) : 1.12 - .12 * soft((x - .62) / .38));
export const chance = seed => {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
};

// ------------------------------------------------------------- the letter

// The squared distance of every point to the nearest zero of `f`, a row at a time (Felzenszwalb and Huttenlocher).
function distances(inside, w, h) {
  const INF = 1e9, d = new Float64Array(w * h);
  for (let i = 0; i < d.length; i++) d[i] = inside[i] ? INF : 0;
  const pass = (n, read, write) => {
    const f = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
    for (let i = 0; i < n; i++) f[i] = read(i);
    let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
    for (let q = 1; q < n; q++) {
      let s;
      do { s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); } while (s <= z[k] && --k >= 0);
      k++; v[k] = q; z[k] = s; z[k + 1] = INF;
    }
    k = 0;
    for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; write(q, (q - v[k]) ** 2 + f[v[k]]); }
  };
  for (let x = 0; x < w; x++) pass(h, y => d[y * w + x], (y, value) => { d[y * w + x] = value; });
  for (let y = 0; y < h; y++) pass(w, x => d[y * w + x], (x, value) => { d[y * w + x] = value; });
  return Float32Array.from(d, Math.sqrt);
}

// The middle line of a shape, one point wide (Zhang and Suen).
function thinned(inside, w, h) {
  const on = Uint8Array.from(inside), at = [-w, -w + 1, 1, w + 1, w, w - 1, -1, -w - 1];
  for (let changed = true; changed;) {
    changed = false;
    for (const odd of [0, 1]) {
      const off = [];
      for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        if (!on[i]) continue;
        const p = at.map(step => on[i + step]), count = p.reduce((a, b) => a + b, 0);
        if (count < 2 || count > 6) continue;
        let turns = 0;
        for (let k = 0; k < 8; k++) if (!p[k] && p[(k + 1) % 8]) turns++;
        if (turns !== 1) continue;
        if (odd ? (p[0] && p[2] && p[6]) || (p[0] && p[4] && p[6]) : (p[0] && p[2] && p[4]) || (p[2] && p[4] && p[6])) continue;
        off.push(i);
      }
      for (const i of off) on[i] = 0;
      changed ||= off.length > 0;
    }
  }
  return on;
}

// The middle line as the strokes of a pen: from an end, straight on through every crossing, until there is nowhere to go.
function walked(line, w, h, depth) {
  const at = [-w, 1, w, -1, -w + 1, w + 1, w - 1, -w - 1], left = Uint8Array.from(line), strokes = [];
  const near = i => at.map(step => i + step).filter(j => line[j]);
  const xy = i => [i % w, Math.floor(i / w)];
  const ends = [];
  for (let i = 0; i < line.length; i++) if (line[i] && near(i).length === 1) ends.push(i);
  ends.sort((a, b) => (a % w + Math.floor(a / w) * .6) - (b % w + Math.floor(b / w) * .6));
  const follow = start => {
    const path = [start];
    left[start] = 0;
    for (;;) {
      const last = path.at(-1), [x, y] = xy(last), back = xy(path[Math.max(0, path.length - 9)]);
      const dx = x - back[0], dy = y - back[1];
      let best = -1, score = -Infinity;
      for (const j of near(last)) {
        if (!left[j]) continue;
        const [nx, ny] = xy(j), value = path.length < 3 ? 0 : ((nx - x) * dx + (ny - y) * dy) / (Math.hypot(nx - x, ny - y) * (Math.hypot(dx, dy) || 1));
        if (value > score) { score = value; best = j; }
      }
      if (best < 0) break;
      left[best] = 0;
      path.push(best);
    }
    // A stroke that starts or stops at another one, or closes on itself, touches it.
    const meet = (i, skip) => near(i).find(j => !left[j] && !skip.includes(j));
    const first = meet(path[0], path.slice(0, 4)), final = meet(path.at(-1), path.slice(-4));
    if (first !== undefined) path.unshift(first);
    if (final !== undefined) path.push(final);
    // A dot of the letter, or any piece of it that touches nothing, is a stroke however short it is.
    return Object.assign(path, {alone: first === undefined && final === undefined});
  };
  for (const end of ends) if (left[end]) strokes.push(follow(end));
  for (let i = 0; i < left.length; i++) if (left[i]) strokes.push(follow(i));
  const deepest = strokes.length ? Math.max(...strokes.flat().map(i => depth[i])) : 0;
  return strokes.filter(path => path.alone || path.length > Math.max(5, deepest * 1.25)).map(path => ({path, free: [near(path[0]).length === 1, near(path.at(-1)).length === 1]}));
}

// A stroke's points in em units, even and smooth, its free ends run out to the letter's own.
function smoothed({path, free}, w, depth, unit) {
  let points = path.map(i => [i % w, Math.floor(i / w)]);
  const reach = [depth[path[0]], depth[path.at(-1)]];
  for (let pass = 0; pass < 10; pass++) points = points.map((p, i) => (i === 0 || i === points.length - 1 ? p : [(points[i - 1][0] + 2 * p[0] + points[i + 1][0]) / 4, (points[i - 1][1] + 2 * p[1] + points[i + 1][1]) / 4]));
  const grow = (a, b, by) => { const long = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; return [a[0] + (a[0] - b[0]) / long * by, a[1] + (a[1] - b[1]) / long * by]; };
  if (points.length === 1) points.push([points[0][0] + .6, points[0][1]]);
  const n = points.length, k = Math.min(n - 1, 8);
  if (free[0]) points.unshift(grow(points[0], points[k], reach[0] * .55));
  if (free[1]) points.push(grow(points.at(-1), points.at(-1 - k), reach[1] * .55));
  const out = [points[0]];
  for (const p of points) if (Math.hypot(p[0] - out.at(-1)[0], p[1] - out.at(-1)[1]) >= 2.4) out.push(p);
  if (out.at(-1) !== points.at(-1)) out.push(points.at(-1));
  if (out.length === 1) out.push(points.at(-1));
  return Object.assign(out.map(([x, y]) => unit(x, y)), {free});
}

// The outline of a shape as closed, smooth lines: one round the whole of it, however many overlapping contours the font drew it with.
function outlines(inside, w, h, unit) {
  const next = new Map(), key = (x, y) => y * (w + 1) + x, solid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && inside[y * w + x];
  const add = (a, b) => { if (next.has(a)) next.get(a).push(b); else next.set(a, [b]); };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!inside[y * w + x]) continue;
    if (!solid(x, y - 1)) add(key(x, y), key(x + 1, y));
    if (!solid(x + 1, y)) add(key(x + 1, y), key(x + 1, y + 1));
    if (!solid(x, y + 1)) add(key(x + 1, y + 1), key(x, y + 1));
    if (!solid(x - 1, y)) add(key(x, y + 1), key(x, y));
  }
  const loops = [];
  for (const start of [...next.keys()]) {
    let at = start, loop = [];
    while (next.get(at)?.length) { loop.push(at); at = next.get(at).pop(); }
    if (loop.length < 8) continue;
    let points = loop.map(i => [i % (w + 1), Math.floor(i / (w + 1))]);
    for (let pass = 0; pass < 4; pass++) points = points.map((p, i) => { const a = points.at(i - 1), b = points[(i + 1) % points.length]; return [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4]; });
    loops.push(points.filter((_, i) => i % 2 === 0).map(([x, y]) => unit(x, y)));
  }
  return loops;
}

const canvasOf = (doc, w, h) => Object.assign(doc.createElement('canvas'), {width: Math.max(1, Math.ceil(w)), height: Math.max(1, Math.ceil(h))});

// What the crafts are drawn from: the letter's box, its depth, the pen's strokes. `font`: a canvas font at 100 px.
export function letterShape(doc, text, font) {
  const probe = canvasOf(doc, 1, 1).getContext('2d');
  probe.font = font;
  const m = probe.measureText(text), box = {x0: -m.actualBoundingBoxLeft, x1: m.actualBoundingBoxRight, y0: -m.actualBoundingBoxAscent, y1: m.actualBoundingBoxDescent, wide: m.width};
  const ox = PAD - box.x0, oy = PAD - box.y0, w = Math.ceil((box.x1 - box.x0 + 2 * PAD) * RASTER), h = Math.ceil((box.y1 - box.y0 + 2 * PAD) * RASTER);
  const shape = {doc, text, font, box, ox, oy, w, h, art: {}, strokes: [], deepest: 0, depth: new Float32Array(0)};
  shape.mid = [(box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2];
  shape.mask = picture(shape, g => { g.fillStyle = '#fff'; g.fillText(text, 0, 0); });
  const inside = coverage(shape.mask);
  shape.depth = distances(inside, w, h).map(d => d / RASTER);
  shape.deepest = shape.depth.reduce((a, b) => Math.max(a, b), 0);
  const inPixels = shape.depth.map(d => d * RASTER);
  shape.strokes = walked(thinned(inside, w, h), w, h, inPixels).map(stroke => smoothed(stroke, w, inPixels, (x, y) => [(x + .5) / RASTER - ox, (y + .5) / RASTER - oy]));
  shape.outlines = outlines(inside, w, h, (x, y) => [x / RASTER - ox, y / RASTER - oy]);
  // As a hand writes: from the top left.
  shape.strokes.sort((a, b) => (a[0][0] + a[0][1] * .5) - (b[0][0] + b[0][1] * .5));
  shape.measured = shape.strokes.map(measured);
  shape.total = shape.measured.reduce((sum, m) => sum + m.long, 0);
  return shape;
}

// A picture the size of the letter's raster, drawn in the letter's own units.
function picture(shape, draw) {
  const canvas = canvasOf(shape.doc, shape.w, shape.h), g = canvas.getContext('2d', {willReadFrequently: true});
  g.setTransform(RASTER, 0, 0, RASTER, shape.ox * RASTER, shape.oy * RASTER);
  g.font = shape.font; g.lineJoin = 'round'; g.lineCap = 'round';
  draw(g);
  return canvas;
}
const coverage = canvas => { const {data} = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height), out = new Uint8Array(canvas.width * canvas.height); for (let i = 0; i < out.length; i++) out[i] = data[i * 4 + 3] > 127 ? 1 : 0; return out; };
const outline = (g, shape) => { g.beginPath(); for (const loop of shape.outlines) { loop.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); } g.stroke(); };
const place = (g, shape, canvas) => g.drawImage(canvas, -shape.ox, -shape.oy, shape.w / RASTER, shape.h / RASTER);
const kept = (shape, name, make) => (shape.art[name] ??= make());

function measured(points) {
  const at = [0];
  for (let i = 1; i < points.length; i++) at.push(at[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  return {points, at, long: at.at(-1)};
}
function pointAt({points, at, long}, s) {
  const d = clamp(s, 0, long);
  let i = 1;
  while (i < at.length - 1 && at[i] < d) i++;
  const k = at[i] > at[i - 1] ? (d - at[i - 1]) / (at[i] - at[i - 1]) : 0;
  return [points[i - 1][0] + (points[i][0] - points[i - 1][0]) * k, points[i - 1][1] + (points[i][1] - points[i - 1][1]) * k];
}
// The strokes up to a share of their whole length, one after another, as short pieces: (from, to, how far along all of it).
function pieces(shape, share, each, step = 1.6) {
  let before = 0, tip = null;
  const upto = share * shape.total;
  for (const m of shape.measured) {
    const here = Math.min(m.long, upto - before);
    if (here <= 0) break;
    let from = pointAt(m, 0);
    for (let s = step; s < here + step; s += step) {
      const to = pointAt(m, Math.min(s, here));
      each(from, to, (before + Math.min(s, here)) / (shape.total || 1), Math.min(s, here) / m.long);
      from = to;
    }
    tip = from;
    before += m.long;
  }
  return tip;
}

// ------------------------------------------------------------- the crafts

const rounded = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
const hue = h => `hsl(${((h % 360) + 360) % 360} 96% 58%)`;

// A pencil, its point at the origin, pointing down and left.
function pencil(g, size, body, lead) {
  g.save();
  g.rotate(.72); g.scale(size, size);
  const shade = g.createLinearGradient(-6, 0, 6, 0);
  shade.addColorStop(0, body[0]); shade.addColorStop(.45, body[1]); shade.addColorStop(1, body[2]);
  g.fillStyle = shade; rounded(g, -5.5, -62, 11, 46, 3); g.fill();
  g.fillStyle = '#f1c98f'; g.beginPath(); g.moveTo(-5.5, -17); g.lineTo(5.5, -17); g.lineTo(0, 0); g.closePath(); g.fill();
  g.fillStyle = lead; g.beginPath(); g.moveTo(-1.9, -6); g.lineTo(1.9, -6); g.lineTo(0, 0); g.closePath(); g.fill();
  g.restore();
}

// Each: the colour the letter leaves in, and draw(g, shape, {p: how far it has come in, t: seconds since it began, q: how far it has gone, random}).
export const CRAFTS = {
  // A pencil draws the letter in one line, and the line becomes a tube of every colour.
  tube: {ink: '#ff8a2a', draw(g, shape, {p, t}) {
    const drawn = soft(span(p, 0, .82)), coloured = inOut(span(p, .72, .28)), thick = clamp(shape.deepest * 1.5, 7, 15);
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const [width, dark] of [[thick, 1], [thick * .42, 0]]) {
      g.lineWidth = width;
      pieces(shape, drawn, (a, b, k) => {
        const colour = `hsl(${((200 + 330 * k - t * 70) % 360 + 360) % 360} 98% ${dark ? 55 : 66}%)`;
        g.strokeStyle = dark ? (coloured > k - .02 && coloured > 0 ? colour : '#ea5a12') : (coloured > k - .02 && coloured > 0 ? colour : '#ff7a2e');
        g.globalAlpha = dark ? 1 : .55;
        g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke();
      });
    }
    g.globalAlpha = 1;
    const tip = pieces(shape, drawn, () => {}, 4) ?? shape.measured[0]?.points[0];
    const gone = soft(span(p, .8, .2));
    if (tip && gone < 1) { g.save(); g.globalAlpha = 1 - gone; g.translate(tip[0] + 22 * gone, tip[1] - 34 * gone); pencil(g, .82, ['#b93c08', '#ff8b45', '#d04d0d'], '#ffd166'); g.restore(); }
  }},
  // A wet brush: a few quick strokes that run over, and dry into nothing.
  brush: {ink: '#35dfee', draw(g, shape, {p, q, unit}) {
    const wide = clamp(shape.deepest * 1.35, 6, 13);
    if (q > 0) g.filter = `blur(${(10 * unit * soft(q)).toFixed(2)}px)`;
    g.lineCap = 'round';
    let before = 0;
    shape.measured.forEach((m, i) => {
      const share = soft(span(p, before / shape.total * .75, m.long / shape.total * .75 + .25));
      before += m.long;
      if (share <= 0) return;
      const random = chance(i * 977 + 13), lines = 7;
      for (let k = 0; k < lines; k++) {
        const off = (k / (lines - 1) - .5) * wide, jitter = random() * 3, light = random();
        g.strokeStyle = `hsl(${182 + light * 8} 88% ${50 + light * 16}%)`; g.lineWidth = wide / lines * 1.9; g.globalAlpha = .9;
        g.beginPath();
        const run = m.long * share * (.94 + .06 * random());
        for (let s = 0; s <= run; s += 2) {
          const a = pointAt(m, s), b = pointAt(m, s + 1.5), angle = s + 1.5 > m.long ? Math.atan2(a[1] - pointAt(m, s - 1.5)[1], a[0] - pointAt(m, s - 1.5)[0]) : Math.atan2(b[1] - a[1], b[0] - a[0]);
          const wob = Math.sin(s * .16 + jitter) * .5, x = a[0] - Math.sin(angle) * (off + wob), y = a[1] + Math.cos(angle) * (off + wob);
          if (s === 0) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.stroke();
      }
    });
    g.globalAlpha = 1; g.filter = 'none';
  }},
  // Selected in an editor: filled, marching dashes round it, a point being pulled.
  ants: {ink: '#ff2146', draw(g, shape, {p, t}) {
    g.save();
    g.translate(...shape.mid); g.scale(pop(span(p, 0, .6)), pop(span(p, 0, .6))); g.translate(-shape.mid[0], -shape.mid[1]);
    g.fillStyle = CRAFTS.ants.ink; g.fillText(shape.text, 0, 0);
    g.setLineDash([4.2, 2.6]); g.lineDashOffset = -t * 26; g.lineWidth = 1.5; g.strokeStyle = '#fff'; g.lineJoin = 'round'; g.lineCap = 'butt';
    g.globalAlpha = soft(span(p, .5, .4)); outline(g, shape); g.setLineDash([]);
    const a = [shape.box.x0 + 4, shape.box.y0 - 11], b = [shape.mid[0] + 3 * Math.sin(t * 5), shape.box.y0 + 4];
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = .8; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke();
    for (const [at, colour] of [[a, '#e0103a'], [b, '#4ade3a']]) { g.fillStyle = colour; g.strokeStyle = '#1a0008'; g.lineWidth = 1; g.beginPath(); g.arc(...at, 3.2, 0, TAU); g.fill(); g.stroke(); }
    g.restore();
  }},
  // Cropped: a frame with thirds opens over the letter, and what is outside is dark.
  grid: {ink: '#38d81f', draw(g, shape, {p}) {
    const {x0, x1, y0, y1} = shape.box, m = 3, k = inOut(span(p, 0, .75)), x = x0 - m, y = y0 - m, w = (x1 - x0 + 2 * m), h = (y1 - y0 + 2 * m);
    const ww = w * (.3 + .7 * k), hh = h * (.35 + .65 * k);
    g.globalAlpha = soft(span(p, 0, .2));
    g.fillStyle = '#12580a'; g.fillText(shape.text, 0, 0);
    g.save(); g.beginPath(); g.rect(x, y, ww, hh); g.clip(); g.fillStyle = CRAFTS.grid.ink; g.fillText(shape.text, 0, 0); g.restore();
    g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = .9;
    g.beginPath();
    for (const s of [1 / 3, 2 / 3]) { g.moveTo(x + ww * s, y); g.lineTo(x + ww * s, y + hh); g.moveTo(x, y + hh * s); g.lineTo(x + ww, y + hh * s); }
    g.rect(x, y, ww, hh); g.stroke();
    g.lineWidth = 2.6; g.lineCap = 'butt';
    const c = Math.min(9, ww * .3);
    g.beginPath();
    for (const [cx, cy, sx, sy] of [[x, y, 1, 1], [x + ww, y, -1, 1], [x, y + hh, 1, -1], [x + ww, y + hh, -1, -1]]) { g.moveTo(cx + sx * c, cy); g.lineTo(cx, cy); g.lineTo(cx, cy + sy * c); }
    g.stroke();
    g.globalAlpha = 1;
  }},
  // A sticker: a burst of paper, the letter puffed and tilted on it.
  sticker: {ink: '#1fdcb4', draw(g, shape, {p, t}) {
    const size = pop(span(p, 0, .8)), {x0, x1, y0, y1} = shape.box, rx = (x1 - x0) / 2 + 15, ry = (y1 - y0) / 2 + 13;
    g.save();
    g.translate(...shape.mid); g.rotate(.2 - .12 * Math.sin(t * 2.2) * .4 - .55 * (1 - soft(span(p, 0, .8)))); g.scale(size, size);
    g.beginPath();
    // As many teeth as the paper is long, so a whole word's are no longer than a letter's.
    const teeth = Math.round(clamp((rx + ry) / 4.6, 18, 60));
    for (let i = 0; i < teeth * 2; i++) { const a = i / (teeth * 2) * TAU, k = i % 2 ? 1 : 1 - clamp(.14 * 95 / (rx + ry), .05, .14); const x = Math.cos(a) * rx * k, y = Math.sin(a) * ry * k; if (i) g.lineTo(x, y); else g.moveTo(x, y); }
    g.closePath(); g.lineJoin = 'miter'; g.fillStyle = '#ffdf3a'; g.fill(); g.strokeStyle = '#5b7f9e'; g.lineWidth = 1.2; g.stroke();
    g.lineJoin = 'round'; g.scale(.92, .92); g.transform(1, 0, -.16, 1, 0, 0); g.translate(-shape.mid[0], -shape.mid[1]);
    g.strokeStyle = '#8b2fd6'; g.lineWidth = 11; g.strokeText(shape.text, 1.6, 1.8);
    const fill = g.createLinearGradient(0, y0, 0, y1); fill.addColorStop(0, '#5dffce'); fill.addColorStop(1, '#0aa98f');
    g.strokeStyle = fill; g.lineWidth = 6.5; g.strokeText(shape.text, 0, 0); g.fillStyle = fill; g.fillText(shape.text, 0, 0);
    g.restore();
  }},
  // Modelled in clay, with a face of its own.
  clay: {ink: '#ffd21f', draw(g, shape, {p, t}) {
    const art = kept(shape, 'clay', () => clayOf(shape));
    const size = pop(span(p, 0, .85)), sway = Math.sin(t * 4.2) * .05;
    g.save();
    g.translate(shape.mid[0], shape.box.y1); g.rotate(sway); g.scale(size * (1 + .04 * Math.sin(t * 7)), size * (1 - .04 * Math.sin(t * 7))); g.translate(-shape.mid[0], -shape.box.y1);
    place(g, shape, art.canvas);
    const r = clamp(art.room * .62, 3.6, 7), [ex, ey] = art.face, shut = t % 1.6 > 1.48 ? .12 : 1;
    const eyes = soft(span(p, .6, .3));
    for (const side of [-1, 1]) {
      g.fillStyle = '#fff'; g.beginPath(); g.ellipse(ex + side * r * .95, ey, r * eyes, r * 1.12 * shut * eyes, 0, 0, TAU); g.fill();
      g.fillStyle = '#17130a'; g.beginPath(); g.arc(ex + side * r * .95 + Math.sin(t * 3) * r * .3, ey + r * .1, r * .48 * shut * eyes, 0, TAU); g.fill();
    }
    g.fillStyle = '#d81e2c'; g.beginPath(); g.moveTo(ex - r * .5 * eyes, ey + r * 1.2); g.lineTo(ex + r * .8 * eyes, ey + r * 1.55); g.lineTo(ex - r * .5 * eyes, ey + r * 1.95); g.closePath(); g.fill();
    g.restore();
  }},
  // Written with a broad pen, its ends thrown out in flourishes.
  script: {ink: '#b5a8ff', draw(g, shape, {p}) {
    const strokes = kept(shape, 'script', () => shape.strokes.map((points, i) => measured(flourished(points, i, shape))));
    const total = strokes.reduce((sum, m) => sum + m.long, 0), upto = soft(p) * total;
    let before = 0;
    g.fillStyle = CRAFTS.script.ink; g.strokeStyle = CRAFTS.script.ink; g.lineCap = 'round';
    for (const m of strokes) {
      const here = Math.min(m.long, upto - before);
      if (here > 0) for (let s = 0, a = pointAt(m, 0); s < here; s += 1.2) {
        const b = pointAt(m, Math.min(here, s + 1.2)), ahead = pointAt(m, s + 5), behind = pointAt(m, s - 5), angle = Math.atan2(ahead[1] - behind[1], ahead[0] - behind[0]), ends = Math.min(1, Math.min(s, m.long - s) / 14);
        g.lineWidth = 2.4 + 8.4 * Math.abs(Math.sin(angle - .62)) ** 1.6 * ends;
        g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke();
        a = b;
      }
      before += m.long;
    }
  }},
  // The sound of it between the two ends of a selection.
  wave: {ink: '#5cb3ff', draw(g, shape, {p, t}) {
    const open = inOut(span(p, 0, .7)), {x0, x1, y0, y1} = shape.box, half = Math.max(13, (x1 - x0) / 2 + 2) * open, [cx] = shape.mid, top = Math.min(y0, -72) - 12, bottom = Math.max(y1, 0) + 8, cy = (top + bottom) / 2 + 4;
    g.globalAlpha = soft(span(p, 0, .15));
    g.save(); g.beginPath(); g.rect(cx - half, top - 20, half * 2, bottom - top + 40); g.clip();
    g.fillStyle = CRAFTS.wave.ink;
    const random = chance(shape.text.codePointAt(0) ?? 1), bars = 13, step = 2 * Math.max(13, (x1 - x0) / 2 + 2) / bars;
    for (let i = 0; i < bars; i++) {
      const far = Math.abs(i - (bars - 1) / 2) / (bars / 2), tall = (bottom - top) * (.12 + .8 * (1 - far) * (.45 + .55 * random())) * (.72 + .28 * Math.sin(t * 13 + i * 1.9));
      rounded(g, cx - step * bars / 2 + i * step + step * .15, cy - tall / 2, step * .7, tall, step * .35); g.fill();
    }
    g.restore();
    g.strokeStyle = '#86c8ff'; g.fillStyle = '#86c8ff'; g.lineWidth = 1.3;
    for (const side of [-1, 1]) {
      const x = cx + side * half;
      g.beginPath(); g.moveTo(x, top); g.lineTo(x, bottom); g.stroke();
      g.beginPath(); g.roundRect(side < 0 ? x - 9 : x, top - 4, 9, 8, side < 0 ? [4, 0, 0, 4] : [0, 4, 4, 0]); g.fill();
    }
    g.globalAlpha = 1;
  }},
  // A frame of a film, turned to the camera; the letter is what was shot.
  frame: {ink: '#ffe14a', draw(g, shape, {p, random}) {
    const turn = inOut(span(p, 0, .8)), {x0, x1, y0, y1} = shape.box, w = x1 - x0 + 16, h = y1 - y0 + 24, [cx, cy] = shape.mid;
    g.save();
    g.translate(cx, cy); g.scale(Math.max(.04, Math.sin(turn * Math.PI / 2)), 1); g.globalAlpha = soft(span(p, 0, .2));
    g.fillStyle = '#26304f'; rounded(g, -w / 2, -h / 2 - 1, w, h, 3); g.fill();
    const sky = g.createLinearGradient(0, -h / 2, 0, h / 2); sky.addColorStop(0, '#7f8593'); sky.addColorStop(1, '#c6cad2');
    g.fillStyle = sky; g.fillRect(-w / 2 + 2.5, -h / 2 + 9, w - 5, h - 16);
    g.fillStyle = '#0b0d14'; g.save(); g.translate(-cx, -cy); g.fillText(shape.text, 0, 1); g.restore();
    g.fillStyle = '#dfe6ff'; for (let i = 0, x = -w / 2 + 4; i < 4 && x < w / 2 - 5; i++) { const long = 2.5 + 4 * random(); g.fillRect(x, -h / 2 + 2.6, long, 2.6); x += long + 1.6; }
    g.strokeStyle = CRAFTS.frame.ink; g.lineWidth = 1.5; rounded(g, -w / 2, -h / 2 - 1, w, h, 3); g.stroke();
    g.restore();
  }},
  // A colour wheel, its point going about.
  wheel: {ink: '#ffffff', draw(g, shape, {p, t}) {
    const {x0, x1, y0, y1} = shape.box, r = Math.max(x1 - x0, y1 - y0) / 2, size = pop(span(p, 0, .8)), [cx, cy] = shape.mid;
    g.save();
    g.translate(cx, cy); g.scale(size, size);
    const ring = g.createConicGradient(-Math.PI / 2 + (1 - soft(p)) * 3, 0, 0);
    for (let i = 0; i <= 12; i++) ring.addColorStop(i / 12, hue(i * 30));
    for (const [width, alpha] of [[r * .34, .16], [r * .2, .4], [r * .09, 1]]) { g.globalAlpha = alpha; g.strokeStyle = ring; g.lineWidth = width; g.beginPath(); g.arc(0, 0, r - width / 2, 0, TAU); g.stroke(); }
    g.globalAlpha = 1; g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-5, 0); g.lineTo(5, 0); g.moveTo(0, -5); g.lineTo(0, 5); g.stroke();
    const a = -.9 + 1.5 * Math.sin(t * 2.6), d = r * (.5 + .14 * Math.sin(t * 3.7));
    g.fillStyle = '#fff'; g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d, r * .13, 0, TAU); g.fill();
    g.restore();
  }},
  // A pencil stands for a letter that is one stick.
  stick: {ink: '#56d364', draw(g, shape, {p}) {
    const {x0, x1, y0, y1} = shape.box, [cx] = shape.mid, w = clamp(x1 - x0, 13, 19), up = 1 - pop(span(p, 0, .8)), h = y1 - y0;
    g.save(); g.beginPath(); g.rect(cx - 40, y0 - 14, 80, h + 14); g.clip(); g.translate(0, up * h);
    const body = g.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0);
    for (const [k, c] of [[0, '#2f9a41'], [.3, '#7be88a'], [.36, '#4cc95d'], [.66, '#43b955'], [.7, '#2f8f40'], [1, '#22702f']]) body.addColorStop(k, c);
    const cone = Math.min(h * .34, w * 1.5);
    g.fillStyle = body; g.fillRect(cx - w / 2, y0 + cone - 5, w, h - cone + 5);
    g.fillStyle = '#ecc48d'; g.beginPath(); g.moveTo(cx - w / 2, y0 + cone + 1); g.quadraticCurveTo(cx - w / 4, y0 + cone - 5, cx, y0 + cone + 1); g.quadraticCurveTo(cx + w / 4, y0 + cone - 5, cx + w / 2, y0 + cone + 1); g.lineTo(cx, y0); g.closePath(); g.fill();
    g.fillStyle = '#4ade63'; g.beginPath(); g.moveTo(cx - w * .16, y0 + cone * .34); g.lineTo(cx + w * .16, y0 + cone * .34); g.lineTo(cx, y0); g.closePath(); g.fill();
    g.restore();
  }},
  // Sprayed: a cloud of grains in the letter's shape.
  spray: {ink: '#f2c53d', draw(g, shape, {p}) {
    const grains = kept(shape, 'spray', () => grainsOf(shape)), n = Math.floor(grains.length * soft(p));
    g.fillStyle = CRAFTS.spray.ink;
    for (let i = 0; i < n; i++) { const [x, y, r] = grains[i]; g.globalAlpha = .55 + .45 * ((i * 7) % 5) / 4; g.fillRect(x - r / 2, y - r / 2, r, r); }
    g.globalAlpha = 1;
  }},
  // Hatched by hand, quick lines kept inside the letter.
  hatch: {ink: '#5dff8f', draw(g, shape, {p, t}) {
    const scribble = picture(shape, b => {
      const random = chance(91 + Math.floor(t * 8) % 3), {x0, x1, y0, y1} = shape.box, lines = Math.max(6, Math.round((x1 - x0) / 4.4)), upto = soft(p) * lines;
      b.strokeStyle = CRAFTS.hatch.ink; b.lineWidth = 1.9; b.beginPath();
      for (let i = 0; i < upto; i++) { const x = x0 - 3 + (x1 - x0 + 6) * i / lines, j = () => (random() - .5) * 3, k = Math.min(1, upto - i); b.moveTo(x + j() + 5, y0 - 3 + j()); b.quadraticCurveTo(x + j() + 2, (y0 + y1) / 2, x - 4 + j(), y0 + (y1 - y0 + 4) * k + j()); }
      b.stroke();
      b.globalCompositeOperation = 'destination-in'; b.fillStyle = '#fff'; b.strokeStyle = '#fff'; b.lineWidth = 3; b.fillText(shape.text, 0, 0);
    });
    place(g, shape, scribble);
    g.globalAlpha = soft(span(p, .6, .4)); g.strokeStyle = CRAFTS.hatch.ink; g.lineWidth = 1.7; outline(g, shape); g.globalAlpha = 1;
  }},
  // Rings that run in from the letter's edge, as on a map.
  rings: {ink: '#cfe96a', draw(g, shape, {p, t}) {
    const frames = kept(shape, 'rings', () => [0, 1, 2, 3].map(phase => ringsOf(shape, phase / 4))), size = pop(span(p, 0, .7));
    g.save(); g.translate(...shape.mid); g.scale(size, size); g.translate(-shape.mid[0], -shape.mid[1]);
    place(g, shape, frames[Math.floor(t * 9) % 4]);
    g.restore();
  }},
  // Uncovered by a playhead.
  playhead: {ink: '#8a3dff', draw(g, shape, {p, t}) {
    const {x0, x1, y0, y1} = shape.box, swept = inOut(span(p, .1, .9)), back = Math.sin(Math.max(0, t) * 2.1) * 3, x = x0 - 3 + (x1 - x0 + 6) * swept + (swept >= 1 ? back : 0);
    g.globalAlpha = soft(span(p, 0, .15)); g.fillStyle = '#33333a'; g.fillText(shape.text, 0, 0);
    g.save(); g.beginPath(); g.rect(x0 - 20, y0 - 30, x - x0 + 20, y1 - y0 + 60); g.clip(); g.fillStyle = CRAFTS.playhead.ink; g.fillText(shape.text, 0, 0); g.restore();
    const top = Math.min(y0, -70) - 12;
    g.strokeStyle = '#fff'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, top + 8); g.lineTo(x, y1 + 8); g.stroke();
    g.fillStyle = '#000'; g.beginPath(); g.moveTo(x - 4, top); g.lineTo(x + 4, top); g.lineTo(x + 4, top + 6); g.lineTo(x, top + 10.5); g.lineTo(x - 4, top + 6); g.closePath(); g.fill(); g.stroke();
    g.globalAlpha = 1;
  }},
  // A mark of the line, not a letter: it only lands.
  mark: {ink: '#ff5fb0', draw(g, shape, {p}) {
    const size = pop(span(p, 0, .8));
    g.save(); g.translate(...shape.mid); g.scale(size, size); g.translate(-shape.mid[0], -shape.mid[1]);
    g.fillStyle = CRAFTS.mark.ink; g.fillText(shape.text, 0, 0);
    g.restore();
  }},
};

// A pen's stroke with its free ends thrown out in a curl.
function flourished(points, index, shape) {
  const n = points.length;
  if (n < 4) return points;
  const curl = (end, inner, side) => {
    const a = Math.atan2(end[1] - inner[1], end[0] - inner[0]), out = [];
    const reach = clamp((shape.box.y1 - shape.box.y0) * .34, 12, 30);
    for (let k = 1; k <= 22; k++) { const u = k / 22, turn = a + side * 2.5 * u * u, d = reach * u; out.push([end[0] + Math.cos(turn) * d, end[1] + Math.sin(turn) * d]); }
    return out;
  };
  const free = points.free ?? [true, true];
  const before = index === 0 && free[0] ? curl(points[0], points[Math.min(n - 1, 5)], -1).reverse() : [];
  const after = index === shape.strokes.length - 1 && free[1] ? curl(points[n - 1], points[Math.max(0, n - 6)], 1) : [];
  return [...before, ...points, ...after];
}

// The letter puffed up: as high in the middle of a stem as the stem is wide, lit from the left and above.
function clayOf(shape) {
  const {w, h} = shape, thick = clamp(shape.deepest * .5, 3, 5);
  const fat = picture(shape, g => { g.fillStyle = g.strokeStyle = '#fff'; g.lineWidth = thick * 2; g.fillText(shape.text, 0, 0); g.strokeText(shape.text, 0, 0); });
  const inside = coverage(fat), depth = distances(inside, w, h), most = depth.reduce((a, b) => Math.max(a, b), 1);
  let high = depth.map(d => Math.sqrt(1 - (1 - Math.min(1, d / most)) ** 2) * most);
  for (let pass = 0; pass < 9; pass++) { const from = high; high = from.map((v, i) => { const x = i % w; if (x < 2 || x > w - 3 || i < 2 * w || i >= (h - 2) * w) return v; return (from[i] * 4 + from[i - 1] + from[i + 1] + from[i - w] + from[i + w] + from[i - 2] + from[i + 2] + from[i - 2 * w] + from[i + 2 * w]) / 12; }); }
  const canvas = canvasOf(shape.doc, w, h), g = canvas.getContext('2d'), image = g.createImageData(w, h), cover = fat.getContext('2d').getImageData(0, 0, w, h).data;
  const top = shape.box.y0, tall = Math.max(1, shape.box.y1 - shape.box.y0);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x;
    if (!cover[i * 4 + 3]) continue;
    const nx = high[i - 1] - high[i + 1], ny = high[i - w] - high[i + w], nz = 2.1, long = Math.hypot(nx, ny, nz);
    const light = clamp((nx * -.5 + ny * -.62 + nz * .62) / long), shine = Math.max(0, (nx * -.36 + ny * -.5 + nz * .79) / long) ** 26, low = clamp(((y / RASTER - shape.oy) - top) / tall);
    const shade = .56 + .56 * light - .1 * low * low;
    for (const [c, base] of [255, 206, 34].entries()) image.data[i * 4 + c] = clamp(base * shade + 235 * shine * .45, 0, 255);
    image.data[i * 4 + 3] = cover[i * 4 + 3];
  }
  g.putImageData(image, 0, 0);
  // The face is where the letter is thickest near its top.
  let best = -1, at = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, low = clamp(((y / RASTER - shape.oy) - top) / tall), value = depth[i] - low * most * 1.5;
    if (depth[i] > most * .55 && value > best) { best = value; at = i; }
  }
  return {canvas, face: [(at % w) / RASTER - shape.ox, Math.floor(at / w) / RASTER - shape.oy], room: depth[at] / RASTER};
}

function grainsOf(shape) {
  const random = chance(4099), out = [], {w, h, depth} = shape;
  for (let tries = 0; tries < 40000 && out.length < 2300; tries++) {
    const x = Math.floor(random() * w), y = Math.floor(random() * h), spread = (random() + random() - 1) * 3.2;
    if (depth[y * w + x] > 0) out.push([x / RASTER - shape.ox + spread, y / RASTER - shape.oy + (random() + random() - 1) * 3.2, 1 + random() * 1.3]);
  }
  return out;
}

function ringsOf(shape, phase) {
  const {w, h, depth} = shape, canvas = canvasOf(shape.doc, w, h), g = canvas.getContext('2d'), image = g.createImageData(w, h), cover = shape.mask.getContext('2d').getImageData(0, 0, w, h).data;
  const step = Math.max(2.1, shape.deepest / 3);
  for (let i = 0; i < w * h; i++) {
    if (!cover[i * 4 + 3]) continue;
    const x = i % w, y = Math.floor(i / w), wob = .9 * Math.sin(x * .19) + .9 * Math.sin(y * .23);
    const odd = Math.floor(((depth[i] + wob) / step + phase * 2 + 40)) % 2;
    const [r, v, b] = odd ? [222, 240, 110] : [126, 134, 232];
    image.data.set([r, v, b, cover[i * 4 + 3]], i * 4);
  }
  g.putImageData(image, 0, 0);
  return canvas;
}
