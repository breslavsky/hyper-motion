"""The dynamics of a film, measured from its pixels, and held against a reference.

A film made after a reference can stand on the reference's cuts and still
feel flat beside it: the reference flashes, shakes, pushes and pans, and the
new film holds still between its cuts. That difference is not an opinion. It
is how often the picture is cut, how often it flashes, how many frames a
second the camera shakes and how far, how much the camera travels, and how
much of the picture changes from frame to frame. This module measures those
six on any video, lists a reference's events with their times (so a film can
put its own on them), and says where a film falls short of its reference.

Ported from the energy map and check of Higgsfield's Katana workflow
(SOURCE.json): the measures, the thresholds and the verdict rule are theirs;
the reading of frames, the shape of the result and the words are ours.

Measured on a grey copy 160 px wide. The camera's movement between two
frames is the shift that lines the whole picture up with itself (phase
correlation). A held frame (a freeze, footage at a lower rate) is skipped and
the shift to the next new picture is spread over the frames it took. A shift
counts as the camera's only when it is reliable, small, away from cuts and
flashes, and the whole picture moved by it (ours): on a drawn
film's one ground the shift found is that of whatever moves on it, a word
that flies in or a card that turns, and Katana's measure, made for footage,
read every such entrance as a shaking camera. So most of the picture's detail
must lie where the shift puts it, and a detail that stayed says the camera
did not move. Shake is what is left of the camera's movement after the smooth
part of it inside one shot is taken away, where the camera goes back and
forth: a move that goes one way and stops is no shake.
"""

from __future__ import annotations

import asyncio
from pathlib import Path
from typing import Any

import numpy as np

from . import decode

# The width the picture is measured at; every pixel threshold below is at this width.
WIDTH = 160
# A frame whose shake is above this is a shake frame.
SHAKE_PX = 1.5
# A camera that moves at least this far a frame is moving.
PAN_PX = 0.5
# Mean change (of 1) below which two frames are the same picture held.
HELD = 0.002
# A phase-correlation peak below this is no reliable whole-frame shift (a subject moving, blur, a flash).
RELIABLE = 0.08
# A shift above this share of the width is the content changing, never the camera shaking.
JUMP = 0.2
# The camera moved when at least this share of the picture's detail lies where the shift puts it (`_explained`), read in
# squares of this many px: a square holds detail from this mean slope on, changed from this mean change on, and is where
# the shift puts it when the shift leaves less than this share of that change.
EXPLAINED, SQUARE, SLOPE, CHANGED, LEFT = 0.5, 10, 0.01, 0.006, 0.6
# A camera's travel is read only where this share of the picture holds detail: a ground of one colour with a word on it
# says nothing of whether the word flew in or the camera passed it. (A shake is told by its going back and forth.)
COVERED = 0.4
# A picture held longer than this many seconds stood still; a shorter hold is footage at a lower rate. A step that at
# least this share of the detail was moved by is a jolt of the camera, however much of the picture it changes, and no cut.
HOLD, JOLT = 0.1, 0.75
# A shake goes back and forth: within SHAKE_REACH seconds around it at least this share of its path is undone.
SHAKE_REACH, UNDONE = 0.15, 0.4
# Samples left out on each side of a cut and of a flash.
GUARD = 1
# How far a luma spike or dip must go to be a flash, and how far it must fall back, within FLASH_FRAMES.
FLASH_RISE, FLASH_FALL, FLASH_FRAMES = 0.12, 0.06, 4
# The share of the reference a film must reach in every measure the reference really uses.
FLOOR = 0.6

# A measure, what it is called, and the level below which a reference "barely uses it".
MEASURES = (
    ("cuts", "cuts a second", 0.5),
    ("flashes", "flashes a second", 0.15),
    ("shake", "shake frames a second", 1.0),
    ("jitter", "shake, px", 0.5),
    ("move", "camera movement, px a frame", 0.5),
    ("motion", "motion in the picture", 0.5),
)
# A stretch of a film is behind its reference when its picture moves less than this share of the reference's at that moment.
BEHIND = 0.5
# A film may not shake more than this beside its reference: more than k times it and more than it plus this much.
TOO_MUCH = {"shake": (1.5, 0.5), "jitter": (1.5, 0.25)}
SHORT = {
    "cuts": "cut where the reference cuts (its `cuts` in the reference map), or as often",
    "flashes": "put flashes where the reference has them (`flashes`: white or black, a few frames each)",
    "shake": "shake the camera in bursts where the reference does (`shakes`), not all the time",
    "jitter": "make the shakes as large as the reference's (`shakes`, their `amp`)",
    "move": "move the camera as the reference does: pans (`pans`), pushes and a punch on its hits (`hits`)",
    "motion": "more happening in the picture in every shot, and shorter holds on a still frame",
}
OVER = {
    "shake": "take the shake out of the shots where the reference does not shake; keep its bursts at its rate",
    "jitter": "the whole picture jumps back and forth further than the reference's does: the moments below say where. Take "
              "those shakes and shoves out, or make them smaller (`amp`) and slower",
}


def _shift(a: np.ndarray, b: np.ndarray, window: np.ndarray) -> tuple[float, float, float]:
    """How far picture ``a`` is moved from ``b`` (x, y in px), and how sure that is."""
    spectrum = np.fft.fft2((a - a.mean()) * window) * np.conj(np.fft.fft2((b - b.mean()) * window))
    spectrum /= np.abs(spectrum) + 1e-9
    peaks = np.fft.ifft2(spectrum).real
    y, x = np.unravel_index(int(np.argmax(peaks)), peaks.shape)
    sure = float(peaks[y, x])
    if y > peaks.shape[0] // 2:
        y -= peaks.shape[0]
    if x > peaks.shape[1] // 2:
        x -= peaks.shape[1]
    return float(x), float(y), sure


def _squares(values: np.ndarray) -> np.ndarray:
    """The mean of every whole square of a picture."""
    rows, cols = values.shape[0] // SQUARE, values.shape[1] // SQUARE
    return values[:rows * SQUARE, :cols * SQUARE].reshape(rows, SQUARE, cols, SQUARE).mean(axis=(1, 3))


def _slope(picture: np.ndarray) -> np.ndarray:
    down, across = np.gradient(picture)
    return np.abs(down) + np.abs(across)


def _explained(before: np.ndarray, after: np.ndarray, x: float, y: float) -> tuple[float, float]:
    """The share of a picture's detail that lies where a shift by (x, y) of the picture before puts it, and the share of
    the picture that holds detail. Squares the shift brings in from outside the frame are not asked."""
    dx, dy = round(x), round(y)
    detailed = np.maximum(_squares(_slope(before)), _squares(_slope(after))) > SLOPE
    still = _squares(np.abs(after - before))
    shifted = _squares(np.abs(after - np.roll(before, (dy, dx), (0, 1))))
    rows, cols = detailed.shape
    top, left = np.arange(rows)[:, None] * SQUARE, np.arange(cols)[None, :] * SQUARE
    inside = (top >= dy) & (top + SQUARE <= after.shape[0] + min(0, dy)) & (left >= dx) & (left + SQUARE <= after.shape[1] + min(0, dx))
    asked = detailed & inside
    if not asked.any():
        return 0.0, 0.0
    return float(((still >= CHANGED) & (shifted < LEFT * still))[asked].mean()), float(detailed.mean())


def _smooth(values: np.ndarray, span: int = 5) -> np.ndarray:
    """A centred moving average that does not sink toward zero at the ends."""
    weights = np.ones(min(span, len(values)))
    return np.convolve(values, weights, mode="same") / np.convolve(np.ones(len(values)), weights, mode="same")


def flashes(luma: np.ndarray) -> list[tuple[int, int, str]]:
    """Spikes and dips of the picture's brightness that fall back within a few
    frames: ``(first frame, frames, "white" | "black")``."""
    found, count, i = [], len(luma), 0
    while i < count:
        around = np.r_[luma[max(0, i - 6):i], luma[i + 1:min(count, i + 7)]]
        base = float(np.median(around)) if len(around) else float(luma[i])
        for kind, sign in (("white", 1), ("black", -1)):
            if sign * (luma[i] - base) > FLASH_RISE:
                j = i
                while j < min(count, i + FLASH_FRAMES) and sign * (luma[j] - base) > FLASH_FALL:
                    j += 1
                # A flash comes back to where the light was. A cut from a dark shot to a bright one is a
                # step that stays, and Katana's rule, which stops here, calls it a flash.
                before, after = luma[max(0, i - 6):i], luma[j:j + 6]
                back = len(before) == 0 or len(after) == 0 or abs(float(np.median(after)) - float(np.median(before))) < 0.5 * abs(float(luma[i]) - float(np.median(before)))
                if j < min(count, i + FLASH_FRAMES + 1) and back:
                    found.append((i, j - i, kind))
                    i = j - 1
                    break
        i += 1
    return found


def _runs(mask: np.ndarray, gap: int = 2, least: int = 2) -> list[tuple[int, int]]:
    """Stretches where the mask holds, bridged over gaps of up to ``gap`` samples."""
    found, i, count = [], 0, len(mask)
    while i < count:
        if not mask[i]:
            i += 1
            continue
        j = i
        while j < count and (mask[j] or (j + 1 < count and mask[j + 1:j + 1 + gap].any())):
            j += 1
        if j - i >= least:
            found.append((i, j))
        i = j + 1
    return found


def measure(frames: np.ndarray, fps: float) -> dict[str, Any]:
    """Every frame's brightness, its change from the frame before, and the
    camera's movement and shake between them. ``frames``: grey, 0..255, shape
    (count, height, WIDTH). Sample ``i`` of ``change`` is the step into frame ``i + 1``."""
    if len(frames) < 3:
        raise ValueError("too few frames to measure")
    pictures = frames.astype(np.float32) / 255.0
    window = np.outer(np.hanning(pictures.shape[1]), np.hanning(pictures.shape[2])).astype(np.float32)
    luma = pictures.mean(axis=(1, 2)).astype(np.float64)
    change, moved, sure, whole, covered = [], [], [], [], []
    jolted = np.zeros(len(pictures) - 1, bool)
    held, held_at = pictures[0], 0
    for i in range(1, len(pictures)):
        step = float(np.abs(pictures[i] - pictures[i - 1]).mean())
        change.append(step)
        if step < HELD:
            moved.append((np.nan, np.nan))
            sure.append(0.0)
            whole.append(False)
            covered.append(False)
            continue
        x, y, peak = _shift(pictures[i], held, window)
        rest = x == 0 and y == 0
        there, detail = (1.0, 1.0) if rest else _explained(held, pictures[i], x, y)
        whole.append(there >= EXPLAINED)
        jolted[i - 1] = not rest and there >= JOLT and peak >= RELIABLE and np.hypot(x, y) <= JUMP * WIDTH
        covered.append(detail >= COVERED)
        frames_taken = i - held_at
        if frames_taken > max(2, round(HOLD * fps)):
            frames_taken = 1   # It stood still and then moved, all of it in this frame.
        moved.append((x / frames_taken, y / frames_taken))
        sure.append(peak)
        held, held_at = pictures[i], i
    change, moved, sure = np.array(change), np.array(moved, dtype=np.float64), np.array(sure)
    # A break is a step where the whole picture changes: a cut, or the way into or out of a flash.
    broke = (change > max(0.12, 6 * (float(np.median(change)) + 1e-6))) & ~jolted
    flashed = flashes(luma)
    samples = len(change)
    left_out = np.zeros(samples, bool)
    for at in np.flatnonzero(broke):
        left_out[max(0, at - GUARD):at + GUARD + 1] = True
    cut = broke.copy()
    for first, count, _ in flashed:
        left_out[max(0, first - 1 - GUARD):min(samples, first + count + GUARD)] = True
        # A flash is counted as a flash, not as two cuts (ours: Katana counts both).
        cut[max(0, first - 1):min(samples, first + count)] = False
    known = np.isfinite(moved).all(axis=1)
    distance = np.hypot(*np.nan_to_num(moved).T)
    looked = known & ~left_out & (sure >= RELIABLE) & (distance <= JUMP * WIDTH)
    valid = looked & np.array(whole, bool)
    travel = valid & np.array(covered, bool)
    shake = np.zeros(samples)
    reach = max(2, round(SHAKE_REACH * fps))
    # Shake is what is left of the camera's movement when the smooth part of it inside one shot is taken away.
    edges = [0, *(int(at) + 1 for at in np.flatnonzero(broke)), samples]
    for start, end in zip(edges[:-1], edges[1:]):
        inside = np.flatnonzero(valid[start:end]) + start
        if len(inside) < 3:
            valid[inside] = False
            continue
        steady = np.vstack([_smooth(moved[inside, axis]) for axis in (0, 1)]).T
        left_over = np.hypot(*(moved[inside] - steady).T)
        for n, i in enumerate(inside):
            around = moved[inside[np.abs(inside - i) <= reach]]
            path = float(np.hypot(*around.T).sum())
            if path > 0 and 1 - float(np.hypot(*around.sum(axis=0))) / path >= UNDONE:
                shake[i] = left_over[n]
    return {"fps": float(fps), "count": len(pictures), "height": pictures.shape[1], "luma": luma, "change": change,
            "cut": cut, "broke": broke, "flashes": flashed, "moved": np.where(known[:, None], moved, 0.0), "looked": looked, "valid": valid, "travel": travel, "shake": shake}


def rates(measured: dict[str, Any]) -> dict[str, float]:
    """The six measures of a film, each a rate or a mean: what a film is held to."""
    seconds = measured["count"] / measured["fps"]
    valid, uncut, looked = measured["valid"], ~measured["broke"], measured["looked"]
    distance = np.hypot(measured["moved"][:, 0], measured["moved"][:, 1])

    def mean(values: np.ndarray, where: np.ndarray) -> float:
        return float(values[where].mean()) if where.any() else 0.0

    # Where something moved and not the whole picture, the camera is at rest.
    return {
        "seconds": round(seconds, 2),
        "cuts": round(float(measured["cut"].sum()) / seconds, 2),
        "flashes": round(len(measured["flashes"]) / seconds, 2),
        "shake": round(float(((measured["shake"] > SHAKE_PX) & valid).sum()) / seconds, 2),
        "jitter": round(mean(np.where(valid, measured["shake"], 0.0), looked), 2),
        "move": round(mean(np.where(measured["travel"], distance, 0.0), looked), 2),
        "motion": round(mean(measured["change"], uncut) * 100, 2),
        # The share of frames the camera's movement could be read from.
        "read": round(float(looked.mean()), 2),
    }


def events(measured: dict[str, Any]) -> dict[str, list]:
    """Where the film's dynamics are: its cuts, flashes, shake bursts, pans
    and hits, in seconds. Distances are shares of the frame, so they hold for
    any size: a shake's ``amp`` of the width, a pan's ``dx``, ``dy`` of the
    width and of the height a second."""
    fps, valid, change, moved = measured["fps"], measured["valid"], measured["change"], measured["moved"]

    def at(frame: int) -> float:
        return round(frame / fps, 3)

    found: dict[str, list] = {"cuts": [at(int(i) + 1) for i in np.flatnonzero(measured["cut"])], "flashes": [], "shakes": [], "pans": [], "hits": []}
    in_flash: set[int] = set()
    for first, count, kind in measured["flashes"]:
        in_flash.update(range(first - 1, first + count + 1))
        found["flashes"].append({"t": at(first), "frames": count, "kind": kind})
    for start, end in _runs((measured["shake"] > SHAKE_PX) & valid, least=3):
        found["shakes"].append({"t": at(start), "d": round((end - start) / fps, 3), "amp": round(float(measured["shake"][start:end].mean()) / WIDTH, 4)})
    steady = np.vstack([_smooth(np.where(measured["travel"], moved[:, axis], 0.0), 9) for axis in (0, 1)]).T
    for start, end in _runs((np.hypot(*steady.T) > PAN_PX) & measured["travel"], gap=3, least=max(2, int(0.3 * fps))):
        found["pans"].append({"t": at(start), "d": round((end - start) / fps, 3),
                              "dx": round(float(steady[start:end, 0].mean()) / WIDTH * fps, 3),
                              "dy": round(float(steady[start:end, 1].mean()) / measured["height"] * fps, 3)})
    # A hit: the picture changes much more than it usually does, more than at any moment around it, with no cut and no flash.
    level = max(2.5 * float(np.median(change)), float(np.percentile(change, 90)))
    for i in range(1, len(change) - 1):
        if not measured["broke"][i] and change[i] > level and change[i] >= change[max(0, i - 3):i + 4].max() and (i + 1) not in in_flash:
            found["hits"].append(at(i + 1))
    return found


def mapped(measured: dict[str, Any]) -> dict[str, Any]:
    """A film's dynamics as one record: its rates, its events, and how much
    of the picture changes in every half second."""
    step = max(1, round(measured["fps"] / 2))
    change = measured["change"]
    return {"fps": round(measured["fps"], 3), "rates": rates(measured), "events": events(measured),
            "energy": [round(float(change[i:i + step].mean()) * 100, 2) for i in range(0, len(change), step)]}


def compare(reference: dict[str, float], film: dict[str, float], floor: float = FLOOR) -> dict[str, Any]:
    """A film's rates against its reference's. A measure the reference really
    uses must reach ``floor`` of it; shake may not go far above it. Every
    measure the film fails comes with what to do about it."""
    rows, fails = [], []
    for key, label, barely in MEASURES:
        theirs, ours = reference[key], film[key]
        ratio = round(ours / theirs, 2) if theirs >= barely else None
        verdict = "unused" if ratio is None else ("ok" if ratio >= floor else "short")
        if verdict == "short":
            fails.append({"measure": key, "label": label, "verdict": "short", "ratio": ratio, "fix": SHORT[key]})
        if key in TOO_MUCH and ours > max(TOO_MUCH[key][0] * theirs, theirs + TOO_MUCH[key][1]):
            verdict = "too much"
            fails.append({"measure": key, "label": label, "verdict": "too much", "ratio": ratio, "fix": OVER[key]})
        rows.append({"measure": key, "label": label, "reference": theirs, "film": ours, "ratio": ratio, "verdict": verdict})
    return {"ok": not fails, "floor": floor, "rows": rows, "fails": fails}


def by_second(measured: dict[str, Any]) -> list[float]:
    """Motion in the picture second by second, cuts left out, on the scale of `rates`' motion."""
    fps, change, cut = measured["fps"], measured["change"], measured["cut"]
    out = []
    for second in range(int(len(change) / fps)):
        low, high = round(second * fps), round((second + 1) * fps)
        kept = change[low:high][~cut[low:high].astype(bool)]
        out.append(round(float(kept.mean()) * 100, 2) if len(kept) else 0.0)
    return out


def behind(reference: dict[str, Any], film: dict[str, Any], share: float = BEHIND, most: int = 8) -> list[dict[str, Any]]:
    """The stretches of a film that move less than `share` of what its reference does at the same
    moment: [{"from", "to", "reference", "film"}], the largest lack first. Ours, not Katana's: its
    check stops at the rates. A film of another length than its reference is held to it by shares
    of the length, as a cut scaled to that length lays it."""
    theirs, ours = by_second(reference), by_second(film)
    if not theirs or not ours:
        return []
    scale = len(theirs) / len(ours) if abs(len(theirs) - len(ours)) > 0.05 * len(theirs) else 1.0
    quiet = next(barely for key, _label, barely in MEASURES if key == "motion")
    slow = []
    for second, moved in enumerate(ours):
        at = min(len(theirs) - 1, int(second * scale))
        if scale == 1.0 and second >= len(theirs):
            break
        slow.append(theirs[at] >= quiet and moved < share * theirs[at])
    runs = []
    for second, lacking in enumerate(slow):
        if not lacking:
            continue
        if runs and runs[-1]["to"] == second:
            runs[-1]["to"] = second + 1
        else:
            runs.append({"from": second, "to": second + 1})
    for run in runs:
        seconds = range(run["from"], run["to"])
        run["film"] = round(sum(ours[i] for i in seconds) / len(seconds), 2)
        run["reference"] = round(sum(theirs[min(len(theirs) - 1, int(i * scale))] for i in seconds) / len(seconds), 2)
    runs.sort(key=lambda run: -(run["reference"] - run["film"]) * (run["to"] - run["from"]))
    return sorted(runs[:most], key=lambda run: run["from"])


def shaking(reference: dict[str, Any], film: dict[str, Any], most: int = 8) -> list[dict[str, Any]]:
    """Where a film shakes more than its reference at the same moment: [{"from", "to", "px"}] in seconds of the film,
    `px` the mean shake at the measuring width, the largest first in what they add up to, then in time. A rate says a
    film shakes too much; an agent needs to know when, or it measures the film itself. A frame is said when its jump is larger than the reference's
    within a quarter second of the same moment allows (TOO_MUCH's jitter): a film whose cards turn where the reference's
    do jumps at the reference's own moments, and leaving out every moment the reference shakes at all left a film that
    failed with nothing to look at (a trial agent then spent 20 minutes measuring it); `jumps` says the
    film's largest when none stands out so. A film of another length is held to it by shares of the length."""
    fps, theirs_fps = film["fps"], reference["fps"]
    theirs = np.where((reference["shake"] > SHAKE_PX) & reference["valid"], reference["shake"], 0.0)
    scale = (reference["count"] / theirs_fps) / max(1e-6, film["count"] / fps)
    near = int(round(0.25 * theirs_fps))
    times, plus = TOO_MUCH["jitter"]
    alone = (film["shake"] > SHAKE_PX) & film["valid"]
    for i in np.flatnonzero(alone):
        at = int(round(i / fps * scale * theirs_fps))
        local = float(theirs[max(0, at - near):at + near + 1].max(initial=0.0))
        if local > 0 and film["shake"][i] <= max(times * local, local + plus):
            alone[i] = False

    return _shake_runs(film, alone, most)


def jumps(film: dict[str, Any], most: int = 8) -> list[dict[str, Any]]:
    """Every run of a film's shake frames, the largest first, then in time: where a film too shaky against its reference
    jumps when no moment of it jumps further than the reference's at the same moment (`shaking`)."""
    return _shake_runs(film, (film["shake"] > SHAKE_PX) & film["valid"], most)


def _shake_runs(film: dict[str, Any], mask: np.ndarray, most: int) -> list[dict[str, Any]]:
    fps = film["fps"]
    runs = [{"from": round(start / fps, 2), "to": round(end / fps, 2), "px": round(float(film["shake"][start:end].mean()), 2)}
            for start, end in _runs(mask, least=2)]
    runs.sort(key=lambda run: -(run["to"] - run["from"]) * run["px"])
    return sorted(runs[:most], key=lambda run: run["from"])


def what_moves(runs: list[dict[str, Any]], moments: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Each run of `shaking` with what the film's moments (derived/internal/film/moments.json: the kit's pieces with when
    they start and land) say moves then: its scene and the pieces under way, as `what`."""
    scenes = sorted((m for m in moments if m.get("kind") == "scene"), key=lambda m: m.get("t", 0))
    out = []
    for run in runs:
        scene = next((m for m in reversed(scenes) if m.get("t", 0) <= run["from"] + 1e-6), None)
        pieces = []
        for m in moments:
            if m.get("kind") == "scene" or not (m.get("t", 0) - 0.05 <= run["to"] and m.get("lands", m.get("t", 0)) + 0.35 >= run["from"]):
                continue
            said = f'{m["kind"]} "{m["label"]}"' if m.get("label") else str(m["kind"])
            if said not in pieces:
                pieces.append(said)
        where = f'scene "{scene.get("label") or scene.get("scene")}"' if scene else ""
        what = ", ".join(pieces[:5])
        out.append({**run, "what": ": ".join(part for part in (where, what) if part)})
    return out


def describe_map(found: dict[str, Any], name: str = "the reference") -> str:
    """A reference's dynamics for an agent: the rates to keep, then second by second what happens."""
    rate, happened = found["rates"], found["events"]
    seconds = rate["seconds"]
    kinds = {kind: sum(flash["kind"] == kind for flash in happened["flashes"]) for kind in ("white", "black")}
    moving = sum(pan["d"] for pan in happened["pans"]) / seconds if seconds else 0
    lines = [
        f"dynamics of {name} ({seconds:g} s at {found['fps']:g} fps)",
        f"a second: {rate['cuts']:g} cuts, {rate['flashes']:g} flashes (white {kinds['white']}, black {kinds['black']}), "
        f"{rate['shake']:g} shake frames, {round(len(happened['hits']) / seconds, 2) if seconds else 0:g} hits; the camera moves {moving:.0%} of the time",
        "second  cuts  flashes  shakes  pans  hits  energy",
    ]
    energy = found["energy"]
    top = max(energy) if energy and max(energy) > 0 else 1
    for second in range(int(np.ceil(seconds))):
        def inside(t: float, second: int = second) -> bool:
            return second <= t < second + 1

        cut = sum(inside(t) for t in happened["cuts"])
        flash = [f for f in happened["flashes"] if inside(f["t"])]
        shook = [s for s in happened["shakes"] if inside(s["t"])]
        pans = [p for p in happened["pans"] if inside(p["t"])]
        hit = sum(inside(t) for t in happened["hits"])
        arrows = "".join(("→" if p["dx"] > 0 else "←") if abs(p["dx"]) >= abs(p["dy"]) else ("↓" if p["dy"] > 0 else "↑") for p in pans)
        bar = "▁▂▃▄▅▆▇█"[min(7, int(max(energy[2 * second:2 * second + 2] or [0]) / top * 7.99))]
        lines.append(f"{second:6d}  {cut or '':>4}  {len(flash) or '':>7}  {len(shook) or '':>6}  {arrows:<4}  {hit or '':>4}  {bar}")
    lines.append("times of every event are in the saved file: cuts, flashes {t, frames, kind}, shakes {t, d, amp}, pans {t, d, dx, dy}, hits. "
                 "Keep the rates and the kinds; put each event on your own film's action and beats.")
    return "\n".join(lines)


def describe_check(result: dict[str, Any]) -> str:
    """A film against its reference, for an agent: a row a measure, then what to do about each one it fails."""
    lines = [f"dynamics against the reference (a film must reach {result['floor']:g} of every measure the reference uses)"]
    for row in result["rows"]:
        ratio = "" if row["ratio"] is None else f"{row['ratio']:.2f}x"
        verdict = {"ok": "ok", "short": "SHORT", "too much": "TOO MUCH", "unused": "the reference barely uses it"}[row["verdict"]]
        if row["verdict"] == "unused" and row["measure"] in TOO_MUCH:
            verdict = "ok"   # a shake the reference barely has is held only by how much more of it the film has
        lines.append(f"  {row['label']:28} reference {row['reference']:7.2f}  film {row['film']:7.2f}  {ratio:>6}  {verdict}")
    for fail in result["fails"]:
        lines.append(f"  {fail['label']} ({fail['verdict']}): {fail['fix']}")
    if result.get("behind"):
        lines.append("  where the picture moves less than half of what the reference does at the same moment (seconds of the film):")
        for run in result["behind"]:
            lines.append(f"    {run['from']:3d}-{run['to']:<3d} s  reference {run['reference']:5.2f}  film {run['film']:5.2f}")
        lines.append("  in each of these something must change over most of the frame: a move across it, a flood of colour, a wall or a "
                     "camera that travels; a small thing that settles on an empty ground reads as a still frame. A slow push of the "
                     "whole scene does not close it.")
    if result.get("shaking"):
        lines.append("  where the film's picture jumps further than the reference's at the same moment (seconds of the film), each with what moves there:")
        for run in result["shaking"]:
            moving = f"  {run['what']}" if run.get("what") else ""
            lines.append(f"    {run['from']:6.2f}-{run['to']:<6.2f} s  {run['px']:.1f} px{moving}")
        lines.append("  a shake is everything in the picture jumping and coming back within a few frames: a shake or a shove of the "
                     "camera, or of a group that holds nearly all of it. One thing that flies in, turns or lands is none.")
    if result["ok"]:
        lines.append("the film moves as its reference does")
    return "\n".join(lines)


async def measure_video(path: Path) -> dict[str, Any]:
    """Decode a video's picture at WIDTH and measure it."""
    video = await decode.probe(path)
    frames = await decode.frames(path, WIDTH, decode.tall(WIDTH, video))
    return await asyncio.to_thread(measure, frames, video["average"] or 30.0)


async def map_video(path: Path) -> dict[str, Any]:
    """The dynamics of a video: its rates and its events."""
    return mapped(await measure_video(path))


async def check_videos(reference: Path, film: Path, floor: float = FLOOR) -> dict[str, Any]:
    """A rendered film against its reference."""
    theirs, ours = await asyncio.gather(measure_video(reference), measure_video(film))
    result = compare(rates(theirs), rates(ours), floor)
    # A rate says a film moves too little; an agent needs to know when. Only for a film that fails
    # on motion: one that passes has nothing to be sent back to.
    short = any(fail["measure"] == "motion" and fail["verdict"] == "short" for fail in result["fails"])
    shakes = any(fail["measure"] in TOO_MUCH and fail["verdict"] == "too much" for fail in result["fails"])
    return {**result, "reference": rates(theirs), "film": rates(ours), "behind": behind(theirs, ours) if short else [],
            "shaking": (shaking(theirs, ours) or jumps(ours)) if shakes else []}
