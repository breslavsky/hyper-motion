// What a line made of matter is worked out from (scenes/kinetic-matter-words.mjs):
// how deep inside the letters every point is, where flowers stand along them,
// and how a stone line is cracked into pieces. Pure numbers from the line's own
// picture and a seed, so any words of any script can be made of any matter, and
// every render worker has the same.

// The squared distance to the nearest marked cell along one row (Felzenszwalb and Huttenlocher).
function along(f, n, out, v, z) {
  let k = 0;
  v[0] = 0; z[0] = -Infinity; z[1] = Infinity;
  for (let q = 1; q < n; q++) {
    let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) { k--; s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
    k++; v[k] = q; z[k] = s; z[k + 1] = Infinity;
  }
  k = 0;
  for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; out[q] = (q - v[k]) ** 2 + f[v[k]]; }
}
function squared(marked, w, h) {
  const FAR = 1e12, size = Math.max(w, h), f = new Float64Array(size), out = new Float64Array(size), v = new Int32Array(size), z = new Float64Array(size + 1), d = new Float64Array(w * h);
  for (let i = 0; i < d.length; i++) d[i] = marked(i) ? 0 : FAR;
  for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) f[y] = d[y * w + x]; along(f, h, out, v, z); for (let y = 0; y < h; y++) d[y * w + x] = out[y]; }
  for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) f[x] = d[y * w + x]; along(f, w, out, v, z); for (let x = 0; x < w; x++) d[y * w + x] = out[x]; }
  return d;
}

/** How far every cell of a picture is from the edge of its ink, in cells: above nought inside, below it outside.
 *  `cover` is the ink, 0 to 255 a cell; a half-covered cell is on the edge. */
export function depthOf(cover, w, h) {
  const inside = squared(i => cover[i] < 128, w, h), outside = squared(i => cover[i] >= 128, w, h), out = new Float32Array(w * h);
  for (let i = 0; i < out.length; i++) out[i] = cover[i] >= 128 ? Math.sqrt(inside[i]) - (1.5 - cover[i] / 255) : -Math.sqrt(outside[i]) + (cover[i] / 255 + 0.5);
  return out;
}

/** The same field, soft: three passes of a box `r` cells round, which is nearly a bell. Corners go round and letters that
 *  nearly touch run together. */
export function softened(field, w, h, r) {
  let a = Float32Array.from(field), b = new Float32Array(a.length);
  const n = 2 * r + 1;
  for (let pass = 0; pass < 3 && r > 0; pass++) {
    for (let y = 0; y < h; y++) {
      let sum = 0;
      for (let x = -r; x <= r; x++) sum += a[y * w + Math.min(w - 1, Math.max(0, x))];
      for (let x = 0; x < w; x++) { b[y * w + x] = sum / n; sum += a[y * w + Math.min(w - 1, x + r + 1)] - a[y * w + Math.max(0, x - r)]; }
    }
    for (let x = 0; x < w; x++) {
      let sum = 0;
      for (let y = -r; y <= r; y++) sum += b[Math.min(h - 1, Math.max(0, y)) * w + x];
      for (let y = 0; y < h; y++) { a[y * w + x] = sum / n; sum += b[Math.min(h - 1, y + r + 1) * w + x] - b[Math.max(0, y - r) * w + x]; }
    }
  }
  return a;
}

/** Half the width of the line's strokes, in cells: the middle one of the depths along their middles. */
export function strokeOf(depth, w, h) {
  const tops = [];
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const d = depth[y * w + x];
    if (d > 1 && d >= depth[y * w + x - 1] && d >= depth[y * w + x + 1] && d >= depth[(y - 1) * w + x] && d >= depth[(y + 1) * w + x]) tops.push(d);
  }
  tops.sort((a, b) => a - b);
  return tops.length ? tops[Math.floor(tops.length * 0.6)] : 1;
}

/** Points along the middles of the strokes, no two nearer than `gap` cells, and one in every separate part (a dot too). */
export function strewn(depth, w, h, gap, random) {
  const cells = [];
  for (let i = 0; i < depth.length; i++) if (depth[i] > 0.5) cells.push([depth[i] + random() * Math.max(1, gap * 0.06), i]);
  cells.sort((a, b) => b[0] - a[0]);
  const size = gap / Math.SQRT2, cols = Math.ceil(w / size), grid = new Map(), points = [];
  for (const [, i] of cells) {
    const x = i % w, y = Math.floor(i / w), gx = Math.floor(x / size), gy = Math.floor(y / size);
    let free = true;
    for (let a = -2; a <= 2 && free; a++) for (let b = -2; b <= 2 && free; b++) {
      const other = grid.get((gy + b) * cols + gx + a);
      if (other && Math.hypot(other[0] - x, other[1] - y) < gap) free = false;
    }
    if (!free) continue;
    grid.set(gy * cols + gx, [x, y]);
    points.push([x, y]);
  }
  return points;
}

/** A line of stone cracked into pieces: every cell belongs to the nearest of `points`; `crack` is how far a cell is from
 *  the crack beside it, in cells. Returns {of, crack, pieces: [{x, y, x0, y0, x1, y1}]}, only the pieces with stone in them. */
export function cracked(depth, w, h, points, reach) {
  const size = reach, cols = Math.ceil(w / size), rows = Math.ceil(h / size), grid = Array.from({length: cols * rows}, () => []);
  points.forEach(([x, y], n) => grid[Math.min(rows - 1, Math.floor(y / size)) * cols + Math.min(cols - 1, Math.floor(x / size))].push(n));
  const of = new Int16Array(w * h).fill(-1), crack = new Float32Array(w * h), pieces = points.map(([x, y]) => ({x, y, x0: w, y0: h, x1: -1, y1: -1}));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (depth[i] < -reach * 0.5) continue;
    const gx = Math.floor(x / size), gy = Math.floor(y / size);
    let a = -1, b = -1, da = Infinity, db = Infinity;
    for (let r = 1; r < 4 && (b < 0 || Math.sqrt(db) > (r - 1) * size); r++) {
      a = b = -1; da = db = Infinity;
      for (let cy = Math.max(0, gy - r); cy <= Math.min(rows - 1, gy + r); cy++) for (let cx = Math.max(0, gx - r); cx <= Math.min(cols - 1, gx + r); cx++) for (const n of grid[cy * cols + cx]) {
        const d = (points[n][0] - x) ** 2 + (points[n][1] - y) ** 2;
        if (d < da) { db = da; b = a; da = d; a = n; } else if (d < db) { db = d; b = n; }
      }
    }
    if (a < 0) continue;
    of[i] = a;
    crack[i] = b < 0 ? reach : (db - da) / (2 * Math.max(1e-6, Math.hypot(points[a][0] - points[b][0], points[a][1] - points[b][1])));
    if (depth[i] > -2) { const p = pieces[a]; p.x0 = Math.min(p.x0, x); p.y0 = Math.min(p.y0, y); p.x1 = Math.max(p.x1, x); p.y1 = Math.max(p.y1, y); }
  }
  return {of, crack, pieces};
}
