---
name: video-sync
description: Reads a video by code and makes a film after it. Measures a reference video (its cuts and shots, changes without a cut, flashes, shakes, camera moves, hits, how much the picture moves), lays a new film's shots on it as ordered places with times, draws the video by those places, and checks the finished film against it and for render faults (bars, a frozen picture, a file that is not what it says). Use it whenever a film is made like a video somebody gave, before you set the time of any shot, and after every render. Optional, with a fal.ai key, a vision model says what happens in every place.
---

# Video sync

You cannot watch a video, and a few frames of it say nothing of its pace: where
it cuts, where one picture turns into the next, where it flashes and shakes. A
script measures the video and gives you the **places** your shots stand on.
You decide what goes on each place. You never work out a time yourself, and
you are not done until the film is checked against the video.

```sh
pip install -r <skill>/requirements.txt          # numpy, scipy, pillow, once; ffmpeg must be on PATH
V="python3 <skill>/scripts/video.py"             # run it in the project's folder

$V map assets/reference.mp4                      # 1. what is in the video
$V lay assets/reference.mp4 --places 12 --js cut.js   # 2. the places of your film
$V sheet assets/reference.mp4                    # 3. the video drawn by those places: look at it
$V check out.mp4 assets/reference.mp4            # 4. after the render: does the film move as the video does
```

Everything runs on this machine: nothing is uploaded and nothing is paid. Two
things are optional and say so themselves:

- `pip install onnxruntime` adds a second opinion on the cuts, TransNet V2 (a
  31 MB model downloaded once into `~/.cache/hyper-motion/models`). It merges
  a whip or a dissolve the detector split into several cuts and takes out a
  cut that is only a picture landing on the same ground. Without it the
  detector works alone.
- `export FAL_KEY=...` lets `describe` ask a vision model on fal.ai what
  happens in every place (below). It is the only command that sends anything
  out or costs anything, and it is charged to your fal.ai account.

## 1. Map

`map` prints the video's cuts and shots, whether it is cut on its sound, and
second by second its cuts, flashes, shakes, pans and hits, and keeps
everything in `derived/reference/<name>.dynamics.json`. Read it once for the
video's shape: how fast it cuts, where it is busy, whether its camera moves.
Do not cut by it: that is what the places are for.

What the words mean: a **cut** is the first frame of a new shot; a **change**
is one picture turning into the next with no cut (a card that grows into the
next one); a **soft** cut is a fast turn that settles within a few frames; a
**burst** is three or more shots too short to watch; a **flash** is a few
frames of white, black or a foreign picture after which the shot goes on; a
**shake** is the whole picture going back and forth; a **pan** is the camera
travelling; a **hit** is a moment the picture changes far more than around it.

## 2. Lay

`--places` is how many shots you have, `--duration` your film's length when
it is not the video's (every time scales alike), `--fps` its frame rate (30).
One line a place:

```
   n    start   length  role    starts on         inside (seconds from the place's start)
   0     0.00     1.40  cut     start             pan right 0.20+0.90
   1     1.40     0.80  hit     white flash       hits 0.00 0.37
   2     2.20     1.10  change  change            turns over 0.30
```

- `start` is where the shot begins, on a frame of your film; a cut happens
  there. A move that lands on a place starts before it.
- `role` says what the place is for: `cut` a plain shot; `hit` something
  lands on its first frame (a flash, a shake or a hit starts it); `hold` one
  calm shot for its whole length; `change` no cut: what was on screen turns
  into this place's picture over its first `turns over` seconds; `burst` a
  picture on every cut listed inside; `blank` one colour and nothing else;
  `end` the end card, still from its `still`.
- `inside` are the video's events in the place: put a flash, a shake or a pan
  of your own where it has one, and the camera's punch on its `hits`. They
  are not cuts.
- A video whose places are nearly all `change` has no hard cut: it is one
  shot whose picture turns from place to place. Make yours so.

It is kept as `derived/reference/<name>.cut.json`; `--js cut.js` also writes
it for a page as `window.referenceCut` (`places`: `n`, `start`, `end`,
`frame`, `frames`, `role`, `on`, `ref`, the place's second in the video, and
its events; `hits`; `length`, `fps`, `scale`). Never move a place to make a
shot longer: give the shot two places, or ask for fewer. Another video,
length or frame rate: lay again, and lay the shots again.

When the video's sound was mapped by the skill `music-sync`
(`derived/track/<name>.json`), `lay` also prints the beat grid at its tempo
that runs through the most places. Make your film's music on that grid.

## 3. Sheet

`sheet` draws the video by its places, a row of six frames a place, each row
labelled with the place's number, its role and the second:
`derived/reference/<name>-places-<n>.jpg`. Look at every sheet before you
write a scene: the first frame of a row is what the place starts on, the rest
is how its picture moves and turns.

## 4. Check

`check <film> <video>` holds the rendered film to the video in six measures
(cuts, flashes, shake frames and their size, camera movement, motion in the
picture, each a second) and exits with 1 when the film fails. A film must
reach 0.6 of every measure the video really uses, and may not shake far more
than it. For a film short on motion it names the seconds where its picture
moves less than half of the video's at the same moment; for one that shakes
too much, the moments where it jumps further. Mend those and check again. A
measure the video barely uses is not held against you.

With it comes the check of the render itself, which `faults <film>` runs
alone on any film: black bars at an edge, a picture standing still for two
seconds or more (the last hold of a film is its end card), and a file whose
frames, rate or size are not what its header or you (`--frames`, `--fps`,
`--width`, `--height`) say.

## Deeper, with a model: describe

```sh
export FAL_KEY=...                               # your own key: https://fal.ai/dashboard/keys
$V describe assets/reference.mp4
```

For every place the script cuts a strip of its frames (about 15 a second) and
measures its colours and the box of what stands on its ground; a vision model
on fal.ai then says what is on screen, what it is made of (`drawn`, `filmed`,
`generated`, `mixed`), how it arrives, what moves inside, what the pointer
clicks, how it turns into the next, the trick of the whole video in one line,
and a prompt for a film like it with the video's own words as placeholders.
Kept as `derived/reference/<name>.describe.json` and `<name>.prompt.md`; the
same places are never asked or paid for twice (`--again` asks anew). `--model`
names another model of fal.ai's vision router. Times, colours and boxes are
the measures'; what the model says moves is its reading: check it on the sheet.

## What it does not do

It gives times, sheets and checks, not the pictures of your film. It does not
copy the video: nothing of its pixels or sound goes into your film. It does
not lay a film on music (that is `music-sync`: a film cut to a track of its
own takes its places from the track), and it does not judge taste: a film
that passes moves as its reference does, no more.
