#!/usr/bin/env python3
"""Lay a film on a reference video: the ordered places its shots stand on, from the reference's map.

The map (dynamics.py, cuts.py of this package) says what is in the reference: its cuts and shots, the
bursts of shots a few frames long, its flashes, shakes, pans and hits. This script turns it into places,
each with a start, an end and a role, so a new film is cut where the reference is cut:

- every shot of the reference is a place, started on its cut (a soft cut, after which the picture
  goes on turning a few frames, is a `change` place: no hard cut); so is every change inside a shot (a
  card that turns into the next one, a button that becomes a panel: the map's `changes`), started
  where the picture begins to turn;
- a burst (three or more shots in a row too short to watch) is one place, `burst`, with its cuts
  listed inside it; a single shot too short to watch is no place: its cut is listed inside the
  place before it;
- the last shot, when it ends standing still, is the end card, `end`; a shot that is one colour is
  `blank`; one that starts on a change is `change`; a shot long for this reference is `hold`; one
  that starts on a flash, a hit or a shake is `hit`; the rest are `cut`;
- `--places N` fits the reference to the shots there are: the cut goes whose two places make the
  shortest one together, an unsure cut first, never the one the end card starts on.

Times are the new film's, each the start of a frame at `--fps`; `--duration` makes the film
another length than its reference, every time scaled alike. With each place come the reference's
events that start inside it, counted from the place's start. Nothing here is decided by a model.

One file with nothing but the standard library in it, so it runs wherever it is copied to. It does not
measure: the map is made by whoever has the measures, named by TOOLS. `video.py lay` of this skill gives
its own, which measure on this machine; run as a script, the file is the tool of a Motion Fab project,
where the worker measures (`harness reference-map`).
"""

from __future__ import annotations

import argparse
import hashlib
import json
import subprocess
import sys
from pathlib import Path

SHORT = 0.17  # a shot shorter than this is not watched as a shot (the cut detector's own measure of a burst)
MIN_FILM = 0.2  # a film shorter than this has no room for a place
END_STILL = 1.0  # the last shot stands still this long to its last frame: an end card
HOLD = 1.0  # a place this long, and long for its reference, is held
HOLD_TIMES = 1.6  # ...which is this many times the usual place of the reference
NEAR = 0.1  # a flash, a hit or a shake this soon after a place starts is what it starts on
BLANK_SHARE = 0.5  # one colour for this share of a place: the place is blank
EVENTS = ("flashes", "shakes", "pans", "hits")
# The commands that measure and draw, and how each is said to whoever reads the output. A Motion Fab project's are these;
# `video.py` of this skill puts its own here.
TOOLS = {"map": ["harness", "reference-map"], "sheet": ["harness", "reference-sheet"], "describe": "harness reference-describe",
         "missing": "run this in the project's workspace"}


def places(found: dict, *, count: int | None = None, fps: float = 30.0, duration: float | None = None) -> dict:
    """The places of a film of `duration` seconds (default: the reference's) made after the reference
    whose map is `found`. Every time is the start of a frame at `fps`, the frame the reference's cut
    falls in (a cut within a twentieth of a frame of the next one is on that one, as in music-sync),
    so no picture is seen later than in the reference."""
    shots = found.get("shots") or []
    rate = float(found.get("fps") or 0)
    if not shots or rate <= 0 or "cuts" not in found:
        raise ValueError(f"this is no reference map (no shots in it): make one with `{' '.join(TOOLS['map'])} <video>`")
    if fps <= 0:
        raise ValueError("--fps is above 0")
    if count is not None and count < 1:
        raise ValueError("--places is at least 1")
    total = shots[-1]["to"] + 1  # frames of the reference
    seconds = total / rate
    if duration is not None and duration <= 0:
        raise ValueError("--duration is above 0")
    scale = (duration or seconds) / seconds

    def frame(t: float) -> int:
        """The frame of the new film a moment of the reference, in its seconds, falls in."""
        return int(t * scale * fps + 0.05)

    def at(frames: int) -> float:
        return round(frames / fps, 4)

    length = frame(seconds)
    if at(length) < MIN_FILM:
        raise ValueError(f"a film of {at(length):g} s has no room for a place")

    # Marks: where a shot of the reference starts. A mark is a place's start or a cut inside a place.
    by_frame = {cut["frame"]: cut for cut in found["cuts"]}
    inner = {f for burst in found.get("bursts") or [] for f in burst["cuts"][1:]}
    first_of_burst = {burst["cuts"][0] for burst in found.get("bursts") or []}
    marks = []
    for shot in shots:
        cut = by_frame.get(shot["from"], {})
        marks.append({"ref": shot["from"], "to": shot["to"] + 1, "f": frame(shot["from"] / rate), "kind": cut.get("kind", "cut") if shot["from"] else "start",
                      "colour": cut.get("colour"), "span": cut.get("span"), "score": cut.get("score", 1.0), "sure": cut.get("sure", True),
                      "burst": shot["from"] in first_of_burst or shot["from"] in inner, "inside": shot["from"] in inner, "fixed": shot["from"] == 0,
                      **({"soft": True, "turn": float(cut.get("turn") or 0.0)} if cut.get("soft") else {})})
    # A change inside a shot starts a place as a cut does: the picture turns into another there.
    for change in found.get("changes") or []:
        if any(m["ref"] == change["frame"] for m in marks):
            continue
        home = next(m for m in reversed(marks) if m["ref"] <= change["frame"])
        marks.append({"ref": change["frame"], "to": home["to"], "f": frame(change["frame"] / rate), "kind": "change", "colour": None, "span": None,
                      "score": min(1.0, float(change.get("strength", 1.0))), "sure": True, "burst": False, "inside": False, "fixed": False,
                      "turn": float(change.get("d", 0.0))})
    marks.sort(key=lambda m: m["ref"])
    # The end card: the last shot, when its last picture is held to the last frame.
    still = [a for a, b in shots[-1].get("freezes") or [] if b >= total - 1 and (b + 1 - a) / rate * scale >= END_STILL]
    end = marks[-1] if still and not marks[-1]["burst"] else None
    if end:
        end.update(end=True, fixed=True, inside=False, still=still[0])
    # A shot too short to watch that is in no burst is no place; neither is one that has no frame of the new film.
    for i, mark in enumerate(marks[1:], 1):
        after = marks[i + 1]["f"] if i + 1 < len(marks) else length
        if mark is end or mark["inside"]:
            continue
        burst_end = next((m["f"] for m in marks[i + 1:] if not m["inside"]), length)
        if (burst_end - mark["f"] < 1) if mark["burst"] else (after - mark["f"]) / fps < SHORT:
            mark["inside"] = True
    for i, mark in enumerate(marks):  # two marks in one frame of the new film are one
        if i and not mark["inside"] and mark["f"] <= max(m["f"] for m in marks[:i] if not m["inside"]):
            mark["inside"] = True

    def starts() -> list[dict]:
        return [m for m in marks if not m["inside"]]

    if count is not None:
        while len(starts()) > count:
            now = starts()
            edges = [m["f"] for m in now] + [length]
            free = [(not m["sure"] and -1 or 0, edges[i + 1] - edges[i - 1], m["score"], i) for i, m in enumerate(now) if not m["fixed"]]
            if not free:
                break
            now[min(free)[3]]["inside"] = True

    def moved(t: float, start: int) -> float:
        return at(max(0, frame(t) - start))

    # A hit the dynamics saw on a cut's own frame is the cut, seen by the other measure.
    cut_times = [m["ref"] / rate for m in marks]
    events = found.get("events") or {}
    hits = [t for t in events.get("hits") or [] if all(abs(t - c) > 0.6 / rate for c in cut_times)]
    flashes = [{"t": f["t"], "frames": f["frames"], "kind": f["kind"]} for f in events.get("flashes") or []]
    for mark in marks:  # a flash a cut hides under is a flash of the place it falls in
        if mark["kind"] == "flash" and mark["span"]:
            t = mark["span"][0] / rate
            if all(abs(t - f["t"]) > 1.5 / rate for f in flashes):
                flashes.append({"t": t, "frames": mark["span"][1] - mark["span"][0] + 1, "kind": mark["colour"] or "black"})
    flashes.sort(key=lambda f: f["t"])

    now = starts()
    out = []
    for n, mark in enumerate(now):
        start, stop = mark["f"], now[n + 1]["f"] if n + 1 < len(now) else length
        ref_end = now[n + 1]["ref"] if n + 1 < len(now) else total
        t0, t1 = mark["ref"] / rate, ref_end / rate

        def here(t: float, t0: float = t0, t1: float = t1) -> bool:
            # An event's time is rounded to the millisecond: one on a cut's own frame belongs to the place the cut starts.
            return t0 - 0.5 / rate <= t < t1 - 0.5 / rate or (t1 >= seconds and t >= t0)

        mine = [m for m in marks if m["inside"] and mark["ref"] < m["ref"] < ref_end]
        place = {"n": n, "start": at(start), "end": at(stop), "frame": start, "frames": stop - start, "role": "cut", "on": mark["kind"], "ref": round(t0, 3)}
        if mark["colour"]:
            place["colour"] = mark["colour"]
        if not mark["sure"]:
            place["sure"] = False
        if mark["kind"] == "change" or mark.get("soft"):
            place["turn"] = round(min(mark["turn"], t1 - t0) * scale, 3)
        place["cuts"] = sorted({c for c in (moved(m["ref"] / rate, start) for m in mine) if 0 < c < place["end"] - place["start"]})
        place["flashes"] = [{"t": moved(f["t"], start), "frames": max(1, round(f["frames"] / rate * scale * fps)), "kind": f["kind"]} for f in flashes if here(f["t"])]
        place["shakes"] = [{"t": moved(s["t"], start), "d": round(s["d"] * scale, 3), "amp": s["amp"]} for s in sorted(events.get("shakes") or [], key=lambda s: s["t"]) if here(s["t"])]
        place["pans"] = [{"t": moved(p["t"], start), "d": round(p["d"] * scale, 3), "dx": round(p["dx"] / scale, 3), "dy": round(p["dy"] / scale, 3)}
                         for p in sorted(events.get("pans") or [], key=lambda p: p["t"]) if here(p["t"])]
        place["hits"] = [moved(t, start) for t in sorted(hits) if here(t)]
        # The role: what the place asks of its shot.
        pieces = [mark, *mine]
        brief = sum((p["to"] - p["ref"]) / rate for p in pieces if (p["to"] - p["ref"]) / rate * scale < SHORT)
        blank = (min(mark["span"][1] + 1, ref_end) - mark["ref"]) / rate if mark["kind"] == "solid" and mark["span"] else 0.0
        opens = [e["t"] for kind in ("flashes", "shakes") for e in place[kind]] + place["hits"]
        if mark.get("end"):
            place["role"], place["still"] = "end", moved(mark["still"] / rate, start)
        elif len(pieces) >= 3 and brief >= BLANK_SHARE * (t1 - t0):
            place["role"] = "burst"
        elif blank >= BLANK_SHARE * (t1 - t0):
            place["role"] = "blank"
        elif mark["kind"] == "change" or mark.get("soft"):
            place["role"] = "change"   # a soft cut is a fast turn of one picture into the next, no hard cut
        elif mark["kind"] == "flash" or any(t <= NEAR for t in opens):
            place["role"] = "hit"
        out.append(place)
    # A place long for this reference is held, whatever it starts on (`on` and its events at 0 still say that).
    plain = sorted(p["end"] - p["start"] for p in out if p["role"] in ("cut", "hit"))
    usual = plain[len(plain) // 2] if plain else 0.0
    for place in out:
        if place["role"] in ("cut", "hit") and len(plain) > 1 and place["end"] - place["start"] >= max(HOLD, HOLD_TIMES * usual):
            place["role"] = "hold"
    return {"seconds": round(seconds, 3), "referenceFps": rate, "length": at(length), "fps": fps, "scale": round(scale, 4), "places": out,
            "hits": sorted({round(p["start"] + t, 4) for p in out for t in p["hits"]})}


def grid_through(starts: list[float], bpm: float, fps: float) -> dict:
    """The beat grid of `bpm` whose beats and half beats run through the most place starts (each within a frame: an edit
    lands a frame either side of the beat it is cut to): `first` is the second of its first beat, below one beat. Ties
    go to more starts on whole beats, then to the grid nearest to them. Music made on this grid puts its hits where the
    film cuts, so a check of the beat never asks for a scene to leave its place."""
    beat, near = 60.0 / bpm, 1.0 / fps + 1e-6
    best = None
    for k in range(max(1, round(beat * fps))):
        first = k / fps

        def off(t: float, step: float, first: float = first) -> float:
            n = round((t - first) / step)
            return abs(t - (first + n * step))

        on = sum(off(t, beat / 2) <= near for t in starts)
        whole = sum(off(t, beat) <= near for t in starts)
        # Of grids a frame apart that take the same places, the one nearest to them.
        key = (on, whole, -round(sum(off(t, beat / 2) for t in starts if off(t, beat / 2) <= near), 6), -first)
        if best is None or key > best[0]:
            best = (key, first, on)
    return {"bpm": round(bpm, 3), "first": round(best[1], 4), "on": best[2], "of": len(starts)}


def music_map(video: Path) -> dict | None:
    """The map of the reference's own sound when one is kept (derived/track/<name>.json): never measured here."""
    try:
        found = json.loads((Path("derived/track") / f"{name_of(video)}.json").read_text(encoding="utf-8"))
        return found if (found.get("grid") or {}).get("bpm") else None
    except (OSError, ValueError, AttributeError):
        return None


def arrow(pan: dict) -> str:
    return ("right" if pan["dx"] > 0 else "left") if abs(pan["dx"]) >= abs(pan["dy"]) else ("down" if pan["dy"] > 0 else "up")


def describe(cut: dict) -> str:
    lines = [f"{len(cut['places'])} places after {cut['reference']} ({cut['seconds']:g} s at {cut['referenceFps']:g} fps) for a film of {cut['length']:g} s at {cut['fps']:g} fps",
             "   n    start   length  role    starts on         inside (seconds from the place's start)"]
    for p in cut["places"]:
        on = f"{p.get('colour', '') + ' ' if p['on'] in ('flash', 'solid') else ''}{'soft ' if p['role'] == 'change' and p['on'] != 'change' else ''}{p['on']}{'' if p.get('sure', True) else ' ?'}"
        inside = []
        if p["cuts"]:
            inside.append("cuts " + " ".join(f"{t:.2f}" for t in p["cuts"]))
        if "turn" in p:
            inside.append(f"turns over {p['turn']:.2f}")
        if "still" in p:
            inside.append(f"still from {p['still']:.2f}")
        inside += [f"{f['kind']} flash {f['t']:.2f}" for f in p["flashes"]]
        inside += [f"shake {s['t']:.2f}+{s['d']:.2f}" for s in p["shakes"]]
        inside += [f"pan {arrow(pan)} {pan['t']:.2f}+{pan['d']:.2f}" for pan in p["pans"]]
        if p["hits"]:
            inside.append("hits " + " ".join(f"{t:.2f}" for t in p["hits"]))
        lines.append(f"  {p['n']:2d}  {p['start']:7.2f}  {p['end'] - p['start']:7.2f}  {p['role']:6s}  {on:<16}  {'; '.join(inside)}".rstrip())
    roles = {p["role"] for p in cut["places"]}
    said = {"burst": "burst: a picture on every cut inside it", "blank": "blank: one colour, nothing else", "hold": "hold: one calm shot for its whole length",
            "hit": "hit: something lands on its first frame", "end": "end: the end card, still from its `still`",
            "change": "change: no cut; what was on screen turns into this place's picture over its first `turns over` seconds (a card grows into the next, a button becomes a panel)"}
    lines.append("; ".join(text for role, text in said.items() if role in roles) or "every place is a plain cut")
    later = cut["places"][1:]
    if later and sum(p["role"] == "change" for p in later) >= 0.8 * len(later):
        lines.append("this video has no hard cut: it is one shot whose picture turns from place to place; make yours so, a turn on every `change`, never a cut there")
    lines.append("a cut happens on a place's start. Events are the reference's: a flash, a shake or a pan of your own where it has one, `hits` for the camera's punch; they are not cuts")
    return "\n".join(lines)


def sha1(path: Path) -> str:
    digest = hashlib.sha1()
    with path.open("rb") as f:
        for block in iter(lambda: f.read(1 << 20), b""):
            digest.update(block)
    return digest.hexdigest()


def name_of(video: Path) -> str:
    """What the reference's map and cut are named by: the file's name, or for an upload of a Motion Fab project,
    inputs/<asset id>/original.<ext> where every one is called alike, its asset id."""
    return video.parent.name if video.stem == "original" else video.stem


def reference_map(video: Path) -> tuple[dict, Path]:
    """The reference's map: the one kept in derived/reference/ when it is of this file, else measured now."""
    kept = Path("derived/reference") / f"{name_of(video)}.dynamics.json"
    if kept.is_file() and kept.stat().st_mtime >= video.stat().st_mtime:
        return read(kept), kept
    tool = TOOLS["map"]
    try:
        run = subprocess.run([*tool, str(video), "--json"], capture_output=True, text=True)
    except FileNotFoundError:
        sys.exit(f"the reference is not measured yet and `{tool[0]}` is not on PATH: {TOOLS['missing']}")
    if run.returncode:
        sys.exit((run.stdout or run.stderr).strip() or f"{' '.join(tool)} failed")
    return json.loads(run.stdout), kept


def read(path: Path) -> dict:
    try:
        found = json.loads(path.read_text(encoding="utf-8"))
    except ValueError:
        sys.exit(f"{path.as_posix()}: not a reference map (it is not JSON): make one with `{' '.join(TOOLS['map'])} <video>`")
    if not isinstance(found, dict):
        sys.exit(f"{path.as_posix()}: not a reference map: make one with `{' '.join(TOOLS['map'])} <video>`")
    return found


def main(argv: list[str] | None = None, prog: str | None = None, say: bool = True) -> None:
    ap = argparse.ArgumentParser(prog=prog, description=__doc__.split("\n")[0])
    ap.add_argument("reference", help="the reference video, or its map (derived/reference/<name>.dynamics.json)")
    ap.add_argument("--places", type=int, help="how many shots there are (default: one for every shot of the reference long enough to watch)")
    ap.add_argument("--fps", type=float, default=30.0, help="the film's frame rate (default 30)")
    ap.add_argument("--duration", type=float, help="the film's length, seconds (default: the reference's)")
    ap.add_argument("--js", help="also write the cut as a script for a page: window.referenceCut")
    ap.add_argument("--json", action="store_true", help="print the cut as JSON instead of the table")
    ap.add_argument("--sheet", action="store_true", help="also draw the reference by these places, a row of frames a place")
    args = ap.parse_args(argv)
    given = Path(args.reference)
    if not given.is_file():
        sys.exit(f"{args.reference}: no such file")
    if given.suffix == ".json":
        found, kept = read(given), given
        name = given.name.removesuffix(".json").removesuffix(".dynamics")
    else:
        found, kept = reference_map(given)
        name = name_of(given)
    try:
        cut = places(found, count=args.places, fps=args.fps, duration=args.duration)
    except ValueError as exc:
        sys.exit(str(exc))
    cut = {"reference": given.as_posix(), "sha1": sha1(given), **cut}
    sound = music_map(given) if given.suffix != ".json" else None
    if sound:
        # The reference's tempo, in the film's time: a film made longer is slower.
        cut["grid"] = grid_through([p["start"] for p in cut["places"][1:]], sound["grid"]["bpm"] / cut["scale"], cut["fps"])
    out = kept.parent / f"{name}.cut.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(cut, indent=1) + "\n", encoding="utf-8")
    saved = [out.as_posix()]
    if args.js:
        js = Path(args.js)
        js.parent.mkdir(parents=True, exist_ok=True)
        js.write_text("// Written by lay.py from the reference's map: do not edit, run it again.\nwindow.referenceCut = " + json.dumps(cut) + ";\n", encoding="utf-8")
        saved.append(js.as_posix())
    if not say:
        return
    if args.json:
        print(json.dumps(cut, indent=1))
    else:
        print(describe(cut))
        if cut.get("grid"):
            g = cut["grid"]
            print(f"music: the reference's sound is {g['bpm']:g} bpm; beats({g['bpm']:g}, {g['first']:g}) puts {g['on']} of {g['of']} places on a beat or a half beat. "
                  "Make the film's music on this grid; never move a place onto another grid")
        print("saved: " + ", ".join(saved))
    if args.sheet:
        if given.suffix == ".json":
            sys.exit("--sheet draws the video: give the reference video, not its map")
        tool = TOOLS["sheet"]
        try:
            run = subprocess.run([*tool, given.as_posix(), "--cut", out.as_posix()], capture_output=True, text=True)
        except FileNotFoundError:
            sys.exit(f"`{tool[0]}` is not on PATH: {TOOLS['missing']}")
        print((run.stdout or run.stderr).strip())
        if run.returncode:
            sys.exit(1)
        print(f"what happens in each place, said: `{TOOLS['describe']} {given.as_posix()}`")
    if args.places and len(cut["places"]) != args.places:
        have = len(cut["places"])
        if have < args.places:
            sys.exit(f"the reference has {have} places here, not {args.places}: use {have} shots, or give a long place two of them")
        sys.exit(f"the reference ends on an end card, a place of its own: {have} places are the fewest, not {args.places}")


if __name__ == "__main__":
    main()
