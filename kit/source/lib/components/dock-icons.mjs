// The app icons of the dock (scenes/dock-launch.mjs): Phosphor's duotone
// icons (upstream/phosphor-icons), painted in two colours of their own, its soft
// layer as light behind and its drawn one as a bright tube in front. Vectors, so
// an icon stays sharp as the picture goes into it.
import {duotone} from './upstream/phosphor-icons/duotone-icons.mjs';

// Each icon's colours: the light of its lines and the deep one behind.
export const DOCK_COLOURS = {
  notes: ['#ffe08a', '#ff9f1c'],
  photo: ['#9fe8ff', '#1c9bff'],
  voice: ['#d9b3ff', '#8a3dff'],
  paint: ['#ffc27a', '#ff6a1c'],
  cube: ['#9ffbe4', '#0fb79a'],
  chat: ['#b6ffb0', '#25c94a'],
  map: ['#ffb0a8', '#f2243c'],
  spark: ['#fff3a0', '#f2b705'],
  film: ['#ffb3ea', '#e0259a'],
  clock: ['#c6d4ff', '#4a6bff'],
  code: ['#a8fff0', '#17b8c9'],
  globe: ['#a9dcff', '#2a7bf0'],
  compass: ['#9ff0ff', '#0a8fe0'],
  music: ['#ffb8cf', '#ff2d6f'],
  chart: ['#d2ff8f', '#5ec21a'],
  heart: ['#ffc0c8', '#ff3355'],
  folder: ['#bfe1ff', '#3f8cff'],
  palette: ['#ffd0a8', '#f0562e'],
  rocket: ['#ffc0b0', '#ff4a2e'],
  bolt: ['#fff08a', '#ffb300'],
  mail: ['#b0e4ff', '#0f8fe8'],
  calendar: ['#ffc4c4', '#f0404a'],
  pen: ['#e6c6ff', '#a04dff'],
  record: ['#cfd6ff', '#6a6dff'],
  play: ['#ffb0d8', '#f0308a'],
  image: ['#b8ffd9', '#14b866'],
  terminal: ['#c9ffd0', '#2bbf4e'],
};
export const DOCK_ICONS = Object.fromEntries(Object.entries(DOCK_COLOURS).map(([name, colours]) => [name, {colours, back: duotone[name][0], line: duotone[name][1]}]));

// The icon as a picture. `id`: unique in the page.
export function dockIcon(name, id) {
  const {colours: [light, deep], back, line} = DOCK_ICONS[name];
  return `<svg viewBox="0 0 256 256" width="100%" height="100%" aria-hidden="true" style="display:block;overflow:visible">
<defs><linearGradient id="${id}-b" gradientUnits="userSpaceOnUse" x1="0" y1="24" x2="0" y2="232"><stop offset="0" stop-color="${deep}"/><stop offset="1" stop-color="${deep}" stop-opacity=".4"/></linearGradient>
<linearGradient id="${id}-l" gradientUnits="userSpaceOnUse" x1="32" y1="24" x2="220" y2="236"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="${light}"/><stop offset="1" stop-color="${deep}"/></linearGradient></defs>
<path d="${back}" fill="url(#${id}-b)"/>
<path d="${line}" fill="url(#${id}-l)" stroke="url(#${id}-l)" stroke-width="3.5" stroke-linejoin="round"/></svg>`;
}
