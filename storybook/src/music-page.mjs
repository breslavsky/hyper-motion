// "Music": a film of the skill music-sync (skills/music-sync/example and the folders beside it) over
// what the skill read in its track: every hit, and the places the shots stand
// on. The playhead follows the film; a click on a place goes to it.
import {element} from './render.mjs';
import {SHAPES, filmPlayer} from './film.mjs';
import {whenDrawable} from './drawable.mjs';
import {FILMS} from './film-credit.mjs';

const NS = 'http://www.w3.org/2000/svg';
const W = 1200, H = 268, MID = 152, BARS = 34;
// A part of the track has a colour of its own, whatever the track.
const TINTS = {Intro: '#5b6cff', 'Main theme': '#1fbf75', Break: '#b06cff', Build: '#f0a020', Drop: '#ff5a36', Stop: '#6b7180', Outro: '#3aa0d8'};

export function renderMusic({map, cut, parts, film}, page = 'music-sync') {
  const about = FILMS[page];
  // What of the track the film plays.
  const heard = map.accents.filter(hit => hit.t >= cut.from - .05 && hit.t < cut.from + cut.length);
  // The film goes on for a moment after its track.
  const seconds = film, x = t => t / seconds * W;
  const shell = element('main', 'pk-story pk-story-sequence'), heading = element('header', 'pk-heading'), title = element('div');
  title.append(element('h1', '', about.title), element('p', '', `Skill music-sync · ${cut.bpm} BPM · ${cut.places.length} places · ${heard.filter(hit => hit.key).length} key hits`));
  const status = element('span', 'pk-status', 'Loading…');
  status.setAttribute('role', 'status');
  heading.append(title, status);
  shell.append(heading, element('p', 'pk-description', 'An agent cannot hear. The skill reads the track, gives every shot its place on a hit, and checks the rendered film. No time in this film was written by hand. ' + about.says));

  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `The parts of the track (${parts.map(part => part.name).join(', ')}), its hits and the places of the film`);
  Object.assign(svg.style, {width: '100%', maxWidth: '1280px', display: 'block', margin: '18px auto', background: '#12141a', borderRadius: '12px', cursor: 'pointer'});
  const draw = (name, attributes, parent = svg) => { const node = document.createElementNS(NS, name); for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value)); parent.append(node); return node; };
  const write = (text, attributes) => { const node = draw('text', {fill: '#fff', 'font-family': 'system-ui, sans-serif', 'pointer-events': 'none', ...attributes}); node.textContent = text; return node; };
  // The parts: a bar with its name over a tint that runs down behind the hits.
  const bars = parts.map(part => {
    const left = x(part.from), wide = x(part.to - part.from), tint = TINTS[part.name] ?? '#5b6170';
    draw('rect', {x: left, y: BARS, width: wide, height: MID + 6 - BARS, fill: tint, opacity: .1});
    const bar = draw('rect', {x: left + 1, y: 6, width: Math.max(1, wide - 2), height: BARS - 8, rx: 5, fill: tint, opacity: .6});
    const tip = document.createElementNS(NS, 'title');
    tip.textContent = `${part.name}, ${part.from.toFixed(2)} to ${part.to.toFixed(2)} s: ${part.says}`;
    bar.append(tip);
    // A part too short for its name has it standing beside its bar, turned.
    const fits = part.name.length * 8.2 + 8 <= wide;
    write(part.name, fits ? {x: left + wide / 2, y: 24, 'font-size': 14, 'font-weight': 600, 'text-anchor': 'middle'}
      : {x: left + wide / 2, y: BARS + 8, 'font-size': 12, 'font-weight': 600, fill: '#c9cfdb', transform: `rotate(90 ${left + wide / 2} ${BARS + 8})`, 'dominant-baseline': 'central'});
    return bar;
  });
  for (const hit of heard) {
    const high = 10 + 74 * Math.min(1, hit.strength);
    draw('rect', {x: x(hit.t - cut.from) - 1.5, y: MID - high, width: 3, height: high, rx: 1.5, fill: hit.key ? '#ff5a36' : '#6b7180'});
  }
  const blocks = cut.places.map(place => {
    const left = x(place.start), wide = x(place.end - place.start);
    const block = draw('rect', {x: left + 1, y: MID + 14, width: Math.max(1, wide - 2), height: 38, rx: 6, fill: '#2f5bff', opacity: .5});
    write(String(place.n + 1), {x: left + wide / 2, y: MID + 38, 'font-size': 15, 'text-anchor': 'middle'});
    return block;
  });
  // The seconds, and what the colours are.
  for (let t = 0; t <= seconds; t++) {
    draw('rect', {x: x(t) - .5, y: MID + 60, width: 1, height: t % 5 ? 5 : 10, fill: '#8b93a5'});
    if (t % 5 === 0) write(`${t} s`, {x: Math.max(4, x(t) + 5), y: MID + 73, 'font-size': 13, fill: '#8b93a5'});
  }
  let at = 4;
  for (const [colour, says] of [['#ff5a36', 'key hit'], ['#6b7180', 'hit'], ['#2f5bff', 'place of a shot']]) {
    draw('rect', {x: at, y: H - 22, width: 12, height: 12, rx: 3, fill: colour});
    write(says, {x: at + 18, y: H - 11, 'font-size': 13, fill: '#8b93a5'});
    at += 40 + says.length * 7.2;
  }
  write('parts: from the measured loudness and bass', {x: W - 6, y: H - 11, 'font-size': 13, fill: '#8b93a5', 'text-anchor': 'end'});
  const head = draw('rect', {x: 0, y: 4, width: 2, height: MID + 58, fill: '#fff'});

  // The film in another format is another page of it: it goes on from where this one is, playing or standing.
  const screen = element('div', 'pk-screen'), bar = element('div', 'pk-shapes');
  bar.setAttribute('role', 'group');
  bar.setAttribute('aria-label', 'Format of the film');
  let playing = null, shown = null;
  const buttons = Object.entries(SHAPES).map(([shape, {name, icon: [left, top, wide, tall]}]) => {
    const button = element('button');
    Object.assign(button, {type: 'button', title: name});
    button.setAttribute('aria-label', name);
    button.innerHTML = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><rect x="${left}" y="${top}" width="${wide}" height="${tall}" rx="2.5" fill="none" stroke="currentColor" stroke-width="2"/></svg>`;
    button.addEventListener('click', () => { if (shape !== shown) show(shape); });
    return [shape, button];
  });
  bar.append(...buttons.map(([, button]) => button));
  // With its sound: the track is what this page is about.
  const show = async shape => {
    shown = shape;
    for (const [name, button] of buttons) button.setAttribute('aria-pressed', String(name === shape));
    const before = playing, at = before?.currentTime ?? 0, going = before ? !before.paused : !matchMedia('(prefers-reduced-motion: reduce)').matches, muted = Boolean(before?.muted);
    before?.pause();
    status.textContent = 'Loading…';
    shell.dataset.state = 'loading';
    try {
      const player = await filmPlayer({page, shape});
      if (shown !== shape) return;
      playing = player;
      player.muted = muted;
      player.style.setProperty('--pk-player-width', `min(1280px, calc(max(240px, calc(100vh - var(--pk-preview-reserve, 420px))) * ${SHAPES[shape].ratio}))`);
      whenDrawable(player, text => { if (playing === player) status.textContent = text; }).then(() => {
        if (playing !== player) return;
        const size = `${player.compositionWidth} × ${player.compositionHeight} · ${player.duration.toFixed(2)} s`;
        status.textContent = size;
        shell.dataset.state = 'ready';
        if (before) player.seek(at); else if (!going) player.seek(cut.places[1].start);
        if (!going) return;
        player.play();
        // A page nobody has clicked yet may not play sound: the browser says so by leaving the film where it is.
        setTimeout(() => { if (playing === player && player.paused) status.textContent = 'Press play: the browser waits for a click before it plays sound.'; }, 1500);
        player.addEventListener('play', () => { status.textContent = size; });
      }).catch(error => { if (playing === player) { status.textContent = error.message; shell.dataset.state = 'error'; } });
      player.addEventListener('error', event => { if (playing !== player) return; status.textContent = event.detail?.message ?? 'Playback error.'; shell.dataset.state = 'error'; });
      screen.replaceChildren(player);
    } catch (error) { status.textContent = error.message; shell.dataset.state = 'error'; }
  };
  const follow = () => {
    const t = playing?.currentTime ?? 0;
    head.setAttribute('x', String(x(Math.min(t, seconds))));
    cut.places.forEach((place, i) => blocks[i].setAttribute('opacity', t >= place.start && t < place.end ? '1' : '.5'));
    parts.forEach((part, i) => bars[i].setAttribute('opacity', t >= part.from && t < part.to ? '1' : '.6'));
    if (shell.isConnected || !playing) requestAnimationFrame(follow);
  };
  svg.addEventListener('click', event => { const box = svg.getBoundingClientRect(); playing?.seek((event.clientX - box.left) / box.width * seconds); });
  const details = element('details', 'pk-recipe');
  details.open = true;
  details.append(element('summary', '', 'The three commands'), element('p', '', 'Measure the track, lay the film on it, check the film that came out. They run on your machine and cost nothing. See skills/music-sync/SKILL.md.'),
    element('pre', '', about.commands));
  const credit = element('p', 'pk-credit', about.note ?? 'Inspired by ');
  if (about.credit) credit.append(Object.assign(element('a', '', about.credit.name), {href: about.credit.url, target: '_blank', rel: 'noopener'}));
  shell.append(bar, screen, credit, svg, details);
  show('landscape').then(follow);
  const root = element('div', 'pk-page');
  root.append(shell);
  return root;
}
