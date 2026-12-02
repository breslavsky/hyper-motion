"""The cuts of a film, found from its pixels: where every shot starts, how
sure that is, and how many different pictures each shot really holds.

A film made after a reference stands on the reference's cuts, so they must be
the cuts a person would count. The plain test, a frame that differs much from
the one before, fails both ways on a real edit: it misses the cut between two
dark shots, the cut hidden under a flash and the run of shots three frames
long, and it calls a flash, a whip pan and a jolt of the camera a cut. This
module asks three things of every step between two frames instead:

- structure: lay every block of the new picture on the best place within a
  few pixels in the old one and see how much is left. A camera that moves
  leaves little, another picture leaves much, whatever the light;
- colour: how far the histograms of the two frames are apart;
- pixels: the plain difference, which here only tells a held frame (a freeze,
  footage at a lower rate) from a new one.

A step is a cut when structure and colour both break, and break more than the
steps around it: a whip pan breaks at every step, a cut once. Then what only
looks like a cut is taken out: a black, white or solid frame between two
frames of one shot is a flash; a few foreign frames after which the shot goes
on are an insert; one frame that is a mix of both sides is a dissolve frame,
not a shot. A flash with different shots on its sides hides a cut, and the
cut is where the flash starts. A cut put at the start of a burn, a dip to
dark or a blur is moved to the frame inside it where the new shot is first
seen. Runs of three or more shots a few frames long are told as a burst.
Steps that came close are listed as ``maybe``, never as cuts.

Inside a shot the picture may still turn into another without a cut: a card
of an interface that grows into the next one, a button that becomes a panel.
No step between two frames is large there, so frames a fifth of a second
before and after each frame are compared instead, and where that distance
peaks far above the film's calm one, the picture has changed: a
``change``, with the frames it starts and ends on (ours). A cut
after which the picture goes on changing for a few frames, then settles, is
no hard cut but a fast turn of one picture into the next (a field that
greys and shrinks into a pill in five frames): it is marked ``soft``, with
how long it turns (``turn``, ours). A cut where the ground itself
becomes another at once, out to the frame's edges, is a hard cut whatever
flies in after it (a word that whips in on the new ground).

A second voice, when its model is there: TransNet V2 (transnet.py), trained
on real edits, votes on the cuts found here and finds none itself. A run of
cuts on consecutive frames it sees as one transition (a whip, a fast turn of
an interface) is one cut, ``transition`` ``rapid`` with its span, no burst; a
cut it does not see at all is a change; every cut carries its vote,
``transnet``.

Ported from the reference analyser of Higgsfield's Katana workflow
(SOURCE.json): the three measures, the thresholds, the rules for flashes,
inserts, blends, transitions and bursts, the confidence and the cadence of a
shot are theirs. Ours: the reading of frames, the shape of the result (every
piece between two cuts is a shot of its own with its own cadence, where
Katana folds a burst into one), times as frame / fps, and the words. Their
sensitivity dial, their contact sheets, window detection, look statistics and
advisory hints are not here.

Measured on an RGB copy 160 px wide; structure on its luma at 80 px.
"""

from __future__ import annotations

import asyncio
import math
from pathlib import Path
from typing import Any

import numpy as np
from numpy.lib.stride_tricks import sliding_window_view

from . import decode, transnet

# The width the picture is measured at, and the width structure is compared at.
WIDTH, COARSE = 160, 80
# Structure: the size of a block and how far it may have moved between two frames, in coarse px.
BLOCK, SEARCH = 8, 6
# Luma spread (0..255) below which a frame is one solid colour; a near-white or near-black frame counts as one below the second.
SOLID, NEARLY = 7.0, 20.0
# ...and only while it holds almost no detail: the share of pixels this far (0..255) from their 3x3 neighbourhood. A light
# page with one small card on it has a spread under NEARLY and is no flat frame (a UI walkthrough read as white).
DETAIL, FLAT_DETAIL = 3.0, 0.005
# The luma above which a flat frame is white and below which it is black (a little wider when a run is named).
WHITE, BLACK = 200.0, 30.0
# Bins a channel of the colour histogram.
BINS = 32
# Pixel change (0..255) below which a frame is the one before it, held.
SAME = 0.3
# A change without a cut: frames this many seconds before and after are compared; the distance must reach the first
# value and this many times the film's calm one (the quarter of its frames that change least: a film that changes
# most of the time has its calm stretches still), and be the largest within the second value in seconds.
CHANGE_HALF, CHANGE_APART = 0.2, 0.4
CHANGE_MIN, CHANGE_TIMES = 0.4, 3.0
# A soft cut: in the next SOFT_AFTER seconds the picture changes by at least SOFT_MIN and by two fifths of the cut's own
# step, and then settles (no more than SOFT_STILL over that window) within SOFT_LONGEST seconds, or dies down to half.
SOFT_AFTER, SOFT_MIN, SOFT_STILL, SOFT_LONGEST = 0.15, 0.3, 0.1, 0.6
# The ground is another at once: along at least three sides of the frame (an eighth of it deep; something may be flying in
# over the fourth) this share changed by more than this (0..255) in one step, and the colour most of it holds by more than the last.
RIM, RIM_CHANGED, GROUND = 0.95, 40, 60
# TransNet V2's vote (transnet.py), read over VOTE_REACH frames around a cut (it marks a shot's last frame, one early):
# cuts no more than RUN_GAP frames apart over which it peaks (PEAK) once at most are one transition; a cut where it gives
# less than VETO for a cut and less than VETO_MANY for a transition is no cut but a change (a picture landing on the same
# ground, a line of text coming in). A jump cut of one talking person in one room still had 0.15 (UGC Ad), so the bar is
# under it; and a cut the network alone sees is never added (it took a fade to light and a flash in motion graphics for
# cuts). SEEN raises our confidence where the two agree. Measured on 17 videos: films, talking reels, UI.
VOTE_REACH, RUN_GAP, PEAK, VETO, VETO_MANY, SEEN = 3, 2, 0.3, 0.1, 0.15, 0.5
# How many times its local level a step's score must reach to be a cut.
LEVEL = 2.2
# Foreign frames after which a shot may go on and they were a flash or an insert, not a cut.
FLASH_FRAMES = 4
# A cut's confidence below which it is not sure.
SURE = 0.5
# Source rates a shot's cadence is snapped to.
RATES = (12, 15, 18, 20, 23.976, 24, 25, 29.97, 30, 48, 50, 59.94, 60)

LUMA = np.array([0.2126, 0.7152, 0.0722], np.float32)


def _clamp(value: float) -> float:
    return max(0.0, min(1.0, float(value)))


def _spans(mask: np.ndarray) -> list[tuple[int, int]]:
    """Stretches where the mask holds, as (first, one past the last)."""
    edges = np.diff(np.r_[False, np.asarray(mask, bool), False].astype(np.int8))
    return list(zip(np.flatnonzero(edges == 1).tolist(), np.flatnonzero(edges == -1).tolist()))


def _resized(values: np.ndarray, size: int, axis: int) -> np.ndarray:
    """One axis brought to ``size`` samples, each the mean of the stretch it covers."""
    count = values.shape[axis]
    if count == size:
        return values
    values = np.moveaxis(values, axis, 0).astype(np.float64)
    total = np.concatenate([np.zeros((1, *values.shape[1:])), np.cumsum(values, axis=0)])
    edges = np.linspace(0.0, count, size + 1)
    whole = np.floor(edges).astype(np.int64)
    part = (edges - whole).reshape(-1, *([1] * (values.ndim - 1)))
    upto = total[whole] + part * values[np.minimum(whole, count - 1)]
    return np.moveaxis(np.diff(upto, axis=0) * (size / count), 0, axis)


def _apart(a: np.ndarray, b: np.ndarray) -> float:
    """How far two colour histograms are apart, 0..1."""
    return float(0.5 * np.abs(a - b).sum() / 3.0)


def _colour(a: np.ndarray, b: np.ndarray) -> float:
    """The same, blind to a picture turned negative: the nearer of ``b`` and ``b`` flipped."""
    return min(_apart(a, b), _apart(a, b[:, ::-1]))


def _left(now: np.ndarray, before: np.ndarray, negative: bool) -> tuple[float, float]:
    """What is left of picture ``now`` when each of its blocks is laid on the
    best place within SEARCH px in ``before``, and the same against ``before``
    turned negative. About 0 for a held frame, 0.1 to 0.3 for movement, above
    0.45 for another picture. Only blocks with detail in them are asked: a
    flat block fits anywhere."""
    height, width = now.shape
    rows, cols = height // BLOCK, width // BLOCK

    def blocks(pictures: np.ndarray) -> np.ndarray:
        return pictures[..., :rows * BLOCK, :cols * BLOCK].reshape(*pictures.shape[:-2], rows, BLOCK, cols, BLOCK)

    detailed = (blocks(now).std(axis=(1, 3)) > 0.15) | (blocks(before).std(axis=(1, 3)) > 0.15)
    if detailed.sum() < 3:
        detailed = np.ones_like(detailed)
    places = sliding_window_view(np.pad(before, SEARCH, mode="edge"), (height, width)).reshape(-1, height, width)

    def left(sign: float) -> float:
        return float(blocks(np.abs(now[None] - sign * places)).mean(axis=(2, 4)).min(axis=0)[detailed].mean())

    return left(1.0), (left(-1.0) if negative else 9.0)


class Reading:
    """What is read from every frame, and from every step into it from the
    frame before (index ``i`` of a step array is the step from ``i - 1`` to
    ``i``; index 0 is empty)."""

    def __init__(self, frames: np.ndarray, fps: float):
        if frames.ndim == 3:
            # Grey frames are a film whose three channels are the same.
            frames = np.repeat(frames[..., None], 3, axis=-1)
        if len(frames) < 2:
            raise ValueError("too few frames to find cuts in")
        self.frames, self.fps, self.count = frames, float(fps), len(frames)
        count, height, width = frames.shape[:3]
        self.light = np.zeros(count, np.float32)
        self.spread = np.zeros(count, np.float32)
        self.sharp = np.zeros(count, np.float32)
        self.detail = np.zeros(count, np.float32)
        self.hist = np.zeros((count, 3, BINS), np.float32)
        self.small = np.zeros((count, max(8, round(COARSE * height / width)), COARSE), np.float32)
        self.normal = np.zeros_like(self.small)
        shift = 8 - int(math.log2(BINS))
        for i, frame in enumerate(frames):
            luma = frame.astype(np.float32) @ LUMA
            self.light[i], self.spread[i] = luma.mean(), luma.std()
            # Detail against contrast: a frame gone soft has less of it than the frame before.
            padded = np.pad(luma.astype(np.float64), 1, mode="edge")
            blurred = sum(padded[y:y + height, x:x + width] for y in range(3) for x in range(3)) / 9.0
            edges = np.abs(luma - blurred)
            self.sharp[i] = float(edges.mean()) / max(float(self.spread[i]), 8.0)
            self.detail[i] = float((edges > DETAIL).mean())
            for channel in range(3):
                self.hist[i, channel] = np.bincount((frame[..., channel] >> shift).ravel(), minlength=BINS)[:BINS] / (height * width)
            small = _resized(_resized(luma, self.small.shape[1], 0), COARSE, 1).astype(np.float32)
            self.small[i] = small
            # Light and contrast taken out, so a burn or a dip to dark is still the same picture.
            self.normal[i] = (small - float(small.mean())) / max(float(small.std()), 6.0)
        self.flat = ((self.spread < SOLID) | ((self.spread < NEARLY) & ((self.light > WHITE) | (self.light < BLACK)))) & (self.detail < FLAT_DETAIL)
        self.change = np.zeros(count, np.float32)
        self.alike = np.ones(count, np.float32)
        left = np.zeros(count, np.float32)
        left_negative = np.full(count, 9.0, np.float32)
        tint, tint_negative = np.zeros(count, np.float32), np.zeros(count, np.float32)
        for i in range(1, count):
            self.change[i] = float(np.abs(frames[i].astype(np.int16) - frames[i - 1]).mean())
            self.alike[i] = float((self.normal[i] * self.normal[i - 1]).mean())
            tint[i] = _apart(self.hist[i], self.hist[i - 1])
            tint_negative[i] = _apart(self.hist[i], self.hist[i - 1][:, ::-1])
            if self.change[i] >= 0.25:
                left[i], left_negative[i] = _left(self.normal[i], self.normal[i - 1], self.alike[i] < 0.3)
        # A held frame: its change is at the noise floor of the frames around it, or it is the same picture
        # with new grain or a new encoding (the same structure, nothing left after matching).
        self.held = np.zeros(count, bool)
        for i in range(1, count):
            usual = float(np.percentile(self.change[max(1, i - 6):min(count, i + 7)], 75))
            change = float(self.change[i])
            self.held[i] = (change < SAME or (change < 0.3 * usual and change < 4.0)
                            or ((1 - self.alike[i]) < 0.0015 and left[i] < 0.04 and change < 0.5 * usual))
        self.structure = np.sqrt(np.maximum(np.minimum(left, left_negative), 0) * np.maximum(1.0 - np.abs(self.alike), 0))
        self.colour = np.minimum(tint, tint_negative)
        # The same picture turned negative: an effect, not a cut.
        self.negative = (self.alike < -0.5) & (left_negative < 0.75 * left)
        self.structure[0] = self.colour[0] = 0
        self._between: dict[tuple[int, int], tuple[float, float]] = {}

    def between(self, a: int, b: int) -> tuple[float, float]:
        """Structure and colour distance between any two frames, ``a`` before ``b``."""
        if b == a + 1:
            return float(self.structure[b]), float(self.colour[b])
        if (a, b) not in self._between:
            alike = float((self.normal[a] * self.normal[b]).mean())
            left = min(_left(self.normal[b], self.normal[a], alike < 0.3))
            self._between[a, b] = (math.sqrt(max(left, 0) * max(1 - abs(alike), 0)), _colour(self.hist[b], self.hist[a]))
        return self._between[a, b]


def _levels(read: Reading, usable: np.ndarray, window: int) -> tuple[np.ndarray, np.ndarray]:
    """The usual structure and colour change around every step: the 35th
    percentile of the usable steps within ``window``, the step and its two
    neighbours left out."""
    found = []
    for values in (read.structure, read.colour):
        overall = float(np.median(values[usable])) if usable.any() else (0.1 if values is read.structure else 0.02)
        # Capped, so a run of cuts cannot raise the bar it has to clear.
        cap = max(0.15 if values is read.structure else 0.04, 3 * overall)
        level = np.zeros(read.count, np.float32)
        for i in range(1, read.count):
            around = [j for j in range(max(1, i - window), min(read.count, i + window + 1)) if usable[j] and abs(j - i) > 1]
            level[i] = min(float(np.percentile(values[around], 35)) if len(around) >= 3 else overall, cap)
        found.append(level)
    return found[0], found[1]


def _propose(read: Reading) -> dict[str, Any]:
    """The frames new shots start at, what each cut is, the flashes, and the steps that came close."""
    count, fps = read.count, read.fps
    structure, colour, held, flat = read.structure, read.colour, read.held, read.flat
    window = max(8, round(0.45 * fps))
    # Steps a level can be read from: a new frame, with a picture on both sides.
    usable = np.zeros(count, bool)
    usable[1:] = ~held[1:] & ~flat[1:] & ~flat[:-1]
    usual_structure, usual_colour = _levels(read, usable, window)
    score = np.zeros(count, np.float32)
    for i in np.flatnonzero(~held[1:]) + 1:
        score[i] = math.sqrt(max(structure[i] / max(usual_structure[i], 0.06), 0) * max(colour[i] / max(usual_colour[i], 0.012), 0))
    # A cut is a step that happens once, so it stands out from the two usable steps on each side of it.
    # Change that goes on (a whip pan, something crossing the lens, a morph) does not.
    peak = np.zeros(count, np.float32)
    steps = np.flatnonzero(usable).tolist()
    for at, i in enumerate(steps):
        beside = [steps[k] for k in (at - 2, at - 1, at + 1, at + 2) if 0 <= k < len(steps) and abs(steps[k] - i) <= window]
        # A neighbour that is a break itself is no measure of the calm around: in a run of cuts each would hide the next.
        beside = [j for j in beside if not (structure[j] >= 0.6 and colour[j] >= 0.05)]
        if not beside:
            peak[i] = 3.0
            continue
        peak[i] = math.sqrt(structure[i] / max(max(structure[j] for j in beside), 0.03) * colour[i] / max(max(colour[j] for j in beside), 0.008))

    def same_shot(a: int, b: int) -> bool:
        apart, tint = read.between(a, b)
        at = min(b, count - 1)
        return apart <= max(0.30, 1.8 * max(float(usual_structure[at]), 0.05)) and tint <= max(0.07, 3.0 * max(float(usual_colour[at]), 0.01))

    def breaks(i: int) -> bool:
        if not usable[i]:
            return False
        apart, tint = float(structure[i]), float(colour[i])
        # Structure and colour both break, and the step is a clean break, a peak over its neighbours or very
        # large; or it is a great change of colour with a fair one of structure.
        strong = (apart >= 0.55 and tint >= 0.06 and (read.alike[i] < 0.4 or peak[i] >= 1.2 or apart >= 0.65)) or (apart >= 0.45 and tint >= 0.3)
        if read.negative[i]:
            return strong
        return strong or (score[i] >= LEVEL and peak[i] >= 1.3 and apart >= 0.2 and tint >= 0.02)

    starts = {i for i in range(1, count) if breaks(i)}
    flashes: list[dict[str, Any]] = []
    what: dict[int, dict[str, Any]] = {}

    # Runs of flat frames (black, white, one colour): a flash inside a shot, a flash over a cut, or a shot of their own.
    longest = max(8, round(0.3 * fps))
    for first, end in _spans(flat):
        light = float(read.light[first:end].mean())
        kind = "white" if light > WHITE else "black" if light < 35 else "solid"
        starts.difference_update(range(first, min(end + 1, count)))
        before = first - 1
        if before < 0 or end >= count:
            if (before < 0) != (end >= count):
                flashes.append({"from": first, "to": end - 1, "kind": kind, "at": "start" if before < 0 else "end"})
            continue
        if end - first > longest:
            starts.update((first, end))
            what[first] = {"kind": "solid", "colour": kind, "span": (first, end - 1)}
            what[end] = {"kind": "after solid", "span": (first, end - 1)}
            continue
        # A flash may die away over a frame or two of the same picture washed out: look that far for the shot again.
        back = None
        for extra in range(3):
            after = end + extra
            if after >= count or flat[after]:
                break
            if same_shot(before, after) or (extra > 0 and read.between(before, after)[0] <= 0.22):
                back = after
                break
        if back is not None:
            flashes.append({"from": first, "to": back - 1, "kind": kind, "at": "shot"})
            starts.difference_update(range(first, back + 1))
        else:
            starts.add(first)
            what[first] = {"kind": "flash", "colour": kind, "span": (first, end - 1)}
            flashes.append({"from": first, "to": end - 1, "kind": kind, "at": "cut"})

    # A break after which the shot before it goes on within a few frames was a flash or an insert.
    for i in sorted(starts):
        if i not in starts or i in what:
            continue
        for after in range(i + 1, min(count, i + FLASH_FRAMES + 1)):
            if flat[after]:
                continue
            # It must jump back: the frame it returns on differs from the last foreign one.
            apart, tint = read.between(after - 1, after)
            if not held[after] and (apart >= 0.5 * structure[i] or tint >= 0.5 * colour[i]) and same_shot(i - 1, after):
                lit = float(read.light[i:after].mean() - read.light[i - 1])
                kind = "invert" if read.alike[i] < -0.5 else "exposure" if read.alike[i] > 0.6 and abs(lit) > 18 else "insert"
                flashes.append({"from": i, "to": after - 1, "kind": kind, "at": "shot"})
                starts.difference_update(range(i, after + 1))
                break

    # Two breaks one after the other with a frame between them that is a mix of both sides: a dissolve frame,
    # not a shot one frame long. The cut goes to the side the mix shows less of.
    for i in sorted(starts):
        if i in starts and i + 1 in starts and i not in what and i + 1 not in what:
            old, mix, new = read.small[i - 1], read.small[i], read.small[i + 1]
            off, share = min((float(np.abs(mix - (share * old + (1 - share) * new)).mean()), share) for share in (0.2, 0.35, 0.5, 0.65, 0.8))
            if off < 0.6 * min(float(np.abs(mix - old).mean()), float(np.abs(mix - new).mean())):
                keep = i + 1 if share >= 0.5 else i
                starts.discard(i if keep == i + 1 else i + 1)
                what[keep] = {"kind": "blend", "mix": i}

    cuts, moved = _into_transitions(read, sorted(starts), what)
    maybe = []
    for i in range(1, count):
        if i in cuts or not usable[i]:
            continue
        close = (score[i] >= 0.75 * LEVEL and peak[i] >= 1.0) or (structure[i] >= 0.45 and colour[i] >= 0.04)
        if close and structure[i] >= 0.15 and colour[i] >= 0.015 and not any(flash["from"] <= i <= flash["to"] + 1 for flash in flashes):
            maybe.append({"frame": i, "score": round(float(score[i] / LEVEL), 2)})
    return {"cuts": cuts, "what": what, "moved": moved, "flashes": sorted(flashes, key=lambda flash: flash["from"]),
            "maybe": maybe, "score": score, "peak": peak}


def _into_transitions(read: Reading, cuts: list[int], what: dict[int, dict[str, Any]], look: int = 4) -> tuple[list[int], dict[int, int]]:
    """A cut found where a burn, a dip to dark or a blur starts (the same
    picture getting brighter, darker or softer) is moved to the first frame
    inside it that is nearer to the next shot than to the last. Returns the
    cuts and, for the moved ones, where each was found."""
    bounds = [0, *cuts, read.count]
    out, moved = [], {}
    for at, cut in enumerate(cuts):
        last = cut - 1
        out.append(cut)
        if cut in what or cut < 1:
            continue
        lit = float(read.light[cut] - read.light[last])
        if float((read.normal[last] * read.normal[cut]).mean()) <= 0.5:
            continue
        kind = "burn" if lit > 20 else "dark" if lit < -20 else "blur" if read.sharp[cut] < 0.6 * read.sharp[last] else None
        # A frame of the next shot, clear of the transition.
        clear = next((j for j in range(cut + look + 1, min(bounds[at + 2], cut + look + 6)) if not read.held[j] and not read.flat[j]), None)
        if kind is None or clear is None:
            continue
        new = next((j for j in range(cut, clear) if not read.held[j] and not read.flat[j]
                    and read.between(j, clear)[0] < read.between(last, j)[0]), cut)
        ends = max([cut, new, *(j for j in range(cut, clear) if abs(float(read.light[j] - read.light[last])) > 12 or read.sharp[j] < 0.75 * read.sharp[last])])
        what[new] = {"kind": "transition", "transition": kind, "span": (cut, ends)}
        if new != cut:
            moved[new] = cut
            out[-1] = new
    return sorted(set(out)), moved


def _confidence(read: Reading, proposed: dict[str, Any], i: int) -> float:
    """How sure the cut found at frame ``i`` is, 0..1."""
    count, known = read.count, proposed["what"].get(i, {})
    if known.get("kind") in ("flash", "solid", "after solid"):
        # Under a flash or a solid run only the pictures on its two sides can say.
        before, after = i - 1, known["span"][1] + 1
        if before < 0 or after >= count:
            return 0.5
        apart, tint = read.between(before, after)
        return round(_clamp(0.4 + apart + 2 * tint), 2)
    score, peak = float(proposed["score"][i]) / LEVEL, float(proposed["peak"][i])
    apart, tint = float(read.structure[i]), float(read.colour[i])
    sure = 0.25 + 0.3 * _clamp((score - 1) / 1.5) + 0.25 * _clamp((apart - 0.25) / 0.4) + 0.2 * _clamp((peak - 1.3) / 1.2)
    # A cut changes the colours for good: three frames before against three after.
    before = [j for j in range(max(0, i - 4), i) if not read.flat[j]][-3:]
    after = [j for j in range(i, min(count, i + 5)) if not read.flat[j]][:3]
    if before and after:
        lasting = _apart(read.hist[before].mean(axis=0), read.hist[after].mean(axis=0))
        sure += 0.1 if lasting > 0.08 else -0.15 if lasting < 0.025 else 0
    if apart >= 0.55 and tint >= 0.06:
        sure = max(sure, 0.9)
    return round(_clamp(sure), 2)


def cadence(read: Reading, first: int, last: int) -> dict[str, Any]:
    """How many different pictures frames ``first``..``last`` hold, how long
    each is held, the freezes among them, and the rate the footage runs at."""
    frames, fps = last - first + 1, read.fps
    holds = [1]
    for i in range(first + 1, last + 1):
        if read.held[i]:
            holds[-1] += 1
        else:
            holds.append(1)
    frozen = max(6, round(0.25 * fps))
    freezes, at = [], first
    for hold in holds:
        if hold >= frozen:
            freezes.append([at, at + hold - 1])
        at += hold
    stepped = [hold for hold in holds if hold < frozen]
    # A shot may start and end in the middle of a hold.
    inner = stepped[1:-1] if len(stepped) > 4 else stepped
    mean = float(np.mean(inner)) if inner else 1.0
    rate = fps / mean
    nearest = min(RATES, key=lambda known: abs(known - rate))
    even = float(np.std(inner) / np.mean(inner)) if inner else 0.0
    lengths = set(inner)
    if frames < 4:
        pattern = "short"
    elif freezes and sum(b - a + 1 for a, b in freezes) >= 0.6 * frames:
        pattern = "freeze"
    elif len(holds) / frames >= 0.84:
        pattern = "native"
    elif fps >= 50 and 2.3 <= mean <= 2.7 and {2, 3} <= lengths:
        pattern = "pulldown 24 in 60"
    elif 27 <= fps <= 31 and 1.15 <= mean <= 1.35 and lengths <= {1, 2}:
        pattern = "pulldown 24 in 30"
    elif mean >= 1.35 and even <= 0.45:
        pattern = "stepped"
    else:
        pattern = "mixed"
    # A frame that is the mean of its neighbours while they differ: a retime by frame blending, or a dissolve.
    blends = 0
    for i in range(first + 1, last):
        if read.held[i] or read.held[i + 1] or read.flat[i]:
            continue
        old, mix, new = read.small[i - 1], read.small[i], read.small[i + 1]
        nearer = min(float(np.abs(mix - old).mean()), float(np.abs(mix - new).mean()))
        if nearer >= 2.0 and float(np.abs(mix - 0.5 * (old + new)).mean()) < 0.45 * nearer:
            blends += 1
    return {"unique": len(holds), "rate": nearest if abs(nearest - rate) <= 0.07 * nearest else round(rate, 2),
            "pattern": pattern, "holds": holds, "freezes": freezes, "blends": blends}


def _changes(read: Reading, starts: list[int], flashes: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Where the picture turns into another inside a shot: the structure distance between the frames
    ``CHANGE_HALF`` seconds before and after every frame, its peaks far above the film's calm one. Both
    frames lie in one shot and neither is flat or in a flash; a change starts and ends where the distance
    falls below half its peak, moved in by the half window it was measured over."""
    count, fps = read.count, read.fps
    half = max(2, round(CHANGE_HALF * fps))
    if count <= 2 * half + 1:
        return []
    bounds = sorted({0, *starts, count})
    shot_of = np.zeros(count, np.int32)
    for n, (a, b) in enumerate(zip(bounds, bounds[1:])):
        shot_of[a:b] = n
    foreign = read.flat.copy()
    for flash in flashes:
        foreign[flash["from"]:flash["to"] + 1] = True
    # A frame this close to a shot's ends is still the cut's own transition (a blur, a blend), not a change of the shot.
    margin = max(1, half // 2)
    apart = np.full(count, np.nan)
    for i in range(half, count - half):
        a, b = i - half, i + half
        n = shot_of[a]
        if shot_of[b] == n and a - bounds[n] >= margin and bounds[n + 1] - 1 - b >= margin and not foreign[a] and not foreign[b]:
            apart[i] = read.between(a, b)[0]
    known = apart[~np.isnan(apart)]
    if not len(known):
        return []
    bar = max(CHANGE_MIN, CHANGE_TIMES * float(np.percentile(known, 25)))
    reach = max(1, round(CHANGE_APART * fps))
    found = []
    for i in range(half, count - half):
        value = apart[i]
        if np.isnan(value) or value < bar:
            continue
        window = apart[max(0, i - reach):i + reach + 1]
        if value < np.nanmax(window) or any(c["peak"] > i - reach for c in found[-1:]):
            continue
        left = i
        while left - 1 >= 0 and not np.isnan(apart[left - 1]) and apart[left - 1] >= value / 2:
            left -= 1
        right = i
        while right + 1 < count and not np.isnan(apart[right + 1]) and apart[right + 1] >= value / 2:
            right += 1
        first, last = min(i, left + half), max(i, right - half)
        if found and first <= found[-1]["to"]:
            # Two peaks of one change (a card that shrinks, then grows into the next): one change, the stronger peak.
            before = found.pop()
            first, last = min(first, before["frame"]), max(last, before["to"])
            if before["strength"] >= value:
                i, value = before["peak"], before["strength"]
        found.append({"peak": i, "frame": first, "to": last, "t": round(first / fps, 3), "d": round((last + 1 - first) / fps, 3),
                      "strength": round(float(value), 2)})
    return found


def _ground(frame: np.ndarray) -> np.ndarray:
    """The colour most of a frame holds."""
    flat = frame.reshape(-1, 3)
    code = (flat >> 4).astype(np.int32) @ np.array([256, 16, 1], np.int32)
    return flat[code == np.bincount(code, minlength=4096).argmax()].mean(axis=0)


def _another_ground(read: Reading, cut: int) -> bool:
    """Whether the whole ground became another in the one step into ``cut`` (see the module's notes)."""
    before, after = read.frames[cut - 1], read.frames[cut]
    height, width = before.shape[:2]
    deep, wide = height // 8, width // 8
    step = np.abs(after.astype(np.int16) - before).max(axis=2) > RIM_CHANGED
    sides = [float(side.mean()) >= RIM for side in (step[:deep], step[height - deep:], step[:, :wide], step[:, width - wide:])]
    return sum(sides) >= 3 and bool(np.abs(_ground(after) - _ground(before)).max() > GROUND)


def _soft(read: Reading, cut: int) -> float | None:
    """How long the picture goes on turning after a cut, in seconds, when the cut is a fast turn and no hard cut
    (see the module's notes); None for a hard cut."""
    k = max(2, round(SOFT_AFTER * read.fps))
    if cut < 1 or cut + 2 * k >= read.count or _another_ground(read, cut):
        return None
    step, after, then = read.between(cut - 1, cut)[0], read.between(cut, cut + k)[0], read.between(cut + k, cut + 2 * k)[0]
    if after < SOFT_MIN or after < 0.4 * step:
        return None
    # It has turned when what is left of the window ahead no longer changes. Footage that moves never settles: a turn
    # settles within SOFT_LONGEST, or dies down (twice the change of the window after) on its way into the next.
    longest = round(SOFT_LONGEST * read.fps)
    end = next((j for j in range(1, longest) if cut + j + k < read.count and read.between(cut + j, cut + j + k)[0] < SOFT_STILL), None)
    if end is None and after < 2 * then:
        return None
    return round((end or longest) / read.fps, 3)


def _aligned(votes: tuple[np.ndarray, np.ndarray] | None, count: int) -> tuple[np.ndarray, np.ndarray] | None:
    """TransNet V2's two votes, one a frame of ours (its own decode may differ by a frame at the end)."""
    if votes is None:
        return None
    out = []
    for vote in votes:
        vote = np.asarray(vote, np.float32)[:count]
        out.append(np.pad(vote, (0, count - len(vote)), mode="edge") if 0 < len(vote) < count else vote if len(vote) else np.zeros(count, np.float32))
    return out[0], out[1]


def _vote(votes: tuple[np.ndarray, np.ndarray], cut: int) -> tuple[float, float]:
    """TransNet V2's strongest vote for a cut and for a transition around frame ``cut``."""
    a, b = max(0, cut - VOTE_REACH), cut + VOTE_REACH + 1
    return float(votes[0][a:b].max()), float(votes[1][a:b].max())


def _second_voice(read: Reading, proposed: dict[str, Any], votes: tuple[np.ndarray, np.ndarray]) -> tuple[list[int], list[int], list[int]]:
    """Our cuts after TransNet V2's vote: runs it sees as one transition merged into one cut, and the cuts it does not
    see at all taken out. Returns the cuts, the frames merged away and the frames taken out."""
    what, single = proposed["what"], votes[0]
    cuts = sorted(cut for cut in proposed["cuts"] if 0 < cut < read.count)
    runs, merged, vetoed = [], [], []
    for cut in cuts:
        if runs and cut - runs[-1][-1] <= RUN_GAP:
            runs[-1].append(cut)
        else:
            runs.append([cut])
    out = []
    for run in runs:
        if len(run) > 1:
            a, b = max(0, run[0] - VOTE_REACH - 1), min(read.count, run[-1] + VOTE_REACH)
            near = single[a:b]
            # Its peaks: a vote of PEAK or more above the frame after and no lower than the one before (a flat top once).
            peaks = [a + i for i, value in enumerate(near) if value >= PEAK and value >= (near[i - 1] if i else -1)
                     and value > (near[i + 1] if i + 1 < len(near) else -1)]
            if len(peaks) <= 1:
                # One transition: the cut nearest the frame after its peak (where the new shot starts), else the first.
                keep = min(run, key=lambda cut: abs(cut - (peaks[0] + 1))) if peaks else run[0]
                known = what.get(keep)
                if known is None or known.get("kind") in ("cut", "transition", "blend", None):
                    what[keep] = {**(known or {}), "kind": "transition", "transition": "rapid", "span": (run[0], run[-1])}
                merged += [cut for cut in run if cut != keep]
                run = [keep]
        for cut in run:
            flashy = what.get(cut, {}).get("kind") in ("flash", "solid", "after solid")
            if not flashy and "span" not in what.get(cut, {}) and _vote(votes, cut)[0] < VETO and _vote(votes, cut)[1] < VETO_MANY:
                vetoed.append(cut)
            else:
                out.append(cut)
    return out, merged, vetoed


def find_cuts(frames: np.ndarray, fps: float, votes: tuple[np.ndarray, np.ndarray] | None = None) -> dict[str, Any]:
    """The cuts and the shots of a film. ``frames``: RGB, 0..255, shape
    (count, height, width, 3), or grey without the last axis. A cut's
    ``frame`` is the first frame of the new shot. ``votes``: TransNet V2's
    probabilities a frame (transnet.py), a second voice on every cut."""
    read = Reading(np.asarray(frames, np.uint8), fps)
    proposed = _propose(read)
    count, what, moved = read.count, proposed["what"], proposed["moved"]
    votes = _aligned(votes, count)
    merged, vetoed = [], []
    if votes is not None:
        proposed["cuts"], merged, vetoed = _second_voice(read, proposed, votes)
    starts = [0, *(cut for cut in proposed["cuts"] if 0 < cut < count)]
    ends = [*starts[1:], count]
    # Three or more shots in a row, each too short to be watched as a shot, are one burst.
    short = max(3, round(0.17 * fps))
    bursts, at = [], 0
    while at < len(starts):
        run = at
        while run < len(starts) and ends[run] - starts[run] < short:
            run += 1
        if run - at >= 3:
            bursts.append({"from": starts[at], "to": ends[run - 1] - 1, "cuts": starts[at:run]})
        at = max(run, at + 1)
    in_burst = {cut for burst in bursts for cut in burst["cuts"]}
    cuts, shots = [], []
    for start, end in zip(starts, ends):
        shots.append({"from": start, "to": end - 1, "frames": end - start, "t": round(start / fps, 3), **cadence(read, start, end - 1)})
        if start == 0:
            continue
        # A moved cut is as sure as the break it was found at.
        sure = _confidence(read, proposed, moved.get(start, start))
        known = what.get(start, {})
        cut = {"frame": start, "t": round(start / fps, 3), "score": sure, "sure": sure >= SURE, "kind": known.get("kind", "cut")}
        for key in ("colour", "transition", "mix"):
            if key in known:
                cut[key] = known[key]
        if "span" in known:
            cut["span"] = list(known["span"])
        if start in moved:
            cut["found"] = moved[start]
        if start in in_burst:
            cut["burst"] = True
        if cut["kind"] in ("cut", "transition", "blend") and not cut.get("burst") and (turn := _soft(read, start)) is not None:
            cut["soft"], cut["turn"] = True, turn
        if votes is not None:
            cut["transnet"] = round(_vote(votes, start)[0], 2)
            if cut["transnet"] >= SEEN and cut["score"] < cut["transnet"]:
                cut["score"] = cut["transnet"]
                cut["sure"] = cut["score"] >= SURE
        cuts.append(cut)
    maybe = [{**step, "t": round(step["frame"] / fps, 3)} for step in proposed["maybe"]]
    changes = _changes(read, starts[1:], proposed["flashes"])
    for frame in vetoed:
        # A cut TransNet V2 did not see is a change, unless one was found there already.
        if not any(change["frame"] - VOTE_REACH <= frame <= change["to"] + VOTE_REACH for change in changes):
            changes.append({"peak": frame, "frame": frame, "to": frame, "t": round(frame / fps, 3), "d": round(1 / fps, 3),
                            "strength": round(float(read.structure[frame]), 2), "unseen": True})
    changes.sort(key=lambda change: change["frame"])
    second = None if votes is None else {"model": "TransNet V2", "merged": merged, "vetoed": vetoed}
    return {"fps": round(float(fps), 3), "frames": count, "seconds": round(count / fps, 3), "cuts": cuts, "shots": shots,
            "bursts": bursts, "flashes": proposed["flashes"], "maybe": maybe, "changes": changes, "second": second}


def describe(found: dict[str, Any], name: str = "the film") -> str:
    """A film's cuts for an agent: the counts, then a row a shot."""
    cuts, shots = found["cuts"], found["shots"]
    unsure = [cut["frame"] for cut in cuts if not cut["sure"]]
    hidden = sum(flash["at"] == "cut" for flash in found["flashes"])
    changes = found.get("changes") or []
    changed = [f"{change['t']:g}" for change in changes]
    lines = [
        f"cuts of {name} ({found['seconds']:g} s, {found['frames']} frames at {found['fps']:g} fps)",
        f"{len(cuts)} cuts, {len(shots)} shots; {len(unsure)} cuts not sure{' (frames ' + ', '.join(map(str, unsure)) + ')' if unsure else ''}; "
        f"{len(found['bursts'])} bursts; {len(found['flashes'])} flashes, {hidden} of them on a cut; "
        f"{len(found['maybe'])} steps that came close" + (f" (frames {', '.join(str(step['frame']) for step in found['maybe'])})" if found["maybe"] else "")
        + f"; {len(changes)} changes without a cut" + (f" (at {', '.join(changed)} s)" if changes else "")
        + ("" if not found.get("second") else f"; second opinion of {found['second']['model']}: {len(found['second']['merged'])} cuts "
           f"merged into a transition, {len(found['second']['vetoed'])} it did not see taken for changes"),
        " frame       s  frames  unique  cut                       holds",
    ]
    by_frame = {cut["frame"]: cut for cut in cuts}
    for shot in shots:
        cut = by_frame.get(shot["from"])
        said = "start" if cut is None else f"{cut['score']:.2f} {cut.get('colour', '') + ' ' if cut['kind'] in ('flash', 'solid') else ''}{cut['kind']}"
        if cut and not cut["sure"]:
            said += " ?"
        if cut and cut.get("burst"):
            said += ", burst"
        holds = ",".join(map(str, shot["holds"][:12])) + ("..." if len(shot["holds"]) > 12 else "")
        freezes = "".join(f" freeze {a}-{b}" for a, b in shot["freezes"])
        lines.append(f"{shot['from']:6d}  {shot['t']:6.2f}  {shot['frames']:6d}  {shot['unique']:6d}  {said:<24}  {shot['pattern']} {holds}{freezes}")
    lines.append("a cut's frame is the first frame of the new shot; score is how sure it is (below 0.5: look at the frames). "
                 "unique is how many different pictures the shot holds; the steps that came close are no cuts until somebody has looked.")
    return "\n".join(lines)


async def read_video(path: Path) -> tuple[np.ndarray, float]:
    """A video's frames as RGB at WIDTH, and its frame rate."""
    video = await decode.probe(path)
    # Colour is needed for the histograms; the chroma is read in full so a thin coloured line is not lost.
    frames = await decode.frames(path, WIDTH, decode.tall(WIDTH, video, even=False), colour=True, scale="flags=area+accurate_rnd+full_chroma_int")
    return frames, video["average"] or 30.0


async def cut_video(path: Path) -> dict[str, Any]:
    """The cuts and the shots of a video."""
    (frames, fps), votes = await asyncio.gather(read_video(path), transnet.of_video(path))
    return await asyncio.to_thread(find_cuts, frames, fps, votes)
