# The kit: a whole film, or one scene in a film of your own

This folder is the whole kit: the scenes of Pure Kinetic (liquid glass panels,
kinetic type, charts, a 3D phone and the rest), their compiler, their fonts
and the script that writes a film's soundtrack. Nothing else of the Pure
Kinetic template is needed. It is used in one of two ways:

- **A film that does not exist yet** is written as data, `film.json`, and the
  kit builds all of it: every scene, the looks, the lengths, the transitions.
  This is the way to a good film, and the one to take unless the film already
  has a page.
- **A film that has a page of its own** (any HyperFrames film, made by any
  means) takes single scenes of the kit as clips, one recipe each.

Do not mix the two by writing scenes by hand around a few of the kit's: a
film made that way has neither the kit's looks nor its timing between scenes.

## A whole film

The kit is a folder named `lib` in the film's folder, and `film.json` lies
beside it:

```json
{ "aspect": "9:16", "style": "editorial", "seconds": 15, "brand": { "name": "Nook", "url": "nook.app" }, "scenes": [
  { "type": "caption", "beats": 4, "text": "Still filling classes [by hand]?", "sub": "Every week." },
  { "type": "title", "beats": 3, "text": "Meet *Nook*.", "sub": "Introducing" },
  { "type": "agent", "beats": 7, "name": "Nook", "steps": ["Posts the class", "Fills the waitlist", "Takes the payment"], "done": "Class full." },
  { "type": "compare", "beats": 5, "before": "Chasing people in chats", "after": "A waitlist that fills itself" },
  { "type": "marquee", "beats": 3, "words": ["FULLER", "CALMER", "NOOK"] },
  { "type": "endcard", "beats": 5, "cta": "nook.app", "tagline": "Explore Nook" }
] }
```

```sh
node lib/film.cjs fit                                # check film.json, then write index.html and compositions/
python3 lib/music.py                                 # the soundtrack, assets/music.m4a
npx --yes hyperframes@0.9.19 render . -o film.mp4    # the video
```

`fit` says what is wrong with a film in words (the scene, the field, the
limit it broke) and writes nothing until it is right. It shares the film's
`seconds` out among the scenes, so no length is worked out by hand.

**Read [`GUIDE.md`](GUIDE.md) before writing `film.json`**: every field of a
film, ready films for the usual briefs, the 44 looks and every scene type
with its fields, its limits and what it is for. `node lib/scene.cjs --list`
prints the scene types by family, and `--list <type>` one of them with a
recipe that works.

A film's music is a track of the music library of this kit's repository
(`music/` of hyper-motion, 48 instrumental tracks with their maps, the files
on our CDN), taken into the film's folder before it is built; the kit plays
no music of its own. With the repository cloned at `<hyper-motion>`:

```sh
python3 <hyper-motion>/skills/music-sync/scripts/music.py tracks --use promo --bpm 122 --seconds 15
python3 <hyper-motion>/skills/music-sync/scripts/music.py take <id> --from drop --seconds 16
```

and the path `take` prints is the film's `"music": {"file": "<path>"}`
(GUIDE.md, step 2). The film takes the track's tempo and `fit` lays its
scenes on the track's parts and hits.

`music.py` lays that track under the picture and a sound on every
action of it (a tick as a part lands, a whoosh into a scene, a hit on the end
card), every time taken from the film itself; run it again after every
change to `film.json`. It needs Python 3.10 or newer with `numpy`, `scipy`,
`soundfile` and `pyloudnorm`, and `ffmpeg`. Its sounds are the kit's open
ones (`lib/sounds/catalog.json`, all CC0), fetched from our CDN the first
time each is used and kept in `~/.cache/hyper-motion/sounds`. The mixer it is
written with, `lib/soundtrack.py`, is yours to use for a soundtrack of your
own; `node lib/film.cjs plan` prints the film's tempo and sound cues.

Where Python cannot be had, `node lib/film.cjs fit --silent` builds the page
with no soundtrack.

## One scene in a film of your own

The film keeps its own page, scenes and soundtrack. A scene of the kit is
one more clip on it, a native sub-composition.

### Build a scene

Run in the project's `source/` folder, where `index.html` is. `<kit>` is this
folder's path from there.

```sh
node <kit>/scene.cjs --list            # every scene, by family
node <kit>/scene.cjs --list search     # one scene: its fields and a recipe that works
node <kit>/scene.cjs recipe.json       # build it ("-" reads the recipe from stdin)
```

A recipe is a film of one scene:

```json
{"id": "glass-search", "aspect": "9:16", "style": "editorial", "material": "glass",
 "brand": {"name": "Nook"}, "start": 4.5, "track": 3,
 "scene": {"type": "glass-search", "beats": 6, "query": "Tuesday classes"}}
```

- `id`: the composition's name, lowercase letters, digits and hyphens. Two
  scenes of one film have different ids.
- `scene`: the scene, with the fields `--list <type>` shows. Its length is
  `beats`; a beat is `60 / bpm` seconds.
- `aspect`: the film's own, `9:16`, `1:1` or `16:9`.
- `start`, `track`: where the clip begins in the film, in seconds, and its
  HyperFrames track.
- `style` (the look), `material` (`glass`, `dark-glass`, `metal`), `brand`
  (`name`, `tokens` with the film's background, foreground and accent,
  `font`), `bpm`, `pace`: as in Pure Kinetic's film. Give the film's own
  colours in `brand.tokens` so the scene belongs to it.

`before` and `after`, when they are scenes of the kit too, are the scenes
beside it as their own recipes have them in `scene`. Two scenes that are
played as one need them: a tablet or a laptop with `exit: "into"` and the
`dock-launch` after it. Give `after` to the first and `before` to the second,
and the dock on the screen is the dock that is launched.

A recipe the kit cannot draw is refused with the reason, and nothing is
written.

#### A glass scene over the film's own footage

A film that already has footage on a track (a talking head, b-roll) lays a
glass scene over it as it lays any graphic: give the scene `"over": true`,
where its panel stands, and as its `background` the clip it lies over, by the
id of that footage's `<video>` on the page.

```json
{"id": "like", "aspect": "9:16", "style": "editorial", "material": "dark-glass",
 "brand": {"name": "Nook"}, "start": 12.5, "track": 3,
 "scene": {"type": "glass-like", "beats": 6, "over": true, "background": {"clip": "footage"},
           "place": "bottom-right", "size": "small", "text": "Like"}}
```

The scene then draws only its glass on a clear frame: the footage plays on
under it, with its own sound. Put the scene on a track above the footage.
`dark-glass` reads best over a busy picture.

The glass bends the footage as real glass would. It takes the clip's frame
of this moment and the clip's own place on the page (its box, `object-fit`,
`object-position`, and any move or zoom the film gives it), so what is seen
in the pane lies exactly over what is under it. The clip must be on the
film's own page, with that id, before the scene.

Leave `background` out and the pane only frosts the footage: a blur of what
lies under it, with no bending at the edge. Use that over anything that is
not one `<video>`: a still, several clips, a page.

### Put it on the page

The command writes `compositions/pk-<id>.html` and the scene's emoji into
`assets/emoji.json`, and prints:

- `head`: two style sheets. Add them to the page's `<head>` once.
- `mount`: the host element. Put it among the film's clips as printed; the
  scene's settings travel in its attributes.
- `duration`: how long the clip is, with the half beat it rings out for.
- `sounds`: the scene's own cues (`click`, `type`, `whoosh`, `chime`...) with
  their times in the film. The kit plays nothing: give them to the film's
  soundtrack, or leave the scene silent.
- `handoff`, for a scene that ends with a picture standing in a part of the
  frame (`kinetic-swap-words` with `to`): `at`, the film's second it stands
  there from; `to`, that part of the frame in shares of it, `{x, y, w, h}`;
  and `video` or `image`, what it shows, a video with `played`. Start the next clip at `at`, in
  that place and with that file, and there is no cut: the same video as a
  clip of the film (`data-media-start` `played`, how much of it was seen, `object-fit:
  cover`), a screen, a card.

The page must have GSAP as `window.gsap`, as HyperFrames films do. Build the
scene again after changing its recipe; do not edit the written file.

### What it does not do

- It does not check the film around it: text of the film's own scenes that
  the clip covers, or a clip that runs past the film's end, are the film's.
- A scene's sound is not mixed in.
- `background` pictures and videos of the glass scenes are paths from the
  page, so they must be files of this project.
