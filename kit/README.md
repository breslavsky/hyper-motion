# The kit

A film is written as data and compiled into native HyperFrames compositions.
You write `source/film.json`; the kit lays every scene out, measures its text
so nothing overflows, and writes the page HyperFrames renders.

## A film in three commands

Node 22.12 or newer. From this folder:

```bash
pnpm install --frozen-lockfile                              # the pinned HyperFrames (0.9.19)
(cd source && node lib/film.cjs fit)                        # check film.json, then write index.html and compositions/
node_modules/.bin/hyperframes render source -o film.mp4     # the video
```

`node_modules/.bin/hyperframes preview source` opens the same film in the
HyperFrames studio.

`source/` here is a film of seven scenes: start from its `film.json`.

## film.json

```json
{
  "aspect": "9:16",
  "style": "poster",
  "music": {"bpm": 128},
  "scenes": [
    {"type": "slam", "beats": 4, "lines": ["AN AI", "MOTION DESIGNER"]}
  ]
}
```

- `aspect` is `9:16`, `16:9` or `1:1`; `style` is one of the 44 looks.
- A scene has a `type`, a length in `beats` (at the film's tempo) and the
  fields of its type: its words, numbers, pictures.
- `brand` gives a film its own name, font and colours.

What a film may hold, scene by scene, with every limit:

```bash
node source/lib/scene.cjs --list                 # the scene types by family
node source/lib/scene.cjs --list glass-steps     # one type: its fields and a recipe that works
```

`node lib/film.cjs` without a command checks the film and says what is wrong
in words: the scene, the field and the limit it broke. `fit` does the same
and then builds. A film that fails its check is not built.

## One scene for a film of your own

A HyperFrames film made by other means can take a single scene of the kit as
a sub-composition:

```bash
node source/lib/scene.cjs recipe.json            # writes the composition, prints how to mount it and its sound cues
```

## A project of your own

`source/lib` is the whole kit and needs nothing outside itself. Copy it into
your project's folder as `lib`, beside your `film.json`, and run `node
lib/film.cjs fit --silent` there: `--silent` builds the page with no
soundtrack, since nothing in the kit mixes one (without it the page plays
`assets/music.m4a`, and a render refuses a file that is not there). Pictures
and videos a film names are paths inside that folder.

Two files travel with the folder for the agent that works there:
`lib/USAGE.md`, which says how to build a whole film and how to put one
scene into a film made by other means, and `lib/GUIDE.md`, the writing guide
of a film that stands alone: every field, ready films, the looks and every
scene type.

## What else is here

- `AGENTS.md` is the writing guide for an agent that fills in `film.json`:
  every scene type in one line each, and the rules of a good film. It is
  written for Motion Fab's agent, so its commands for sound and publishing
  (`harness ...`) are that product's. `source/lib/GUIDE.md` is the same
  guide for a film outside it, with none of them; both are written by
  `tools/kinetic/guide.py`.
- `source/music.py` writes the demo's soundtrack with Motion Fab's sound
  library and does not run without it. The kit itself says when each sound
  belongs: `node lib/film.cjs plan` prints the film's length, tempo and sound
  cues as JSON, and any mixer can use them.
- `tools/` holds the tests and acceptances (`tools/README.md`).
- `MAINTAINING.md` is for whoever adds or changes a scene here: one factory a
  component, the Glass rules, a card for every scene. A film's writer never
  gets it.
- `SURFACES.md` is a design note: how the surfaces of the UI scenes are built.
