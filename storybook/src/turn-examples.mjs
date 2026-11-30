// Page Turn's examples: the same four album pages, turned in different
// frames, papers and ways. scripts/prepare.mjs writes a composition per
// example; stories/turn.stories.mjs shows them. A page is painted by the
// page itself (src/turn-page.html) around a real photo, loaded from the
// component's public address as everything an example needs beyond code is.
const HOLD = 1.2;
export const PUBLIC = 'https://motion-fab-share.b-cdn.net/components/page-turn';
// Four restored family photos (Family Album's demo, generated for it) and the line under each.
export const PHOTOS = [
  {src: `${PUBLIC}/alice.jpg`, line: 'Grandma Alice, 1938'},
  {src: `${PUBLIC}/garden.jpg`, line: 'In the garden, 1952'},
  {src: `${PUBLIC}/car.jpg`, line: 'Mum and Dad, 1974'},
  {src: `${PUBLIC}/porch.jpg`, line: 'All of us, 1921'},
];
const PAGES = PHOTOS.length;

// When each page turns: every page rests HOLD seconds, the last one stays.
const turnsOf = seconds => Array.from({length: PAGES - 1}, (_, index) => ({at: Number((HOLD + index * (HOLD + seconds)).toFixed(3))}));
const lengthOf = seconds => Number((HOLD + (PAGES - 1) * (HOLD + seconds)).toFixed(3));
// The moments worth stopping on, all in the first turn.
const momentsOf = seconds => [
  {at: HOLD - .2, label: 'At rest'},
  {at: HOLD + seconds * .24, label: 'The corner lifts'},
  {at: HOLD + seconds * .42, label: 'Half over'},
  {at: HOLD + seconds * .56, label: 'Leaving'},
  {at: HOLD + seconds + .3, label: 'The next page'},
].map(moment => ({...moment, at: Number(moment.at.toFixed(2))}));

export const turnExamples = [
  {
    id: 'soft', name: 'Soft paper',
    description: 'A turn as it comes: 2.5 seconds, as soft as it goes. The corner a hand would take lifts first, the free edge runs ahead of the paper by the spine, the sheet shows its back and its shadow lies on the next page. Lying flat, the sheet is its picture exactly.',
    recipe: {},
  },
  {
    id: 'square', name: 'A square frame', width: 1080, height: 1080,
    description: 'The same turn in 1:1. The line the sheet folds along keeps its slant in every format.',
    recipe: {},
  },
  {
    id: 'wide', name: 'A wide frame', width: 1920, height: 1080,
    description: 'The same turn in 16:9. A wide sheet curls a little less than a tall one, so it does not roll across the whole frame.',
    recipe: {},
  },
  {
    id: 'linen', name: 'Linen', tone: 'linen',
    description: 'Paper with a weave. The material shows on the back of the sheet, and on its front as it bends; the flat page is untouched.',
    recipe: {material: 'linen', relief: .8, paper: '#e6d8c2'},
  },
  {
    id: 'laid', name: 'Laid paper', tone: 'linen',
    description: 'Fine ribs across the sheet, as writing paper has.',
    recipe: {material: 'laid', relief: .8, paper: '#ece2cf'},
  },
  {
    id: 'card', name: 'A stiff card',
    description: 'Softness 0.2 and 1.6 seconds: a card that turns almost flat, for a menu or a board book.',
    recipe: {softness: .2, seconds: 1.6, material: 'smooth'},
  },
  {
    id: 'right', name: 'Bound on the right',
    description: 'A book read right to left: the spine is on the right, the sheet leaves to the right and the light comes from the other side.',
    recipe: {spine: 'right'},
  },
  {
    id: 'top', name: 'Taken by the top corner',
    description: 'The top corner leads instead of the bottom one.',
    recipe: {corner: 'top'},
  },
].map(example => {
  const seconds = example.recipe.seconds ?? 2.5;
  return {width: 1080, height: 1920, tone: 'album', pages: PAGES, photos: PHOTOS, duration: lengthOf(seconds), moments: momentsOf(seconds),
    ...example, recipe: {...example.recipe, seconds, turns: turnsOf(seconds)}};
});
