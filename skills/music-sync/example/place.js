// The clip between the words of "HTML in. Video out.": a player, every hit of the track a ring going out
// of it and the film's own places along its foot. build.mjs puts the track in and writes
// compositions/place-clip.mjs, which the scene calls for every frame it shows.
const TRACK = __TRACK__;
const PAPER = '#071436', INK = '#35d6ff', KEY = '#ff3d9a', WHITE = '#ffffff';
const inOut = x => (x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const clamp = x => Math.min(1, Math.max(0, x));
const LIFE = 1.1;
// Up into the hit and back after it: at the hit itself it is at its fullest.
const beatAt = now => TRACK.hits.filter(hit => hit.key).reduce((most, {t}) => Math.max(most, now < t ? inOut(clamp(1 - (t - now) / .1)) : 1 - inOut(clamp((now - t) / .4))), 0);

export function draw(ctx, {t, beat: own, w, h}) {
  // The scene's clock may run faster than the film's; its beats are the film's beats.
  const now = TRACK.from + t / own * TRACK.beat, u = Math.min(w, h), cx = w / 2, cy = h * .46, beat = beatAt(now);
  ctx.fillStyle = PAPER; ctx.fillRect(0, 0, w, h);

  // A ring a hit: out of the disc to the corners, speeding up and slowing down, thinner as it goes.
  for (const hit of TRACK.hits) {
    const age = now - hit.t + .12;
    if (age < 0 || age > LIFE) continue;
    const k = age / LIFE, r = u * .2 + inOut(k) * u * (hit.key ? .85 : .5);
    ctx.globalAlpha = (1 - inOut(k)) * (hit.key ? 1 : .55);
    ctx.strokeStyle = hit.key ? KEY : INK;
    ctx.lineWidth = u * (hit.key ? .05 : .022) * (1 - .7 * k);
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // The disc swells on every key hit.
  const place = TRACK.places.findLast(one => now >= one.start - 1e-6) ?? TRACK.places[0];
  const r = u * (.25 + .035 * beat);
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  const size = r * .5;
  ctx.fillStyle = PAPER; ctx.strokeStyle = PAPER; ctx.lineWidth = size * .22; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(cx - size * .62, cy - size * .82); ctx.lineTo(cx + size * .92, cy); ctx.lineTo(cx - size * .62, cy + size * .82); ctx.closePath(); ctx.fill(); ctx.stroke();

  // The places of the film; the one it is on fills as it is played.
  const pad = w * .06, wide = w - 2 * pad, top = h * .88, tall = h * .05, gap = w * .005;
  for (const one of TRACK.places) {
    const x = pad + one.start / TRACK.seconds * wide, long = (one.end - one.start) / TRACK.seconds * wide - gap;
    ctx.globalAlpha = .3; ctx.fillStyle = INK;
    ctx.fillRect(x, top, long, tall);
    ctx.globalAlpha = 1; ctx.fillStyle = one === place ? WHITE : INK;
    ctx.fillRect(x, top, long * clamp((now - one.start) / (one.end - one.start)), tall);
  }
}
