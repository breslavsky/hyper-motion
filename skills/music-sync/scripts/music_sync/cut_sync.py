"""Cut sync: is a film cut on its sound, and can the sound's tempo be trusted?

A film that is cut to music changes its picture where the music hits. That
can be counted: of all the cuts, the share that fall on an onset of the
sound. A film whose share is high was cut on the sound, and a film made after
it has to be cut on its own track the same way; a film whose share is low
follows its picture or its words, and a beat grid says little about it. The
share is only evidence beside what cuts thrown at random would get: under a
dense sound most random cuts land on something, and then the share on the
key hits is the one to read.

The cuts also check the tempo. A tempo found from the sound alone can be an
"octave" off: twice or half the real one, or three quarters or four thirds of
it (99.4 BPM heard as 130.7). The spans between the cuts of a film cut on
its music are whole and half beats of the real tempo, so a grid that does not
put most of them there, while one of those four relatives does, is that
relative.

Ported from the ``cutsync`` command of the audio analyser of Higgsfield's
Katana workflow (SOURCE.json): the tolerance of two frames, the share beside
its chance, the lead of the cuts, the verdict's thresholds and the factors
and nearness of the tempo check are theirs. The onsets, the key hits and the
grid are this skill's own (``rhythm``, ``track_map``); the decision to
replace a grid, the tempo refined on the spans, the shape of the result and
the words are ours. Katana only prints the tempo table for a person to read.
"""

from __future__ import annotations

import asyncio
import json
import math
from pathlib import Path
from typing import Any

import numpy as np

from .rhythm import SR, _run, onset_envelope, pick_onsets
from .track_map import measure

# A cut is on an onset when it is within this many frames of it (Katana's; the beat check's 1.5 is for moves).
TOLERANCE_FRAMES = 2.0
# From this share of cuts on onsets a film is cut on its sound; under the second it follows picture or words.
LOCKED, LOOSE = 0.7, 0.45
# Random cuts would score this much under a sound so dense, and a share less than this above them proves little.
DENSE, ABOVE_CHANCE = 0.6, 0.15
# The tempos a detected one is mistaken for, as multiples of it.
FACTORS = (2.0, 0.5, 0.75, 4 / 3)
# A span between cuts is on a whole or half beat when it is within this share of a beat of one.
NEAR_BEAT = 0.08
# Spans shorter than this are a flash or a double cut, not rhythm.
MIN_SPAN_S = 0.05
# "Most" spans on beats: the share from which a tempo fits the cuts.
FITS = 0.5
# Another tempo replaces the grid's only when this share of the spans are its beats, and this much more than
# the grid's. Of four tempos tried on cuts thrown at random one reaches a half every other time; at these two
# numbers it happened 6 times in 400.
CLEAR, BETTER = 0.7, 0.15
# Fewer spans than this say nothing about a tempo (ours: Katana prints its table from three cuts).
MIN_SPANS = 12
# A tempo is refined on the spans by at most this share of itself: further is another tempo, not a better reading.
REFINE = 0.02

VERDICTS = {
    "on the sound": "the film is cut on its sound",
    "partly": "the film is partly cut on its sound",
    "off the sound": "the cuts follow the picture or the words, not the sound",
    "no cuts": "one take, nothing to sync: time what happens in the picture to the hits instead",
    "no sound": "no onsets to hold the cuts against",
}


def _nearest(times: np.ndarray, t: float) -> float | None:
    if not len(times):
        return None
    k = int(np.searchsorted(times, t))
    return float(min(times[max(0, k - 1):k + 1], key=lambda at: abs(at - t)))


def _chance(times: np.ndarray, reach: float, seconds: float) -> float | None:
    """The share of the film within ``reach`` of one of ``times``: what cuts thrown at random would score."""
    if not len(times) or seconds <= 0:
        return None
    covered, end = 0.0, 0.0
    for at in times:
        start, stop = max(end, at - reach, 0.0), min(at + reach, seconds)
        if stop > start:
            covered, end = covered + stop - start, stop
    return round(float(covered / seconds), 3)


def _own(cuts: list[float], least: float) -> list[float]:
    """The cuts in order, once each, without the film's first frame: a film starts there, it is not cut there."""
    return sorted({float(t) for t in cuts if t > least})


def cut_sync(cuts: list[float], onsets: list[float], fps: float, key: list[float] | None = None, seconds: float | None = None) -> dict[str, Any]:
    """The cuts of a film (seconds) against the onsets of its sound.

    ``share`` is the share of cuts within the tolerance of any onset, ``key``
    the same against the key hits when they are given, each beside its
    ``chance``. A row a cut: its nearest onset and how far the cut is from
    it in frames, negative when the cut comes first. ``lead`` is how many
    frames the cuts that are on an onset come before it, by their median.
    ``seconds`` is the film's length, for the chance; without it the last cut
    or onset stands for the end.
    """
    reach = TOLERANCE_FRAMES / fps
    mine = _own(cuts, 0.5 / fps)
    heard = np.array(sorted(onsets), dtype=np.float64)
    hits = None if key is None else np.array(sorted(key), dtype=np.float64)
    length = seconds or max([*mine[-1:], *heard[-1:].tolist(), 0.0])
    rows = []
    for t in mine:
        row: dict[str, Any] = {"t": round(t, 3), "frame": round(t * fps), "onset": None, "offset": None, "on": False}
        for name, times in (("onset", heard), ("key", hits)):
            at = None if times is None else _nearest(times, t)
            if at is None:
                continue
            offset = (t - at) * fps
            # A hair over the edge is the rounding of a time, not a miss.
            on = abs(offset) <= TOLERANCE_FRAMES + 1e-6
            if name == "onset":
                row.update(onset=round(at, 3), offset=round(offset, 2), on=on)
            else:
                row["key"] = {"t": round(at, 3), "offset": round(offset, 2), "on": on}
        rows.append(row)
    on = [row for row in rows if row["on"]]
    share = round(len(on) / len(rows), 3) if rows and len(heard) else None
    on_key = round(sum(row["key"]["on"] for row in rows) / len(rows), 3) if rows and hits is not None and len(hits) else None
    chance = _chance(heard, reach, length)
    if not rows:
        verdict = "no cuts"
    elif share is None:
        verdict = "no sound"
    else:
        verdict = "on the sound" if share >= LOCKED else "off the sound" if share < LOOSE else "partly"
    return {
        "fps": round(fps, 3),
        "tolerance": TOLERANCE_FRAMES,
        "cuts": len(rows),
        "onsets": len(heard),
        "share": share,
        "chance": chance,
        "key": on_key,
        "keyChance": None if hits is None else _chance(hits, reach, length),
        "lead": round(-float(np.median([row["offset"] for row in on])), 2) if on else None,
        "verdict": verdict,
        # Under a sound so dense that random cuts score nearly as much, the share proves little either way.
        "weak": bool(share is not None and chance is not None and chance >= DENSE and share - chance < ABOVE_CHANCE),
        "rows": rows,
    }


def _on_beats(spans: np.ndarray, beat: float) -> np.ndarray:
    """Which spans are a whole number of half beats long, and at least one."""
    halves = spans / beat * 2
    return (np.abs(halves - np.round(halves)) / 2 <= NEAR_BEAT) & (np.round(halves) >= 1)


def _refined(spans: np.ndarray, beat: float) -> float:
    """The beat a little longer or shorter that the spans fit best. A tempo
    a relative of a detected one is as far off as the detected one was, and
    over a span of eight beats a hundredth of a beat is a miss."""
    found = beat
    # Wide first, to catch the spans a tempo this far off has lost; then only the spans that are on its beats,
    # so one that is on none (the way in to the first cut) does not pull it.
    for reach in (2 * NEAR_BEAT, NEAR_BEAT, NEAR_BEAT):
        halves = np.round(spans / found * 2)
        near = (np.abs(spans / found * 2 - halves) / 2 <= reach) & (halves >= 1)
        if near.sum() < MIN_SPANS // 2:
            break
        fitted = 2 * float((spans[near] * halves[near]).sum() / (halves[near] ** 2).sum())
        found = min(max(fitted, beat * (1 - REFINE)), beat * (1 + REFINE))
    return found


def trusted_grid(grid: dict[str, Any] | None, cuts: list[float]) -> dict[str, Any]:
    """The grid to trust, given where the film is cut: the one given (``bpm``,
    ``beat``, ``firstBeat`` of a track map), or its relative at twice, half,
    three quarters or four thirds of the tempo when the spans between the
    cuts are beats of that one and not of the grid's. A grid that fits its
    cuts is never touched, and one no tempo fits is left alone too: such a
    film is not cut on a beat, which says nothing against the grid.

    ``tried`` lists every tempo with the share of spans on its whole and half
    beats. Twice and half the tempo cannot always be told apart from it by
    cuts: cuts on the beats of a track fit half its tempo as well.
    """
    beat = (grid or {}).get("beat") or (grid or {}).get("period")
    if not grid or not beat:
        return {"grid": None, "changed": False, "reason": "no grid to check", "tried": []}
    kept = {"grid": grid, "changed": False}
    edges = np.array([0.0, *_own(cuts, 0.0)])
    spans = np.diff(edges)
    spans = spans[spans > MIN_SPAN_S]
    if len(spans) < MIN_SPANS:
        return {**kept, "reason": "too few cuts to check the tempo against", "tried": []}
    tried = []
    for factor in (1.0, *FACTORS):
        # The grid's own tempo was measured from the sound and is taken as it is. A relative of it is as far
        # off as the detection was, so it is also read a little better from the spans, if that fits more.
        lengths = (beat,) if factor == 1.0 else (beat / factor, _refined(spans, beat / factor))
        share, length = max(((float(_on_beats(spans, length).mean()), length) for length in lengths), key=lambda found: found[0])
        tried.append({"factor": round(factor, 3), "bpm": round(60 / length, 1), "beat": round(length, 4), "share": round(share, 3)})
    fits, others = tried[0]["share"], tried[1:]
    if fits >= FITS:
        return {**kept, "reason": f"{fits:.0%} of the spans between cuts are whole or half beats of {grid['bpm']:g} BPM", "tried": tried}
    # Between tempos the cuts fit equally the one nearer 120 BPM, as the grid's own estimate prefers.
    best = max(others, key=lambda row: (row["share"], -abs(math.log2(row["bpm"] / 120))))
    if best["share"] < CLEAR or best["share"] < fits + BETTER:
        return {**kept, "reason": f"the cuts fit no tempo clearly (at most {max(fits, best['share']):.0%} of the spans on beats): the film is not cut on a beat, the grid stands as measured", "tried": tried}
    length = best["beat"]
    # The beats of a grid twice as fast hold the old ones, so its first beat stands. Any other relative shares
    # few beats with the old grid, and where its beats are is read from the cuts: they sit on its half beats.
    first = float(grid.get("firstBeat") or 0.0)
    if best["factor"] != 2.0:
        half = length / 2
        turn = 2 * math.pi * edges[1:] / half
        phase = math.atan2(float(np.sin(turn).mean()), float(np.cos(turn).mean())) / (2 * math.pi) * half
        first = phase + round((first - phase) / half) * half
    found = {"bpm": best["bpm"], "beat": round(length, 4), "firstBeat": round(first, 3) + 0.0}
    where = "" if best["factor"] == 2.0 else "; its first beat is read from the cuts, and may be a half beat off"
    return {"grid": found, "changed": True, "tried": tried,
            "reason": f"{best['share']:.0%} of the spans between cuts are whole or half beats of {found['bpm']:g} BPM, against {fits:.0%} of {grid['bpm']:g} BPM as detected{where}"}


def describe(result: dict[str, Any], limit: int = 60) -> str:
    """The cut sync for an agent: the share and what it means, the tempo if
    it was checked, the cuts that miss, and what to do about them."""
    lines = []
    frames = f"within {result['tolerance']:g} frames at {result['fps']:g} fps"
    if result["share"] is None:
        lines.append(f"cut sync: {result['cuts']} cuts, {result['onsets']} onsets: {VERDICTS[result['verdict']]}")
    else:
        chance = "" if result["chance"] is None else f" (cuts at random would score {result['chance']:.0%})"
        lines.append(f"cut sync: {result['share']:.0%} of {result['cuts']} cuts are on an onset, {frames}{chance}: {VERDICTS[result['verdict']]}")
        if result["key"] is not None:
            lines.append(f"  on a key hit: {result['key']:.0%} (at random {result['keyChance']:.0%})")
        if result["weak"]:
            lines.append("  weak evidence: the sound is so dense that random cuts score nearly as much; read the share on key hits instead")
        if result["lead"] is not None and abs(result["lead"]) >= 0.5:
            lines.append(f"  the cuts on an onset come {abs(result['lead']):g} frames {'before' if result['lead'] > 0 else 'after'} it, by their median")
    grid = result.get("grid")
    if grid and grid["grid"]:
        lines.append(f"  tempo: {grid['grid']['bpm']:g} BPM, {'corrected' if grid['changed'] else 'as detected'}: {grid['reason']}")
    off = [row for row in result["rows"] if not row["on"] and row["offset"] is not None]
    if off and result["verdict"] in ("partly", "off the sound"):
        lines.append("cuts on no onset (the nearest onset, and the frames the cut is from it: - before, + after):")
        for row in off[:limit]:
            hit = f"; key hit {row['key']['t']:.3f}s {row['key']['offset']:+.1f}" if "key" in row else ""
            lines.append(f"  {row['t']:7.3f}s  frame {row['frame']:5d}  onset {row['onset']:.3f}s {row['offset']:+.1f}{hit}")
        if len(off) > limit:
            lines.append(f"  ... {len(off) - limit} more")
        lines.append("to cut the film on its sound: move each of these cuts onto the onset beside it, or better onto a key hit; "
                     "a cut that follows a word or an action on purpose may stay, and a film that is meant to follow its picture needs none of this")
    return "\n".join(lines)


def _heard(y: np.ndarray, cuts: list[float], fps: float) -> dict[str, Any]:
    track = measure(y)
    # Every onset of the sound is what a cut may fall on (the track map's accents are a tenth of a second
    # apart at least, too few to hold Katana's 0.7 against); the map's key hits are the ones that matter.
    onsets, _ = pick_onsets(onset_envelope(y))
    result = cut_sync(cuts, onsets.tolist(), fps, [hit["t"] for hit in track["accents"] if hit["key"]], seconds=track["seconds"])
    return {**result, "grid": trusted_grid(track["grid"], cuts)}


async def sync_of(video: Path, cuts: list[float]) -> dict[str, Any]:
    """The cut sync of a video file with the given cuts (seconds): its sound
    measured as the track map measures it, with the map's key hits and its
    grid, which is checked against the cuts as ``grid``."""
    info = json.loads(await _run("ffprobe", "-v", "error", "-show_entries", "stream=codec_type,avg_frame_rate", "-of", "json", str(video)))
    streams = info.get("streams") or []
    picture = next((stream for stream in streams if stream.get("codec_type") == "video"), None)
    if picture is None:
        raise RuntimeError(f"{video.name} has no picture")
    num, _, den = str(picture.get("avg_frame_rate") or "30/1").partition("/")
    fps = float(num) / float(den or 1) if float(num or 0) and float(den or 1) else 30.0
    y = np.zeros(0)
    if any(stream.get("codec_type") == "audio" for stream in streams):
        pcm = await _run("ffmpeg", "-v", "error", "-i", str(video), "-vn", "-ac", "1", "-ar", str(SR), "-f", "f32le", "-")
        y = np.frombuffer(pcm, np.float32).astype(np.float64)
    if not len(y) or np.abs(y).max() <= 1e-4:
        return {**cut_sync(cuts, [], fps), "grid": trusted_grid(None, cuts)}
    return await asyncio.to_thread(_heard, y, cuts, fps)
