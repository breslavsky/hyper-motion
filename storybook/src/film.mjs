// The film of the skill music-sync (skills/music-sync/example), playing: the
// same player on its own page (music-page.mjs) and on the first page of the
// site (landing.mjs).
import {loadPlayer, element} from './render.mjs';

export async function filmPlayer({loop = true, controls = true} = {}) {
  await loadPlayer();
  const player = element('hyperframes-player');
  for (const [name, on] of Object.entries({controls, loop, 'no-load-timeout': true})) player.toggleAttribute(name, on);
  player.setAttribute('runtime-src', new URL('pk/hyperframe.runtime.iife.js', document.baseURI).href);
  player.style.aspectRatio = '16 / 9';
  player.setAttribute('aria-label', 'The film cut to the track');
  player.setAttribute('src', new URL('pk/music-sync.html', document.baseURI).href);
  return player;
}
