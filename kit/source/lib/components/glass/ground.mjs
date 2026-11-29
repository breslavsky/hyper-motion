// The Glass family's own ground. A Glass panel is an interface of its own: it
// was drawn for one ground, a deep blue with a light ink, and neither a look's
// paper nor a brand's colours were ever checked on it (a brand's dark text on
// smoked glass over footage cannot be read). So a Glass scene always stands on
// this ground, whatever the film's style, the brand's colours, the scene's
// `bg` and `fg` or a style edited on the host say, and what is on, pressed or
// done keeps the family's own colours. A photo or a video behind the glass
// (`background`) is the one backdrop a film chooses, and the ink stays this one.
export const GLASS_GROUND = Object.freeze({
  bg: '#0b0a1a', fg: '#eef0ff', accent: '#b9f3ff',
  // The palette of the `glass` look (compiler/looks): tools/glass-ground.test.mjs holds them equal.
  palette: Object.freeze({paper: '#eef0ff', ink: '#0b0a1a', lime: '#b9f3ff', sage: '#1a1640', peach: '#ff9ad5', electric: '#5b5bff',
    coral: '#ff6fb5', sky: '#0b0a1a', lilac: '#a68bff', butter: '#ffe1a8', brand: '#5b5bff', brand2: '#ff6fb5'}),
});
