"""Beat check: do the cuts and moves of a video land on the beats and sound
hits of its own soundtrack?

A runtime can also supply the visible bounds of a named actor on each
native frame around an authored cue. Its landing is measured separately
from the overall picture.

The whole-picture overview works on any video with sound (a runtime's ``draft_render``):

- sound: onsets from the spectral flux of the mix in log-spaced bands (so a
  kick weighs as much as a hi-hat), the strong ones as "hits", and a steady
  beat grid (tempo by autocorrelation of the onset envelope, phase and period
  fitted to the hits);
- picture: how much each frame differs from the one before. A stretch of
  frames that change clearly more than the local baseline is an event: a cut
  (one frame), a pop (up to 0.1 s) or a move, with the frame where it starts,
  the fastest frame and the frame where it lands. Music usually lines up with
  the start or the landing (a whoosh into a move, an impact on its landing),
  a whip with the fastest frame.

A moment is on a beat (half beat, sound hit) when it is within 1.5 frames of
it; an event is in sync when its start or landing is on a beat or a hit
(half beats and the fastest frame are reported, not counted: on a fast grid
they match by chance). Numbers, not taste:
the agent decides which off-beat events are deliberate.
"""

from __future__ import annotations

import asyncio
import json
import math
from pathlib import Path
from typing import Any

import numpy as np
from scipy.ndimage import maximum_filter1d, percentile_filter, uniform_filter1d

SR = 22050
NFFT = 1024
HOP = 256  # 11.6 ms
HOP_S = HOP / SR
BANDS = np.geomspace(40.0, 10000.0, 37)
# Flux peaks a little before the attack (the window sees it coming).
ONSET_LAG = 0.010
FRAME_WIDTH = 96

MIN_BPM, MAX_BPM = 60.0, 200.0
HIT_STRENGTH = 0.5  # onsets at least this strong (1 = a loud onset of the track) are hits
STANDOUT_DB = 4.0  # a hit this much louder than the hits around it is an accent of the sound
# Picture: mean absolute pixel change (0..1) above the local baseline.
EVENT_PEAK = 0.006
EVENT_EDGE = 0.05  # an event spans the frames above this share of its peak
EDGE_FLOOR = 0.0015
CUT_CHANGE = 0.10
POP_SECONDS = 0.1


# --------------------------------------------------------------------- sound


def onset_envelope(y: np.ndarray) -> np.ndarray:
    """Spectral flux in log-spaced bands (dB); value ``i`` is at ``i * HOP_S``."""
    if len(y) < NFFT:
        y = np.pad(y, (0, NFFT - len(y)))
    y = np.pad(y, NFFT // 2)
    frames = np.lib.stride_tricks.sliding_window_view(y, NFFT)[::HOP] * np.hanning(NFFT)
    power = np.abs(np.fft.rfft(frames, axis=1)) ** 2
    freqs = np.fft.rfftfreq(NFFT, 1 / SR)
    edges = np.searchsorted(freqs, BANDS)
    bands = np.stack([power[:, a:max(b, a + 1)].sum(axis=1) for a, b in zip(edges[:-1], edges[1:])], axis=1)
    db = 10 * np.log10(bands + 1e-12)
    db = np.maximum(db, db.max() - 80)
    flux = np.maximum(0.0, np.diff(db, axis=0)).mean(axis=1)
    return np.concatenate([[0.0], flux])


def pick_onsets(env: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Onset times and strengths (1.0 = a loud onset of the track: the 90th
    percentile; impacts and drops go above it)."""
    if not len(env) or env.max() <= 1e-9:
        return np.zeros(0), np.zeros(0)
    w = max(1, round(0.05 / HOP_S))
    local_max = maximum_filter1d(env, 2 * w + 1)
    baseline = uniform_filter1d(env, max(3, round(0.5 / HOP_S)))
    idx = np.flatnonzero((env == local_max) & (env > baseline * 1.5) & (env > 0))
    if not len(idx):
        return np.zeros(0), np.zeros(0)
    heights = env[idx]
    strength = heights / (np.percentile(heights, 90) or heights.max())
    keep = strength >= 0.1
    return idx[keep] * HOP_S + ONSET_LAG, strength[keep]


# A grid most of the hits are on is the track's; under this another tempo is looked for, and taken when
# it holds this much more of the hits. Of the tempos the sound repeats at, the strongest few are tried.
STEADY_FIT = 0.6
CLEARLY_BETTER = 0.25
OTHER_FIT = 0.75
OTHER_TEMPOS = 6
REFINE_ROUNDS = 12
SWEEP = 0.012


def estimate_grid(env: np.ndarray, hits: np.ndarray, duration: float) -> dict[str, Any] | None:
    """A beat grid (bpm, period, first beat, beats) and how steady it is:
    ``fit`` is the share of hits on beats or half beats."""
    n = len(env)
    if len(hits) < 4 or n < round(4 / HOP_S):
        return None
    e = env - env.mean()
    spec = np.fft.rfft(e, 2 * n)
    ac = np.fft.irfft(spec * np.conj(spec))[:n]
    lags = np.arange(max(1, int(60 / MAX_BPM / HOP_S)), min(n - 1, int(60 / MIN_BPM / HOP_S) + 1))
    if not len(lags) or ac[0] <= 0:
        return None
    bpms = 60 / (lags * HOP_S)
    # Prefer tempos near 120 BPM between octave-related candidates.
    weighed = ac[lags] * np.exp(-0.5 * np.log2(bpms / 120.0) ** 2)
    first = _grid_at(env, hits, duration, ac, lags, int(np.argmax(weighed)))
    if first["fit"] >= STEADY_FIT:
        return first
    # Few of the hits are on that grid. The preference for 120 is a guess between a tempo and its double;
    # on a track at 150 it takes 100, three of its beats for two, and a film laid on it has its sections'
    # borders in the middle of scenes (HISTORY 398). The other tempos the sound repeats at are tried, and
    # one that most hits are on is the track's.
    peaks = [k for k in range(1, len(lags) - 1) if ac[lags[k]] > 0 and ac[lags[k]] >= ac[lags[k] - 1] and ac[lags[k]] >= ac[lags[k] + 1]]
    others = [_swept(env, hits, duration, _grid_at(env, hits, duration, ac, lags, k)) for k in sorted(peaks, key=lambda k: -ac[lags[k]])[:OTHER_TEMPOS]]
    # A faster grid holds more hits by itself, so another tempo is taken only when nearly all are on it.
    others = [grid for grid in others if grid["fit"] >= max(OTHER_FIT, first["fit"] + CLEARLY_BETTER)]
    if not others:
        return first
    # A tempo and its half hold the same hits (the half's half beats are the tempo's beats): of grids
    # that fit alike, the one nearer 120.
    most = max(grid["fit"] for grid in others)
    return min((grid for grid in others if grid["fit"] >= most - 0.05), key=lambda grid: abs(np.log2(grid["bpm"] / 120.0)))


def _swept(env: np.ndarray, hits: np.ndarray, duration: float, grid: dict[str, Any]) -> dict[str, Any]:
    """The grid with its period looked for again around what the autocorrelation gave: a lag is known to
    a frame, and a period a thousandth off is a quarter of a second off after two minutes, where the
    hits it has lost cannot pull it back by least squares. Every period within SWEEP of it is tried with
    every phase, and the one that holds the most hits on its beats and half beats is taken."""
    best = (grid["fit"], grid["period"], grid["firstBeat"] % grid["period"])
    for period in grid["period"] * (1 + np.linspace(-SWEEP, SWEEP, 121)):
        half = period / 2
        phases = np.arange(0, half, 0.004)
        off = (hits[None, :] - phases[:, None]) % half
        share = (np.minimum(off, half - off) <= 0.03).mean(axis=1)
        k = int(np.argmax(share))
        if share[k] > best[0] + 1e-9:
            best = (float(share[k]), float(period), float(phases[k]))
    fit, period, phase = best
    if period == grid["period"]:
        return grid
    # Which of the two half-beat phases the beats are on: the one that collects the most onset energy.
    def energy(p: float) -> float:
        pos = np.round((p - ONSET_LAG + np.arange(0, duration - p, period)) / HOP_S).astype(int)
        return float(env[pos[(pos >= 0) & (pos < len(env))]].sum())

    phase = (phase if energy(phase) >= energy(phase + period / 2) else phase + period / 2) % period
    if phase > period - 0.03:
        phase -= period
    beats = phase + np.arange(0, int((duration - phase) / period) + 1) * period
    beats = beats[(beats >= -0.03) & (beats <= duration + 1e-6)]
    return {"bpm": round(60 / period, 1), "period": period, "firstBeat": float(beats[0]), "beats": beats, "fit": fit}


def _grid_at(env: np.ndarray, hits: np.ndarray, duration: float, ac: np.ndarray, lags: np.ndarray, k: int) -> dict[str, Any]:
    """The grid at one lag of the autocorrelation: its period refined, its phase, and its fit."""
    n = len(env)
    lag = float(lags[k])
    if 0 < k < len(lags) - 1:
        a, b, c = ac[lags[k] - 1], ac[lags[k]], ac[lags[k] + 1]
        if a - 2 * b + c:
            lag += 0.5 * (a - c) / (a - 2 * b + c)
    period = lag * HOP_S
    # Phase: the offset whose grid collects the most onset energy.
    best, phase = -1.0, 0.0
    for p in np.arange(0, period, HOP_S):
        pos = np.round((p + np.arange(0, duration - p, period)) / HOP_S).astype(int)
        s = env[pos[pos < n]].sum()
        if s > best:
            best, phase = s, float(p) + ONSET_LAG
    # Refine period and phase on the hits near the grid (least squares). A period a thousandth off
    # is a quarter of a second off after two minutes, and the hits it loses there cannot correct it:
    # every round holds more of them, so it is done until the period stands still.
    for _ in range(REFINE_ROUNDS):
        idx = np.round((hits - phase) / period)
        near = np.abs(hits - (phase + idx * period)) <= 0.04
        if near.sum() < 4 or len(set(idx[near])) < 2:
            break
        before = period
        period, phase = (float(v) for v in np.polyfit(idx[near], hits[near], 1))
        if abs(period - before) < 1e-6:
            break
    phase %= period
    if phase > period - 0.03:  # beat 1 at the very start
        phase -= period
    beats = phase + np.arange(0, int((duration - phase) / period) + 1) * period
    halves = phase + period / 2 * np.arange(-1, int((duration - phase) / (period / 2)) + 2)
    fit = float((np.min(np.abs(hits[:, None] - halves[None, :]), axis=1) <= 0.03).mean())
    beats = beats[(beats >= -0.03) & (beats <= duration + 1e-6)]
    return {"bpm": round(60 / period, 1), "period": period, "firstBeat": float(beats[0]), "beats": beats, "fit": fit}


def onset_levels(y: np.ndarray, onsets: np.ndarray) -> np.ndarray:
    """Loudness right after each onset: the highest RMS (dBFS) of 10 ms
    windows in the next 60 ms."""
    win = SR // 100
    chunks = y[: len(y) // win * win].reshape(-1, win)
    rms_db = 20 * np.log10(np.sqrt((chunks ** 2).mean(axis=1)) + 1e-9)
    out = np.full(len(onsets), -180.0)
    for i, t in enumerate(onsets):
        a = max(0, int((t - ONSET_LAG) * 100))
        if a < len(rms_db):
            out[i] = rms_db[a:a + 6].max()
    return out


def standout_hits(onsets: np.ndarray, strengths: np.ndarray, levels: np.ndarray) -> np.ndarray:
    """Hits clearly louder than the hits around them, or alone (impacts,
    drops, single sound effects), as a mask."""
    hit = strengths >= HIT_STRENGTH
    out = np.zeros(len(onsets), bool)
    for i in np.flatnonzero(hit):
        around = hit & (np.abs(onsets - onsets[i]) <= 2.0)
        around[i] = False
        out[i] = not around.any() or levels[i] >= np.median(levels[around]) + STANDOUT_DB
    return out


# ------------------------------------------------------------------- picture


def frame_changes(frames: np.ndarray) -> np.ndarray:
    """Mean absolute change of each frame from the previous one (0..1);
    value ``i`` belongs to frame ``i`` (the first frame is 0)."""
    if len(frames) < 2:
        return np.zeros(len(frames))
    d = np.abs(np.diff(frames.astype(np.int16), axis=0)).mean(axis=(1, 2)) / 255.0
    return np.concatenate([[0.0], d])


def visual_events(change: np.ndarray, fps: float) -> list[dict[str, Any]]:
    """Cuts, pops and moves: first frame, landing frame and fastest frame."""
    n = len(change)
    if n < 3:
        return []
    # Footage and ambient motion change every frame; events stand out from that.
    baseline = percentile_filter(change, 20, size=max(3, round(2 * fps) | 1), mode="nearest")
    excess = np.maximum(0.0, change - baseline)
    peaks = np.flatnonzero((excess == maximum_filter1d(excess, 5)) & (excess >= EVENT_PEAK))
    events: list[dict[str, Any]] = []
    for i in sorted(peaks, key=lambda i: -excess[i]):
        if i == 0 or any(e["first"] <= i <= e["last"] for e in events):
            continue
        neighbours = max(change[i - 1], change[i + 1] if i + 1 < n else 0.0, 0.01)
        if change[i] >= CUT_CHANGE and change[i] >= 3 * neighbours:
            first = last = i
        else:
            edge = max(EVENT_EDGE * excess[i], EDGE_FLOOR)
            first = last = i
            while first > 1 and excess[first - 1] > edge:
                first -= 1
            while last + 1 < n and excess[last + 1] > edge:
                last += 1
        for e in events:  # a neighbouring event ends where this one begins
            if e["first"] <= last and first <= e["last"]:
                first, last = (e["last"] + 1, last) if e["first"] < i else (first, e["first"] - 1)
        kind = "cut" if first == last == i and change[i] >= CUT_CHANGE else ("pop" if (last - first + 1) / fps <= POP_SECONDS else "move")
        events.append({"first": first, "last": last, "peak": int(i), "kind": kind, "change": float(change[i])})
    events.sort(key=lambda e: e["first"])
    return [
        {"start": e["first"] / fps, "end": e["last"] / fps, "peak": e["peak"] / fps, "kind": e["kind"], "change": round(e["change"], 4)}
        for e in events
    ]


# ------------------------------------------------------------------ analysis


def _place(t: float, grid: dict[str, Any] | None, steady: bool, hits: np.ndarray, tol: float) -> dict[str, Any]:
    """Where a moment sits: on a beat, half beat or hit, or how far off."""
    out: dict[str, Any] = {"at": round(t, 3), "on": None}
    if grid is not None:
        beats = grid["beats"]
        j = int(np.argmin(np.abs(beats - t)))
        out.update(beat=j + 1, beatAt=round(max(0.0, float(beats[j])), 3), offsetMs=round((t - beats[j]) * 1000))
        half = grid["firstBeat"] + grid["period"] * np.round((t - grid["firstBeat"]) / (grid["period"] / 2)) / 2
        if steady and abs(t - beats[j]) <= tol:
            out["on"] = "beat"
        elif steady and abs(t - half) <= tol:
            out["on"] = "half beat"
    if len(hits):
        k = int(np.argmin(np.abs(hits - t)))
        if abs(hits[k] - t) <= tol:
            out["hitMs"] = round((t - hits[k]) * 1000)
            out["on"] = out["on"] or "hit"
    return out


def analyze(audio: np.ndarray | None, frames: np.ndarray, fps: float, duration: float) -> dict[str, Any]:
    """The beat check of decoded media: mono float audio at ``SR`` (or None)
    and grey frames (n, h, w) at ``fps``."""
    tol = 1.5 / fps
    events = visual_events(frame_changes(frames), fps)
    grid = None
    onsets = strengths = levels = np.zeros(0)
    if audio is not None and len(audio) and np.abs(audio).max() > 1e-4:
        env = onset_envelope(audio)
        onsets, strengths = pick_onsets(env)
        levels = onset_levels(audio, onsets)
        grid = estimate_grid(env, onsets[strengths >= HIT_STRENGTH], duration)
    steady = grid is not None and grid["fit"] >= 0.6
    is_hit = strengths >= HIT_STRENGTH
    hits = onsets[is_hit]
    for ev in events:
        ev["startAt"] = _place(ev.pop("start"), grid, steady, hits, tol)
        end = ev.pop("end")
        if ev["kind"] != "cut":
            ev["landing"] = _place(end, grid, steady, hits, tol)
            ev["fastest"] = _place(ev["peak"], grid, steady, hits, tol)
        del ev["peak"]
        ev["synced"] = any((ev.get(k) or {}).get("on") in ("beat", "hit") or "hitMs" in (ev.get(k) or {}) for k in ("startAt", "landing"))
    # Accents of the sound with nothing starting or landing on screen.
    moments = np.array([m["at"] for e in events for m in (e["startAt"], e.get("landing"), e.get("fastest")) if m])
    standout = standout_hits(onsets, strengths, levels)
    lonely = []
    for t, level in zip(onsets[standout], levels[standout]):
        if not len(moments) or np.min(np.abs(moments - t)) > tol:
            item = {"at": round(float(t), 3), "levelDb": round(float(level), 1)}
            if grid is not None:
                item["beat"] = int(np.argmin(np.abs(grid["beats"] - t))) + 1
            lonely.append(item)
    music = None
    if grid is not None:
        # A beat just before frame zero still sets the phase of every later beat.
        # Keep the fitted origin and period for calculations alongside the displayed first beat.
        music = {"bpm": grid["bpm"], "beatSeconds": grid["period"], "gridOriginSeconds": grid["firstBeat"],
                 "firstBeat": round(max(0.0, grid["firstBeat"]), 3),
                 "beats": len(grid["beats"]), "gridFit": round(grid["fit"], 2), "steady": steady}
    return {
        "durationSeconds": round(duration, 3),
        "fps": fps,
        "toleranceMs": round(tol * 1000),
        "sound": len(onsets) > 0,
        "music": music,
        "hits": [{"at": round(float(t), 3), "strength": round(float(s), 2), "levelDb": round(float(v), 1)}
                 for t, s, v in zip(hits, strengths[is_hit], levels[is_hit])],
        "events": events,
        "accentsWithoutPicture": lonely,
    }


def landing_geometry(track: dict) -> dict:
    """First native frame of a sustained final pose, after observable travel."""
    out = {k: v for k, v in track.items() if k != "samples"}
    boxes = track.get("samples", [])
    if "error" in out:
        return out
    if len(boxes) != track["last"] - track["first"] + 1 or not boxes or not boxes[-1]:
        return {**out, "error": "The actor was hidden, occluded or absent at the end of the window."}
    # Ignore differences below a thousandth of one CSS pixel, not a whole
    # frame or pixel of slow easing. Compare to the final pose, not drift
    # between adjacent frames. Unknown visibility cannot establish rest.
    def same_pose(a, b):
        return bool(a and b) and max(abs(x - y) for x, y in zip(a, b)) <= 0.001

    last = len(boxes) - 1
    first = last
    while first and same_pose(boxes[first - 1], boxes[last]):
        first -= 1
    if last - first < 2:
        return {**out, "error": "No sustained resting pose before the window ends."}
    if first == 0 or not boxes[first - 1]:
        return {**out, "error": "No visible travel into the final pose; inspect the actor or choose its moving part."}
    for i in range(1, first - 2):
        if boxes[i - 1] and not same_pose(boxes[i - 1], boxes[i]) and all(same_pose(boxes[i], boxes[j]) for j in (i+1, i+2)):
            return {**out, "error": "The actor reached multiple resting poses in this window; inspect the intended landing."}
    # A long subpixel easing tail can finish several frames after the object
    # already occupies its final pixels. Require all four bounding-box edges
    # to stay within one native pixel through the rest of the window.
    def edges(box):
        x, y, w, h = box
        return (x, y, x + w, y + h)

    final_edges = edges(boxes[last])
    near = first
    while near and boxes[near - 1] and max(abs(x - y) for x, y in zip(edges(boxes[near - 1]), final_edges)) <= 1:
        near -= 1
    frame = track["first"] + first
    within_frame = track["first"] + near
    steps = []
    for i in range(max(0, first - 3), first + 1):
        if not boxes[i]:
            continue
        x, y, w, h = boxes[i]
        step = {"frame": track["first"] + i, "x": round(x, 3), "y": round(y, 3),
                "width": round(w, 3), "height": round(h, 3)}
        if i and boxes[i-1]:
            step["dx"], step["dy"], step["dw"], step["dh"] = [round(a - b, 3) for a, b in zip(boxes[i], boxes[i-1])]
        steps.append(step)
    return {**out, "landingFrame": frame, "landingAt": frame / track["fps"], "steps": steps,
            "withinPixelFrame": within_frame, "withinPixelAt": within_frame / track["fps"]}


def object_landings(report: dict, tracks: list[dict]) -> list[dict]:
    """Compare the same named, visible actor with its intended musical target."""
    results = []
    for track in tracks:
        result = landing_geometry(track) if "samples" in track else dict(track)
        result["status"] = "unknown"
        results.append(result)
        if "landingAt" not in result or result.get("error"):
            continue
        period = (report.get("music") or {}).get("beatSeconds")
        tol = 1.5 / result["fps"]
        cue = result["cue"]
        if cue in ("beat", "half-beat"):
            if not period or not report["music"].get("steady"):
                result["error"] = "The mix has no steady measured beat grid."
                continue
            music = report["music"]
            start = music.get("gridOriginSeconds", music["firstBeat"]) + (period / 2 if cue == "half-beat" else 0)
            pos = (result["expectedAt"] - start) / period
            if math.isclose(pos % 1, 0.5, abs_tol=1e-6):
                result["error"] = "Two musical targets are equidistant from the planned endpoint."
                continue
            sound = start + round(pos) * period
            if sound < 0 or sound >= report["durationSeconds"]:
                result["error"] = "The intended beat is outside the measured mix."
                continue
        else:
            # The mix can confirm a transient at the authored cue time. It
            # cannot distinguish the instruments contributing to that hit.
            hits = [h["at"] for h in report["hits"] if abs(h["at"] - result["cueAt"]) <= tol + 1e-8]
            if len(hits) != 1:
                result["error"] = "No single measured mix hit near this named cue."
                continue
            sound = hits[0]
        delta = result["landingAt"] - sound
        result.update(targetAt=round(sound, 5), offsetMs=round(delta * 1000), toleranceMs=round(tol * 1000),
                      status="on" if abs(delta) <= tol + 1e-8 else "early" if delta < 0 else "late")
        if "withinPixelAt" in result:
            pixel_delta = result["withinPixelAt"] - sound
            result["withinPixelOffsetMs"] = round(pixel_delta * 1000)
            if result["status"] == "late" and pixel_delta <= tol + 1e-8:
                result["status"] = "within-pixel"
    return results


def _moment(m: dict[str, Any]) -> str:
    if m["on"] == "beat":
        text = f"beat {m['beat']} ({m['beatAt']:.3f}s)"
    elif m["on"] == "half beat":
        text = "half beat"
    elif m["on"] == "hit":
        text = f"sound hit ({m['hitMs']:+d} ms)"
    elif "beat" in m:
        return f"{m['offsetMs']:+d} ms from beat {m['beat']} ({m['beatAt']:.3f}s)"
    else:
        return "no hit"
    if m["on"] != "hit" and "hitMs" in m:
        text += " + hit"
    return text


def describe(result: dict[str, Any], limit: int = 40) -> str:
    """The report an agent reads."""
    lines = []
    music = result["music"]
    if not result["sound"]:
        lines.append("sound: none (no soundtrack, or it is silent), so there is no beat to check against")
    elif music is None:
        lines.append(f"sound: {len(result['hits'])} hits, no beat grid found; events are compared with the hits only")
    else:
        lines.append(f"music: {music['bpm']:g} BPM (a beat every {music['beatSeconds']:.3f} s, beat 1 at {music['firstBeat']:.3f} s); "
                     f"{music['gridFit'] * 100:.0f}% of the hits sit on beats or half beats")
        if not music["steady"]:
            lines.append("  no steady beat (free rhythm, speech or a tempo change): events are compared with the hits only")
    for t in result.get("objectLandings", []):
        label = f"{t['shot']}/{t['el']} → {t['cue']}"
        detail = f"{t['status']} — {t.get('error', 'missing geometry').rstrip('.')}" if t["status"] == "unknown" else (
            f"{t['status']}, target {t['targetAt']:.3f}s ({t['offsetMs']:+d} ms)")
        if "landingFrame" in t:
            detail += f", rests on frame {t['landingFrame']} at {t['landingAt']:.3f}s"
        if t["status"] == "within-pixel":
            detail += (f"; all edges stay within 1 px of rest from frame {t['withinPixelFrame']} "
                       f"at {t['withinPixelAt']:.3f}s ({t['withinPixelOffsetMs']:+d} ms from target)")
        steps = [s for s in t.get("steps", []) if "dx" in s][-2:]
        if steps:
            steps_text = []
            for s in steps:
                travel = math.hypot(s["dx"] + s["dw"] / 2, s["dy"] + s["dh"] / 2)
                steps_text.append(f"f{s['frame']} centre {travel:.1f}, width {s['dw']:+.1f}, height {s['dh']:+.1f}")
            detail += "; last screen-space steps in px: " + " → ".join(steps_text)
        lines.append(f"object {label}: {detail}")
    events = result["events"]
    synced = sum(1 for e in events if e["synced"])
    kinds = {k: sum(1 for e in events if e["kind"] == k) for k in ("cut", "pop", "move")}
    lines.append(f"whole picture: {len(events)} events ({kinds['cut']} cuts, {kinds['pop']} pops, {kinds['move']} moves), "
                 f"{synced} in sync; 'on' = within {result['toleranceMs']} ms (1.5 frames at {result['fps']:g} fps)")
    if events:
        lines.append("whole-picture events (unattributed; use named object measurements for retiming):")
        for e in events[:limit]:
            mark = " " if e["synced"] else "!"
            line = f" {mark}{e['startAt']['at']:7.3f}s"
            line += f" -> {e['landing']['at']:7.3f}s" if "landing" in e else " " * 12
            line += f"  {e['kind']:4s} {e['change'] * 100:4.1f}%  start: {_moment(e['startAt'])}"
            if "landing" in e:
                line += f"; lands: {_moment(e['landing'])}"
                if e["fastest"]["on"] in ("beat", "hit") and not e["synced"]:
                    line += f"; fastest at {e['fastest']['at']:.3f}s: {_moment(e['fastest'])}"
            lines.append(line)
        if len(events) > limit:
            lines.append(f"  ... {len(events) - limit} more (--json lists all)")
        lines.append("  ('!' = neither the start nor the landing is on a beat or a sound hit)")
    lonely = result["accentsWithoutPicture"]
    if lonely:
        lines.append(f"sound accents (hits {STANDOUT_DB:g} dB louder than those around them, or alone) "
                     f"with nothing starting or landing within {result['toleranceMs']} ms:")
        for h in lonely[:limit]:
            beat = f", beat {h['beat']}" if "beat" in h else ""
            lines.append(f"  {h['at']:7.3f}s ({h['levelDb']:g} dBFS{beat})")
    return "\n".join(lines)


# ------------------------------------------------------------------ decoding


async def _run(*argv: str) -> bytes:
    proc = await asyncio.create_subprocess_exec(*argv, stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.PIPE)
    out, err = await proc.communicate()
    if proc.returncode != 0:
        raise RuntimeError(f"{argv[0]} failed: {err.decode(errors='replace')[-300:]}")
    return out


async def check_video(path: Path) -> dict[str, Any]:
    """Decode a rendered video (picture and sound) and run the beat check."""
    info = json.loads(await _run(
        "ffprobe", "-v", "error", "-show_entries", "stream=codec_type,width,height,avg_frame_rate:format=duration", "-of", "json", str(path),
    ))
    streams = info.get("streams", [])
    video = next((s for s in streams if s.get("codec_type") == "video"), None)
    if video is None:
        raise RuntimeError("the draft render has no picture")
    num, _, den = video.get("avg_frame_rate", "30/1").partition("/")
    fps = float(num) / float(den or 1) if float(num or 0) else 30.0
    w = FRAME_WIDTH
    h = max(2, round(w * int(video["height"]) / int(video["width"]) / 2) * 2)
    raw = await _run("ffmpeg", "-v", "error", "-i", str(path), "-an", "-vf", f"scale={w}:{h}:flags=area,format=gray", "-f", "rawvideo", "-")
    frames = np.frombuffer(raw, np.uint8)[: len(raw) // (w * h) * w * h].reshape(-1, h, w)
    audio = None
    if any(s.get("codec_type") == "audio" for s in streams):
        pcm = await _run("ffmpeg", "-v", "error", "-i", str(path), "-vn", "-ac", "1", "-ar", str(SR), "-f", "f32le", "-")
        audio = np.frombuffer(pcm, np.float32).astype(np.float64)
    duration = float(info.get("format", {}).get("duration") or 0) or len(frames) / fps
    return await asyncio.to_thread(analyze, audio, frames, fps, duration)
