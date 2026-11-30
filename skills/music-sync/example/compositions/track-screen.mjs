// The tablet's screen: the film's own track playing. build.mjs puts the track's hits in
// and writes compositions/track-screen.mjs, which the scene calls for every frame it shows.
const TRACK = {"seconds":21.37,"bpm":120,"laid":1.4,"from":0,"beat":0.466667,"places":[{"n":1,"start":0,"end":1.4},{"n":2,"start":1.4,"end":3.4333},{"n":3,"start":3.4333,"end":5.4333},{"n":4,"start":5.4333,"end":7.4333},{"n":5,"start":7.4333,"end":9.4333},{"n":6,"start":9.4333,"end":11.4333},{"n":7,"start":11.4333,"end":12.8},{"n":8,"start":12.8,"end":14.4333},{"n":9,"start":14.4333,"end":15.4333},{"n":10,"start":15.4333,"end":17.9333},{"n":11,"start":17.9333,"end":19.9333},{"n":12,"start":19.9333,"end":21.37}],"hits":[{"t":0.0667,"strength":0.62,"key":true},{"t":0.2,"strength":0.55,"key":false},{"t":0.5667,"strength":0.56,"key":false},{"t":0.8,"strength":0.2,"key":false},{"t":0.9333,"strength":0.51,"key":false},{"t":1.1667,"strength":0.46,"key":false},{"t":1.4,"strength":1.06,"key":true},{"t":1.9333,"strength":0.8,"key":true},{"t":2.1667,"strength":0.42,"key":false},{"t":2.4333,"strength":0.9,"key":true},{"t":2.9333,"strength":0.55,"key":false},{"t":3.1667,"strength":0.53,"key":false},{"t":3.4333,"strength":0.96,"key":true},{"t":3.9333,"strength":0.73,"key":true},{"t":4.1667,"strength":0.41,"key":false},{"t":4.4,"strength":0.97,"key":true},{"t":4.6667,"strength":0.13,"key":false},{"t":4.9333,"strength":0.5,"key":false},{"t":5.1667,"strength":0.64,"key":true},{"t":5.4333,"strength":0.91,"key":true},{"t":5.6667,"strength":0.2,"key":false},{"t":5.9333,"strength":0.53,"key":false},{"t":6.2333,"strength":0.34,"key":false},{"t":6.4333,"strength":0.86,"key":true},{"t":6.9333,"strength":0.43,"key":false},{"t":7.1667,"strength":0.61,"key":true},{"t":7.4333,"strength":0.96,"key":true},{"t":7.9333,"strength":0.9,"key":true},{"t":8.1667,"strength":0.15,"key":false},{"t":8.4333,"strength":1.02,"key":true},{"t":8.9333,"strength":0.39,"key":false},{"t":9.1667,"strength":0.81,"key":true},{"t":9.4333,"strength":0.97,"key":true},{"t":9.9,"strength":0.66,"key":true},{"t":10.1667,"strength":0.24,"key":false},{"t":10.4333,"strength":0.98,"key":true},{"t":10.9333,"strength":0.61,"key":true},{"t":11.1667,"strength":0.42,"key":false},{"t":11.4333,"strength":0.93,"key":true},{"t":11.6667,"strength":0.67,"key":true},{"t":12.1667,"strength":0.3,"key":false},{"t":12.4333,"strength":0.56,"key":false},{"t":12.8,"strength":0.8,"key":true},{"t":13.0333,"strength":0.45,"key":false},{"t":13.1667,"strength":0.37,"key":false},{"t":13.4,"strength":0.09,"key":false},{"t":13.6667,"strength":0.71,"key":true},{"t":13.9333,"strength":0.53,"key":false},{"t":14.1667,"strength":0.3,"key":false},{"t":14.4333,"strength":0.9,"key":true},{"t":15.1667,"strength":0.15,"key":false},{"t":15.4333,"strength":0.94,"key":true},{"t":16.4,"strength":0.62,"key":true},{"t":16.6667,"strength":0.37,"key":false},{"t":16.9333,"strength":0.89,"key":true},{"t":17.1667,"strength":0.18,"key":false},{"t":17.4,"strength":0.39,"key":false},{"t":17.6667,"strength":0.52,"key":false},{"t":17.9333,"strength":1.06,"key":true},{"t":18.1667,"strength":0.25,"key":false},{"t":18.4,"strength":0.45,"key":false},{"t":18.6667,"strength":0.3,"key":false},{"t":18.9333,"strength":1.02,"key":true},{"t":19.1667,"strength":0.17,"key":false},{"t":19.4,"strength":0.33,"key":false},{"t":19.6667,"strength":0.42,"key":false},{"t":20.3333,"strength":0.18,"key":false},{"t":21.1667,"strength":0.26,"key":false}]};
const PAPER = '#45ff86', INK = '#06110a';
const inOut = x => (x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const clamp = x => Math.min(1, Math.max(0, x));
// Up into the hit and back after it: at the hit itself it is at its fullest.
const pulse = now => TRACK.hits.filter(hit => hit.key).reduce((most, {t}) => Math.max(most, now < t ? inOut(clamp(1 - (t - now) / .1)) : 1 - inOut(clamp((now - t) / .35))), 0);
// How loud the sound is as the hits say it: up into each, down after it.
const level = now => TRACK.hits.reduce((most, {t, strength}) => Math.max(most, Math.min(1, strength) * (now < t ? inOut(clamp(1 - (t - now) / .034)) : 1 - inOut(clamp((now - t) / .5)))), 0);
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function draw(ctx, {t, beat: own, w, h, font}) {
  // The scene's clock may run faster than the film's; its beats are the film's beats.
  const now = TRACK.from + t / own * TRACK.beat, pad = w * .07, beat = pulse(now);
  // The picture is there from the first frame; the hit the tablet is laid down on lights it up.
  const laid = now < TRACK.laid + .2 ? inOut(clamp((now - TRACK.laid + .033) / .033)) : 1 - inOut(clamp((now - TRACK.laid - .2) / .4));
  ctx.fillStyle = PAPER; ctx.fillRect(0, 0, w, h);
  ctx.globalAlpha = .95 * laid; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
  ctx.globalAlpha = 1;
  ctx.fillStyle = INK; ctx.textBaseline = 'alphabetic';
  const text = (words, x, y, size, align = 'left', weight = 700) => {
    ctx.font = `${weight} ${size}px ${font}`; ctx.textAlign = align; ctx.fillText(words, x, y);
  };
  text('NOW PLAYING', pad, pad + h * .035, h * .048, 'left', 400);
  text(`${Math.round(TRACK.bpm)} BPM`, w - pad, pad + h * .035, h * .048, 'right', 400);

  // The name fills the line, whatever the font, and swells a little on every key hit.
  ctx.font = `700 100px ${font}`;
  const size = Math.min(h * .4, 100 * (w - 2 * pad) * .95 / ctx.measureText('NOBODY').width);
  text('NOBODY', w / 2, h * .34 + size * .36, size * (1 + .05 * beat + .06 * laid), 'center');

  // The sound as a wave: it swings all the while, and every hit the skill read swings it wider, as wide
  // as the hit is strong. Three lines of one sound, held at both ends.
  const left = pad, wide = w - 2 * pad, floor = h * .84, x = s => left + s / TRACK.seconds * wide;
  const middle = h * .665, high = h * .13, swing = .22 + .78 * level(now), points = 160;
  ctx.lineCap = ctx.lineJoin = 'round'; ctx.strokeStyle = INK;
  for (const [tall, waves, pace, thick, alpha] of [[.55, 7.5, -4.4, .004, .24], [.8, 5, 5.2, .006, .4], [1, 3.5, 6.8, .0095, 1]]) {
    ctx.globalAlpha = alpha; ctx.lineWidth = w * thick;
    ctx.beginPath();
    for (let i = 0; i <= points; i++) {
      const k = i / points, held = Math.sin(Math.PI * k) ** 1.4;
      const sway = .72 * Math.sin(2 * Math.PI * waves * k - pace * now) + .28 * Math.sin(2 * Math.PI * waves * 2.3 * k + pace * 1.3 * now);
      ctx.lineTo(left + k * wide, middle + high * tall * swing * held * sway);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = .3; ctx.fillRect(left, floor + h * .018, wide, h * .008);
  ctx.globalAlpha = 1; ctx.fillRect(left, floor + h * .018, x(now) - left, h * .008);
  ctx.beginPath(); ctx.arc(x(now), floor + h * .022, h * .017, 0, Math.PI * 2); ctx.fill();
  text(clock(now), left, floor + h * .098, h * .048, 'left', 400);
  text(clock(TRACK.seconds), left + wide, floor + h * .098, h * .048, 'right', 400);
}
