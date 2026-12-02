---
name: music-sync
description: Cuts a film to a music track by code. Measures the track (key hits, loud and quiet parts, where its parts begin, where it stops), lays the film's shots on it as ordered places with times, and checks the rendered film against them. Also holds the music library: 48 instrumental tracks with their maps ready, listed and downloaded by one command when a film has no music of its own. Use it whenever a film has music or needs some, before you set the time of any shot; never place shots by the tempo alone.
---

# Music sync

You cannot hear, and a tempo is not enough to cut to: a beat grid says where
hits may be, not where they are. A script reads the track and gives you the
**places** your shots stand on. You decide what goes on each place. You never
work out a time yourself, and you are not done until the film is checked.

```sh
pip install -r <skill>/requirements.txt          # numpy and scipy, once; ffmpeg must be on PATH
M="python3 <skill>/scripts/music.py"             # run it in the project's folder

$M map assets/track.mp3                          # 1. what is in the music
$M lay assets/track.mp3 --places 16 --length 15 --js cut.js   # 2. the places of a 15 s film
$M check out.mp4 assets/track.mp3                # 3. after the render: does the film stand on them
```

Everything runs on this machine: nothing is uploaded and nothing is paid.

## A film with no music of its own: the music library

The library is `music/` of this repository: 48 instrumental tracks in 22
genres, each made for a use and measured once already. Take one from it; do
not look for music elsewhere and do not cut a track yourself.

```sh
$M tracks                                        # all of them
$M tracks --use promo --bpm 120 --seconds 20     # the ones that fit, the nearest tempo first
$M tracks --genre lofi                           # or --search "piano strings"
$M take nu-disco-promo --from drop --seconds 15  # download it into assets/, with its map
```

**Choose.** `--use` is what the music is for: `promo` (a product or a
launch), `hype` (fast cuts), `bed` (under a voice-over, nothing busy), `story`
(a film that tells something). `tracks` prints for each its id, use, tempo,
length, key and what it sounds like in words, and the starts it has besides
its beginning: `build` (the rise before the main part) and `drop` (the main
part itself). You cannot hear them: choose by the use first, then by the
words of the sound and a tempo near the film's pace. `--json` prints the same
with every track's sections.

**Take.** `take <id>` downloads the file and writes it to `assets/` (`--to`
another folder):

- `--from build` or `--from drop` starts the film's music there instead of at
  the track's beginning. A short film nearly always wants `--from drop`: the
  beginning of a track is a quiet intro. A track without that start is
  refused with the starts it has.
- `--seconds 15` is the film's length: the track is cut to it and faded out
  over its last second and a half. Without it the track runs to its end (60 s).
- `--bpm 120` plays the track at that tempo, within 6% of its own, with its map
  at that tempo too: only for a film whose cuts already stand on a grid of its
  own (clips of fixed lengths). A film laid on the track needs none.

It prints the file's path and its first beat. The file is named by what was
asked (`assets/nu-disco-promo-from-drop-15s.m4a`) and its map is kept beside
the project's other maps (`derived/track/<the same name>.json`), moved to the
piece's start. Go straight to `lay` with the printed path; `map` has nothing
to measure. Ask for another length or start with another `take`, never with
ffmpeg: a cut off the beat, or the map of the uncut file, puts every shot
past its hit.

**Where the files are.** Not in the repository: on a public CDN, fetched on
first use into `~/.cache/hyper-motion/music` (`--cache`) and checked against
the SHA-256 the catalogue names, with no key and nothing paid. Whole files,
without the command:

```sh
# music/catalog.json: "file": "nu-disco/nu-disco-promo.m4a", "sha256": "faf9d71a91028299…"
# the address: https://motion-fab-share.b-cdn.net/music/<first 16 characters of sha256>/<file>
curl -O https://motion-fab-share.b-cdn.net/music/faf9d71a91028299/nu-disco/nu-disco-promo.m4a
```

A file taken that way is the whole track with no map of its own in the
project: `take` is the way that keeps the two together. The catalogue is
`music/catalog.json`, every track's whole map `music/maps/<id>.json`; more in
[music/README.md](../../music/README.md).

## 1. Map

`map` prints the tempo, the key hits, the loud and quiet parts, where the
music comes in and stops, and where its parts begin, and keeps it in
`derived/track/<name>.json`. Read it once to see the track's shape: where it
is loud, where it opens. Do not cut by it: that is what the places are for.

## 2. Lay

`--places` is how many shots you have, `--from` where the film starts in the
track, `--length` how long it is, `--fps` its frame rate (30). One line a
place, with times of the **film**:

- `hit`: a place in a loud part. It starts on a key hit: cut on it.
- `hold`: a place in a quiet part. One calm shot, held.
- `build`: the quiet before the music comes in. A shot that gathers speed
  into the next place.
- `entry` and `drop` in the last column: where the music comes in, and the
  first key hit after it. Your strongest pictures go there.
- `part` in the last column: the track opens into a louder part there (its
  main theme after an intro, a drop), by that many steps of five. A place
  always begins on it, whatever its hits are. The strongest picture of the
  film starts there.
- `kicks`: accents inside a place. A small kick of the picture (a zoom of two
  to four percent that comes back), never a cut, and not all of them.
- `stops`: the music stops. Black, or hold still; the next place starts with
  the hit that ends it.

When the track has no room for that many places the command says how many it
has and fails: cut the list, do not squeeze.

`--js cut.js` writes `window.beatCut` for the page: `places` (`n`, `start`,
`end`, `role`, `on`, `strength`, `part`), `kicks`, `gaps`, `from`, `length`, `bpm`.
Set every time of the page from it: no number that says when something happens
is written by hand. A film of the kit's scenes is laid by `onPlaces` of the
kit's `places.cjs` ([example-no/build.mjs](example-no/build.mjs)): say the scenes
in order and how many places each takes; a scene with a hit of its own (a phone's
app opened, a line thrown into a bin) strikes on the strongest of its places, and
a louder part that would begin in the middle of a scene is an error. For a page of your own, loop over
`beatCut.places` and cut to the next shot at `place.start`.
A scene made for whole beats is asked for a little longer than its place, and
the next one covers what is over.

## 3. Check

`check` reads the rendered film and says how many places are answered by the
picture (a cut, a pop, or a move that starts or lands within a frame and a
half), beside what the same film gets on places slid at random. It also holds
the film's sound against the track: a track that plays from another second is
told first. It fails (exit 1) until four places of five are answered and that
is clearly more than chance, and names every miss with the nearest change.

- A miss with a change just beside it: the move lands early or late. Move the
  landing onto the place, not the place.
- A miss with nothing near it: the two shots look alike there. Change the
  ground, the size or the side of the picture.
- "The picture changes so often...": hold still between the places.

Fix, render, check again. Say the numbers to the user only if they ask.

## Rules

- A move lands on the start of its place, so it starts before it. A cut is on
  it.
- Every move speeds up and slows down again.
- Never move a place to make a shot longer: give the shot two places, or ask
  for fewer.
- A changed track, start, length or frame rate: `lay` again, set the page
  from the new cut, check again. `check` refuses a cut made for another
  version of the track.
- A slow track with no steady beat still has its hits and parts: lay it the
  same way, with fewer places.

## With the rest of Hyper Motion

- A film of the kit on a track of its own (`"music": {"file": ...}` in
  `film.json`) reads this map: run `map` on the file, then `film.cjs fit`
  stands its scenes on it.
- The camera takes its hits from it:
  `node components/camera/hits.mjs derived/track/<name>.json --start S --duration D`.

## What it knows and what it does not

Measured on 48 tracks of 22 genres. The hits and the tempo are the sound's
own. Where a part begins is found within 1.5 s for 7 borders of 10, and 2 of
3 it names are there (beats thrown at random: 1 to 2 of 10). What a part is
called, which instrument plays and what is sung it does not know (a border
where the track gets louder stands within a quarter of a second of a
listener's in 8 of 10, and only on those does `lay` begin a place): do not
write a drop or a verse into the film because of it.
