// The ground every device stands on, with nothing else in the file: a flat phone needs it without the 3D library.
// The ground of every device, whatever the film's look: near black with a blue light from the right and a warm
// one low on the left. The lit screen needs the dark around it, and the hands were cut out for it. It reaches
// a little past the frame, so the film's own ground is never seen beside it.
const GROUND = 'radial-gradient(70% 90% at 82% 38%, rgba(91,91,255,.2), rgba(91,91,255,0) 70%), radial-gradient(55% 70% at 14% 78%, rgba(255,111,181,.12), rgba(255,111,181,0) 70%), #050509';
const PAST = .03;
export function groundUnder(K, stage) {
  const {W, H} = K, ground = K.el('div', '', stage);
  K.set(ground, {position: 'absolute', left: K.px(-W * PAST), top: K.px(-H * PAST), width: K.px(W * (1 + 2 * PAST)), height: K.px(H * (1 + 2 * PAST)), background: GROUND});
  return ground;
}
