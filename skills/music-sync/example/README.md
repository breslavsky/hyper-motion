# The example of music-sync

A film of 22 seconds cut to a track from the library's own scenes: a hand lays
a tablet down with the track playing on it, the comic sentence, a wall of
videos, a beat machine played on the track's hits, Kinetic Text and others.
The tablet and the line edited with a clip take two places; the rest take
one, and the beat machine comes in on a key hit inside one. The words and
the scenes are in `build.mjs`, the two canvases in `screen.js` (the tablet's
screen) and `place.js` (the clip between the words); every time is in `cut.js`,
which the skill wrote.

```bash
mkdir -p assets && curl -o assets/nobody.mp3 https://motion-fab-share.b-cdn.net/components/music-sync/nobody.mp3
cp -R ../../../kit/source/lib lib        # the kit travels with the project
python3 ../scripts/music.py map assets/nobody.mp3
python3 ../scripts/music.py lay assets/nobody.mp3 --places 12 --js cut.js
node build.mjs                           # index.html and compositions/
npx hyperframes@0.9.19 render . -o out.mp4
python3 ../scripts/music.py check out.mp4 assets/nobody.mp3
```

`map.json` is what the skill read in the track, kept for the Storybook's page.
