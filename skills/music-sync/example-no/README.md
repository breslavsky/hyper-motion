# No: a second film cut by music-sync

A film of 28 seconds with one idea: a great thing is what is left when you say
no to the rest. A drum of ideas stops on "Too many ideas."; "NO" three times, a
beat each; a hand takes the one thing that is left, a phone, taps its app, and
the app is the whole frame as the track's main theme comes in. The rule goes on:
the manual is thrown away ("Just your hands"), a laptop is opened with one hand,
"Take away everything until only the idea is left.", a tablet is laid down. "One more thing"? "NO." From the library's own scenes.

It is a film of a fan of Apple, made to show the library. It is not Apple's and
Apple has nothing to do with it; "One more thing", the marks and the clips are Apple's.
The clips on the wall, the laptop and the tablet are moments of Apple's films on
its YouTube channel (iPhone 18 Pro, iPhone Duo, AirPods 5, AirPods Max 2, HomeView,
MacBook Neo, HomePod mini 2, Mac Studio); they are on our CDN, small, and under no
licence of this repository. The path of the mark on the phone's app
(`marks/apple.svg`) is from Material Design Icons (Apache-2.0). The track is "Clean Hit",
made with Suno.

The words and the scenes are in `build.mjs`; every time is in `cut.js`, which
the skill wrote. The kit's `places.cjs` stands every scene on whole places and a
scene that strikes on the strongest of them: the phone's app is opened on the
louder part without a word about time. The film begins at 5.6 s of the track; its main theme
comes in as the phone's app is opened.

```bash
mkdir -p assets && curl -o assets/clean-hit.mp3 https://motion-fab-share.b-cdn.net/components/music-sync/clean-hit.mp3
cp -R ../../../kit/source/lib lib        # the kit travels with the project
python3 ../scripts/music.py map assets/clean-hit.mp3
python3 ../scripts/music.py lay assets/clean-hit.mp3 --from 5.6 --length 28 --places 16 --js cut.js
node build.mjs                           # index.html and compositions/
npx hyperframes@0.9.19 render . -o out.mp4
python3 ../scripts/music.py check out.mp4 assets/clean-hit.mp3
```

`map.json` is what the skill read in the track and `parts.json` the names of
its parts, both kept for the Storybook's page.
