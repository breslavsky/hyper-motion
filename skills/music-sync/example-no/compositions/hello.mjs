// What the tablet shows: "hello" written in one line, after the Macintosh of 1984. The hand is ours: the points the
// pen goes through, joined by one smooth curve. Every frame depends on t alone.
const PEN = [[-6, 60], [4, 52], [13, 34], [18, 14], [17, 2], [12, 2], [9, 16], [7, 40], [6, 61], [9, 48], [15, 39], [20, 39], [22, 46], [21, 57], [25, 62], [32, 57],
  [40, 50], [44, 43], [42, 38], [37, 39], [34, 47], [35, 57], [41, 62], [49, 57],
  [57, 42], [62, 22], [62, 6], [57, 2], [53, 12], [51, 32], [51, 52], [55, 62], [62, 58],
  [71, 42], [76, 22], [76, 6], [71, 2], [67, 12], [65, 32], [65, 52], [69, 62], [76, 58],
  [83, 46], [91, 39], [98, 44], [100, 53], [95, 61], [88, 60], [85, 51], [88, 42], [95, 39], [102, 44], [112, 42]];
const COLOURS = ['#5ac8fa', '#0a84ff', '#bf5af2', '#ff375f', '#ff9f0a', '#ffd60a', '#30d158'];
const curve = (() => {
  const out = [];
  for (let i = 0; i < PEN.length - 1; i++) {
    const [a, b, c, d] = [PEN[Math.max(0, i - 1)], PEN[i], PEN[i + 1], PEN[Math.min(PEN.length - 1, i + 2)]];
    for (let k = 0; k < 14; k++) {
      const u = k / 14;
      out.push([0, 1].map(n => .5 * (2 * b[n] + (c[n] - a[n]) * u + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * u * u + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * u ** 3)));
    }
  }
  out.push(PEN.at(-1));
  return out;
})();
const along = curve.map(([x, y], i, all) => (i ? Math.hypot(x - all[i - 1][0], y - all[i - 1][1]) : 0)).reduce((sum, d) => (sum.push((sum.at(-1) ?? 0) + d), sum), []);
const inOut = x => (x < .5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2);

export function draw(ctx, {t, w, h}) {
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h);
  const k = Math.min(w * .78 / 118, h * .62 / 62), x0 = w / 2 - 53 * k, y0 = h / 2 - 32 * k;
  const said = inOut(Math.min(1, Math.max(0, t / 2.2))) * along.at(-1);
  if (said <= 0) return;
  const g = ctx.createLinearGradient(x0 - 6 * k, 0, x0 + 112 * k, 0);
  COLOURS.forEach((c, i) => g.addColorStop(i / (COLOURS.length - 1), c));
  ctx.strokeStyle = g; ctx.lineWidth = 5.2 * k; ctx.lineCap = ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(x0 + curve[0][0] * k, y0 + curve[0][1] * k);
  for (let i = 1; i < curve.length && along[i - 1] < said; i++) {
    const u = Math.min(1, (said - along[i - 1]) / (along[i] - along[i - 1]));
    ctx.lineTo(x0 + (curve[i - 1][0] + (curve[i][0] - curve[i - 1][0]) * u) * k, y0 + (curve[i - 1][1] + (curve[i][1] - curve[i - 1][1]) * u) * k);
  }
  ctx.stroke();
}
