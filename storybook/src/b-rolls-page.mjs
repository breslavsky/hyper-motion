// "B-Rolls": a film (demos/b-rolls) in which a host tells what the glass panels laid over footage can do, and each of
// them comes in on the word that names it. The buttons go to what is told.
import {element} from './render.mjs';
import {filmPlayer} from './film.mjs';
import {whenDrawable} from './drawable.mjs';

export function renderBRolls({chapters, panels, duration}) {
  const shell = element('main', 'pk-story pk-story-sequence'), heading = element('header', 'pk-heading'), title = element('div');
  title.append(element('h1', '', 'What B-Rolls can do'), element('p', '', `${panels.length} glass panels over one video · ${duration.toFixed(1)} s`));
  const status = element('span', 'pk-status', 'Loading…');
  status.setAttribute('role', 'status');
  heading.append(title, status);
  shell.append(heading, element('p', 'pk-description', 'Every panel comes in on the word that names it: the times are the voice\'s own. The video is one clip; the panels lie over it on tracks of their own and bend what is under them.'));
  const screen = element('div', 'pk-screen'), nav = element('nav', 'pk-sequence-nav'), list = element('ol');
  nav.setAttribute('aria-label', 'What is told');
  let film = null;
  const buttons = chapters.map(({label, at}, i) => {
    const item = element('li'), button = element('button');
    button.type = 'button'; button.disabled = true;
    button.append(element('strong', '', `${i + 1}. ${label}`), element('span', '', `${at.toFixed(1)} s`));
    button.addEventListener('click', () => { film.pause(); film.seek(at); });
    item.append(button); list.append(item);
    return button;
  });
  nav.append(list);
  filmPlayer({page: 'b-rolls', ratio: 9 / 16}).then(player => {
    film = player;
    player.style.setProperty('--pk-player-width', `min(1280px, calc(max(240px, calc(100vh - var(--pk-preview-reserve, 260px))) * ${9 / 16}))`);
    player.addEventListener('error', event => { status.textContent = event.detail?.message ?? 'Playback error.'; shell.dataset.state = 'error'; });
    screen.append(player);
    whenDrawable(player, text => { status.textContent = text; }).then(() => {
      const size = `${player.compositionWidth} × ${player.compositionHeight} · ${player.duration.toFixed(2)} s`;
      status.textContent = size;
      shell.dataset.state = 'ready';
      for (const button of buttons) button.disabled = false;
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) { player.seek(chapters[0].at); return; }
      player.play();
      // A page nobody has clicked yet may not play sound: the browser says so by leaving the film where it is.
      setTimeout(() => { if (player.paused) { player.seek(chapters[0].at); status.textContent = 'Press play: the browser waits for a click before it plays sound.'; } }, 1500);
      player.addEventListener('play', () => { status.textContent = size; });
    }).catch(error => { status.textContent = error.message; shell.dataset.state = 'error'; });
  }).catch(error => { status.textContent = error.message; shell.dataset.state = 'error'; });
  const details = element('details', 'pk-recipe');
  details.append(element('summary', '', 'A panel of this film'), element('p', '', 'A Glass scene with over: true and the clip it lies over, built with scene.cjs and put on a track above the footage. See kit/source/lib/USAGE.md.'),
    element('pre', '', JSON.stringify({id: 'message', aspect: '9:16', material: 'dark-glass', start: 15.87, track: 5, scene: {type: 'glass-message', beats: 5, over: true, background: {clip: 'host'}, place: 'top', name: 'Maya', time: 'now', text: 'Are you filming?'}}, null, 2)));
  shell.append(screen, nav, details);
  const root = element('div', 'pk-page');
  root.append(shell);
  return root;
}
