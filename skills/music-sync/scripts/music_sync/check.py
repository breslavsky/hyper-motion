"""Does the finished film stand where it was laid?

Every place of a cut has to be seen: the picture changes there, by a cut, a
pop, or a move that starts or lands within a frame and a half. The share of
places answered is said beside the share the same film gets when its places
are slid along the film at random: a film that changes all the time answers
everything by chance and proves nothing. The film's sound is held against the
track too, so a track that plays from another second, or another track, is
told before anything else.
"""

from __future__ import annotations

import json
import subprocess
from pathlib import Path
from typing import Any

import numpy as np

from .rhythm import FRAME_WIDTH, SR, frame_changes, visual_events

REACH_FRAMES = 1.5
GOOD, CLEARLY = 0.8, 0.25  # the share of places answered, and how far above chance it must be
SLIDES = 200
SAME_SOUND, LATE_S = 0.15, 0.03


def decoded(path: Path) -> tuple[np.ndarray | None, np.ndarray, float, float]:
    """(sound, grey frames, frames a second, seconds) of a video."""
    info = json.loads(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=codec_type,width,height,avg_frame_rate:format=duration", "-of", "json", str(path)], check=True, capture_output=True).stdout)
    streams = info.get("streams", [])
    video = next((s for s in streams if s.get("codec_type") == "video"), None)
    if video is None:
        raise ValueError(f"{path}: no picture in this file")
    num, _, den = video.get("avg_frame_rate", "30/1").partition("/")
    fps = float(num) / float(den or 1) if float(num or 0) else 30.0
    w, h = FRAME_WIDTH, max(2, round(FRAME_WIDTH * int(video["height"]) / int(video["width"]) / 2) * 2)
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-an", "-vf", f"scale={w}:{h}:flags=area,format=gray", "-f", "rawvideo", "-"], check=True, capture_output=True).stdout
    frames = np.frombuffer(raw, np.uint8)[: len(raw) // (w * h) * w * h].reshape(-1, h, w)
    sound = None
    if any(s.get("codec_type") == "audio" for s in streams):
        sound = pcm(path)
    return sound, frames, fps, len(frames) / fps


def pcm(path: Path, start: float = 0.0, length: float | None = None, seek: bool = False) -> np.ndarray:
    """The sound of a file, decoded from its beginning and cut here: a decoder that seeks may drop some of it."""
    raw = subprocess.run(["ffmpeg", "-v", "error", *(["-ss", "0"] if seek else []), "-i", str(path), "-vn", "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], check=True, capture_output=True).stdout
    y = np.frombuffer(raw, np.float32).astype(np.float64)
    return y[round(start * SR) : round((start + length) * SR) if length else None]


def seeks_late(path: Path, y: np.ndarray) -> float:
    """How much of the sound a renderer loses that seeks to the beginning, in seconds: Opus in an .m4a loses its
    preroll, and a film laid on the whole of it is that much late on every hit."""
    shift = -same_sound(pcm(path, seek=True), y)[1]
    return shift if shift > 0.005 else 0.0


def same_sound(film: np.ndarray, track: np.ndarray) -> tuple[float, float]:
    """How alike the two are (1 the same recording) at the best shift within two seconds, and that shift: the
    film's sound is late by so much. The waves themselves are compared: the onsets of music repeat every beat,
    and a film a beat off would look right. A voice or sounds over the track lower the likeness and keep the shift."""
    n = min(len(film), len(track))
    a, b = film[:n] - film[:n].mean(), track[:n] - track[:n].mean()
    norm = float(np.linalg.norm(a) * np.linalg.norm(b)) or 1.0
    reach = min(round(2 * SR), n - 1)
    size = 1 << (2 * n - 1).bit_length()
    both = np.fft.irfft(np.fft.rfft(a, size) * np.conj(np.fft.rfft(b, size)), size)
    shifts = np.concatenate([np.arange(0, reach + 1), np.arange(-reach, 0)])
    best = int(shifts[np.argmax(np.abs(both[shifts]))])
    return float(abs(both[best]) / norm), best / SR


def moments(events: list[dict[str, Any]]) -> np.ndarray:
    return np.array(sorted({round(float(t), 4) for event in events for t in (event.get("start"), event.get("end")) if t is not None}))


def answered(places: np.ndarray, seen: np.ndarray, reach: float) -> np.ndarray:
    """For every place whether something of the picture happens there."""
    if not len(seen) or not len(places):
        return np.zeros(len(places), bool)
    return np.abs(places[:, None] - seen[None, :]).min(axis=1) <= reach


def held(places: list[float], seen: np.ndarray, fps: float, seconds: float) -> dict[str, Any]:
    """The share of places the film answers, and what the same film gets on places slid at random."""
    at = np.array([t for t in places if 1.5 / fps < t < seconds - 1.5 / fps])
    reach = REACH_FRAMES / fps + 1e-6
    on = answered(at, seen, reach)
    rng = np.random.default_rng(7)
    chance = float(np.mean([answered((at + rng.uniform(0, seconds)) % seconds, seen, reach).mean() for _ in range(SLIDES)])) if len(at) else 0.0
    misses = [{"at": round(float(t), 3), "nearest": round(float(seen[np.abs(seen - t).argmin()] - t), 3) if len(seen) else None} for t, ok in zip(at, on) if not ok]
    return {"places": len(at), "on": int(on.sum()), "share": round(float(on.mean()), 3) if len(at) else None, "chance": round(chance, 3), "misses": misses}


def film(video: Path, cut: dict[str, Any], track: Path | None = None) -> dict[str, Any]:
    """Whether a rendered film stands on its cut."""
    sound, frames, fps, seconds = decoded(video)
    result = held([p["start"] for p in cut["places"]], moments(visual_events(frame_changes(frames), fps)), fps, seconds)
    result.update(fps=round(fps, 3), seconds=round(seconds, 2))
    if sound is None or np.abs(sound).max(initial=0) <= 1e-4:
        result["sound"] = "the film has no sound"
    elif track is not None:
        alike, late = same_sound(sound, pcm(track, float(cut.get("from", 0)), seconds))
        if alike < SAME_SOUND:
            result["sound"] = f"the film does not play this track from its second {cut.get('from', 0):g}: it was laid on another sound"
        elif abs(late) > LATE_S:
            result["sound"] = f"the film plays the track {abs(late):.2f} s {'late' if late > 0 else 'early'}: every place is that far off"
    result["good"] = result.get("sound") is None and result["share"] is not None and result["share"] >= GOOD and result["share"] - result["chance"] >= CLEARLY
    return result


def describe(result: dict[str, Any]) -> str:
    if result["share"] is None:
        return "the cut has no place inside the film: nothing to check"
    lines = [f"{result['on']} of {result['places']} places are answered by the picture ({result['share']:.0%}; the same film on places slid at random: {result['chance']:.0%})"]
    if result.get("sound"):
        lines.insert(0, result["sound"])
    if result["share"] - result["chance"] < CLEARLY and result["share"] >= GOOD:
        lines.append("the picture changes so often that any places would be answered: hold still between the places")
    for miss in result["misses"][:20]:
        near = miss["nearest"]
        lines.append(f"  {miss['at']:.2f} s: nothing happens" + ("" if near is None else f"; the nearest change is {abs(near):.2f} s {'after' if near > 0 else 'before'} it"))
    lines.append("good: the film stands on its track" if result["good"] else "not yet: lay the missed shots on their places again, and check again")
    return "\n".join(lines)
