// When a page in the player can be drawn: every part of it has said so (HyperFrames' `buildReady`). The player itself
// plays after eight seconds whatever has come, so on a slow network it would play an empty picture, and it shows the
// page as it is put together: scenes that are not there yet hide nothing. Until then the player takes no clicks and
// is under a veil with a ring that fills as the scenes come (the veil alone where a page sets `--pk-loading-sign:
// hidden`). `say` is told how many have come.
const NS = 'http://www.w3.org/2000/svg', ROUND = 2 * Math.PI * 20;

function veilOver(player) {
  const veil = document.createElement('div');
  veil.style.cssText = 'position:absolute;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;background:#0b0c10;color:#c9cfdb;font:500 13px/1 system-ui,sans-serif;font-variant-numeric:tabular-nums;transition:opacity .25s ease-in-out';
  const sign = document.createElement('div'), text = document.createElement('div');
  sign.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:14px;visibility:var(--pk-loading-sign,visible)';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 48 48'); svg.setAttribute('width', '48'); svg.setAttribute('height', '48'); svg.setAttribute('aria-hidden', 'true');
  const circle = colour => {
    const node = document.createElementNS(NS, 'circle');
    for (const [key, value] of Object.entries({cx: 24, cy: 24, r: 20, fill: 'none', stroke: colour, 'stroke-width': 3.5, 'stroke-linecap': 'round'})) node.setAttribute(key, String(value));
    svg.append(node);
    return node;
  };
  circle('#ffffff1f');
  const arc = circle('#ffffff');
  arc.setAttribute('transform', 'rotate(-90 24 24)');
  arc.style.cssText = `stroke-dasharray:${ROUND};stroke-dashoffset:${ROUND * .75};transition:stroke-dashoffset .35s ease-in-out`;
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) svg.animate([{transform: 'rotate(0deg)'}, {transform: 'rotate(360deg)'}], {duration: 1400, iterations: Infinity, easing: 'ease-in-out'});
  text.textContent = 'Loading';
  sign.append(svg, text);
  veil.append(sign);
  player.shadowRoot?.append(veil);
  return {
    // A quarter of the ring from the first: it turns while nothing has come yet.
    show(came, parts) { if (parts) { arc.style.strokeDashoffset = String(ROUND * .75 * (1 - came / parts)); text.textContent = parts > 1 ? `${came} of ${parts}` : 'Loading'; } },
    lift() { veil.style.opacity = '0'; veil.style.pointerEvents = 'none'; setTimeout(() => veil.remove(), 300); },
  };
}

export function whenDrawable(player, say = () => {}) {
  return new Promise((resolve, reject) => {
    const counted = new WeakSet(), veil = veilOver(player);
    let parts = 0, came = 0;
    player.inert = true;
    player.setAttribute('assets-loading-ui', 'none');
    const look = () => {
      if (!player.isConnected) return;
      const page = player.iframeElement?.contentWindow;
      for (const part of Object.values(page?.__hf?.buildReady ?? {})) {
        if (typeof part?.then !== 'function' || counted.has(part)) continue;
        counted.add(part); parts++;
        const done = () => { came++; };
        part.then(done, done);
      }
      veil.show(came, parts);
      const failed = page?.__hfStartupError;
      if (failed || page?.__renderReady) {
        player.inert = false;
        veil.lift();
        if (failed) reject(new Error(failed)); else resolve();
        return;
      }
      if (parts > 1) say(`Loading: ${came} of ${parts} scenes`);
      setTimeout(look, 50);
    };
    player.addEventListener('ready', look, {once: true});
    // What the player itself has to say is seen.
    player.addEventListener('error', () => { player.inert = false; veil.lift(); }, {once: true});
  });
}
