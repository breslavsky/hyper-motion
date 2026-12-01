// The Storybook's first page: the site's first page (landing-page.mjs) on a
// page of the Storybook.
import catalog from '../generated/catalog.json';
import {landingHtml} from './landing-page.mjs';
import {filmPlayer} from './film.mjs';
import {whenDrawable} from './drawable.mjs';

export function renderLanding() {
  const page = Object.assign(document.createElement('main'), {className: 'hm-landing'});
  page.innerHTML = landingHtml(catalog);
  // A clip plays only while it is on the screen.
  const seen = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) { if (isIntersecting) target.play().catch(() => {}); else target.pause(); }
  }, {threshold: .2});
  for (const clip of page.querySelectorAll('.hm-play video')) seen.observe(clip);
  showFilm(page.querySelector('.hm-film'));
  return page;
}

// The film is live, as on its own page. It is loaded as its place comes near the screen and stands on a still
// under a Play button: a browser plays sound only after a click, so the click starts it, with its sound.
// Off the screen it is paused, and at its end it stands under the button again.
function showFilm(place) {
  const button = place.querySelector('button'), STILL = 2.6;
  let film = null, shown = false, ready = false, asked = false, resume = false;
  const play = player => { place.dataset.state = 'playing'; player.setAttribute('controls', ''); player.seek(0); player.play(); };
  const rest = player => { asked = false; place.dataset.state = 'still'; player.removeAttribute('controls'); player.seek(STILL); };
  const load = () => film ??= filmPlayer({loop: false, controls: false}).then(player => {
    whenDrawable(player).then(() => { ready = true; if (asked) play(player); else rest(player); }, () => { place.dataset.state = 'still'; });
    player.addEventListener('ended', () => rest(player));
    player.addEventListener('error', () => { place.dataset.state = 'still'; });
    place.prepend(player);
    return player;
  }, () => null);
  button.addEventListener('click', () => {
    asked = true;
    place.dataset.state = 'loading';
    load().then(player => { if (!player) place.dataset.state = 'still'; else if (ready) play(player); });
  });
  const near = new IntersectionObserver(([{isIntersecting}]) => { if (isIntersecting) { near.disconnect(); load(); } }, {rootMargin: '600px 0px'});
  near.observe(place);
  new IntersectionObserver(([{isIntersecting}]) => {
    shown = isIntersecting;
    film?.then(player => {
      if (!player || !ready || place.dataset.state !== 'playing') return;
      if (!shown) { resume = !player.paused; player.pause(); } else if (resume) player.play();
    });
  }, {threshold: .2}).observe(place);
}
