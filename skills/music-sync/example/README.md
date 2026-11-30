# The example of music-sync

Inspired by [Apple](https://www.youtube.com/watch?v=ISYIEmQxs2M)

A film of 22 seconds cut to a track from the library's own scenes. Its line is
"Meet HTML to video for any agent": a hand lays a tablet down with a dock of
apps on its screen, the picture goes into the screen and DeepSeek is launched;
the line, a wall of videos, "CUT TO YOUR MUSIC" played on a beat machine,
"HTML in. Video out." edited with a clip, key frames thrown into a bin, a drum
of agents that stops on "Any agent", a line of flowers, water and stone, and the
name.
The tablet and the line edited with a clip take two places; the rest take
one; the dock, the line, the beat machine, the line of matter and the last line
come in on a hit inside one. The
words and the scenes are in `build.mjs`, the clip between the words is of
Wan 3.0, the agents' marks in `marks/`, the pictures on
the sheets thrown away in `keyframes/`; every time is in `cut.js`, which the
skill wrote.

The marks' paths are from Simple Icons 16.39.0 (CC0). The marks are the
trademarks of their owners, who have nothing to do with this film.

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
