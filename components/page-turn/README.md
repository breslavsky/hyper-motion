# Page Turn for HyperFrames

A page that turns as soft paper does, for albums and books. Ours, written
from scratch (`SOURCE.json`): no third-party code, and no library beside the
page's own GSAP.

Agents find it in the shared catalogue as the kit `page-turn`
(`references/hyperframes/registry_search.py --install page-turn`); `USAGE.md`
is their guide. Pages that are pictures are built from a recipe with
`build.mjs`; a film with pages of its own imports `turn.mjs` and draws the
sheet over them.

## How it is made

- `turn.mjs` is the whole component. `plan(options)` checks the options;
  `stateAt` says which sheet is in the air at a time and how far it is;
  `sheetAt` gives the sheet as a grid of points; `cuesOf` the moments for a
  soundtrack. They are pure and run in Node (`model.test.mjs`).
- The sheet does not roll on a cylinder. Every point of it has a tangent
  angle, 0 lying where it was and pi lying turned over, on a smoother step of
  the turn's progress that the free edge reaches before the spine (`along`)
  and the leading corner before the other (`across`). A row is laid out by
  steps of one length along those tangents, so the sheet is as wide at every
  moment as it is flat. The two leads are scaled by the page's shape
  (`bendOf`), which keeps the fold's slant the same in every format.
- `mountTurn` paints it with WebGL 2 on a transparent canvas: a camera far
  away and straight on, so what lies in the frame's plane is drawn pixel for
  pixel. The sheet's colour is its picture times how the light falls on it
  there over how it falls on the sheet lying flat, so a flat sheet is its
  picture exactly (within 2 of 255 in the browser check) and a page of the
  film can hand over to it unseen. The back takes the light that comes
  through the paper; the front a little gloss as it bends.
- The shadow is the sheet as the light sees it, laid on the page under it at
  a quarter of the frame's size and blurred twice: tight and dark where the
  paper is close to the page, wide and faint under a sheet high in the air.
- Time comes from a function GSAP calls with the scene's seconds (`attach`),
  so a seek in either direction draws the same frame.

## Not there yet

- A spread of two pages with the stack of sheets under them, and a cover.
- A sheet's shadow on itself, under its own curl.
