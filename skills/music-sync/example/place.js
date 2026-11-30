// The clip between the words of "Every hit is a place.": every hit of the track goes out as a ring,
// and in the middle stands the place the film is on. build.mjs puts the track in and writes
// compositions/place-clip.mjs, which the scene calls for every frame it shows.
const TRACK = __TRACK__;
const PAPER = '#06110a', INK = '#45ff86', KEY = '#ff5a36', WHITE = '#eafff1';
const inOut = x => (x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const clamp = x => Math.min(1, Math.max(0, x));
const LIFE = 1.1;
// Up into the hit and back after it: at the hit itself it is at its fullest.
const beatAt = now => TRACK.hits.filter(hit => hit.key).reduce((most, {t}) => Math.max(most, now < t ? inOut(clamp(1 - (t - now) / .1)) : 1 - inOut(clamp((now - t) / .4))), 0);

export function draw(ctx, {t, beat: own, w, h, font}) {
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

  // The disc swells on every key hit; its number is the place.
  const place = TRACK.places.findLast(one => now >= one.start - 1e-6) ?? TRACK.places[0];
  const r = u * (.25 + .035 * beat);
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PAPER; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  const size = r * 1.25;
  ctx.font = `700 ${size}px ${font}`;
  ctx.fillText(String(place.n), cx, cy + size * .35);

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
