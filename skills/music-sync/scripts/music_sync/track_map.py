"""Track map: what a piece of music gives a film to stand on, before it is cut.

An agent cannot hear, and a tempo is not enough to cut to: a beat grid says
where hits may be, not where they are. Three films cut to the half seconds of
a 120 BPM track were all "off the beat" for the person who heard them: the
snare fell once a second and moved by half a beat in the middle, a silence of
a third of a second stood under a line of text, and the hits over the vocal
had no kick under them, so a loudness jump of the whole mix missed them
(HISTORY.md). The map holds what was missing:

- the grid: tempo, the first beat, the length of a beat (``rhythm``);
- accents: every moment the sound jumps, with its strength (1 = one of the
  hardest of the track) and what jumped, by band and never by instrument:
  ``full`` (low and upper together: a kick with a snare or a clap), ``low``
  (a kick, a bass note), ``top`` (nothing low under it: a clap, a hat, a
  vocal chop over the beat); the strong ones are ``key``, the hits a cut or a
  landing belongs on;
- parts: loud and quiet stretches, a quiet one that rises says so (a riser
  into the next entry), and where the music enters again, with the first key
  hit of that part: a part that opens softly is heard to enter on it;
- gaps: where the music stops while it plays, from a fifth of a second, and
  the silence a loud part comes in out of.

With names (``Listener``) it also carries what a model that hears calls the
sounds (a riser, a glitch, a drop), each moved to the onset it belongs to:
what is heard comes from the model, when from the measurement.

Numbers, not taste: the map says what is in the track, the film decides what
to do with it.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import numpy as np

from . import track_parts
from .rhythm import HIT_STRENGTH, HOP, HOP_S, NFFT, SR, _run, estimate_grid, onset_envelope, pick_onsets

LOW_HZ = (30.0, 150.0)
UPPER_HZ = (150.0, 10000.0)
AFTER_S = 0.06  # an accent: these seconds after a moment against...
BEFORE_S = 0.25  # ...these seconds before it
APART_S = 0.1  # two accents are at least this far apart
ACCENT_FLOOR = 0.08  # of the hardest jumps of the track
KEY_STRENGTH = 0.6
# A hit is also a key hit when it is one of the hardest of the music around it: a track's quiet
# first half has its own beat, which the strength of its loud second half would call nothing.
LOCAL_S = 4.0  # the music around a hit: this many seconds to either side
LOCAL_KEY = 0.7  # of the hardest jumps there
LOCAL_FLOOR = 0.12  # of the hardest jumps of the track: under it a jump is noise wherever it is
LOCAL_FEW = 6  # fewer jumps than this around a hit say nothing of how hard they are
BAND_JUMP = 1.8  # a band takes part in an accent when it grows this much...
BAND_SHARE = 0.25  # ...to at least this share of its own loud level
QUIET_SHARE = 0.45  # of the track's loud level
GAP_SHARE = 0.28  # the music has stopped: under this share of its loud level
BRIDGE_S = 0.6  # sound that returns within this is one loud part
RHYTHM_GAP = 1.8  # a stop is this much longer than the silences between the beats
MIN_PART_S = 1.0
MIN_GAP_S = 0.2
STEP_S = 0.05
RISE_SPAN_S = 2.0
ENTRY_HIT_S = 1.0
ON_GRID_S = 0.04
ATTACK_BEFORE_S, ATTACK_AFTER_S = 0.05, 0.02  # the attack of an accent is looked for this far around it

KINDS = {
    "full": "low and upper together (a kick with a snare or a clap)",
    "low": "low only (a kick, a bass note)",
    "top": "nothing low under it (a clap, a hat, a vocal chop over the beat)",
}


def _bands(y: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """The energy of the low and the upper band; value ``i`` is at ``i * HOP_S``."""
    if len(y) < NFFT:
        y = np.pad(y, (0, NFFT - len(y)))
    y = np.pad(y, NFFT // 2)
    frames = np.lib.stride_tricks.sliding_window_view(y, NFFT)[::HOP] * np.hanning(NFFT)
    mag = np.abs(np.fft.rfft(frames, axis=1))
    freqs = np.fft.rfftfreq(NFFT, 1 / SR)
    return tuple(mag[:, (freqs >= a) & (freqs < b)].sum(axis=1) for a, b in (LOW_HZ, UPPER_HZ))  # type: ignore[return-value]


def _around(v: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """For every moment the mean of ``v`` just after it and just before it."""
    c = np.concatenate([[0.0], np.cumsum(v)])
    n, a, b, lead = len(v), max(1, round(AFTER_S / HOP_S)), max(1, round(BEFORE_S / HOP_S)), max(1, round(0.02 / HOP_S))
    i = np.arange(n)
    after = (c[np.minimum(n, i + a)] - c[i]) / a
    hi, lo = np.maximum(0, i - lead), np.maximum(0, i - lead - b)
    before = (c[hi] - c[lo]) / np.maximum(1, hi - lo)
    return after, before


def accents(y: np.ndarray, grid: dict[str, Any] | None = None, onsets: tuple[np.ndarray, np.ndarray] | None = None) -> list[dict[str, Any]]:
    """The moments the sound jumps, in order. ``onsets``: the times and
    strengths of ``rhythm.pick_onsets``, which say when an accent is."""
    low, upper = _bands(y)
    after, before = _around(low + upper)
    jump = np.maximum(0.0, after - before)
    if not len(jump) or jump.max() <= 1e-9:
        return []
    w = max(1, round(APART_S / HOP_S))
    peaks = [i for i in range(len(jump)) if jump[i] > 0 and jump[i] == jump[max(0, i - w):i + w + 1].max()]
    top = float(np.percentile(jump[peaks], 95)) or float(jump.max())
    parts = {name: (*_around(v), float(np.percentile(v, 95)) or 1.0) for name, v in (("low", low), ("upper", upper))}
    out: list[dict[str, Any]] = []
    span = round(LOCAL_S / HOP_S)
    heard = np.array([i for i in peaks if jump[i] / top >= ACCENT_FLOOR])
    for i in peaks:
        strength = float(jump[i] / top)
        if strength < ACCENT_FLOOR:
            continue
        # How hard it is beside the jumps of the music around it.
        around = heard[(heard >= i - span) & (heard <= i + span)]
        local = float(jump[i] / (np.percentile(jump[around], 95) or top)) if len(around) >= LOCAL_FEW else strength
        took = {name: bool(a[i] >= BAND_JUMP * (b[i] + 1e-9) and a[i] >= BAND_SHARE * loud) for name, (a, b, loud) in parts.items()}
        kind = "full" if took["low"] and took["upper"] else "low" if took["low"] else "top"
        at = i * HOP_S
        if onsets is not None and len(onsets[0]):
            # How much louder says that there is an accent and how hard it is; when it is, the steepest rise
            # of the sound says: the level after a sustained hit is at its highest a few hundredths late.
            near = np.flatnonzero((onsets[0] >= at - ATTACK_BEFORE_S) & (onsets[0] <= at + ATTACK_AFTER_S))
            if len(near):
                at = float(onsets[0][near[int(np.argmax(onsets[1][near]))]])
        item: dict[str, Any] = {"t": round(at, 3), "strength": round(min(strength, 1.5), 2), "kind": kind,
                                "key": strength >= KEY_STRENGTH or (local >= LOCAL_KEY and strength >= LOCAL_FLOOR)}
        if grid:
            quarter = grid["period"] / 4
            k = round((item["t"] - grid["firstBeat"]) / quarter)
            on = grid["firstBeat"] + k * quarter
            if abs(item["t"] - on) <= ON_GRID_S:
                # Which beat it is; its time stays the measured one: a tempo a tenth of a BPM off is
                # a frame off by the end of half a minute.
                item["beat"] = k / 4
        if out and item["t"] - out[-1]["t"] < APART_S:
            if item["strength"] > out[-1]["strength"]:
                out[-1] = item
            continue
        out.append(item)
    return out


def _runs(mask: np.ndarray) -> list[tuple[int, int]]:
    edges = np.flatnonzero(np.diff(np.concatenate([[0], mask.astype(int), [0]])))
    return list(zip(edges[::2].tolist(), edges[1::2].tolist()))


def parts_and_gaps(y: np.ndarray, beat: float = 0.5) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """Loud and quiet stretches of the track, and the silences inside it;
    ``beat`` is the length of a beat."""
    win = round(STEP_S * SR)
    n = len(y) // win
    if not n:
        return [], []
    rms = np.sqrt((y[: n * win].reshape(n, win) ** 2).mean(axis=1))
    loud = float(np.percentile(rms, 90))
    if loud <= 1e-6:
        return [{"from": 0.0, "to": round(n * STEP_S, 2), "level": "quiet", "rise": False}], []
    # A beat's own decay is not a quiet part: sound that comes back within the bridge belongs to one loud part.
    quiet = rms < QUIET_SHARE * loud
    for a, b in _runs(quiet):
        if (b - a) * STEP_S < BRIDGE_S and a > 0 and b < n:
            quiet[a:b] = False
    # A stretch shorter than a second belongs to what surrounds it: a lone hit in a quiet part first.
    for value in (False, True):
        for a, b in _runs(quiet == value):
            if (b - a) * STEP_S < MIN_PART_S and not (a == 0 and b == n):
                quiet[a:b] = not value
    parts: list[dict[str, Any]] = []
    for a, b in sorted(_runs(quiet) + _runs(~quiet)):
        is_quiet = bool(quiet[a])
        rise = False
        if is_quiet and b < n:
            span = rms[max(a, b - round(RISE_SPAN_S / STEP_S)):b]
            if len(span) >= 8 and span.std() > 0:
                third = max(1, len(span) // 3)
                rise = bool(np.corrcoef(np.arange(len(span)), span)[0, 1] > 0.5 and span[-third:].mean() > 1.5 * span[:third].mean())
        parts.append({"from": round(a * STEP_S, 2), "to": round(b * STEP_S, 2), "level": "quiet" if is_quiet else "loud", "rise": rise})
    # Where the music stops while it plays: far under its level for longer than a beat's decay. A quiet part
    # has none of its own, but the silence that ends on an entry is one.
    loud_at = ~quiet
    found = []
    for a, b in _runs(rms < GAP_SHARE * loud):
        if (b - a) * STEP_S < MIN_GAP_S or a == 0 or b >= n:
            continue
        gap = {"from": round(a * STEP_S, 2), "to": round(b * STEP_S, 2)}
        whole = any(p["level"] == "quiet" and gap["from"] <= p["from"] + 0.1 and gap["to"] >= p["to"] - 0.1 for p in parts)
        if (loud_at[a - 1] or loud_at[min(n - 1, b)]) and not whole:
            found.append(gap)
    # Dry drums leave a silence after every beat: that is the rhythm, and only a silence clearly longer than
    # those is a stop.
    lengths = [g["to"] - g["from"] for g in found]
    rhythm = len(found) > 0.5 * float(loud_at.sum()) * STEP_S / beat
    gaps = [g for g, length in zip(found, lengths) if not rhythm or length >= RHYTHM_GAP * float(np.median(lengths))]
    return parts, gaps


def measure(y: np.ndarray) -> dict[str, Any]:
    """The map of the mono signal ``y`` at ``rhythm.SR``."""
    seconds = round(len(y) / SR, 2)
    env = onset_envelope(y)
    onsets, strengths = pick_onsets(env)
    grid = estimate_grid(env, onsets[strengths >= HIT_STRENGTH], len(y) / SR)
    hits = accents(y, grid, (onsets, strengths))
    parts, gaps = parts_and_gaps(y, grid["period"] if grid else 0.5)
    # Where the music comes in: a loud part after a quiet one, and the first key hit of it, which is what is
    # heard as the entry when the part opens softly.
    entries = []
    for before, part in zip(parts, parts[1:]):
        if part["level"] == "loud" and before["level"] == "quiet":
            first = next((h["t"] for h in hits if h["key"] and part["from"] - 0.05 <= h["t"] <= part["from"] + ENTRY_HIT_S), None)
            entries.append({"t": part["from"], "hit": first})
    return {
        "seconds": seconds,
        "grid": None if grid is None else {"bpm": grid["bpm"], "beat": round(grid["period"], 4), "firstBeat": round(grid["firstBeat"], 3) + 0.0, "fit": round(grid["fit"], 2)},
        "accents": hits,
        "parts": parts,
        "entries": entries,
        "gaps": gaps,
    }


def kept(rel: str) -> str:
    """Where the map of a file of the project is kept, by its workspace-relative path. An upload is
    `inputs/<asset id>/original.<ext>`, so its map is named by the asset: by the file's own name
    every upload's map would be `original.json`, the last one's map standing for all of them."""
    path = Path(rel)
    name = path.parts[1] if len(path.parts) == 3 and path.parts[0] == "inputs" and path.stem == "original" else path.stem
    return f"derived/track/{name}.json"


def kept_map(workspace: Path, rel: str, names: bool = False) -> dict[str, Any] | None:
    """The map kept for a file when it is of that file as it is now (and, with ``names``, has what a
    model heard): made on upload or by an earlier call, it is not measured or paid for twice."""
    path, media = workspace / kept(rel), workspace / rel
    try:
        if path.stat().st_mtime < media.stat().st_mtime:
            return None
        found = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None
    if not isinstance(found, dict) or found.get("of") != rel or (names and "heard" not in found):
        return None
    return found


def keep(workspace: Path, rel: str, found: dict[str, Any]) -> str:
    """Write a file's map beside the project's other derived files; returns where."""
    where = kept(rel)
    (workspace / where).parent.mkdir(parents=True, exist_ok=True)
    (workspace / where).write_text(json.dumps({**found, "of": rel}, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    return where


async def map_media(path: Path) -> dict[str, Any]:
    """The map of the sound of a file; ``{"sound": False}`` when it has none."""
    pcm = await _run("ffmpeg", "-v", "error", "-i", str(path), "-vn", "-ac", "1", "-ar", str(SR), "-f", "f32le", "-")
    y = np.frombuffer(pcm, np.float32).astype(np.float64)
    if not len(y) or np.abs(y).max() <= 1e-4:
        return {"sound": False}
    return {"sound": True, **measure(y)}


def with_names(track: dict[str, Any], heard: dict[str, Any]) -> dict[str, Any]:
    """The map with what a listening model named (``Listener.listen``, its
    events already moved to onsets)."""
    if not heard.get("sound"):
        return track
    return {**track, "heard": {"model": heard.get("model"), "summary": heard.get("summary"), "segments": heard.get("segments", []), "events": heard.get("events", [])}}


def describe(track: dict[str, Any], limit: int = 60) -> str:
    """The map as the text an agent reads."""
    if not track.get("sound", True):
        return "no sound in this file"
    lines = []
    grid = track.get("grid")
    if grid:
        steady = "" if grid["fit"] >= 0.6 else f"; only {grid['fit']:.0%} of the hits are on it, so cut to the hits below, not to the grid"
        lines.append(f"{track['seconds']:g} s, {grid['bpm']:g} BPM: a beat is {grid['beat']:.3f} s, the first at {grid['firstBeat'] + 0.0:.2f} s{steady}")
    else:
        lines.append(f"{track['seconds']:g} s, no steady beat: cut to the hits below")
    lines += track_parts.describe(track)
    if not track.get("sections"):
        # The sections say the same and more: loud and quiet parts are for a map without them.
        lines.append("parts (a quiet part is a hold, a rising one a build-up into the next entry):")
        for part in track["parts"]:
            note = ", rising" if part["rise"] else ""
            lines.append(f"  {part['from']:7.2f} - {part['to']:6.2f}s  {part['level']}{note}")
    if track["entries"]:
        lines.append("the music enters on: " + ", ".join(f"{e['t']:.2f}" + (f" (its first key hit {e['hit']:.2f})" if e["hit"] is not None else "") for e in track["entries"]) + " s")
    if track["gaps"]:
        lines.append("silences inside the music: " + ", ".join(f"{g['from']:.2f}-{g['to']:.2f}" for g in track["gaps"]) + " s")
    key = [h for h in track["accents"] if h["key"]]
    rest = [h for h in track["accents"] if not h["key"]]
    lines.append(f"key hits ({len(key)}): where a cut or the landing of a move belongs, never its start")
    lines += [f"  {h['t']:7.2f}s  {h['strength']:.2f}  {h['kind']}" for h in key[:limit]]
    if rest:
        strongest = sorted(sorted(rest, key=lambda h: -h["strength"])[:limit], key=lambda h: h["t"])
        lines.append(f"other accents ({len(rest)}, the strongest first to use): " + ", ".join(f"{h['t']:.2f} {h['kind']} {h['strength']:.2f}" for h in strongest))
    used = sorted({h["kind"] for h in track["accents"]})
    lines += [f"{kind}: {KINDS[kind]}" for kind in used]
    heard = track.get("heard")
    if heard:
        lines.append(f"heard by {heard['model']} (what it is; its own times are within about a second, the ones marked '*' were moved to an onset):")
        if heard.get("summary"):
            lines.append(f"  {heard['summary']}")
        lines += [f"  {s['start']:7.2f} - {s['end']:6.2f}s  {', '.join(s['kinds'])}: {s['note']}" for s in heard["segments"][:limit]]
        lines += [f"  {'*' if e['onHit'] else ' '} {e['time']:7.2f}s  {e['label']}" for e in heard["events"][:limit]]
    return "\n".join(lines)
