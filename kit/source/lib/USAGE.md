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

A film that has a page of its own takes a scene of the kit as one more clip:
[SCENES.md](SCENES.md) says how.
