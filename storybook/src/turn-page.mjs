// "Page Turn": a page turning as soft paper does, on pages of its own (src/turn-examples.mjs).
// Each is a plain HyperFrames composition with the turn mounted from the
// example's recipe; the buttons jump to the moments worth looking at.
import {loadPlayer, element} from './render.mjs';
import {whenDrawable} from './drawable.mjs';

export function renderTurn(example) {
  const {turns, ...rest} = example.recipe;
  const options = {width: example.width, height: example.height, ...rest, turns: turns.map(turn => ({...turn, front: '<the page that leaves>', under: '<the page under it>'}))};
  const code = `import {mountTurn} from './<kit>/turn.mjs';\n\nmountTurn(document.getElementById('turn'), ${JSON.stringify(options, null, 2)}).attach(timeline, 0);`;
  const shell = element('main', 'pk-story pk-story-sequence'), heading = element('header', 'pk-heading'), title = element('div');
  title.append(element('h1', '', example.name), element('p', '', `Page Turn · soft paper · the same on every render · ${example.width} × ${example.height}`));
  const status = element('span', 'pk-status', 'Loading…');
  status.setAttribute('role', 'status');
  heading.append(title, status);
  shell.append(heading, element('p', 'pk-description', example.description));
  loadPlayer().then(() => {
    const screen = element('div', 'pk-screen'), player = element('hyperframes-player');
    for (const name of ['controls', 'muted', 'loop', 'no-load-timeout']) player.setAttribute(name, '');
    player.setAttribute('runtime-src', new URL('pk/hyperframe.runtime.iife.js', document.baseURI).href);
    player.style.setProperty('--pk-player-width', `min(1280px, calc(max(240px, calc(100vh - var(--pk-preview-reserve, 180px))) * ${example.width / example.height}))`);
    player.style.aspectRatio = String(example.width / example.height);
    player.setAttribute('aria-label', `Page Turn: ${example.name}`);
    const buttons = [];
    whenDrawable(player).then(() => {
      status.textContent = `${player.compositionWidth} × ${player.compositionHeight} · ${player.duration.toFixed(2)} s`;
      for (const button of buttons) button.disabled = false;
      shell.dataset.state = 'ready';
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) player.seek(example.moments[0].at); else player.play();
    }).catch(error => { status.textContent = error.message; shell.dataset.state = 'error'; });
    player.addEventListener('error', event => { status.textContent = event.detail?.message ?? 'Playback error.'; shell.dataset.state = 'error'; });
    player.setAttribute('src', new URL(`pk/turn-${example.id}.html`, document.baseURI).href);
    screen.append(player);
    const nav = element('nav', 'pk-sequence-nav'), list = element('ol');
    nav.setAttribute('aria-label', 'Moments of the page');
    example.moments.forEach((moment, index) => {
      const item = element('li'), button = element('button');
      button.type = 'button'; button.disabled = true; button.dataset.moment = String(index);
      button.append(element('strong', '', `${index + 1}. ${moment.label}`), element('span', '', `${moment.at.toFixed(2)} s`));
      button.addEventListener('click', () => { player.pause(); player.seek(moment.at); });
      buttons.push(button); item.append(button); list.append(item);
    });
    nav.append(list);
    const details = element('details', 'pk-recipe');
    details.open = true;
    details.append(element('summary', '', 'The whole turn of this page'), element('p', '', 'A turn names the page that leaves (front) and, when the component draws the whole scene, the page under it. A film with pages of its own leaves under out and draws only the sheet and its shadow over them.'), element('pre', '', code));
    shell.append(screen, nav, details);
  }).catch(error => { status.textContent = error.message; shell.dataset.state = 'error'; });
  // The page's own type and ground, as a component's story has them.
  const page = element('div', 'pk-page');
  page.append(shell);
  return page;
}
