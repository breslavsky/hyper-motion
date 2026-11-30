// Paper crumpled into a ball, and balls that fall into a bin: the physics of
// scenes/trash-drop.mjs, pure numbers with no picture. Both are worked out once
// from a seed when a scene is made and kept as frames, so any moment of the
// scene is read from them and every render worker has the same.

// Chance from a seed (mulberry32).
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * A sheet of paper, `width` x `height`, pressed from all sides into a ball of `radius`. Paper does not
 * stretch, so it folds: a grid of points held at their distances is shut into a ball that closes, its
 * layers kept apart by the paper's thickness. Returns {cols, rows, frames: [Float32Array of x, y, z]}, the
 * first frame the flat sheet, with `cols` + 1 points across.
 */
export function crumpleSheet({width, height, radius, seed = 1, across = 34, steps = 110, keep = 36}) {
  const random = seeded(seed), cell = Math.sqrt(width * height / (across * across * 0.5));
  const cols = Math.max(8, Math.min(64, Math.round(width / cell))), rows = Math.max(6, Math.min(40, Math.round(height / cell))), n = (cols + 1) * (rows + 1);
  const at = (i, j) => j * (cols + 1) + i, dx = width / cols, dy = height / rows;
  const p = new Float64Array(n * 3), q = new Float64Array(n * 3);
  // The sheet is never quite flat: a few soft waves say which way it will buckle.
  const waves = Array.from({length: 7}, () => ({a: random() * Math.PI * 2, f: (1.2 + random() * 3.2) / Math.min(width, height), k: random() * 6.28, s: 0.35 + random()}));
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
    const o = at(i, j) * 3;
    p[o] = -width / 2 + i * dx; p[o + 1] = height / 2 - j * dy; p[o + 2] = 0;
  }
  q.set(p);
  const links = [];
  const link = (a, b, hard) => {
    const u = a * 3, v = b * 3;
    links.push([u, v, Math.hypot(p[u] - p[v], p[u + 1] - p[v + 1]), hard]);
  };
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
    if (i < cols) link(at(i, j), at(i + 1, j), 1);
    if (j < rows) link(at(i, j), at(i, j + 1), 1);
    if (i < cols && j < rows) { link(at(i, j), at(i + 1, j + 1), 0.9); link(at(i + 1, j), at(i, j + 1), 0.9); }
    // Stiffness: it would rather stay flat, less so along the lines it has been bent on.
    if (i < cols - 1) link(at(i, j), at(i + 2, j), random() < 0.3 ? 0.02 : 0.16);
    if (j < rows - 1) link(at(i, j), at(i, j + 2), random() < 0.3 ? 0.02 : 0.16);
  }
  // A hand closes from the sides first and never evenly: how far each direction's wall stands out.
  const lumps = Array.from({length: 9}, () => { const z = random() * 2 - 1, a = random() * 6.283, r = Math.sqrt(1 - z * z); return [r * Math.cos(a), r * Math.sin(a), z, (random() - 0.5) * 0.34]; });
  const wall = (x, y, z) => lumps.reduce((sum, [a, b, c, k]) => { const d = Math.max(0, x * a + y * b + z * c); return sum + k * d * d * d; }, 1);
  const far = Math.hypot(width, height) / 2, thick = Math.min(dx, dy) * 0.5;
  const frames = [Float32Array.from(p)], every = steps / keep;
  const heads = new Map(), nexts = new Int32Array(n);
  for (let step = 1; step <= steps; step++) {
    const u = step / steps, close = u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) ** 2, limit = far * (radius / far) ** close;
    for (let k = 0; k < n; k++) {
      const o = k * 3, x = p[o], y = p[o + 1], z = p[o + 2];
      const push = step < steps * 0.4 ? waves.reduce((sum, w) => sum + w.s * Math.sin((x * Math.cos(w.a) + y * Math.sin(w.a)) * w.f * 2.6 + w.k), 0) * 0.0021 * far : 0;
      // What is not yet inside is drawn in, so the ball has no hollow.
      const draw = 1 - 0.028 * close;
      p[o] = (x + (x - q[o]) * 0.72) * draw; p[o + 1] = (y + (y - q[o + 1]) * 0.72) * draw; p[o + 2] = (z + (z - q[o + 2]) * 0.72 + push) * draw;
      q[o] = x; q[o + 1] = y; q[o + 2] = z;
    }
    for (let pass = 0; pass < 14; pass++) {
      for (const [a, b, rest, hard] of links) {
        const x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2], d = Math.sqrt(x * x + y * y + z * z) || 1e-9, k = (d - rest) / d * 0.5 * hard;
        p[a] += x * k; p[a + 1] += y * k; p[a + 2] += z * k; p[b] -= x * k; p[b + 1] -= y * k; p[b + 2] -= z * k;
      }
      if (pass % 4 === 3) for (let k = 0; k < n; k++) {
        const o = k * 3, d = Math.hypot(p[o], p[o + 1], p[o + 2]) || 1e-9, most = limit * wall(p[o] / d, p[o + 1] / d, p[o + 2] / d);
        if (d > most) { const m = 1 + (most / d - 1) * 0.55; p[o] *= m; p[o + 1] *= m; p[o + 2] *= m; }
      }
    }
    // Layers do not go through one another: points that are not neighbours are kept a thickness apart.
    if (step > steps * 0.2) {
      heads.clear();
      const key = (x, y, z) => (Math.floor(x / thick) * 73856093) ^ (Math.floor(y / thick) * 19349663) ^ (Math.floor(z / thick) * 83492791);
      for (let k = 0; k < n; k++) { const o = k * 3, h = key(p[o], p[o + 1], p[o + 2]); nexts[k] = heads.get(h) ?? -1; heads.set(h, k); }
      for (let k = 0; k < n; k++) {
        const o = k * 3, i = k % (cols + 1), j = (k - i) / (cols + 1);
        for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
          for (let m = heads.get(key(p[o] + a * thick, p[o + 1] + b * thick, p[o + 2] + c * thick)) ?? -1; m >= 0; m = nexts[m]) {
            if (m <= k) continue;
            const mi = m % (cols + 1), mj = (m - mi) / (cols + 1);
            if (Math.abs(mi - i) < 2 && Math.abs(mj - j) < 2) continue;
            const w = m * 3, x = p[w] - p[o], y = p[w + 1] - p[o + 1], z = p[w + 2] - p[o + 2], d = Math.sqrt(x * x + y * y + z * z);
            if (d >= thick || d < 1e-9) continue;
            const s = (thick - d) / d * 0.3;
            p[o] -= x * s; p[o + 1] -= y * s; p[o + 2] -= z * s; p[w] += x * s; p[w + 1] += y * s; p[w + 2] += z * s;
          }
        }
      }
    }
    if (frames.length < Math.round(step / every) + 1) frames.push(Float32Array.from(p));
  }
  return {cols, rows, frames};
}

/** A bin's inside: half its length (x) and half its depth (z) at a height, from foot to brim. */
export const binInside = ({foot, brim, height}) => y => {
  const k = Math.max(0, Math.min(1.2, y / height));
  return [foot[0] + (brim[0] - foot[0]) * k, foot[1] + (brim[1] - foot[1]) * k];
};

/**
 * Balls that fall into the bin and come to rest on one another. `balls`: {r, x, y, z, vy, from} each, let
 * go at `from` seconds. Returns {fps, frames: [per frame, per ball x, y, z], turns: the same as axis * angle,
 * hits: [{ball, at, speed}], the first thing each of them touches}.
 */
export function fillBin({balls, inside, floor, gravity, seconds, fps = 60, seed = 5}) {
  const random = seeded(seed), sub = 6, dt = 1 / (fps * sub), n = balls.length;
  const p = balls.map(b => [b.x, b.y, b.z]), v = balls.map(b => [0, b.vy ?? 0, 0]);
  const spin = balls.map(() => [(random() - 0.5) * 9, (random() - 0.5) * 5, (random() - 0.5) * 9]), turn = balls.map(b => [...(b.turn ?? [0, 0, 0])]);
  const frames = [], turns = [], hits = [], touched = new Set();
  const hit = (i, at, speed) => { if (!touched.has(i)) { touched.add(i); hits.push({ball: i, at, speed}); } };
  const total = Math.round(seconds * fps);
  for (let f = 0; f <= total; f++) {
    frames.push(Float32Array.from(p.flat())); turns.push(Float32Array.from(turn.flat()));
    for (let s = 0; s < sub; s++) {
      const now = (f * sub + s) * dt, before = p.map(one => [...one]);
      for (let i = 0; i < n; i++) {
        if (now < balls[i].from) continue;
        v[i][1] -= gravity * dt;
        for (let a = 0; a < 3; a++) p[i][a] += v[i][a] * dt;
      }
      const contact = new Uint8Array(n);
      for (let pass = 0; pass < 5; pass++) {
        for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
          if (now < balls[i].from || now < balls[j].from) continue;
          const d = [0, 1, 2].map(a => p[j][a] - p[i][a]), gap = Math.hypot(...d) || 1e-9, want = (balls[i].r + balls[j].r) * 0.9;
          if (gap >= want) continue;
          const mi = balls[i].r ** 3, mj = balls[j].r ** 3, k = (want - gap) / gap / (mi + mj);
          for (let a = 0; a < 3; a++) { p[i][a] -= d[a] * k * mj * 0.8; p[j][a] += d[a] * k * mi * 0.8; }
          contact[i] = contact[j] = 1;
          hit(i, now, Math.abs(v[i][1])); hit(j, now, Math.abs(v[j][1]));
        }
        for (let i = 0; i < n; i++) {
          if (now < balls[i].from) continue;
          const r = balls[i].r * 0.99, bottom = floor + r;
          if (p[i][1] < bottom) { p[i][1] = bottom; contact[i] = 1; hit(i, now, Math.abs(v[i][1])); }
          // The wall: a long way round, straight sides with round ends.
          const [X, Z] = inside(p[i][1]), half = Math.max(0, X - Z), cx = Math.max(-half, Math.min(half, p[i][0])), ox = p[i][0] - cx, oz = p[i][2], d = Math.hypot(ox, oz), most = Math.max(0.01, Z - r);
          if (d > most) { p[i][0] = cx + ox / d * most; p[i][2] = oz / d * most; contact[i] = 1; }
        }
      }
      for (let i = 0; i < n; i++) {
        if (now < balls[i].from) { v[i] = [0, balls[i].vy ?? 0, 0]; continue; }
        // Paper is light and soft: it hardly bounces and soon lies.
        const keep = contact[i] ? 0.955 : 0.9992;
        for (let a = 0; a < 3; a++) v[i][a] = (p[i][a] - before[i][a]) / dt * keep;
        if (contact[i]) for (let a = 0; a < 3; a++) spin[i][a] *= 0.965;
        const roll = contact[i] ? 0.35 / balls[i].r : 0;
        turn[i][0] += (spin[i][0] + v[i][2] * roll) * dt; turn[i][1] += spin[i][1] * dt; turn[i][2] += (spin[i][2] - v[i][0] * roll) * dt;
      }
    }
  }
  return {fps, frames, turns, hits};
}
