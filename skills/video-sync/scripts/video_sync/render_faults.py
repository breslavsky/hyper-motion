"""Faults of a rendered film that a machine can name without a model and
without a reference: black bars, frozen stretches, a file that is not what its
header says, and the same source frame shown twice.

A film can be right in every scene and still be delivered broken. It stands in
a frame it does not fill, with black bars at the edges. Its picture stops for
seconds in the middle, because a clip ran out or a scene drew nothing new. Its
file holds another number of frames than its length and rate promise. Or the
edit shows the same second of one clip in two places, or a stretch of a clip
that somebody already marked as unusable. None of these is an opinion, and
none needs eyes: they are counted here from the pixels, the file's header and
the list of placements.

Ported from two QA scripts of Higgsfield's Katana workflow (SOURCE.json), the
`check` of its compare script and the `ranges` of its production check. Theirs
are the bar scan (a line is a bar when nearly all of it is dark in nearly every
sampled frame), its thresholds, the rule that a declared border makes a thin
bar a note and not a failure, the level of change under which two frames are
one picture held, and the rule that no source frame is placed twice nor taken
from a bad range. Ours are the reading of frames, the shape of the result, the
words, and what Katana leaves to its reference:

- Katana holds a film's bars against its reference's and forgives what the
  reference has too. Here a film stands alone, so a film drawn on a black
  ground would be all bars. A dark edge is a bar only if the picture reaches
  the line next to it in a good share of the frames, as a letterboxed picture
  does and a title on black does not.
- Katana calls a run of frames held when their mean change is small, and
  flags it only where the reference moves. Alone, that level calls every
  slow move on a plain ground held (the three films it was tried on had
  twenty such runs each). Here a frame is held only if, besides, no part of
  it changed from the first frame of the run, so a slow move or a fade adds
  up and breaks the run; and a hold is a fault by its length, since a title
  may rest for a moment. With a reference's change at hand the Katana rule is
  kept: `frozen(..., reference=...)`.
- A hold that runs to the last frame is the end card (a logo that stands),
  a note and not a fault, unless it takes more than half of the film: then
  the film stopped, it did not end.

`core/checks/frames.py` finds frames that are empty (one colour over the whole
picture) at a dozen times of a piece and `cadence.py` a picture that steps at
an uneven rate; neither sees a full picture that stands still, or a picture
that does not fill its frame.

Changes are measured on a grey copy 64 px wide, bars on sampled frames at the
film's own size (up to 1920 px), where a bar's edge is an exact line.
"""

from __future__ import annotations

import asyncio
import math
import posixpath
from collections.abc import Iterable, Mapping
from pathlib import Path
from typing import Any

import numpy as np

from . import decode

# The width the picture's change is measured at; STILL and MOVING are at this width.
WIDTH = 64
# The long side bars are measured at: the film's own size up to this, so a bar's edge is a whole line.
BAR_SIDE = 1920
# Frames looked at for bars, evenly over the film.
BAR_SAMPLES = 24
# A pixel below this grey level (of 255) is dark.
DARK = 24
# A line is dark when this share of it is, and a bar when it is dark in this share of the frames.
DARK_LINE, BAR_FRAMES = 0.98, 0.9
# A dark edge from this many lines is told; from this many, or this share of the side if that is more, it is a fault.
THIN_LINES, BAR_LINES, BAR_SHARE = 2, 4, 0.005
# The share of the side a declared border may take: pass it as `border` when the film declares one.
BORDER = 0.06
# Ours. The line next to a bar is lit when this share of it is not dark, and the picture
# reaches the bar when that line is lit in this share of the frames.
LIT_LINE, REACHED = 0.5, 0.25
# Mean change (grey levels) below which two frames are one picture held.
STILL = 0.3
# Ours. No pixel of the small copy may differ by more than this from the first frame of a hold.
# A frozen picture encoded again stays within 2; a slow move passes 10 in a few frames.
STILL_PIXEL = 4.0
# Ours. A hold this long (seconds) inside a film is a fault; shorter ones are a picture at rest.
FROZEN = 2.0
# Ours. A hold up to the last frame is the end card, unless it takes more than this share of the film.
END_HOLD = 0.5
# Against a reference: the shortest hold counted is an eighth of a second and never under this many frames,
MIN_HOLD = 3
# a reference frame moves when its mean change is above this, and a hold is a fault when the
# reference moves in at least two frames of the same span and in this share of it.
MOVING, MOVING_SHARE = 1.0, 0.3
# Two times closer than this (seconds) are the same time: placements that only touch do not overlap.
TOUCH = 0.001
# Frame rates this close (as a ratio) are one rate written two ways.
SAME_RATE = 0.01

SIDES = ("top", "bottom", "left", "right")


def _dark_edge(lines: np.ndarray) -> int:
    """How many lines from the start are bars."""
    return int(np.argmin(lines)) if not lines.all() else len(lines)


def bars(frames: np.ndarray, border: float = 0.0) -> list[dict[str, Any]]:
    """The dark bars at the edges of a film's sampled frames (grey, 0..255,
    shape (count, height, width)): ``{"side", "lines", "share", "kind"}``.
    ``kind`` is ``"bar"`` (a fault), ``"border"`` (within the ``border`` share
    of the side the film declares, a note) or ``"thin"`` (a line or two, a
    note). A film dark in every frame is one entry, side ``"all"``, kind
    ``"black"``."""
    dark = np.asarray(frames) < DARK
    # A frame that is dark all over (a fade, a pause) says nothing about the edges.
    lit = dark[dark.mean(axis=(1, 2)) < DARK_LINE]
    if not len(lit):
        return [{"side": "all", "lines": 0, "share": 1.0, "kind": "black"}]
    found = []
    for side in SIDES:
        # Lines counted from the edge inward: rows for top and bottom, columns for left and right.
        across = lit if side in ("top", "bottom") else lit.swapaxes(1, 2)
        if side in ("bottom", "right"):
            across = across[:, ::-1]
        share_dark = across.mean(axis=2)
        count = _dark_edge((share_dark >= DARK_LINE).mean(axis=0) >= BAR_FRAMES)
        length = across.shape[1]
        if count < THIN_LINES or count >= length:
            continue
        if ((1 - share_dark[:, count]) >= LIT_LINE).mean() < REACHED:
            continue  # The picture rarely comes near this edge: a dark ground, not a bar.
        share = count / length
        if border > 0 and share <= border:
            kind = "border"
        elif count >= max(BAR_LINES, BAR_SHARE * length):
            kind = "bar"
        else:
            kind = "thin"
        found.append({"side": side, "lines": count, "share": round(share, 4), "kind": kind})
    return found


def change(frames: np.ndarray) -> np.ndarray:
    """The mean change into every frame after the first, in grey levels:
    what `frozen` takes as a reference's movement."""
    pictures = np.asarray(frames, dtype=np.float32)
    return np.abs(pictures[1:] - pictures[:-1]).mean(axis=(1, 2))


def holds(frames: np.ndarray) -> list[tuple[int, int]]:
    """Runs of frames that are one picture held: ``(first frame, last frame)``,
    both inside the run. ``frames``: grey, 0..255, shape (count, height, WIDTH)."""
    pictures = np.asarray(frames, dtype=np.float32)
    found, first = [], 0
    for i in range(1, len(pictures) + 1):
        if i < len(pictures):
            # Against the frame before, as Katana measures; and against the first frame of the run, so that
            # a move too slow to show between two frames still ends the hold.
            step = float(np.abs(pictures[i] - pictures[i - 1]).mean())
            if step < STILL and float(np.abs(pictures[i] - pictures[first]).max()) <= STILL_PIXEL:
                continue
        if i - 1 > first:
            found.append((first, i - 1))
        first = i
    return found


def frozen(frames: np.ndarray, fps: float, reference: np.ndarray | None = None, reference_fps: float | None = None) -> list[dict[str, Any]]:
    """The holds of a film worth telling: ``{"from", "to", "frames", "kind"}``
    in seconds, ``to`` being the end of the last held frame. ``kind`` is
    ``"frozen"`` (a fault) or ``"end"`` (the end card, a note).

    Alone, a hold is frozen when it lasts FROZEN seconds. With ``reference``,
    the `change` of the film it was made after, a hold from an eighth of a
    second is frozen where the reference moves in the same span, and only there."""
    total = len(frames)
    least = max(MIN_HOLD, math.ceil(fps / 8)) if reference is not None else max(2, math.ceil(FROZEN * fps))
    found = []
    for first, last in holds(frames):
        count = last - first + 1
        if count < least:
            continue
        if reference is not None:
            # The same span on the reference's own clock; a step of `change` sits between two frames.
            rate = (reference_fps or fps) / fps
            span = reference[int((first + 0.5) * rate):int((last + 0.5) * rate)]
            moved = int((span > MOVING).sum())
            if moved < 2 or moved / max(1, len(span)) < MOVING_SHARE:
                continue
            kind = "frozen"
        else:
            ends = last == total - 1 and first > 0
            kind = "end" if ends and count <= END_HOLD * total else "frozen"
        found.append({"from": round(first / fps, 3), "to": round((last + 1) / fps, 3), "frames": count, "kind": kind})
    return found


def facts_faults(facts: Mapping[str, Any], expect: Mapping[str, Any] | None = None) -> list[dict[str, Any]]:
    """What a film's file says of itself against what is in it, and against
    what was asked for (``expect``: any of ``frames``, ``fps``, ``width``,
    ``height``)."""
    seconds, fps, frames = facts["seconds"], facts["fps"], facts["frames"]
    found = []

    def fault(kind: str, message: str) -> None:
        found.append({"kind": kind, "from": 0.0, "to": seconds, "message": message})

    declared, duration = facts.get("declared"), facts.get("duration")
    if declared is not None and declared != frames:
        fault("frames", f"the file says {declared} frames and holds {frames}: it was cut short or written badly, render it again")
    elif duration and abs(duration - seconds) > 1.0 / fps:
        fault("frames", f"{frames} frames at {fps:g} fps are {seconds:g} s, and the file says its picture lasts {duration:g} s: "
                        "frames were dropped or the rate is wrong, render it again at one constant rate")
    if not facts.get("even", True):
        fault("fps", "the frames are not evenly spaced (a variable frame rate): encode at one constant rate")
    wanted = dict(expect or {})
    if wanted.get("frames") is not None and int(wanted["frames"]) != frames:
        fault("frames", f"{frames} frames, {int(wanted['frames'])} were asked for: render the film at its full length and rate")
    if wanted.get("fps") is not None and abs(float(wanted["fps"]) / fps - 1) > SAME_RATE:
        fault("fps", f"{fps:g} fps, {float(wanted['fps']):g} was asked for: render at the asked rate, never by changing the speed")
    size = (wanted.get("width", facts["width"]), wanted.get("height", facts["height"]))
    if size != (facts["width"], facts["height"]):
        fault("size", f"{facts['width']}x{facts['height']}, {size[0]}x{size[1]} was asked for: render at the asked size")
    return found


def _span(placement: Mapping[str, Any], what: str) -> tuple[str, float, float]:
    clip, start, end = posixpath.normpath(str(placement["clip"])), float(placement["from"]), float(placement["to"])
    if not end > start:
        raise ValueError(f"{what} of {clip} ends at {end:g} s, before it starts ({start:g} s)")
    return clip, start, end


def placements_faults(placements: Iterable[Mapping[str, Any]], bad_ranges: Iterable[Mapping[str, Any]] = ()) -> dict[str, Any]:
    """No source frame twice, and none from a bad range. ``placements``: the
    stretches of source clips an edit shows, ``{"clip", "from", "to"}`` in the
    clip's own seconds, with an optional ``"label"`` to be named by and
    ``"repeat": True`` where showing footage again is the idea. ``bad_ranges``:
    stretches somebody found unusable, ``{"clip", "from", "to", "reason"}``.

    Returns ``{"ok", "overlaps", "bad", "faults"}``: each overlap with the two
    placements' places in the list (``first``, ``second``), each touched bad
    range with its ``placement``. Times in a fault are the clip's, not the film's."""
    placed = list(placements)
    spans = [_span(placement, "a placement") for placement in placed]
    names = [str(placement.get("label") or f"placement {i + 1}") for i, placement in enumerate(placed)]
    overlaps, bad, faults = [], [], []
    for i, (clip, start, end) in enumerate(spans):
        for j in range(i + 1, len(spans)):
            other, start2, end2 = spans[j]
            low, high = max(start, start2), min(end, end2)
            if other != clip or high - low <= TOUCH or placed[i].get("repeat") or placed[j].get("repeat"):
                continue
            overlaps.append({"clip": clip, "from": round(low, 3), "to": round(high, 3), "first": i, "second": j})
            faults.append({"kind": "twice", "from": round(low, 3), "to": round(high, 3),
                           "message": f"{clip} {low:g}-{high:g} s is shown by {names[i]} and by {names[j]}: "
                                      "move one of them to another stretch of the clip, or mark it `repeat` if showing it again is the idea"})
    for unusable in bad_ranges:
        clip, start, end = _span(unusable, "a bad range")
        reason = str(unusable.get("reason") or "")
        for i, (placed_clip, start2, end2) in enumerate(spans):
            low, high = max(start, start2), min(end, end2)
            if placed_clip != clip or high - low <= TOUCH:
                continue
            bad.append({"clip": clip, "from": round(low, 3), "to": round(high, 3), "placement": i, "reason": reason})
            faults.append({"kind": "bad-range", "from": round(low, 3), "to": round(high, 3),
                           "message": f"{names[i]} shows {clip} {low:g}-{high:g} s, inside a bad range"
                                      f"{f' ({reason})' if reason else ''}: take a stretch outside {start:g}-{end:g} s, or make the clip again"})
    return {"ok": not faults, "overlaps": overlaps, "bad": bad, "faults": faults}


def _film_faults(facts: Mapping[str, Any], barred: list[dict[str, Any]], held: list[dict[str, Any]]) -> list[dict[str, Any]]:
    seconds, found = facts["seconds"], []
    for bar in barred:
        if bar["kind"] == "black":
            found.append({"kind": "black", "from": 0.0, "to": seconds,
                          "message": "the film is black in every frame looked at: the render drew nothing, find why before rendering again"})
        elif bar["kind"] == "bar":
            found.append({"kind": "bars", "from": 0.0, "to": seconds,
                          "message": f"a black bar at the {bar['side']}, {bar['px']} px ({bar['share']:.1%} of the side): "
                                     "the picture does not fill its frame, lay it out for this size or scale it to cover"})
    for hold in held:
        if hold["kind"] == "frozen":
            found.append({"kind": "frozen", "from": hold["from"], "to": hold["to"],
                          "message": f"the picture stands still from {hold['from']:g} to {hold['to']:g} s ({hold['frames']} frames): "
                                     "keep something moving there, shorten the hold, or check that its clip has not run out"})
    return found


def describe(result: Mapping[str, Any]) -> str:
    """A result of `check_film` or of `placements_faults` for an agent: a line
    a fault with what to do about it, then what was seen and is no fault."""
    lines = []
    if "facts" in result:
        facts = result["facts"]
        lines.append(f"render check: {facts['width']}x{facts['height']}, {facts['fps']:g} fps, {facts['frames']} frames, {facts['seconds']:g} s")
    else:
        lines.append("placements check")
    lines += [f"  FAULT {fault['message']}" for fault in result["faults"]]
    for bar in result.get("bars", ()):
        if bar["kind"] == "border":
            lines.append(f"  note: a dark edge at the {bar['side']}, {bar['px']} px, within the border the film declares")
        elif bar["kind"] == "thin":
            lines.append(f"  note: a dark line at the {bar['side']}, {bar['px']} px: look at that edge")
    for hold in result.get("frozen", ()):
        if hold["kind"] == "end":
            lines.append(f"  note: the last {hold['to'] - hold['from']:g} s are one picture held, taken as the end card")
    if result["ok"]:
        lines.append("no source frame is shown twice or taken from a bad range" if "facts" not in result else "no render faults")
    return "\n".join(lines)


async def read_film(path: Path) -> tuple[dict[str, Any], np.ndarray, np.ndarray]:
    """A film's facts, its picture as small grey frames, and BAR_SAMPLES of
    its frames at its own size."""
    video = await decode.probe(path)
    width, height, fps, average, base = (video[key] for key in ("width", "height", "fps", "average", "base"))
    frames = await decode.frames(path, WIDTH, decode.tall(WIDTH, video))
    if len(frames) < 2:
        raise RuntimeError(f"{path.name} has too few frames to check")
    facts = {
        "width": width, "height": height, "fps": round(fps, 3), "frames": len(frames), "seconds": round(len(frames) / fps, 3),
        # What the header says, where it says it: the count of frames and how long the picture lasts.
        "declared": video["declared"], "duration": video["duration"],
        "even": not (average and base) or abs(average / base - 1) <= SAME_RATE,
    }
    scale = min(1.0, BAR_SIDE / max(width, height))
    wide, tall = max(2, round(width * scale)), max(2, round(height * scale))
    picked = sorted({round(i) for i in np.linspace(0, len(frames) - 1, min(BAR_SAMPLES, len(frames)))})
    samples = await decode.frames(path, wide, tall, pick="+".join(f"eq(n,{i})" for i in picked))
    return facts, frames, samples


async def check_film(path: Path, border: float = 0.0, *, expect: Mapping[str, Any] | None = None) -> dict[str, Any]:
    """A rendered film checked for bars, frozen stretches and a file that is
    not what it says. ``border``: the share of the side a border the film
    declares may take (BORDER), 0 when it declares none. ``expect``: the
    ``frames``, ``fps``, ``width``, ``height`` asked for, any of them."""
    facts, frames, samples = await read_film(path)

    def look() -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
        barred = bars(samples, border) if len(samples) else []
        for bar in barred:
            if bar["side"] not in SIDES:
                continue
            # In the film's own pixels, whatever size the bars were measured at.
            side = facts["height"] if bar["side"] in ("top", "bottom") else facts["width"]
            bar["px"] = round(bar["share"] * side)
        return barred, frozen(frames, facts["fps"])

    barred, held = await asyncio.to_thread(look)
    faults = facts_faults(facts, expect) + _film_faults(facts, barred, held)
    return {"ok": not faults, "facts": facts, "bars": barred, "frozen": held, "faults": faults}
