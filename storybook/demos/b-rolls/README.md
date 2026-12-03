# B-Rolls: a film that shows them

A vertical film of 39 seconds. A host tells what a B-Roll is, a Glass scene laid
over footage (`"over": true`, `kit/source/lib/USAGE.md`), and all nine of them come
in on the words that name them: the question, the search, the message, the call, the
checklist, the rating, the like and the follow, in their places, sizes and materials.

`words.json` is the voice, word by word with its times; `build.mjs` lays the panels
on those words and writes the page; `mix.mjs` puts the panels' own sounds under the
voice. The host is nobody: a generated face, a voice of ElevenLabs, lips by H3 Max,
in three takes of one picture. The clip and the sound are on our CDN.

```bash
cp -R ../../../kit/source/lib lib
node build.mjs                       # index.html, index.json and compositions/
npx hyperframes@0.9.19 render . --fps 24 -o out.mp4
```

The clip has 24 frames a second, and so has the film.
