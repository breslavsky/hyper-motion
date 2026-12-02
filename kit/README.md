# The kit

A film is written as data and compiled into native HyperFrames compositions.
You write `source/film.json`; the kit lays every scene out, measures its text
so nothing overflows, and writes the page HyperFrames renders.

## A film in four commands

Node 22.12 or newer. From this folder:

```bash
pnpm install --frozen-lockfile                              # the pinned HyperFrames (0.9.19)
(cd source && node lib/film.cjs fit)                        # check film.json, then write index.html and compositions/
(cd source && python3 lib/music.py)                         # the soundtrack, assets/music.m4a (see "Sound")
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
  "music": {"file": "assets/bass-house-promo-from-drop-16.5s.m4a"},
  "scenes": [
    {"type": "slam", "beats": 4, "lines": ["AN AI", "MOTION DESIGNER"]}
  ]
}
```

- `aspect` is `9:16`, `16:9` or `1:1`; `style` is one of the 44 looks.
- A scene has a `type`, a length in `beats` (at the film's tempo) and the
  fields of its type: its words, numbers, pictures.
- `brand` gives a film its own name, font and colours.
- `music.file` is the film's track: one of the music library ("Sound"
  below) or your own. The film takes its tempo, and `fit` lays the scenes
  on its parts and hits.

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
lib/film.cjs fit` and `python3 lib/music.py` there. Pictures and videos a
film names are paths inside that folder.

## Sound

`lib/music.py` writes a film's soundtrack from the film itself: the film's
track (`music.file`) from the beat the film starts on, and a sound on every
action of the picture, at the times the kit's own plan gives. The kit plays
no music of its own: a film takes a track of the music library, `music/` of
this repository (48 instrumental tracks, each with its map measured; the
files come from our CDN), or a track of yours:

```bash
python3 ../skills/music-sync/scripts/music.py tracks --use promo --bpm 128 --seconds 15
(cd source && python3 ../../skills/music-sync/scripts/music.py take <id> --from drop --seconds 16)
```

`take` puts the track into the film's `assets/` with its map ready and prints
the path to write as `"music": {"file": ...}`; a track of your own is mapped
once with `music.py map <file>`. A film with no file plays the sounds of its
picture alone (`"music": {"track": "none"}` says it is meant to). It is written with `lib/soundtrack.py`, a
mixer on a beat grid (synthesized effects, library sounds placed by
their sync point, buses, ducking, loudness), which needs Python 3.10 or newer
with `numpy`, `scipy`, `soundfile` and `pyloudnorm`
(`requirements-dev.txt` pins them) and `ffmpeg`.

The sounds are the kit's open ones, `lib/sounds/catalog.json`: 21 CC0 sounds
of Kenney's packs and Sonic Pi's samples, each measured (its sync point, its
loudness). The files are not in the repository; the mixer fetches each from
our CDN the first time it is used and keeps it in
`~/.cache/hyper-motion/sounds`. In Motion Fab the same kits play a designed
pack that is not ours to hand out, so a film sounds simpler here; `open` of
`lib/sounds.json` names the open sound in place of each.

`node lib/film.cjs fit --silent` builds the page with no soundtrack, for a
machine with no Python (without the flag the page plays `assets/music.m4a`,
and a render refuses a file that is not there).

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
- `node lib/film.cjs plan` prints the film's length, tempo and sound cues as
  JSON, for a mixer of your own.
- `tools/` holds the tests and acceptances (`tools/README.md`).
- `MAINTAINING.md` is for whoever adds or changes a scene here: one factory a
  component, the Glass rules, a card for every scene. A film's writer never
  gets it.
- `SURFACES.md` is a design note: how the surfaces of the UI scenes are built.
