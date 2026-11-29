// "Music": the film of the skill music-sync (skills/music-sync/example) over
// what the skill read in its track: every hit, and the places the shots stand
// on. The playhead follows the film; a click on a place goes to it.
import {loadPlayer, element} from './render.mjs';

const NS = 'http://www.w3.org/2000/svg';
const W = 1200, H = 190, MID = 118;

export function renderMusic({map, cut}) {
  const seconds = cut.length, x = t => t / seconds * W;
  const shell = element('main', 'pk-story pk-story-sequence'), heading = element('header', 'pk-heading'), title = element('div');
  title.append(element('h1', '', 'Cut to a track'), element('p', '', `Skill music-sync · ${cut.bpm} BPM · ${cut.places.length} places · ${map.accents.filter(hit => hit.key).length} key hits`));
  const status = element('span', 'pk-status', 'Loading…');
  status.setAttribute('role', 'status');
  heading.append(title, status);
  shell.append(heading, element('p', 'pk-description', 'An agent cannot hear. The skill reads the track, gives every shot its place on a hit, and checks the rendered film. No time in this film was written by hand.'));

  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'The hits of the track and the places of the film');
  Object.assign(svg.style, {width: '100%', display: 'block', margin: '18px 0', background: '#12141a', borderRadius: '12px', cursor: 'pointer'});
  const draw = (name, attributes) => { const node = document.createElementNS(NS, name); for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value)); svg.append(node); return node; };
  for (const hit of map.accents) {
    const high = 14 + 78 * Math.min(1, hit.strength);
    draw('rect', {x: x(hit.t - cut.from) - 1.5, y: MID - high, width: 3, height: high, rx: 1.5, fill: hit.key ? '#ff5a36' : '#5b6170'});
  }
  const blocks = cut.places.map(place => {
    const left = x(place.start), wide = x(place.end - place.start);
    const block = draw('rect', {x: left + 1, y: MID + 14, width: Math.max(1, wide - 2), height: 42, rx: 6, fill: '#2f5bff', opacity: .5});
    const label = draw('text', {x: left + wide / 2, y: MID + 40, fill: '#fff', 'font-size': 15, 'font-family': 'system-ui, sans-serif', 'text-anchor': 'middle', 'pointer-events': 'none'});
    label.textContent = String(place.n + 1);
    return block;
  });
  const head = draw('rect', {x: 0, y: 8, width: 2, height: H - 16, fill: '#fff'});

  loadPlayer().then(() => {
    const screen = element('div', 'pk-screen'), player = element('hyperframes-player');
    // With its sound: the track is what this page is about.
    for (const name of ['controls', 'loop', 'no-load-timeout']) player.setAttribute(name, '');
    player.setAttribute('runtime-src', new URL('pk/hyperframe.runtime.iife.js', document.baseURI).href);
    player.style.setProperty('--pk-player-width', `min(1280px, calc(max(240px, calc(100vh - var(--pk-preview-reserve, 420px))) * ${16 / 9}))`);
    player.style.aspectRatio = '16 / 9';
    player.setAttribute('aria-label', 'The film cut to the track');
    player.addEventListener('ready', () => {
      status.textContent = `${player.compositionWidth} × ${player.compositionHeight} · ${player.duration.toFixed(2)} s`;
      shell.dataset.state = 'ready';
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) player.seek(cut.places[1].start); else {
        player.play();
        // A page nobody has clicked yet may not play sound: the browser says so by leaving the film where it is.
        setTimeout(() => { if (player.paused || !(player.currentTime > .2)) status.textContent = 'Press play: the browser waits for a click before it plays sound.'; }, 1500);
      }
      const follow = () => {
        if (!shell.isConnected) return;
        const t = player.currentTime ?? 0;
        head.setAttribute('x', String(x(t)));
        cut.places.forEach((place, i) => blocks[i].setAttribute('opacity', t >= place.start && t < place.end ? '1' : '.5'));
        requestAnimationFrame(follow);
      };
      follow();
    }, {once: true});
    player.addEventListener('error', event => { status.textContent = event.detail?.message ?? 'Playback error.'; shell.dataset.state = 'error'; });
    svg.addEventListener('click', event => { const box = svg.getBoundingClientRect(); player.seek((event.clientX - box.left) / box.width * seconds); });
    player.setAttribute('src', new URL('pk/music-sync.html', document.baseURI).href);
    screen.append(player);
    const details = element('details', 'pk-recipe');
    details.open = true;
    details.append(element('summary', '', 'The three commands'), element('p', '', 'Measure the track, lay the film on it, check the film that came out. They run on your machine and cost nothing. See skills/music-sync/SKILL.md.'),
      element('pre', '', 'python3 music.py map assets/nobody.mp3\npython3 music.py lay assets/nobody.mp3 --places 12 --js cut.js\npython3 music.py check out.mp4 assets/nobody.mp3\n\n11 of 11 places are answered by the picture (100%; the same film on places slid at random: 42%)\ngood: the film stands on its track'));
    shell.append(screen, svg, details);
  }).catch(error => { status.textContent = error.message; shell.dataset.state = 'error'; });
  const page = element('div', 'pk-page');
  page.append(shell);
  return page;
}
