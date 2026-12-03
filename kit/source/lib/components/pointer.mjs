// The mouse pointer of the scenes that act out a computer (dock-launch, doc-open,
// browser-open): one vector arrow, black with a white rim, its tip at the node's own
// top left corner, so a scene places the tip by placing the node.
const ARROW = '<svg viewBox="0 0 24 36" width="100%" height="100%" aria-hidden="true" style="display:block;overflow:visible"><path d="M1 1v25.500l6-5.700 4.300 10.200 5-2.100-4.300-10h8.500z" fill="#0c0c0e" stroke="#fff" stroke-width="2" stroke-linejoin="round"/></svg>';

/**
 * The pointer as an element of `parent`, `width` wide and hidden until the scene shows it; it
 * turns and is pressed about its tip. `style` adds to or overrides its own (its shadow, its layer).
 */
export function pointerNode(K, parent, width, style = {}) {
  const {el, set, px} = K, node = el('div', '', parent);
  set(node, {position: 'absolute', left: '0', top: '0', width: px(width), height: px(width * 1.5), transformOrigin: '0 0', opacity: '0', filter: `drop-shadow(0 ${px(width * 0.077)} ${px(width * 0.115)} rgba(0,0,0,.55))`, ...style});
  node.innerHTML = ARROW;
  return node;
}

const clamp = (value, low = 0, high = 1) => Math.max(low, Math.min(high, value));
const smooth = u => { const k = clamp(u); return k * k * (3 - 2 * k); };
const inOut = u => { const k = clamp(u); return k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2; };

/**
 * Where a hand takes the pointer: its tip at a moment `l`, how much of it is seen and how far it is
 * pressed. It starts at `from` and goes by `legs`, each `{to, start, time}`: the first by a bent way,
 * across faster than up, slowing into its end, the others straight, each speeding up and slowing down.
 * `presses` are the moments of its clicks; it shows as the first leg begins and is gone at `gone`
 * in `fade` seconds. A pure function of its time.
 */
export function pointerWay(l, {from, legs, presses = [], gone = Infinity, fade = 0.35}) {
  const [first, ...rest] = legs, come = clamp((l - first.start) / first.time);
  let x = from.x + (first.to.x - from.x) * inOut(come), y = from.y + (first.to.y - from.y) * smooth(come ** 1.35), at = first.to;
  for (const leg of rest) {
    const go = inOut((l - leg.start) / leg.time);
    x += (leg.to.x - at.x) * go; y += (leg.to.y - at.y) * go; at = leg.to;
  }
  const press = Math.max(0, ...presses.map(moment => Math.sin(Math.PI * clamp((l - moment + 0.06) / 0.13))));
  return {x, y, press, opacity: smooth(come * 3) * (1 - smooth((l - gone) / fade))};
}
