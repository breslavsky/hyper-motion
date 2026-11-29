# The example of music-sync

A film of 21 seconds cut to a track from the library's own scenes: Kinetic
Text, the comic sentence, beat words, 3D cards and others, one on every place.
The words and the scenes are in `build.mjs`; every time is in `cut.js`, which
the skill wrote.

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
