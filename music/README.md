# Music library

48 instrumental tracks a film is cut to, in 22 genres, each made for a use:
`promo`, `hype` (fast cuts), `bed` (under a voice-over), `story`.

| File | What |
| --- | --- |
| `catalog.json` | Every track: id, title, genre, use, tempo, key, length, the starts a film may take it from (`start`, `build`, `drop`, each on a beat), its sections, the prompt it was made from, and the SHA-256 and size of its file. |
| `maps/<id>.json` | The track's whole map, as the skill [`music-sync`](../skills/music-sync/SKILL.md) measures one, with its sections and instruments: beat grid, key hits, loud and quiet parts, where the music comes in and stops. |
| `briefs.json` | The genre, use, tempo, key and prompt of every track, and the source that put its genre there. |
| `SOURCE.json` | Where the tracks come from and on what terms. |

The files are not in the repository. Each is on the public CDN at
`https://motion-fab-share.b-cdn.net/music/<first 16 characters of its SHA-256>/<file>`,
192 kbit/s AAC at -14 LUFS with no tags.

```sh
python3 skills/music-sync/scripts/music.py tracks --use hype --bpm 128
python3 skills/music-sync/scripts/music.py take trailer-hype --from drop --seconds 15
```

`take` fetches the file once (kept in `~/.cache/hyper-motion/music`), checks it
against the catalogue, writes it into the project's `assets/`, cut from the
start and to the length asked with a fade at its end, and keeps its map in
`derived/track/`, moved to the piece's start, where `music.py lay` reads it:
nothing is measured again. The code is
`skills/music-sync/scripts/music_sync/library.py`, standard library and ffmpeg
only.

The tracks were made with Eleven Music v2.5 and are published by the owner's
agreement with ElevenLabs (`SOURCE.json`). The repository's MIT License covers
its code, not the tracks.
