"""What happens in every place of a reference video, said so a film can be made like it.

The places come from lay.py (``derived/reference/<name>.cut.json``): where the picture cuts or turns. For
each place code measures what code can measure on the frame where the place has settled (four fifths in):
its colours and the box of what stands on the ground (a card, a pill, a window: the pixels unlike the
frame's border), and the text on it when the caller has a reader of text (OCR). Then a vision model is
given every place's frames in order (about 15 a second) with those measures and the place's events, and
says what is on screen, what it is made of (drawn, filmed or generated: what a film like it draws in code
and what it needs footage for), how it comes and goes, what moves in it, what the pointer does, the trick
of the video in one line, and a prompt of it with its own words as placeholders. Times, text, colours and
boxes are the measures': the model only reads what moves.

This module is the part with no model in it: the frames, the measures, the question and the reading of the
answer. Who asks the model is the caller's: deep.py of this package asks one on fal.ai with the user's own
key; Motion Fab's worker asks its own and bills it.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Awaitable, Callable

import numpy as np

from . import decode

STRIP_FPS, STRIP_MAX, TILE = 15, 16, 360
SETTLED = 0.8          # where in a place its picture has settled
SHORTEST = 0.2         # a place shorter than this (a flash, a burst frame) is not described
ATTEMPTS, ATTEMPT_S = 2, 240
MADE_OF = ("drawn", "filmed", "generated", "mixed")   # what a place's picture is made of
REQUIRED = ("trick", "kind", "frame", "palette", "pointer", "places", "prompt")

INSTRUCTION = """You are given a short video taken apart by code: its places (the stretches between the moments the picture
changes: a cut, or a `change` where one picture turns into the next with no cut), and for every place a strip of its
frames in order (about 15 a second, each labelled with its time), the text measured on its settled frame (OCR, boxes as
shares of the frame: x, y, w, h; empty when no OCR was run: then read all text by eye into `text_seen`), its dominant colours and the box of what stands on its ground (measured), and the
events code found in it (`turn`: seconds the picture takes to turn into this one; flashes, shakes, pans, hits).

Describe exactly what happens, place by place, so that someone who never saw the video could rebuild its picture and
its motion. Look at every frame of every strip. Rules:

- Times, text, colours and boxes come from MEASURED. Never invent text: quote the OCR lines (fix an obvious OCR slip and
  say so in `text_fixed`); text you can see that OCR missed is `text_seen`, read by eye.
- Say what moves and how: what enters, from where, how it grows, what is typed, what the pointer does (where it travels,
  what it clicks, when), what leaves, and how the place turns into the next one.
- Say what each place is made of, `made_of`: `drawn` (type, shapes, interface, charts, illustration, 2D graphics, 3D that
  code can draw), `filmed` (a camera's footage of people, places or products; a photo), `generated` (an image or video
  model's footage, a rendered 3D scene with materials and light that code cannot draw), `mixed` (footage with graphics
  over it or beside it: say in `on_screen` which part is which). When you cannot tell filmed from generated, choose the
  likelier and say so in `unsure`.
- Positions as shares of the frame. Say what you are unsure of in `unsure`. No praise, no guesses beyond the frames.

Answer with one JSON object:
{
  "trick": "The trick of this video is <the device> on <what timing or structure> so that <what the viewer gets>.",
  "kind": "ui-walkthrough | kinetic-type | footage-montage | product | character | other",
  "frame": {"aspect": "1:1", "ground": "<what the background is, its colour>"},
  "palette": [{"hex": "#...", "role": "ground | card | text | accent | dark-ui | other"}],
  "type": [{"role": "headline | body | ui", "looks_like": "<a class: geometric sans, ...>", "weight": "...", "case": "..."}],
  "pointer": {"present": true, "looks": "<arrow, hand...>", "clicks": [{"t": 0.0, "on": "<what>"}]},
  "places": [{"n": 0, "start": 0.0, "end": 0.0, "made_of": "drawn | filmed | generated | mixed", "on_screen": "<what the viewer sees settled>",
              "text": ["<measured lines, in reading order>"], "text_fixed": [], "text_seen": [],
              "enters": "<how it arrives: morph from the previous shape, pop, slide, cut>",
              "inside": ["<t: what moves>"], "leaves": "<how it turns into the next>", "unsure": []}],
  "sound": "<what the measured music grid says; you do not hear it>",
  "prompt": "<120-220 words, English: a motion-design agent asked for this video with another product in it: the frame, the ground, the look, the order of places with their seconds, what each shows (the kind of element and its job, the video's own words replaced by <placeholders>), how each turns into the next, the pointer's clicks, the rhythm. Name no brand of the video.>"
}"""


class DescribeError(RuntimeError):
    pass


async def _run(*argv: str) -> bytes:
    try:
        return await decode.run(*argv)
    except RuntimeError as exc:
        raise DescribeError(str(exc)) from exc


def place_spans(cut: dict[str, Any]) -> list[dict[str, Any]]:
    """The places worth describing, each with its span in the reference's seconds."""
    places = cut.get("places") or []
    out = []
    for i, p in enumerate(places):
        t0 = float(p["ref"])
        t1 = float(places[i + 1]["ref"]) if i + 1 < len(places) else float(cut["seconds"])
        if t1 - t0 >= SHORTEST:
            out.append({**p, "t0": round(t0, 3), "t1": round(t1, 3)})
    return out


def strip_times(t0: float, t1: float) -> list[float]:
    """Frames of a place in order, 15 a second, fewer and evenly when it is long; the first on its start."""
    step = max(1 / STRIP_FPS, (t1 - t0) / STRIP_MAX)
    return [round(t0 + k * step, 3) for k in range(STRIP_MAX) if t0 + k * step < t1 - 0.01] or [round(t0, 3)]


def ground_box(rgb: np.ndarray) -> dict[str, Any] | None:
    """The box of what stands on the frame's ground: the largest thing unlike its border's colour (a card, a pill, a
    window), as shares of the frame, with the ground's colour; None when the whole frame is a picture. A soft shadow
    is taken with it: a white card on a light page differs from it no more than its shadow does."""
    h, w = rgb.shape[:2]
    border = np.concatenate([rgb[0], rgb[-1], rgb[:, 0], rgb[:, -1]]).astype(np.float32)
    ground = np.median(border, axis=0)
    if float(np.mean(np.abs(border - ground).max(axis=1) > 12)) > 0.2:
        return None   # the border is no one colour: a photo or footage, no ground
    from scipy import ndimage

    unlike = np.abs(rgb.astype(np.float32) - ground).max(axis=2) > 12
    # The largest thing standing there, not everything: a pointer or a stray label beside a card is no part of its box.
    labels, count = ndimage.label(ndimage.binary_closing(unlike, iterations=2))
    if not count:
        return None
    sizes = ndimage.sum(unlike, labels, range(1, count + 1))
    biggest = int(np.argmax(sizes)) + 1
    if sizes[biggest - 1] < 0.002 * h * w:
        return None
    ys, xs = ndimage.find_objects((labels == biggest).astype(np.int32))[0]
    x0, x1, y0, y1 = xs.start, xs.stop, ys.start, ys.stop
    return {"box": [round(float(x0) / w, 3), round(float(y0) / h, 3), round(float(x1 - x0) / w, 3), round(float(y1 - y0) / h, 3)],
            "ground": "#%02x%02x%02x" % tuple(int(v) for v in ground)}


def colours(rgb: np.ndarray, k: int = 5) -> list[dict[str, Any]]:
    """The frame's most common colours (16 levels a channel), with their shares."""
    px = rgb.reshape(-1, 3)[:: max(1, rgb.shape[0] * rgb.shape[1] // 40000)].astype(np.int32)
    q = (px // 16)
    keys = q[:, 0] * 256 + q[:, 1] * 16 + q[:, 2]
    found, counts = np.unique(keys, return_counts=True)
    out = []
    for key, count in sorted(zip(found, counts), key=lambda kc: -kc[1])[:k]:
        mean = px[keys == key].mean(axis=0)
        out.append({"hex": "#%02x%02x%02x" % tuple(int(v) for v in mean), "share": round(float(count) / len(px), 3)})
    return out


def describe(found: dict[str, Any], name: str) -> str:
    """The description for an agent: the trick, the pointer, a few lines a place, where the whole is."""
    lines = [f"description of {name}: {found.get('trick', '')}",
             f"kind {found.get('kind')}; frame {json.dumps(found.get('frame'), ensure_ascii=False)}"]
    pointer = found.get("pointer") or {}
    if pointer.get("present"):
        clicks = ", ".join(f"{float(c.get('t', 0)):g} s {c.get('on')}" for c in pointer.get("clicks") or [])
        lines.append(f"pointer: {pointer.get('looks', '')}; clicks: {clicks or 'none'}")
    for p in found.get("places") or []:
        # A description kept from before the places said what they are made of, and a word that is none of these, say nothing.
        made = f" [{p['made_of']}]" if p.get("made_of") in MADE_OF else ""
        lines.append(f"#{p.get('n')} {float(p.get('start', 0)):g}-{float(p.get('end', 0)):g} s{made}: {p.get('on_screen', '')}")
        lines.append(f"   enters: {p.get('enters', '')}; leaves: {p.get('leaves', '')}")
        for step in p.get("inside") or []:
            lines.append(f"   {step}")
    return "\n".join(lines)




async def measure(video: Path, cut: dict[str, Any], work: Path,
                  read_text: Callable[[list[Path]], Awaitable[list[dict[str, Any]]]] | None = None) -> tuple[list[dict[str, Any]], list[Path]]:
    """Every place's frames in a strip, and the measures of its settled frame. ``read_text`` reads the text of
    pictures, one answer a picture: {"lines": [{"text", "box", "confidence"}]}; without it no text is measured."""
    from PIL import Image

    work.mkdir(parents=True, exist_ok=True)
    places, strips, keys = place_spans(cut), [], []
    for p in places:
        times = strip_times(p["t0"], p["t1"])
        sel = "+".join(f"between(t\\,{t - 0.004:.3f}\\,{t + 0.012:.3f})" for t in times)
        cols = min(8, len(times))
        strip = work / f"place-{p['n']:02d}.jpg"
        await _run("ffmpeg", "-v", "error", "-y", "-i", str(video), "-vf",
                   f"select='{sel}',scale={TILE}:-2,drawtext=text='%{{pts\\:hms}}':x=4:y=4:fontsize=18:fontcolor=red:box=1:boxcolor=white@0.7,"
                   f"tile={cols}x{-(-len(times) // cols)}:padding=3:color=gray", "-frames:v", "1", "-fps_mode", "passthrough", str(strip))
        key = work / f"key-{p['n']:02d}.png"
        at = p["t0"] + (p["t1"] - p["t0"]) * SETTLED
        await _run("ffmpeg", "-v", "error", "-y", "-ss", f"{at:.3f}", "-i", str(video), "-frames:v", "1", str(key))
        p["strip_times"] = times
        strips.append(strip)
        keys.append(key)
    texts = await read_text(keys) if read_text else [{} for _ in keys]
    for p, key, read in zip(places, keys, texts):
        rgb = np.asarray(Image.open(key).convert("RGB"))
        p["measured"] = {"text": [{"text": ln["text"], "box": ln["box"]} for ln in read.get("lines", []) if ln.get("confidence", 1) >= 0.6],
                         "colours": colours(rgb), "stands": ground_box(rgb)}
    return places, strips


def question(cut: dict[str, Any], places: list[dict[str, Any]], strips: list[Path]) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """What a model is asked: the measures kept with its answer, and the message in order, each part
    ``{"text"}`` or ``{"image": <a strip's path>}``."""
    measured = [{k: p.get(k) for k in ("n", "start", "end", "role", "on", "turn", "flashes", "shakes", "pans", "hits", "strip_times", "measured", "t0", "t1")
                 if p.get(k) not in (None, [], {})} for p in places]
    parts: list[dict[str, Any]] = [{"text": INSTRUCTION + "\n\nMEASURED (authoritative for times, text, colours and boxes):\n"
                                    + json.dumps({"seconds": cut.get("seconds"), "music": cut.get("grid"), "places": measured}, ensure_ascii=False)}]
    for p, strip in zip(places, strips):
        parts.append({"text": f"Place #{p['n']} ({p['t0']}-{p['t1']} s of the video, {p['role']}): its frames in order"})
        parts.append({"image": strip})
    return measured, parts


def answered(text: str) -> dict[str, Any]:
    """A model's answer read; DescribeError when it is no whole description."""
    try:
        answer = json.loads(text or "")
    except ValueError:
        raise DescribeError("the model gave an empty answer") from None
    if not (isinstance(answer, dict) and all(key in answer for key in REQUIRED) and isinstance(answer.get("places"), list)):
        raise DescribeError("the model gave an incomplete answer")
    return answer
