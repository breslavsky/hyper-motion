"""Where a track's parts begin, measured: no model listens and nothing is paid.

A listener hears a new part when what plays changes: the drums come in, the
pads open, the voice stops. That is a change of the spectrum that lasts, so
every beat of the track is described by its loudness in bands and by how much
each band strikes, and a border is a beat whose next 4 and 16 beats differ
most from the ones before it. The moments the map is sure of (the music comes
in, a quiet part begins) are borders too. A border stands on the beat of the
grid: a film's beats are counted from it.

Held to the 48 tracks of Motion Fab's music library, whose parts were named by
a listening model asked twice and settled on separated instruments: on the 24
tracks nothing was tuned on, 7 borders of 10 are found within 1.5 s and 2 of 3
found are there; beats thrown at random find 1 or 2 of 10.
What a part is called (drop, break) is not known here: only where it begins,
how loud it is and whether drums play.
"""

from __future__ import annotations

from typing import Any

import numpy as np

from .rhythm import HOP, HOP_S, NFFT, SR

BANDS = 24
LOW_HZ, HIGH_HZ = 30.0, 10000.0
NEAR, FAR = 4, 16  # beats a change is measured over, and the share of the far one
FAR_WEIGHT = 0.5
CLEAR = 1.35  # of the track's usual change
APART = 16  # beats between two borders
EDGE_START, EDGE_END = 4.0, 2.0  # seconds at the ends: a beginning and a fade are no parts
JOIN = 1.2  # a border this near a sure moment is that moment
OWN = 3.0  # a sure moment this far from every border is one of its own
CHUNK = 2000


def band_power(y: np.ndarray) -> np.ndarray:
    """The power of the sound in log-spaced bands, a row a hop."""
    padded = np.pad(y, (0, NFFT))
    frames = np.lib.stride_tricks.sliding_window_view(padded, NFFT)[::HOP]
    window = np.hanning(NFFT)
    edges = np.searchsorted(np.fft.rfftfreq(NFFT, 1 / SR), np.geomspace(LOW_HZ, HIGH_HZ, BANDS + 1))
    out = np.empty((len(frames), BANDS), np.float32)
    for at in range(0, len(frames), CHUNK):
        power = np.abs(np.fft.rfft(frames[at : at + CHUNK] * window, axis=1)) ** 2
        out[at : at + CHUNK] = np.stack([power[:, a : max(a + 1, b)].sum(axis=1) for a, b in zip(edges[:-1], edges[1:])], axis=1)
    return out


def _beats(grid: dict[str, Any], seconds: float) -> np.ndarray:
    beat = grid["beat"]
    return np.arange(grid["firstBeat"] % beat - beat, seconds + beat, beat)


def _described(power: np.ndarray, beats: np.ndarray) -> np.ndarray:
    """A beat a row: its mean level by band, and how much each band strikes in it."""
    db = 10 * np.log10(power + 1e-9)
    db = np.maximum(db, db.max() - 70)
    flux = np.maximum(0, np.diff(db, axis=0, prepend=db[:1]))
    at = np.clip((beats / HOP_S).astype(int), 0, len(power) - 1)
    return np.array([np.concatenate([db[a : max(b, a + 1)].mean(axis=0), 2 * flux[a : max(b, a + 1)].mean(axis=0)]) for a, b in zip(at[:-1], at[1:])])


def _change(rows: np.ndarray, reach: int) -> np.ndarray:
    n = len(rows)
    level = (rows - rows.mean(axis=0)) / (rows.std(axis=0) + 3)
    total = np.cumsum(np.vstack([np.zeros(level.shape[1]), level]), axis=0)
    out = np.zeros(n + 1)
    for k in range(2, n - 1):
        before, after = min(reach, k), min(reach, n - k)
        out[k] = np.linalg.norm((total[k] - total[k - before]) / before - (total[k + after] - total[k]) / after) * np.sqrt(min(before, after) / reach)
    return out


def on_the_low_hits(track: dict[str, Any]) -> dict[str, Any] | None:
    """The grid with its first beat where the low hits are. Measured on the mix a beat is where the most
    onset energy is, which in a track of busy highs is the off beat; kicks say which half is the beat.
    It moves only when the kicks stand on the other half clearly: of 47 tracks it put two right and
    moved none that was right."""
    grid = track.get("grid")
    hits = [hit for hit in track.get("accents", []) if hit["kind"] in ("full", "low") and hit["strength"] >= 0.3]
    if not grid or len(hits) < 8:
        return grid
    beat, first = grid["beat"], grid["firstBeat"]

    def held(phase: float) -> float:
        return 0.5 + sum(hit["strength"] for hit in hits if abs((hit["t"] - phase + beat / 2) % beat - beat / 2) <= 0.05)

    if held(first + beat / 2) < 1.5 * held(first):
        return grid
    moved = (first + beat / 2) % beat
    return {**grid, "firstBeat": round(moved - beat if moved > beat - 0.03 else moved, 3)}


def stops(track: dict[str, Any]) -> list[dict[str, Any]]:
    """The stops of the music a viewer would hear as one. A pumping or dry track leaves a silence under
    every few beats, and a film that went black on each would flicker: with more than one in ten seconds
    only a silence of about a beat or longer is a stop, or one the music comes in out of."""
    gaps, beat = track.get("gaps", []), (track.get("grid") or {}).get("beat", 0.5)
    if len(gaps) <= track["seconds"] / 10:
        return gaps
    entries = [entry["t"] for entry in track.get("entries", [])]
    return [gap for gap in gaps if gap["to"] - gap["from"] >= 0.9 * beat or any(abs(gap["to"] - t) <= 0.1 for t in entries)]


def measured(y: np.ndarray, track: dict[str, Any]) -> list[dict[str, Any]]:
    """The parts of the track: each with its start and end, its loudness from 1 to 5 and whether drums play."""
    grid, seconds = track.get("grid"), track["seconds"]
    if not grid or seconds < EDGE_START + EDGE_END + grid["beat"] * 8:
        return []
    beats, power = _beats(grid, seconds), band_power(y)
    rows = _described(power, beats)
    n = len(rows)
    change = _change(rows, NEAR) + FAR_WEIGHT * _change(rows, FAR)
    usual = float(np.median(change[change > 0])) if (change > 0).any() else 0.0
    found: list[int] = []
    for k in np.argsort(-change):
        if change[k] < CLEAR * usual or not usual:
            break
        if 4 <= k <= n - 4 and all(abs(k - other) >= APART for other in found):
            found.append(int(k))
    times = [float(beats[k]) for k in found if EDGE_START <= beats[k] <= seconds - EDGE_END]
    # The moments the map itself is sure of.
    sure = [entry["hit"] if entry.get("hit") is not None else entry["t"] for entry in track.get("entries", [])]
    sure += [part["from"] for part in track.get("parts", [])[1:] if part["level"] == "quiet"]
    for at in sure:
        if not 2 < at < seconds - EDGE_END:
            continue
        times = [at if abs(at - t) < JOIN else t for t in times]
        if all(abs(at - t) >= OWN for t in times):
            times.append(at)
    beat = grid["beat"]
    times = sorted({round(grid["firstBeat"] + round((t - grid["firstBeat"]) / beat) * beat, 3) for t in times})
    edges = [0.0, *times, float(seconds)]
    # Loudness of a part against the loudest, and drums by how much its bands strike together.
    level = [float(np.sqrt(np.mean(y[int(a * SR) : max(int(a * SR) + 1, int(b * SR))] ** 2))) for a, b in zip(edges, edges[1:])]
    strike = [float(np.mean([row[BANDS:].mean() for row, at in zip(rows, beats) if a - 0.05 <= at < b - 0.05] or [0])) for a, b in zip(edges, edges[1:])]
    loud, hard = max(level) or 1.0, max(strike) or 1.0
    return [{"from": round(a, 2), "to": round(b, 2), "kind": "part", "energy": 1 + min(4, int(round(4 * level[i] / loud))),
             "drums": strike[i] >= 0.6 * hard, "bass": False, "change": "", "sure": False, "border": i > 0, "by": "measured"}
            for i, (a, b) in enumerate(zip(edges, edges[1:]))]
