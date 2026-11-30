// The clip between the words of "HTML in. Video out.": a player, every hit of the track a ring going out
// of it and the film's own places along its foot. build.mjs puts the track in and writes
// compositions/place-clip.mjs, which the scene calls for every frame it shows.
const TRACK = {"seconds":21.37,"from":11.4333,"beat":0.5,"places":[{"n":1,"start":0,"end":1.4},{"n":2,"start":1.4,"end":3.4333},{"n":3,"start":3.4333,"end":5.4333},{"n":4,"start":5.4333,"end":7.4333},{"n":5,"start":7.4333,"end":9.4333},{"n":6,"start":9.4333,"end":11.4333},{"n":7,"start":11.4333,"end":12.8},{"n":8,"start":12.8,"end":14.4333},{"n":9,"start":14.4333,"end":15.4333},{"n":10,"start":15.4333,"end":17.9333},{"n":11,"start":17.9333,"end":19.9333},{"n":12,"start":19.9333,"end":21.37}],"hits":[{"t":0.0667,"strength":0.62,"key":true},{"t":0.2,"strength":0.55,"key":false},{"t":0.5667,"strength":0.56,"key":false},{"t":0.8,"strength":0.2,"key":false},{"t":0.9333,"strength":0.51,"key":false},{"t":1.1667,"strength":0.46,"key":false},{"t":1.4,"strength":1.06,"key":true},{"t":1.9333,"strength":0.8,"key":true},{"t":2.1667,"strength":0.42,"key":false},{"t":2.4333,"strength":0.9,"key":true},{"t":2.9333,"strength":0.55,"key":false},{"t":3.1667,"strength":0.53,"key":false},{"t":3.4333,"strength":0.96,"key":true},{"t":3.9333,"strength":0.73,"key":true},{"t":4.1667,"strength":0.41,"key":false},{"t":4.4,"strength":0.97,"key":true},{"t":4.6667,"strength":0.13,"key":false},{"t":4.9333,"strength":0.5,"key":false},{"t":5.1667,"strength":0.64,"key":true},{"t":5.4333,"strength":0.91,"key":true},{"t":5.6667,"strength":0.2,"key":false},{"t":5.9333,"strength":0.53,"key":false},{"t":6.2333,"strength":0.34,"key":false},{"t":6.4333,"strength":0.86,"key":true},{"t":6.9333,"strength":0.43,"key":false},{"t":7.1667,"strength":0.61,"key":true},{"t":7.4333,"strength":0.96,"key":true},{"t":7.9333,"strength":0.9,"key":true},{"t":8.1667,"strength":0.15,"key":false},{"t":8.4333,"strength":1.02,"key":true},{"t":8.9333,"strength":0.39,"key":false},{"t":9.1667,"strength":0.81,"key":true},{"t":9.4333,"strength":0.97,"key":true},{"t":9.9,"strength":0.66,"key":true},{"t":10.1667,"strength":0.24,"key":false},{"t":10.4333,"strength":0.98,"key":true},{"t":10.9333,"strength":0.61,"key":true},{"t":11.1667,"strength":0.42,"key":false},{"t":11.4333,"strength":0.93,"key":true},{"t":11.6667,"strength":0.67,"key":true},{"t":12.1667,"strength":0.3,"key":false},{"t":12.4333,"strength":0.56,"key":false},{"t":12.8,"strength":0.8,"key":true},{"t":13.0333,"strength":0.45,"key":false},{"t":13.1667,"strength":0.37,"key":false},{"t":13.4,"strength":0.09,"key":false},{"t":13.6667,"strength":0.71,"key":true},{"t":13.9333,"strength":0.53,"key":false},{"t":14.1667,"strength":0.3,"key":false},{"t":14.4333,"strength":0.9,"key":true},{"t":15.1667,"strength":0.15,"key":false},{"t":15.4333,"strength":0.94,"key":true},{"t":16.4,"strength":0.62,"key":true},{"t":16.6667,"strength":0.37,"key":false},{"t":16.9333,"strength":0.89,"key":true},{"t":17.1667,"strength":0.18,"key":false},{"t":17.4,"strength":0.39,"key":false},{"t":17.6667,"strength":0.52,"key":false},{"t":17.9333,"strength":1.06,"key":true},{"t":18.1667,"strength":0.25,"key":false},{"t":18.4,"strength":0.45,"key":false},{"t":18.6667,"strength":0.3,"key":false},{"t":18.9333,"strength":1.02,"key":true},{"t":19.1667,"strength":0.17,"key":false},{"t":19.4,"strength":0.33,"key":false},{"t":19.6667,"strength":0.42,"key":false},{"t":20.3333,"strength":0.18,"key":false},{"t":21.1667,"strength":0.26,"key":false}]};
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
