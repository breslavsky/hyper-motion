"""What a track is made of, beside its hits: its sections and its instruments.

The map of a track (``track_map``) says when the sound jumps. A film cut to
music needs two things more, and a film laid on the hits alone answered under
half of them whatever the weights (HISTORY 396, 398):

- **Sections**: intro, build, drop, main, break, bridge, outro. A listening
  model names them, asked twice; its borders are a second or three off and its
  two answers differ in the middle of a track, so the measurement says when:
  a border both answers give stands on the nearest measured event, one a
  single answer gives stands only on such an event, and a quiet stretch
  inside the music is a break by the measurement alone.
  What a section is called and where it begins are told apart (``sure``,
  ``border``): two answers that name a part differently both heard it begin.
- **Instruments**: the track split into drums, bass, voice and the rest (the
  melody) by a separation model, and the hits of each measured on its own
  stem. A sound that is one of ten jumps of the mix stands alone in its stem,
  and a processed voice no speech detector hears is simply the voice stem.

The grid of the map is settled here too, once the instruments are known: its
first beat goes where the drums' hard hits are, or where the sure borders
are (``on_the_drums``, ``on_the_borders``).

Everything here is pure: the paid calls are ``Listener.sections`` and
``GenerationService.split_stems``.
"""

from __future__ import annotations

import subprocess
from pathlib import Path
from typing import Any

import numpy as np

from .rhythm import SR, onset_envelope, pick_onsets

KINDS = ("intro", "build", "drop", "main", "break", "bridge", "outro")
STEMS = ("drums", "bass", "other", "vocals")
# How a stem is called to an agent.
STEM_NAMES = {"drums": "drums", "bass": "bass", "other": "melody", "vocals": "voice"}

SECTIONS_PROMPT = """You hear a music track of {seconds:g} seconds. An editor will cut a short film to it.
Divide the whole track, from 0 to its end, into its sections in order, as a music editor hears them.
For each section give: from and to in seconds; its kind, one of intro, build (energy rising toward a release),
drop (the release, the fullest part), main (a steady groove), break (drums or bass drop out, a breather),
bridge (a different pattern), outro; its energy from 1 (still) to 5 (fullest); whether the drums play;
whether the bass plays; and in a few words what changes at its start."""
SECTIONS_SCHEMA: dict[str, Any] = {
    "type": "object", "additionalProperties": False, "required": ["sections"],
    "properties": {"sections": {"type": "array", "items": {
        "type": "object", "additionalProperties": False, "required": ["from", "to", "kind", "energy", "drums", "bass", "change"],
        "properties": {"from": {"type": "number"}, "to": {"type": "number"}, "kind": {"type": "string", "enum": list(KINDS)},
                       "energy": {"type": "integer"}, "drums": {"type": "boolean"}, "bass": {"type": "boolean"}, "change": {"type": "string"}},
    }}},
}

# Two answers give one border when they are this close; a border goes to a measured event this near.
AGREE_S = 1.5
SNAP_S = 1.2
# A border only one answer gives stands when a measured event is this near.
ALONE_S = 1.0
# Two borders are never closer than this, but for a measured quiet stretch, which keeps both its ends.
APART_S = 1.5
# A quiet stretch inside the music this long is a section of its own.
QUIET_S = 1.0
# A stem quieter than this, where it is, is not playing; a stretch of it shorter than PLAYS_S is a blip,
# and a rest shorter than REST_S is inside a stretch.
SILENT_DB = -42.0
PLAYS_S = 0.3
REST_S = 1.5
LEVEL_HOP_S = 0.05
# Of a stem's onsets, those at least this share of its strong ones (the 90th percentile) are its hits.
STEM_HIT = 0.3


# A stretch of the drums or the bass this long begins and ends a part of the music.
COMES_IN_S = 2.0
TOGETHER_S = 1.0


def events_of(track: dict[str, Any], stems: dict[str, Any] | None = None) -> list[float]:
    """The moments the measurement is sure the music changes, in order: where it comes in, stops and
    comes back, and, with its instruments measured, where the drums or the bass come in or drop out,
    which is what a listener hears as a new section more than anything."""
    out = [entry["hit"] if entry.get("hit") is not None else entry["t"] for entry in track.get("entries", [])]
    out += [part["from"] for part in track.get("parts", [])[1:]]
    for gap in track.get("gaps", []):
        out += [gap["from"], gap["to"]]
    if track.get("accents"):
        out.append(track["accents"][-1]["t"] + 0.2)
    drums: list[float] = []
    for name in ("drums", "bass"):
        part = (stems or {}).get(name) or {}
        for start, end in part.get("plays", []):
            if end - start < COMES_IN_S:
                continue
            # An instrument comes in on its first hit, which is a moment later than its first sound.
            start = next((hit["t"] for hit in part.get("hits", []) if start - 0.05 <= hit["t"] <= start + 0.3), start)
            for t in (start, end):
                # The bass follows the drums in by a beat or leaves with them: one change of the music, the drums'.
                if name == "bass" and any(abs(t - other) <= TOGETHER_S for other in drums):
                    continue
                out.append(t)
                if name == "drums":
                    drums.append(t)
    return sorted(out)


def _clean(run: Any, seconds: float) -> list[dict[str, Any]]:
    """An answer's sections as far as they can be trusted: inside the track, in order, of a known kind."""
    out = []
    for item in run if isinstance(run, list) else []:
        try:
            start, end = max(0.0, float(item["from"])), min(seconds, float(item["to"]))
            kind = str(item["kind"])
        except (KeyError, TypeError, ValueError):
            continue
        if kind in KINDS and end > start:
            out.append({"from": start, "to": end, "kind": kind, "energy": max(1, min(5, int(item.get("energy") or 3))),
                        "drums": bool(item.get("drums")), "bass": bool(item.get("bass")), "change": " ".join(str(item.get("change") or "").split())[:120]})
    return sorted(out, key=lambda section: section["from"])


def joined(track: dict[str, Any], answers: list[Any], stems: dict[str, Any] | None = None) -> list[dict[str, Any]]:
    """The track's sections: named by the model's answers, their borders on what is measured.
    ``sure`` is of a section's name: False when the answers name it differently, or one answer alone
    gave it. ``border`` is of where it begins: False only for a border one answer gave with nothing
    measured near it. With ``stems``, where the drums and the bass come in and drop out are measured
    events too, the first a border goes to."""
    seconds = float(track["seconds"])
    events = events_of(track, stems)
    runs = [run for run in (_clean(answer, seconds) for answer in answers) if run]

    def near(t: float, reach: float) -> float | None:
        best = min(events, key=lambda event: abs(event - t), default=None)
        return best if best is not None and abs(best - t) <= reach else None

    def inside(t: float) -> bool:
        return 0.5 < t < seconds - 0.5

    quiet = [(part["from"], part["to"]) for part in track.get("parts", [])
             if part["level"] == "quiet" and part["to"] - part["from"] >= QUIET_S and inside(part["from"]) and inside(part["to"])]
    # A measured quiet stretch ends where the music comes back in: on the entry's hit when there is one just after.
    borders: list[tuple[float, bool]] = []
    for start, end in quiet:
        back = next((entry["hit"] for entry in track.get("entries", []) if entry.get("hit") is not None and end - 0.1 <= entry["hit"] <= end + SNAP_S), end)
        borders += [(start, True), (back, True)]
    cuts = [[section["from"] for section in run if inside(section["from"])] for run in runs]
    found: list[tuple[float, bool]] = []
    guessed: set[float] = set()
    if len(cuts) == 1:
        # One answer alone: a border of its own is a guess, one on a measured event is not.
        guessed = {round(t, 2) for t in cuts[0] if near(t, SNAP_S) is None}
        found = [(near(t, SNAP_S) or round(t, 2), False) for t in cuts[0]]
    elif len(cuts) >= 2:
        used: set[int] = set()
        for a in cuts[0]:
            match = min(((abs(b - a), j, b) for j, b in enumerate(cuts[1]) if j not in used and abs(b - a) <= AGREE_S), default=None)
            if match:
                used.add(match[1])
                mid = (a + match[2]) / 2
                found.append((near(mid, SNAP_S) or round(mid, 2), True))
            elif near(a, ALONE_S) is not None:
                found.append((near(a, ALONE_S), False))
        found += [(near(b, ALONE_S), False) for j, b in enumerate(cuts[1]) if j not in used and near(b, ALONE_S) is not None]
    for t, sure in sorted(found, key=lambda item: (not item[1], item[0])):
        if inside(t) and all(abs(t - kept) >= APART_S for kept, _ in borders):
            borders.append((t, sure))
    borders.sort()
    sure_at = dict(borders)
    edges = [0.0, *(t for t, _ in borders), seconds]
    out: list[dict[str, Any]] = []
    for start, end in zip(edges, edges[1:]):
        middle = (start + end) / 2
        picks = []
        for run in runs:
            hold = next((section for section in run if section["from"] <= middle < section["to"]), run[-1])
            share = (min(end, hold["to"]) - max(start, hold["from"])) / max(end - start, hold["to"] - hold["from"])
            picks.append((share, hold))
        measured = any(a - 0.3 <= start and end <= b + SNAP_S + 0.1 for a, b in quiet)
        best = max(picks, key=lambda pick: pick[0])[1] if picks else {"kind": "break" if measured else "main", "energy": 3, "drums": True, "bass": True, "change": ""}
        kind = "break" if measured and best["kind"] not in ("intro", "outro", "break", "build") else best["kind"]
        # A pause the measurement found and the model did not name takes nothing of the section it lies in.
        unnamed = measured and best["kind"] != kind
        same = len({pick[1]["kind"] for pick in picks}) <= 1
        out.append({
            "from": round(start, 2), "to": round(end, 2), "kind": kind,
            "energy": 1 if unnamed else round(sum(pick[1]["energy"] for pick in picks) / max(1, len(picks))) if picks else 1,
            "drums": best["drums"] and not measured, "bass": best["bass"] and not measured,
            "change": "the music cuts out" if unnamed or not picks else best["change"],
            "sure": bool(measured or (len(picks) >= 2 and same and sure_at.get(start, True))),
            # Where it begins is another matter than what it is called: two answers that call a part "main"
            # and "drop" both heard it begin, and a border on a measured event is as sure as a border gets.
            "border": start not in guessed,
        })
    # Neighbours nothing tells apart are one section.
    merged: list[dict[str, Any]] = []
    for section in out:
        last = merged[-1] if merged else None
        if last and all(last[key] == section[key] for key in ("kind", "energy", "drums", "bass")):
            last["to"], last["sure"] = section["to"], last["sure"] and section["sure"]
        else:
            merged.append(section)
    return merged


def stem_part(y: np.ndarray) -> dict[str, Any]:
    """One stem, mono at ``rhythm.SR``: the stretches it plays in and its hits, each with its strength
    beside the stem's strong ones (0..1)."""
    hop = int(SR * LEVEL_HOP_S)
    frames = len(y) // hop
    if not frames:
        return {"plays": [], "hits": []}
    level = 20 * np.log10(np.sqrt((y[:frames * hop].reshape(frames, hop) ** 2).mean(1)) + 1e-9)
    # Drums sound for a moment and are silent to the next beat: an instrument plays through a rest
    # shorter than REST_S, and a stretch runs from its first sound to its last.
    loud = level > SILENT_DB
    rest = round(REST_S / LEVEL_HOP_S)
    plays, i = [], 0
    while i < frames:
        if not loud[i]:
            i += 1
            continue
        j = last = i
        while j < frames and j - last <= rest:
            if loud[j]:
                last = j
            j += 1
        if (last + 1 - i) * LEVEL_HOP_S >= PLAYS_S or loud[i:last + 1].sum() * LEVEL_HOP_S >= PLAYS_S / 2:
            plays.append([round(i * LEVEL_HOP_S, 2), round((last + 1) * LEVEL_HOP_S, 2)])
        i = last + 1
    if not plays:
        return {"plays": [], "hits": []}
    onsets, strengths = pick_onsets(onset_envelope(y))
    onsets, strengths = np.asarray(onsets, float), np.asarray(strengths, float)
    heard = np.array([any(a - 0.05 <= t <= b for a, b in plays) for t in onsets], bool)
    onsets, strengths = onsets[heard], strengths[heard]
    if not len(onsets):
        return {"plays": plays, "hits": []}
    strong = float(np.percentile(strengths, 90)) or 1.0
    return {"plays": plays, "hits": [{"t": round(float(t), 3), "strength": round(float(min(1.0, s / strong)), 2)}
                                     for t, s in zip(onsets, strengths) if s >= strong * STEM_HIT]}


def stem_file(path: Path) -> dict[str, Any]:
    """``stem_part`` of an audio file."""
    run = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-vn", "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, timeout=600)
    return stem_part(np.frombuffer(run.stdout[: len(run.stdout) // 4 * 4], np.float32).astype(np.float64))


# The drums say which half beat is the beat: their hard hits stand on it. The grid is moved half a beat
# when the other half holds this many times more of them.
ON_BEAT_S = 0.05
BORDER_ON_BEAT_S = 0.08
PHASE_CLEAR = 1.5
HARD_HIT = 0.7


def on_the_drums(grid: dict[str, Any] | None, stems: dict[str, Any] | None) -> dict[str, Any] | None:
    """The grid with its first beat where the drums' hard hits are. Measured on the mix, a beat is where
    the most onset energy is, which in a track of busy highs is as often the off beat; a film laid on
    such a grid has every border of the music half a beat from a cut (HISTORY 399)."""
    hits = [hit["t"] for hit in ((stems or {}).get("drums") or {}).get("hits", []) if hit["strength"] >= HARD_HIT]
    if not grid or len(hits) < 8:
        return grid
    beat, first = grid["beat"], grid["firstBeat"]

    def held(phase: float) -> int:
        return sum(1 for t in hits if abs((t - phase + beat / 2) % beat - beat / 2) <= ON_BEAT_S)

    if held(first + beat / 2) < PHASE_CLEAR * max(1, held(first)):
        return grid
    moved = (first + beat / 2) % beat
    if moved > beat - 0.03:
        moved -= beat
    return {**grid, "firstBeat": round(moved, 3)}


def on_the_borders(grid: dict[str, Any] | None, sections: list[dict[str, Any]] | None) -> dict[str, Any] | None:
    """The grid with its first beat where the sections begin. Drums that hit on every half beat alike
    do not say which half is the beat; the music does, by changing on it: when at least two more of the
    borders it is sure of stand on the other half beat, the grid is moved there."""
    borders = [section["from"] for section in (sections or [])[1:] if section.get("border", section.get("sure"))]
    if not grid or len(borders) < 2:
        return grid
    beat, first = grid["beat"], grid["firstBeat"]

    def held(phase: float) -> int:
        return sum(1 for t in borders if abs((t - phase + beat / 2) % beat - beat / 2) <= BORDER_ON_BEAT_S)

    if held(first + beat / 2) < held(first) + 2:
        return grid
    moved = (first + beat / 2) % beat
    if moved > beat - 0.03:
        moved -= beat
    return {**grid, "firstBeat": round(moved, 3)}


def relabelled(accents: list[dict[str, Any]], old: dict[str, Any] | None, new: dict[str, Any] | None) -> list[dict[str, Any]]:
    """The accents with the beat each one is on counted from the grid's new first beat: a grid that was
    moved half a beat left every label half a beat off (the example of music-sync, 67 of 67 hits)."""
    if not old or not new or old["firstBeat"] == new["firstBeat"]:
        return accents
    by = round((old["firstBeat"] - new["firstBeat"]) / new["beat"] * 4) / 4
    return [{**hit, "beat": hit["beat"] + by} if "beat" in hit else hit for hit in accents]


def with_parts(track: dict[str, Any], sections: list[dict[str, Any]] | None, stems: dict[str, Any] | None) -> dict[str, Any]:
    """The map with its sections and its instruments, whichever were made."""
    out = dict(track)
    if track.get("grid"):
        out["grid"] = on_the_borders(on_the_drums(track["grid"], stems), sections)
        if track.get("accents"):
            out["accents"] = relabelled(track["accents"], track["grid"], out["grid"])
    if sections:
        out["sections"] = sections
    if stems:
        out["stems"] = {name: stems[name] for name in STEMS if name in stems}
    return out


def describe(track: dict[str, Any]) -> list[str]:
    """The sections and the instruments as the lines an agent reads, before the hits."""
    lines: list[str] = []
    sections = track.get("sections") or []
    if sections:
        lines.append("sections (what the music does; a film changes its character with them: calm and long in an intro or a break, "
                     "its strongest scene on a drop, quick cuts through a drop, the end on an outro):")
        for section in sections:
            plays = " and ".join(name for name, on in (("drums", section["drums"]), ("bass", section["bass"])) if on) or "no drums, no bass"
            unsure = "" if section["sure"] else "  (unsure)"
            lines.append(f"  {section['from']:7.2f} - {section['to']:6.2f}s  {section['kind']:6} energy {section['energy']}/5, {plays}"
                         + (f": {section['change']}" if section["change"] else "") + unsure)
    stems = track.get("stems") or {}
    if stems:
        lines.append("instruments (each measured on its own stem of the track; `stems` of the map has every hit):")
        for name in STEMS:
            part = stems.get(name)
            if not part:
                continue
            seconds = sum(b - a for a, b in part["plays"])
            if seconds < 1:
                lines.append(f"  {STEM_NAMES[name]:6} not in this track")
                continue
            spans = ", ".join(f"{a:.1f}-{b:.1f}" for a, b in part["plays"][:8]) + (" ..." if len(part["plays"]) > 8 else "")
            hard = sum(1 for hit in part["hits"] if hit["strength"] >= 0.7)
            lines.append(f"  {STEM_NAMES[name]:6} plays {seconds:.0f} s ({spans} s), {len(part['hits'])} hits, {hard} of them hard")
    return lines
