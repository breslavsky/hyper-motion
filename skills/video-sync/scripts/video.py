#!/usr/bin/env python3
"""A video read by code: what is in it, the places a film made after it stands on, and the check of that film.

    video.py map <video>                          its cuts, shots, flashes, shakes, pans and hits, kept in derived/reference/<name>.dynamics.json
    video.py lay <video> [--places 12] [--js f.js]   the ordered places a film made after it stands on
    video.py sheet <video>                        the video drawn by those places, a row of frames a place
    video.py check <film.mp4> <video>             does the finished film move as the video does, and is its render whole
    video.py faults <film.mp4>                    the render alone: bars, a picture standing still, a file that is not what it says

With a fal.ai key (FAL_KEY), a model watches every place and says what happens in it:

    video.py describe <video>                     what each place shows, how it comes and goes, and a prompt of the whole

Run it in the project's folder. Needs ffmpeg and `pip install -r requirements.txt` (numpy, scipy, pillow). Nothing
is uploaded and nothing is paid, except by `describe`.
"""

from __future__ import annotations

import argparse
import asyncio
import hashlib
import json
import shutil
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
try:
    import numpy  # noqa: F401
    from video_sync import cuts, deep, describe, dynamics, lay, reference, render_faults, sheet
except ImportError as exc:
    sys.exit(f"{exc.name} is missing: python3 -m pip install -r {HERE.parent / 'requirements.txt'}")

REFERENCE = Path("derived/reference")


def cut_sync():
    """Whether a video is cut on its sound is the skill music-sync's to say, when it is there beside this one."""
    beside = HERE.parents[1] / "music-sync" / "scripts"
    if not (beside / "music_sync" / "cut_sync.py").is_file():
        return None
    sys.path.insert(0, str(beside))
    try:
        from music_sync import cut_sync as found
    except ImportError:
        return None
    return found


def video_of(given: str) -> Path:
    path = Path(given)
    if not path.is_file():
        sys.exit(f"{given}: no such file")
    if not (shutil.which("ffmpeg") and shutil.which("ffprobe")):
        sys.exit("ffmpeg and ffprobe are needed on PATH")
    return path


def measured(video: Path, again: bool = False) -> tuple[dict, Path]:
    """The video's map: the one kept when it is of this file as it is now, else measured."""
    out = REFERENCE / f"{reference.name_of(video)}.dynamics.json"
    sha = lay.sha1(video)
    if out.is_file() and not again:
        try:
            found = json.loads(out.read_text(encoding="utf-8"))
        except ValueError:
            found = {}
        # A map another tool kept (Motion Fab's) has no sum: its time says whose it is.
        fresh = found["sha1"] == sha if "sha1" in found else out.stat().st_mtime >= video.stat().st_mtime
        if fresh and "detector" in found:
            return found, out
    heard = cut_sync()
    try:
        found = asyncio.run(reference.map_video(video, heard.sync_of if heard else None))
    except (RuntimeError, ValueError) as exc:
        sys.exit(f"{video}: {exc}")
    found = {**found, "of": video.as_posix(), "sha1": sha}
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(found, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    return found, out


def laid(video: Path) -> tuple[dict, Path]:
    """The places kept for this video; laid as `lay` lays them with nothing asked when there are none of it."""
    out = REFERENCE / f"{reference.name_of(video)}.cut.json"
    try:
        cut = json.loads(out.read_text(encoding="utf-8"))
        if cut.get("sha1") == lay.sha1(video):
            return cut, out
    except (OSError, ValueError):
        pass
    measured(video)
    lay.main([video.as_posix(), "--json"], prog="video.py lay", say=False)
    return json.loads(out.read_text(encoding="utf-8")), out


def cmd_map(args: argparse.Namespace) -> None:
    video = video_of(args.video)
    found, out = measured(video, args.again)
    if args.json:
        print(json.dumps(found, indent=1, ensure_ascii=False))
        return
    report = ["\n".join(cuts.describe(reference.cut_report(found), args.video).splitlines()[:2])]
    heard = cut_sync()
    if heard and "sync" in found:
        report.append(heard.describe(found["sync"]))
    report.append(dynamics.describe_map(found, args.video))
    print("\n\n".join(report))
    second = "TransNet V2 voted on the cuts" if (found.get("detector") or {}).get("second") else \
        "the cuts are this detector's alone: `pip install onnxruntime` adds TransNet V2's second opinion (a 31 MB model, downloaded once)"
    print(f"{second}\nsaved: {out.as_posix()}\nnext: video.py lay {args.video} --places <your shots>")


def cmd_sheet(args: argparse.Namespace) -> None:
    video = video_of(args.video)
    if args.cut:
        try:
            cut = json.loads(Path(args.cut).read_text(encoding="utf-8"))
        except (OSError, ValueError):
            sys.exit(f"{args.cut}: not a cut of `video.py lay`")
    else:
        cut, _ = laid(video)
    try:
        sheets = asyncio.run(sheet.places_sheets(video, cut["places"], float(cut["seconds"]), REFERENCE, reference.name_of(video)))
    except (RuntimeError, ValueError, OSError, KeyError) as exc:
        sys.exit(str(exc))
    print("the reference by its places, a row a place (number, role, second): " + ", ".join(Path(path).as_posix() for path in sheets))


def cmd_check(args: argparse.Namespace) -> None:
    film, video = video_of(args.film), video_of(args.video)

    async def both() -> tuple[dict, dict]:
        return await asyncio.gather(dynamics.check_videos(video, film, args.floor), render_faults.check_film(film))

    try:
        report, faults = asyncio.run(both())
    except (RuntimeError, ValueError) as exc:
        sys.exit(str(exc))
    if args.moments and report["shaking"]:
        report["shaking"] = dynamics.what_moves(report["shaking"], json.loads(Path(args.moments).read_text(encoding="utf-8")))
    ok = report["ok"] and faults["ok"]
    receipt = REFERENCE / f"{reference.name_of(video)}.check.json"
    receipt.parent.mkdir(parents=True, exist_ok=True)
    receipt.write_text(json.dumps({"ok": ok, "film": film.as_posix(), "sha1": lay.sha1(film), "reference": video.as_posix(), "dynamics": report, "faults": faults},
                                  indent=1, ensure_ascii=False, default=str) + "\n", encoding="utf-8")
    print(json.dumps({"ok": ok, "dynamics": report, "faults": faults}, indent=1, default=str) if args.json
          else dynamics.describe_check(report) + "\n\n" + render_faults.describe(faults))
    sys.exit(0 if ok else 1)


def cmd_faults(args: argparse.Namespace) -> None:
    film = video_of(args.film)
    expect = {key: value for key, value in (("frames", args.frames), ("fps", args.fps), ("width", args.width), ("height", args.height)) if value}
    try:
        faults = asyncio.run(render_faults.check_film(film, args.border, expect=expect or None))
    except RuntimeError as exc:
        sys.exit(str(exc))
    print(json.dumps(faults, indent=1, default=str) if args.json else render_faults.describe(faults))
    sys.exit(0 if faults["ok"] else 1)


def cmd_describe(args: argparse.Namespace) -> None:
    video = video_of(args.video)
    if not deep.key():
        sys.exit("describe asks a vision model on fal.ai and needs your key: export FAL_KEY=... (https://fal.ai/dashboard/keys). "
                 "Everything else of this skill runs without it.")
    cut, cut_file = laid(video)
    name = reference.name_of(video)
    out = REFERENCE / f"{name}.describe.json"
    signature = hashlib.sha1(cut_file.read_bytes()).hexdigest()
    kept = None
    if out.is_file() and not args.again:
        try:
            kept = json.loads(out.read_text(encoding="utf-8"))
        except ValueError:
            kept = None
    if kept and kept.get("cut") == signature:
        found = kept   # the same places are never paid for twice
    else:
        with tempfile.TemporaryDirectory() as work:
            try:
                found = asyncio.run(deep.describe_video(video, cut, Path(work), args.model))
            except (describe.DescribeError, RuntimeError) as exc:
                sys.exit(str(exc))
        found = {**found, "reference": video.as_posix(), "cut": signature}
        out.write_text(json.dumps(found, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
        (REFERENCE / f"{name}.prompt.md").write_text(str(found.get("prompt") or "") + "\n", encoding="utf-8")
    print(json.dumps(found, indent=1, ensure_ascii=False) if args.json else describe.describe(found, args.video))
    if not args.json:
        cost = "" if found is kept or found.get("costUsd") is None else f" (${found['costUsd']:.3f} on your fal.ai account)"
        print(f"saved: {out.as_posix()}, {(REFERENCE / f'{name}.prompt.md').as_posix()}{cost}")


def main() -> None:
    # `lay` is lay.py's own command, given the tools of this skill in place of a Motion Fab worker's.
    me = [sys.executable, str(Path(__file__).resolve())]
    lay.TOOLS.update({"map": [*me, "map"], "sheet": [*me, "sheet"], "describe": "video.py describe", "missing": "python3 is needed on PATH"})
    if len(sys.argv) > 1 and sys.argv[1] == "lay":
        given = next((arg for arg in sys.argv[2:] if not arg.startswith("-")), None)
        if given and Path(given).suffix != ".json" and Path(given).is_file():
            measured(video_of(given))
        lay.main(sys.argv[2:], prog="video.py lay")
        return
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0], epilog="lay: see `video.py lay --help`")
    sub = ap.add_subparsers(dest="command", required=True)
    p = sub.add_parser("map", help="what is in a video")
    p.add_argument("video")
    p.add_argument("--json", action="store_true", help="print the whole map")
    p.add_argument("--again", action="store_true", help="measure again though a map is kept")
    p.set_defaults(run=cmd_map)
    sub.add_parser("lay", help="the places a film made after a video stands on", add_help=False)
    p = sub.add_parser("sheet", help="the video drawn by its places")
    p.add_argument("video")
    p.add_argument("--cut", help="the places to draw by (default: the ones kept for this video)")
    p.set_defaults(run=cmd_sheet)
    p = sub.add_parser("check", help="a finished film against the video it was made after")
    p.add_argument("film")
    p.add_argument("video")
    p.add_argument("--floor", type=float, default=dynamics.FLOOR, help=f"the share of every measure the video uses that the film must reach (default {dynamics.FLOOR})")
    p.add_argument("--moments", help="a JSON list of the film's pieces with their times ({kind, label, t, lands}), to name what moves where it shakes")
    p.add_argument("--json", action="store_true")
    p.set_defaults(run=cmd_check)
    p = sub.add_parser("faults", help="the faults of a render")
    p.add_argument("film")
    p.add_argument("--border", type=float, default=0.0, help="the share of a side a border the film means to have may take")
    for name in ("frames", "width", "height"):
        p.add_argument(f"--{name}", type=int, help=f"the {name} asked for")
    p.add_argument("--fps", type=float, help="the frame rate asked for")
    p.add_argument("--json", action="store_true")
    p.set_defaults(run=cmd_faults)
    p = sub.add_parser("describe", help="what happens in every place, said by a vision model on fal.ai (FAL_KEY)")
    p.add_argument("video")
    p.add_argument("--model", help=f"the model that watches, any of fal.ai's vision router (default {deep.MODEL})")
    p.add_argument("--again", action="store_true", help="ask again though a description of these places is kept")
    p.add_argument("--json", action="store_true")
    p.set_defaults(run=cmd_describe)
    args = ap.parse_args()
    args.run(args)


if __name__ == "__main__":
    main()
