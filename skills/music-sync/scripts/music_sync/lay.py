"""Lay a film on a track: the ordered places its shots stand on, from the track's map.

The map (track_map.py) says what is in the music: the
grid, the key hits, loud and quiet parts, where the music enters and where it stops.
This script turns it into places, each with a start, an end and a role:

- a loud part gives a place for every key hit (`hit`), the first of them where the part
  begins;
- where the music opens into a louder part of the track (the main theme after an intro) a
  place always begins (`part`, by how many steps of five it is louder);
- a quiet part is one place held (`hold`); the last of it before the music comes in is a
  place of its own that gathers speed (`build`);
- `--places N` fits the track to the shots there are: with fewer it drops the hits
  that are weakest for the room they have, with more it splits the longest loud places on the accents
  inside them, then on the grid, and a quiet place only when no loud one is left.

Times are the film's: `--from` is where the film starts in the track. Nothing here is
decided by a model: a page that wants the cut as a script asks for `--js`.
"""

from __future__ import annotations

import hashlib
import json
from pathlib import Path

MIN_PLACE = 0.2  # a place shorter than this is nothing to look at
BUILD = 2.0  # the quiet this long before an entry gathers speed
BUILD_ALONE = 3.0  # a quiet part shorter than this is a build as a whole
KICK = 0.3  # accents this strong inside a place kick the picture
NEAR = 0.12  # a key hit this near a part's start is that start
PART_IS = 0.6  # a part of the track this near an entry or a quiet part begins with it
PART_HIT = 0.15  # a part begins on a hit this near its beat
LAST_PLACE = 0.4  # a hit this near the end of its part starts no place of its own


def places(track: dict, *, start: float = 0.0, length: float | None = None, count: int | None = None, fps: float = 30.0) -> dict:
    """The places of a film that plays `track` from `start` for `length` seconds. Every time of the
    film is the start of a frame at `fps`: the frame the hit sounds in, so the picture is never
    behind the sound (a picture a frame early is not seen, one a frame late is)."""

    def frame(t: float) -> float:
        return round(int((t - a) * fps + 0.05) / fps, 4)

    a = max(0.0, start)
    b = min(track["seconds"], a + length) if length else track["seconds"]
    if b - a < MIN_PLACE:
        raise ValueError(f"nothing of the track is left from {a:g} s for {b - a:g} s")
    grid = track.get("grid")
    parts = [{**p, "from": max(p["from"], a), "to": min(p["to"], b)} for p in track["parts"] if p["to"] > a and p["from"] < b] or [{"from": a, "to": b, "level": "loud", "rise": False}]
    parts[0]["from"], parts[-1]["to"] = a, b
    entries = {e["t"]: e.get("hit") for e in track.get("entries", [])}

    # Boundaries: time -> what starts there, how strong it is, and whether it may be dropped.
    marks: dict[float, dict] = {a: {"on": "start", "strength": 9.0, "fixed": True}}
    for i, part in enumerate(parts):
        if i:
            marks[part["from"]] = {"on": "entry" if part["level"] == "loud" else "quiet", "strength": 8.0, "fixed": True}
        if part["level"] == "loud":
            for hit in track["accents"]:
                if not hit["key"] or not part["from"] - 0.01 <= hit["t"] < part["to"] - LAST_PLACE:
                    continue
                if hit["t"] - part["from"] <= NEAR:
                    marks[part["from"]]["strength"] = max(marks[part["from"]]["strength"], hit["strength"])
                    continue
                marks[hit["t"]] = {"on": "hit", "strength": hit["strength"], "fixed": False, "drop": hit["t"] == entries.get(part["from"])}
        elif i + 1 < len(parts) and part["to"] - part["from"] >= BUILD_ALONE:
            at = part["to"] - BUILD
            if grid:  # on a beat
                at = grid["firstBeat"] + round((at - grid["firstBeat"]) / grid["beat"]) * grid["beat"]
            if part["from"] + MIN_PLACE < at < part["to"] - MIN_PLACE:
                marks[at] = {"on": "build", "strength": 0.2, "fixed": False}

    # Where the music opens into a louder part (the main theme after an intro, a drop) a listener hears it
    # change, whatever its loudest hits are: the picture changes there before anywhere else. On the hit the part
    # begins with, else on its beat; an entry that is there already is that moment. Only a rise: of the borders
    # of 48 tracks those with one stood within a quarter of a second of a listener's in 8 of 10, the rest in 3.
    sections = track.get("sections") or []
    for before, section in zip(sections, sections[1:]):
        t = section["from"]
        if not section.get("border", section.get("sure")) or section["energy"] <= before["energy"] or not a + MIN_PLACE < t < b - LAST_PLACE:
            continue
        here = [at for at, m in marks.items() if m["fixed"] and abs(at - t) <= PART_IS]
        near = [h for h in track["accents"] if abs(h["t"] - t) <= PART_HIT]
        at = min(here, key=lambda x: abs(x - t)) if here else max(near, key=lambda h: h["strength"])["t"] if near else t
        for crowded in [x for x, m in marks.items() if x != at and not m["fixed"] and abs(x - at) < MIN_PLACE]:
            del marks[crowded]
        marks[at] = {"strength": 7.0, **marks.get(at, {}), "fixed": True, "part": section["energy"] - before["energy"]}
        if not here:
            marks[at].update(on="part", strength=7.0)

    def level(t: float) -> dict:
        return next(p for p in parts if p["from"] <= t < p["to"] or p is parts[-1])

    def splits(t0: float, t1: float) -> float | None:
        """Where a place may be cut in two: its strongest accent, else the beat nearest its middle."""
        inside = [h for h in track["accents"] if t0 + MIN_PLACE + 0.05 <= h["t"] <= t1 - MIN_PLACE - 0.05 and h["t"] not in marks]
        if inside:
            return max(inside, key=lambda h: h["strength"])["t"]
        middle = (t0 + t1) / 2
        if grid:
            half = grid["beat"] / 2
            on = grid["firstBeat"] + round((middle - grid["firstBeat"]) / half) * half
            if t0 + MIN_PLACE + 0.05 <= on <= t1 - MIN_PLACE - 0.05:
                return round(on, 3)
        return middle if t1 - t0 >= 4 * MIN_PLACE else None

    if count is not None:
        if count < 1:
            raise ValueError("--places is at least 1")
        while len(marks) > count:
            # Fewer places, on the strongest hits that are not crowded: the mark goes that is weakest for the
            # room it has, its strength counted in full once its two places together are as long as two places
            # of the film. Even places alone threw away the snare that falls once a second and cut on weak hits
            # beside it: of the strongest hits 56 in 100 were kept on 48 tracks, by this rule 72. Where a part opens softly and its first key hit follows, the
            # soft start goes and the hit stays: the hit is what is heard as the entry, and the quiet place
            # before it runs up to it.
            times = sorted(marks) + [b]
            soft = [t for t, m in marks.items() if m["on"] == "entry" and entries.get(t) in marks]
            free = [t for t, m in marks.items() if not m["fixed"] and not m.get("drop")] + soft
            free = free or [t for t, m in marks.items() if not m["fixed"]] or [t for t in marks if marks[t]["on"] != "start"]
            gone = min(free, key=lambda t: marks[t]["strength"] * min(1.0, (times[times.index(t) + 1] - times[times.index(t) - 1]) / (2 * (b - a) / count)))
            if gone in soft:
                marks[entries[gone]].update(on="entry", fixed=True, strength=8.0)
            del marks[gone]
        while len(marks) < count:
            times = sorted(marks) + [b]
            # A loud place is split before a quiet one: a quiet part is held.
            spans = sorted(zip(times, times[1:]), key=lambda s: (level(s[0])["level"] != "loud", s[0] - s[1]))
            cut = next(((s, at) for s in spans if (at := splits(*s)) is not None), None)
            if cut is None:
                break
            (t0, _), at = cut
            marks[at] = {"on": "accent" if any(h["t"] == at for h in track["accents"]) else "beat", "strength": 0.1, "fixed": False, "split": True}

    times = sorted(marks) + [b]
    out = []
    for n, (t0, t1) in enumerate(zip(times, times[1:])):
        mark, part = marks[t0], level(t0)
        if part["level"] == "loud" or mark["on"] in ("hit", "entry", "part"):
            role = "hit"
        else:
            ends_on_entry = t1 in marks and marks[t1]["on"] == "entry"
            role = "build" if ends_on_entry and (mark["on"] == "build" or part["rise"] or t1 - t0 < BUILD_ALONE) else "hold"
        place = {"n": n, "start": frame(t0), "end": frame(t1) if t1 < b else round(b - a, 3), "role": role, "on": mark["on"], "strength": None if mark["fixed"] else mark["strength"]}
        if mark["on"] == "entry":
            place["entry"] = True
        if mark.get("drop"):
            place["drop"] = True
        if "part" in mark:
            place["part"] = mark["part"]
        out.append(place)
    starts = {round(t, 3) for t in marks}
    kicks = [{"t": frame(h["t"]), "strength": h["strength"], "kind": h["kind"]} for h in track["accents"]
             if a < h["t"] < b and h["strength"] >= KICK and all(abs(h["t"] - s) > 0.06 for s in starts)]
    # A stop ends with the hit that follows it, on that hit's own frame.
    def ends(t: float) -> float:
        after = [h["t"] for h in track["accents"] if t - 0.05 <= h["t"] <= t + 0.12]
        return frame(min(after, key=lambda h: abs(h - t)) if after else t)

    gaps = [{"from": frame(max(g["from"], a)), "to": ends(min(g["to"], b))} for g in track.get("gaps", []) if g["to"] > a + 0.05 and g["from"] < b - 0.05]
    sounds = [{"t": frame(e["time"]), "what": e["label"]} for e in (track.get("heard") or {}).get("events", []) if a <= e["time"] < b]
    return {"from": round(a, 3), "length": round(b - a, 3), "fps": fps, "bpm": grid["bpm"] if grid else None, "beat": grid["beat"] if grid else None,
            "places": out, "kicks": kicks, "gaps": gaps, "sounds": sounds}


def describe(cut: dict) -> str:
    tempo = f"{cut['bpm']:g} BPM" if cut["bpm"] else "no steady beat"
    lines = [f"{len(cut['places'])} places on {cut['track']} from {cut['from']:g} s for {cut['length']:g} s ({tempo})",
             "   n    start   length  role   starts on"]
    for p in cut["places"]:
        note = " ".join(word for word in ("entry" if p.get("entry") else "", "drop" if p.get("drop") else "", f"part +{p['part']}" if p.get("part") else "") if word)
        strength = "" if p["strength"] is None else f" {p['strength']:.2f}"
        lines.append(f"  {p['n']:2d}  {p['start']:7.2f}  {p['end'] - p['start']:7.2f}  {p['role']:5s}  {p['on']}{strength}{'  <- ' + note if note else ''}")
    strong = [str(p["n"]) for p in cut["places"] if p.get("entry") or p.get("drop")]
    if strong:
        lines.append(f"the music comes in on places {', '.join(strong)}: the strongest pictures go there")
    rises = [p for p in cut["places"] if p.get("part")]
    if rises:
        most = max(rises, key=lambda p: p["part"])["n"]
        lines.append(f"a louder part of the track begins on {'place' if len(rises) == 1 else 'places'} {', '.join(str(p['n']) for p in rises)}: the film's strongest picture starts on place {most}, never in the middle of a shot")
    if cut["kicks"]:
        lines.append("kicks inside places (a small kick of the picture, never a cut): " + ", ".join(f"{k['t']:.2f} ({k['strength']:.2f})" for k in cut["kicks"]))
    if cut["gaps"]:
        lines.append("stops in the music (black or still, the next place starts with the hit that ends it): " + ", ".join(f"{g['from']:.2f}-{g['to']:.2f}" for g in cut["gaps"]))
    if cut["sounds"]:
        lines.append("sounds a model named (a glitch takes a shake, a riser belongs to a build): " + ", ".join(f"{s['t']:.2f} {s['what']}" for s in cut["sounds"]))
    return "\n".join(lines)


def sha1(path: Path) -> str:
    digest = hashlib.sha1()
    with path.open("rb") as f:
        for block in iter(lambda: f.read(1 << 20), b""):
            digest.update(block)
    return digest.hexdigest()
