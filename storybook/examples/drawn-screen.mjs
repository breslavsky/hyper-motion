// A device's screen drawn by a film's own module (`draw` of laptop3d and
// ipad3d): a sample dashboard. Every frame depends on t alone.
const inOut = x => (x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const at = (t, from, long) => inOut(Math.min(1, Math.max(0, (t - from) / long)));
const ROWS = [['Yoga, Tue 18:30', 1], ['Pilates, Wed 09:00', .75], ['Boxing, Thu 19:00', .5]];
const DAYS = [.42, .55, .48, .7, .64, .86, 1];

export function draw(ctx, {t: now, seen = 0, w, h, font, colours, brand}) {
  // The whole board is there from the first frame, filled; its figures go up once it is seen.
  const t = Math.max(0, now - seen);
  const tall = h > w * .9, u = Math.min(w, h), pad = u * .06, gap = u * .035;
  const ink = '#15171c', soft = '#6d7280', card = '#ffffff', accent = colours.accent;
  const text = (words, x, y, size, {weight = 500, colour = ink, align = 'left'} = {}) => {
    ctx.font = `${weight} ${size}px ${font}`; ctx.fillStyle = colour; ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
    ctx.fillText(words, x, y);
  };
  const box = (x, y, bw, bh, colour = card) => { ctx.fillStyle = colour; ctx.beginPath(); ctx.roundRect(x, y, bw, bh, u * .03); ctx.fill(); };
  ctx.fillStyle = '#eef0f4'; ctx.fillRect(0, 0, w, h);

  text(brand?.name ?? 'Nook', pad, pad + u * .062, u * .062, {weight: 700});
  text('This week', w - pad, pad + u * .056, u * .046, {colour: soft, align: 'right'});

  const top = pad + u * .115, wide = w - 2 * pad, tallness = h - top - pad;
  const chart = tall ? [pad, top, wide, tallness * .52] : [pad, top, wide * .56, tallness];
  const list = tall ? [pad, top + chart[3] + gap, wide, tallness - chart[3] - gap] : [pad + chart[2] + gap, top, wide - chart[2] - gap, tallness];

  // The figure that counts up, and the week's bars growing one after another.
  {
    const [x, y, cw, ch] = chart, p = u * .05;
    box(x, y, cw, ch);
    text('Booked', x + p, y + p + u * .042, u * .046, {colour: soft});
    text(`${Math.round(41 + 51 * at(t, .2, 1.4))}%`, x + p, y + p + u * .17, u * .125, {weight: 700});
    const floor = y + ch - p, high = ch - p * 2 - u * .22, step = (cw - 2 * p) / DAYS.length;
    DAYS.forEach((value, i) => {
      const grown = value * high * (.45 + .55 * at(t, .35 + i * .1, .8)), bw = step * .62;
      ctx.fillStyle = i === DAYS.length - 1 ? accent : '#d5d9e2';
      ctx.beginPath(); ctx.roundRect(x + p + i * step + (step - bw) / 2, floor - grown, bw, Math.max(1, grown), Math.min(bw / 2, grown / 2, u * .016)); ctx.fill();
    });
  }
  // The classes filling up.
  {
    const [x, y, lw, lh] = list, p = u * .05, row = (lh - 2 * p) / ROWS.length;
    box(x, y, lw, lh);
    ROWS.forEach(([name, full], i) => {
      const ry = y + p + i * row, k = .4 + .6 * at(t, .6 + i * .2, 1), middle = ry + row / 2;
            text(name, x + p, middle - u * .012, u * .046, {weight: 600});
      const long = lw - 2 * p, thick = u * .022;
      ctx.fillStyle = '#e3e6ed'; ctx.beginPath(); ctx.roundRect(x + p, middle + u * .022, long, thick, thick / 2); ctx.fill();
      ctx.fillStyle = full === 1 ? accent : ink; ctx.beginPath(); ctx.roundRect(x + p, middle + u * .022, Math.max(thick, long * full * k), thick, thick / 2); ctx.fill();
    });
  }
}
