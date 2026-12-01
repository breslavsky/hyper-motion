# Page Turn

A page that turns as a sheet of soft paper does: the free edge and the corner
a hand would take go first, the paper by the spine follows, the sheet bends
without stretching, shows its back, throws a soft shadow on the page under it
and lands with its edge first. Use it to go from one page to the next in an
album, a book, a diary, a menu, a magazine, a calendar.

A turn takes 2.5 seconds and is as soft as it goes unless the recipe says
otherwise. It works in every format: the line the sheet folds along keeps its
slant in a tall, a square and a wide frame, and a wide sheet curls a little
less. It is drawn from the scene's time alone, so it seeks backwards and
renders the same every time. It uses the page's own GSAP and nothing else.

There are two ways to use it.

## 1. Pages that are pictures: the builder

Run in the project's `source/` folder, where `index.html` is. `<kit>` is this
folder's path from there.

```sh
node <kit>/build.mjs recipe.json       # "-" reads the recipe from stdin
```

```json
{"id": "album", "width": 1080, "height": 1920, "start": 4, "track": 2, "hold": 3,
 "pages": ["assets/pages/one.jpg", "assets/pages/two.jpg", "assets/pages/three.jpg"]}
```

It writes `compositions/pt-<id>.html` and prints JSON: `mount` (the element
to put inside the root composition as it is), `duration`, `turns` (when each
page begins to turn and when its sheet has landed, in the film's time) and
`cues` (the moments worth a sound: `lift` with the turn's length, `swish` as
the paper passes over, `land`). A recipe it refuses writes nothing and says on
stderr what to change. Build again after any change to the recipe.

- `id`: the scene's name, lowercase letters, digits and hyphens.
- `width`, `height`: the film's frame. `start`, `track`: where the clip begins
  in the film and its HyperFrames track.
- `pages`: 2 to 60 pictures as paths from `source/`, in reading order. Each
  fills the frame around its middle, so make them in the frame's format.
- `hold`: seconds a page rests before it turns (2). The last page rests as
  long and stays: the scene's last frame is that page.
- `turns`: instead of `hold`, when each page turns: `[{"at": 3}, {"at": 9,
  "seconds": 1.8}]`, one for every page but the last, `at` in the scene's
  seconds. A turn cannot begin before the one before it has ended.
- `duration`: the scene's length. Left out, it ends a `hold` after the last turn.
- `seconds`: how long a turn takes (2.5; 0.4 to 12).
- `softness`: 0 to 1 (0.7). How far the free edge runs ahead of the spine:
  0.7 is a sheet of soft paper, 0.2 a stiff card, 1 a sheet that rolls over.
- `spine`: `left` (the default: pages turn as in a book read left to right)
  or `right` (a book read right to left: Arabic, Hebrew, manga).
- `corner`: the corner that leads, `bottom` (the default) or `top`.
- `paper`: the colour of a sheet's back, `#rrggbb` (`#efe6d6`).
- `material`: what the paper is made of: `soft` (the default: fibres lying
  every way), `linen` (a weave), `laid` (fine ribs) or `smooth`. Its relief
  shows on the sheet's back, and on its front as the sheet bends; a sheet
  lying flat is still its picture exactly. `relief`: how deep, 0 to 1 (0.5).
- `shadow` (0.6), `gloss` (0.1: the light a print catches as it bends),
  `through` (0.4: the light that comes through the paper), `thickness`
  (0.0025 of the page's long side): each 0 to 1, rarely worth changing.

## 2. Pages of the film's own: `turn.mjs` in the page

When a page is not one picture (a photo with a caption, a clip that has just
played, text set by the page), the film keeps its pages as they are and the
component draws only the sheet in the air and its shadow, over them.

```html
<div id="turn" style="position:absolute;inset:0;z-index:50"></div>
<script>
  const ready = import("./<kit>/turn.mjs").then(({mountTurn, frameOf}) => {
  const turn = mountTurn(document.getElementById("turn"), {
    width: 1080, height: 1920, duration: 30,
    turns: [{at: 6.4, front: paintPageOne}, {at: 13.4, front: paintPageTwo}],
  });
  turn.attach(tl);              // tl is the page's own paused GSAP timeline
  return turn.ready;
  });
  // The film waits for this: without it a slow network plays the page before the page is there.
  ((window.__hf ??= {}).buildReady ??= {}).turn = ready;
</script>
```

- A turn's `front` is what the sheet shows as it leaves: an address, an
  image, a canvas, a video, or a function `(context, width, height)` that
  paints the page on a canvas of the page's size. `back` is its other side,
  given the same ways; left out, plain paper. `live: true` paints them again
  on every frame of the turn (a video still playing).
- The sheet lying flat is its picture, colour for colour. So paint `front` as
  the page looks at the turn's `at`, hide that page of the film at `at` and
  show the next one under it: nothing is seen to change, and then the sheet
  lifts. `frameOf(video)` gives what a video shows now, in a preview and in a
  render alike, for `context.drawImage`.
- `page: {x, y, w, h}` turns a part of the frame instead of all of it (the
  right-hand page of a spread). The spine is that rectangle's left side, or
  its right with `spine: "right"`.
- Give a turn an `under`, and the options an `under` for the first page, and
  the component draws the page under the sheet too: a whole scene with no
  page of the film's. That is what the builder writes.
- `mountTurn` returns `{ready, draw(seconds), attach(timeline, start),
  canvas, spec, dispose}`. Options it cannot draw throw an error that says
  what to change. `plan`, `stateAt`, `sheetAt` and `cuesOf` are pure and run
  in Node.

## What to know

- In a frame that one page fills, the sheet leaves the frame to the side of
  the spine: about two thirds of a turn's seconds are seen, the rest is the
  sheet landing out of sight. A turn of 2.5 s reads as about 1.7 s.
- Keep words and faces of the next page away from the spine's side for the
  first half second: the sheet's back passes over there.
- Give the film's sound the `cues`: paper at `lift`, a soft whoosh at `swish`.
- Check it as any scene: `harness check`, then frames a third and a half of
  the way into a turn.
