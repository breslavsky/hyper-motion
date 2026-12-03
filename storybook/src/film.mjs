// A film of the skill music-sync (skills/music-sync/example, the first, unless another is named), playing: the
// same player on its own page (music-page.mjs) and on the first page of the
// site (landing.mjs).
import {loadPlayer, element} from './render.mjs';

// The formats a film is built in (scripts/prepare.mjs), each with its icon: the frame itself.
export const SHAPES = {
  landscape: {name: '16:9', ratio: 16 / 9, icon: [2, 6, 20, 12]},
  square: {name: '1:1', ratio: 1, icon: [4, 4, 16, 16]},
  portrait: {name: '9:16', ratio: 9 / 16, icon: [7, 2, 10, 20]},
};

export async function filmPlayer({loop = true, controls = true, page = 'music-sync', shape = 'landscape', ratio = SHAPES[shape].ratio} = {}) {
  await loadPlayer();
  const player = element('hyperframes-player');
  for (const [name, on] of Object.entries({controls, loop, 'no-load-timeout': true})) player.toggleAttribute(name, on);
  player.setAttribute('runtime-src', new URL('pk/hyperframe.runtime.iife.js', document.baseURI).href);
  player.style.aspectRatio = String(ratio);
  player.setAttribute('aria-label', 'The film cut to the track');
  player.setAttribute('src', new URL(`pk/${page}${shape === 'landscape' ? '' : `-${shape}`}.html`, document.baseURI).href);
  return player;
}
