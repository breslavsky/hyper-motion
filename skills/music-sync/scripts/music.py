#!/usr/bin/env python3
"""Music for a film: measure a track, lay the film on it, check the film that came out.

    music.py map <track>                          what is in the music, kept in derived/track/<name>.json
    music.py lay <track> --places 16 [--js f.js]  the ordered places the film's shots stand on
    music.py check <film.mp4> <track>             does the finished film stand on those places

A film with no music of its own takes a track of the library (music/ of this repository):

    music.py tracks [--use promo] [--bpm 120]     the library's tracks that fit
    music.py take <id> [--from drop] [--seconds 15] [--bpm 120]   one of them into assets/, cut on its beat, its map kept ready

Run it in the project's folder. Needs ffmpeg and `pip install -r requirements.txt` (numpy, scipy);
nothing is uploaded and nothing is paid.
"""

from __future__ import annotations

import argparse
import json
import shutil
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
try:
    import numpy as np
    from music_sync import check, lay, library, sections, track_map, track_parts
except ImportError as exc:
    sys.exit(f"{exc.name} is missing: python3 -m pip install -r {Path(__file__).resolve().parent.parent / 'requirements.txt'}")


def named(track: Path) -> str:
    """The track by the path a film names it by: inside source/, without it."""
    parts = track.parts
    return Path(*parts[1:]).as_posix() if parts[0] == "source" and len(parts) > 1 else track.as_posix()


def kept(track: Path, what: str) -> Path:
    upload = len(track.parts) == 3 and track.parts[0] == "inputs" and track.stem == "original"
    return Path("derived/track") / f"{track.parts[1] if upload else track.stem}{what}.json"


def measured(track: Path, again: bool = False) -> dict:
    """The track's map: the one kept when it is of this file as it is now, else measured."""
    if not track.is_file():
        sys.exit(f"{track}: no such file")
    path, sha = kept(track, ""), lay.sha1(track)
    if path.is_file() and not again:
        found = json.loads(path.read_text(encoding="utf-8"))
        # A map another tool kept (Motion Fab's, with its instruments) has no sum: its time says whose it is.
        fresh = found["sha1"] == sha if "sha1" in found else path.stat().st_mtime >= track.stat().st_mtime
        if fresh and found.get("of", named(track)) in (named(track), track.as_posix()):
            return found
    if not (shutil.which("ffmpeg") and shutil.which("ffprobe")):
        sys.exit("ffmpeg and ffprobe are needed on PATH")
    y = check.pcm(track)
    if not len(y) or np.abs(y).max() <= 1e-4:
        sys.exit(f"{track}: no sound in this file")
    lost = check.seeks_late(track, y)
    if lost:
        clean = track.with_name(f"{track.stem}-clean.m4a")
        sys.exit(f"{track}: a renderer reads this file {lost * 1000:.0f} ms short (its codec drops its start when it is seeked), and every hit would be that far off.\n"
                 f"Make a clean copy and use it in the film and here:\n  ffmpeg -i {track} -vn -c:a aac -b:a 192k {clean}")
    found = track_map.measure(y)
    grid = sections.on_the_low_hits(found)
    found["accents"] = track_parts.relabelled(found.get("accents", []), found.get("grid"), grid)
    found["grid"] = grid
    found["gaps"] = sections.stops(found)
    found["sections"] = sections.measured(y, found)
    found = {"sound": True, **found, "of": named(track), "sha1": sha}
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(found, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    return found


def say_map(track: Path, found: dict) -> str:
    plain = {key: value for key, value in found.items() if key not in ("sections", "stems")}
    lines = [track_map.describe(plain)]
    parts = found.get("sections") or []
    if any(part.get("by") == "measured" for part in parts):
        lines.append("parts of the track (where the music changes, measured; a name for them would be a guess):")
        lines += [f"  {part['from']:7.2f} - {part['to']:7.2f}  loudness {part['energy']} of 5, {'drums' if part['drums'] else 'no drums'}" for part in parts]
    else:
        lines += track_parts.describe(found)
    return "\n".join(lines)


def say_tracks(found: dict) -> str:
    lines = []
    for t in found["tracks"]:
        starts = ", ".join(f"{name} {at:g} s" for name, at in t.get("starts", {}).items() if name != "start")
        lines.append(f"{t['id']:28} {t['use']:6} {t['bpm']:5g} BPM  {t['seconds']:5.1f} s  {t.get('key', ''):10} {t.get('sound', '')}"
                     + (f"\n{'':28} starts also from: {starts}" if starts else ""))
    lines.append(f"{len(found['tracks'])} of {found['total']} tracks. Uses: {', '.join(found['uses'])}. Genres: {', '.join(sorted(found['genres']))}.")
    lines.append("take one: music.py take <id> [--from build|drop] [--seconds <the film's length>]")
    return "\n".join(lines)


def take(args: argparse.Namespace) -> None:
    """A track of the library in the project, whole or the piece asked for, with its map kept as the file's own."""
    try:
        root = Path(args.library)
        entry = library.entries(root).get(args.id)
        if entry is None:
            sys.exit(f"no track {args.id!r} in the library: `music.py tracks` lists them")
        what = library.piece(entry, args.start, args.seconds, args.bpm)
        track = Path(args.to) / f"{what['stem']}.m4a"
        source = library.fetched(entry, Path(args.cache).expanduser(), args.address)
        found = library.cut(source, track, entry, library.map_of(entry, root), what)
    except library.MusicLibraryError as exc:
        sys.exit(str(exc))
    found = {"sound": True, **found, "of": named(track), "sha1": lay.sha1(track)}
    path = kept(track, "")
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(found, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"{track.as_posix()}: {entry['title']}, {found['seconds']:g} s from its {what['start']}, {what['bpm']:g} BPM, "
          f"first beat at {library.first_beat(found, what['bpm']):g} s\nits map: {path.as_posix()} (measured when the track came into the library)\n"
          f"next: music.py lay {track.as_posix()} --places <shots>")


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="command", required=True)
    m = sub.add_parser("map", help="measure a track")
    m.add_argument("track")
    m.add_argument("--json", action="store_true", help="print the whole map")
    m.add_argument("--again", action="store_true", help="measure again although a map is kept")
    c = sub.add_parser("lay", help="lay a film on a track")
    c.add_argument("track")
    c.add_argument("--places", type=int, help="how many shots there are (default: one for every key hit and quiet part)")
    c.add_argument("--from", dest="start", type=float, default=0.0, help="where the film starts in the track, seconds")
    c.add_argument("--length", type=float, help="the film's length, seconds (default: to the end of the track)")
    c.add_argument("--fps", type=float, default=30.0, help="the film's frame rate (default 30)")
    c.add_argument("--js", help="also write the cut as a script for a page: window.beatCut")
    k = sub.add_parser("check", help="check a finished film")
    k.add_argument("film")
    k.add_argument("track")
    k.add_argument("--cut", help="the cut it was laid by (default: derived/track/<track>.cut.json)")
    k.add_argument("--json", action="store_true")
    t = sub.add_parser("tracks", help="the music library's tracks")
    t.add_argument("--use", choices=library.USES, help="what the music is for: promo, hype (fast cuts), bed (under a voice), story")
    t.add_argument("--genre", help="for example tech-house, afro-house, lofi, trailer")
    t.add_argument("--bpm", type=float, help="the nearest tempo first")
    t.add_argument("--seconds", type=float, help="at least this long")
    t.add_argument("--search", help="words of the genre, the title or the sound")
    t.add_argument("--json", action="store_true")
    g = sub.add_parser("take", help="a track of the library into the project, with its map")
    g.add_argument("id", help="the track's id, as `tracks` prints it")
    g.add_argument("--from", dest="start", choices=library.STARTS, help="begin at the track's first build or drop instead of its start")
    g.add_argument("--seconds", type=float, help="the film's length: the track is cut to it and faded out")
    g.add_argument("--bpm", type=float, help="play the track at this tempo, within 6%% of its own: for a film whose cuts stand on a grid of its own")
    g.add_argument("--to", default="assets", help="the folder the file goes to (default assets)")
    g.add_argument("--cache", default="~/.cache/hyper-motion/music", help="where fetched tracks are kept on this machine")
    g.add_argument("--address", default=library.PUBLIC, help="where the library's files are served (default: our CDN)")
    for one in (t, g):
        one.add_argument("--library", default=str(library.ROOT), help="the library's folder, with catalog.json and maps/ (default: music/ of this repository)")
    args = ap.parse_args()
    if args.command == "tracks":
        try:
            found = library.listing(Path(args.library), use=args.use, genre=args.genre, bpm=args.bpm, seconds=args.seconds, text=args.search)
        except library.MusicLibraryError as exc:
            sys.exit(str(exc))
        print(json.dumps(found, indent=1, ensure_ascii=False) if args.json else say_tracks(found))
        return
    if args.command == "take":
        take(args)
        return
    track = Path(args.track)
    if args.command == "map":
        found = measured(track, args.again)
        print(json.dumps(found, indent=1, ensure_ascii=False) if args.json else f"{say_map(track, found)}\nsaved: {kept(track, '').as_posix()}")
        return
    if args.command == "lay":
        found = measured(track)
        try:
            cut = lay.places(found, start=args.start, length=args.length, count=args.places, fps=args.fps)
        except ValueError as exc:
            sys.exit(str(exc))
        cut = {"track": track.as_posix(), "sha1": lay.sha1(track), **cut}
        out = kept(track, ".cut")
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(json.dumps(cut, indent=1) + "\n", encoding="utf-8")
        print(lay.describe(cut))
        saved = [out.as_posix()]
        if args.js:
            js = Path(args.js)
            js.parent.mkdir(parents=True, exist_ok=True)
            js.write_text("// Written by music-sync: do not edit, run it again.\nwindow.beatCut = " + json.dumps(cut) + ";\n", encoding="utf-8")
            saved.append(js.as_posix())
        print("saved: " + ", ".join(saved))
        if args.places and len(cut["places"]) < args.places:
            sys.exit(f"the track has room for {len(cut['places'])} places here, not {args.places}: use {len(cut['places'])} shots or a longer part of the track")
        return
    film, path = Path(args.film), Path(args.cut) if args.cut else kept(track, ".cut")
    for file in (film, track):
        if not file.is_file():
            sys.exit(f"{file}: no such file")
    if not path.is_file():
        sys.exit(f"{path}: the film was not laid by this skill: run `music.py lay {track}` first")
    cut = json.loads(path.read_text(encoding="utf-8"))
    if cut.get("sha1") != lay.sha1(track):
        sys.exit(f"{path} was made for another version of {track}: run `music.py lay` again")
    result = check.film(film, cut, track)
    print(json.dumps(result, indent=1) if args.json else check.describe(result))
    sys.exit(0 if result["good"] else 1)


if __name__ == "__main__":
    main()
