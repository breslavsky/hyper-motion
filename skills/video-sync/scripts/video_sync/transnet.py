"""A second opinion on a film's cuts: TransNet V2 (Souček and Lokoč, 2020; MIT; an ONNX port of its weights), a
network trained on thousands of edits to tell, frame by frame, where one shot ends.

The detector of this package (cuts.py) finds every cut and every change of picture, including the turns of an
interface no network was trained on, but it splits a whip pan or a dissolve into a cut on each of its frames and
takes a picture landing on the same ground for a cut. TransNet V2 is the other way round: precise on what an editor
calls a cut, one point a transition, and blind to a card turning into the next. So it votes, it never finds: a run
of cuts it sees as one transition becomes one, and a cut it does not see at all is no cut.

Optional. It needs ``onnxruntime`` and its model, 31 MB, which is downloaded once from where MODEL names it into
MODELS_DIR (``HYPER_MOTION_MODELS``, else ``~/.cache/hyper-motion/models``) and checked against its SHA-256. Without
either the detector works alone, and says nothing of it.

Run as its authors run it: 48 x 27 RGB frames, windows of 100 frames 50 apart with 25 frames of padding at both ends,
the middle 50 of each window kept; it gives two probabilities a frame: a cut here (`single`) and a frame of a
transition (`many`).
"""

from __future__ import annotations

import asyncio
import hashlib
import logging
import os
import threading
import urllib.request
from pathlib import Path

import numpy as np

from . import decode

log = logging.getLogger("video_sync.transnet")

# The ONNX port of the authors' weights (elya5/transnetv2, MIT), pinned to a revision.
MODEL = {
    "file": "transnetv2.onnx",
    "url": "https://huggingface.co/elya5/transnetv2/resolve/e1cfcb717af91e41ffb84b5fd851505682c576ee/transnetv2.onnx",
    "sha256": "c4d54a682bace32f25136ef83ca2c9d403e8f8193775efeb995172a0d95a8e0c",
    "size": 31250929,
}
# Where the model is kept. A program that keeps its models elsewhere sets this before the first cut is asked for.
MODELS_DIR = Path(os.environ.get("HYPER_MOTION_MODELS") or Path.home() / ".cache/hyper-motion/models")

WIDTH, HEIGHT, WINDOW, STEP, PAD = 48, 27, 100, 50, 25

_session = None
_lock = threading.Lock()


def model_file() -> Path:
    """The model's file, downloaded on first use and checked against its SHA-256."""
    target = Path(MODELS_DIR) / MODEL["file"]
    if target.is_file() and target.stat().st_size == MODEL["size"]:
        return target
    target.parent.mkdir(parents=True, exist_ok=True)
    part = target.with_suffix(".download")
    log.info("downloading the TransNet V2 model (%d MB)", MODEL["size"] // 1_000_000)
    digest = hashlib.sha256()
    with urllib.request.urlopen(MODEL["url"], timeout=600) as response, part.open("wb") as out:
        for block in iter(lambda: response.read(1 << 20), b""):
            digest.update(block)
            out.write(block)
    if digest.hexdigest() != MODEL["sha256"]:
        part.unlink(missing_ok=True)
        raise RuntimeError("the TransNet V2 model did not match its checksum")
    os.replace(part, target)
    return target


def _model():
    """The ONNX session, made once; None when the model or onnxruntime is not there (the detector then works alone)."""
    global _session
    with _lock:
        if _session is None:
            try:
                import onnxruntime as ort

                _session = ort.InferenceSession(str(model_file()), providers=["CPUExecutionProvider"])
            except Exception as exc:  # noqa: BLE001 - no network, no model: the cut detector stands without its second opinion
                log.info("TransNet V2 is not available: %s", exc)
                _session = False
        return _session or None


def available() -> bool:
    return _model() is not None


def probabilities(frames: np.ndarray) -> tuple[np.ndarray, np.ndarray] | None:
    """Per frame of `frames` (count, 27, 48, 3, 0..255): the probability of a cut there and of a transition frame."""
    session = _model()
    if session is None or not len(frames):
        return None
    n = len(frames)
    end = PAD + STEP - (n % STEP if n % STEP else STEP)
    padded = np.concatenate([np.repeat(frames[:1], PAD, 0), frames, np.repeat(frames[-1:], end, 0)])
    single, many = [], []
    for start in range(0, len(padded) - WINDOW + 1, STEP):
        a, b = session.run(None, {"input": padded[start:start + WINDOW][None].astype(np.float32)})
        # The port gives probabilities already.
        single.append(a[0, PAD:PAD + STEP, 0])
        many.append(b[0, PAD:PAD + STEP, 0])
    return np.concatenate(single)[:n], np.concatenate(many)[:n]


async def of_video(path: Path) -> tuple[np.ndarray, np.ndarray] | None:
    """TransNet V2's probabilities for every frame of a video, or None without the model."""
    try:
        frames = await decode.frames(path, WIDTH, HEIGHT, colour=True, scale="")
    except RuntimeError:
        return None
    return await asyncio.to_thread(probabilities, frames) if len(frames) else None
