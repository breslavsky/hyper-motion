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
node lib/film.cjs fit                # check film.json, then write index.html and compositions/
python3 lib/music.py                 # the soundtrack, assets/music.m4a
node lib/film.cjs look               # the film on a sheet of frames, and what the page's check finds
node lib/film.cjs render film.mp4    # the video (npx --yes hyperframes@0.9.19 render . -o film.mp4)
```

`fit` says what is wrong with a film in words (the scene, the field, the
limit it broke) and writes nothing until it is right. It shares the film's
`seconds` out among the scenes, so no length is worked out by hand.

`look` is how a film is seen by a writer who cannot watch it: it draws two
frames of every scene (once the scene has come in, and before it leaves) on
one sheet, `derived/look/contact-sheet.jpg`, to open as a picture, and says
what HyperFrames' check found in the page, in the film's own terms: the scene
of `film.json` and the field to change. Look after every `fit`; nothing else
is needed to see a film, and what the check says of how a scene of the kit is
drawn (a first frame that is only its ground, as a scene comes in) is left
out, since no field of `film.json` changes it.

**Read [`GUIDE.md`](GUIDE.md) before writing `film.json`**: every field of a
film, ready films for the usual briefs, the 44 looks and every scene type
in a line. Then, for each scene the film will have:

```sh
node lib/scene.cjs --list           # the scene types by the stage of a film each is for, each with what it shows
node lib/scene.cjs --list endcard   # one type: its guide, every field with its limits, the beats it takes, and the scene written out
```

A film is chosen by its stages, not out of 125 scenes: `--list` prints them
in the order a film goes, `stages`. One scene of the start (`hook`, an
intrigue; `intro`, the name; `open`, an entrance through a laptop, a tablet,
a phone, a site or a document), then the stages of the main theme the brief
asks for (`what`, `how`, `numbers`, `trust`, `price`), a `bumper` where the
film changes its subject, and the end (`recap`, then `cta`). Take one scene
for each stage the film needs.

`--list <type>` answers what a scene takes, so nothing has to be read in the
kit's code: `fields` are all its fields (`optional` where one may be left
out, `max` the longest text), `beats` the lengths it plays at, and `scene` is
one that works, to put into `scenes` and change.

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
`soundfile` and `pyloudnorm` (`lib/requirements.txt`), and `ffmpeg`; where
the system's Python is older or takes no packages: `python3.12 -m venv .venv
&& .venv/bin/pip install -r lib/requirements.txt`, then `.venv/bin/python
lib/music.py`. Its sounds are the kit's open ones (`lib/sounds/catalog.json`,
all CC0), fetched from our CDN the first time each is used and kept in
`~/.cache/hyper-motion/sounds` (`SOUNDTRACK_CACHE` names another folder). The mixer it is
written with, `lib/soundtrack.py`, is yours to use for a soundtrack of your
own; `node lib/film.cjs plan` prints the film's tempo and sound cues.

Where Python cannot be had, `node lib/film.cjs fit --silent` builds the page
with no soundtrack.

In a sandbox that closes the home folder nothing has to be set. The sounds
are kept in the film's `derived/cache`. What `look` and `render` fetch (npm's
and HyperFrames' own caches) is kept in the temporary folder, one place for
every film, and the browser the machine already has is used from where it
is, so nothing is fetched twice; only with the temporary folder closed too
do they go to the film's `derived/cache`.

`look` prints the sheets as soon as the frames are drawn and the page's
check after them; a check that gives no answer in 90 s is stopped and said
so, and the sheets stand.

## One scene in a film of your own

A film that has a page of its own takes a scene of the kit as one more clip:
[SCENES.md](SCENES.md) says how.
