"""Reading a video file for the measures: what ffprobe says of it and its frames from ffmpeg.

Every measure of this package works on small raw frames, so one place asks for them. A frame's size
is always asked of ffmpeg with the same filter, or two runs of one film would not measure alike.
"""

from __future__ import annotations

import asyncio
import json
from pathlib import Path
from typing import Any

import numpy as np


async def run(*argv: str) -> bytes:
    """A command's output; a command that fails raises with the end of what it said."""
    proc = await asyncio.create_subprocess_exec(*argv, stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.PIPE)
    try:
        out, err = await proc.communicate()
    except BaseException:
        if proc.returncode is None:
            try:
                proc.kill()
            except ProcessLookupError:
                pass  # It exited between the check and the kill.
        await proc.communicate()
        raise
    if proc.returncode != 0:
        raise RuntimeError(f"{argv[0]} failed: {err.decode(errors='replace')[-300:]}")
    return out


def rate(text: Any) -> float:
    """A frame rate as ffprobe writes it ("30000/1001"); 0 when it says none."""
    num, _, den = str(text or "").partition("/")
    try:
        return float(num) / float(den or 1)
    except (ValueError, ZeroDivisionError):
        return 0.0


def number(text: Any) -> float | None:
    try:
        return float(text)
    except (TypeError, ValueError):
        return None


async def probe(path: Path) -> dict[str, Any]:
    """A video's picture as its header states it: ``width``, ``height``, ``fps`` (the average rate, else the
    base rate, else 30), the two rates themselves, the frames and seconds it declares, and whether it has sound."""
    info = json.loads(await run("ffprobe", "-v", "error", "-show_entries",
                                "stream=codec_type,width,height,avg_frame_rate,r_frame_rate,nb_frames,duration", "-of", "json", str(path)))
    streams = info.get("streams") or []
    video = next((stream for stream in streams if stream.get("codec_type") == "video"), None)
    if video is None:
        raise RuntimeError(f"{Path(path).name} has no picture")
    average, base = rate(video.get("avg_frame_rate")), rate(video.get("r_frame_rate"))
    declared = number(video.get("nb_frames"))
    return {"width": int(video["width"]), "height": int(video["height"]), "fps": average or base or 30.0, "average": average, "base": base,
            "declared": int(declared) if declared is not None else None, "duration": number(video.get("duration")),
            "sound": any(stream.get("codec_type") == "audio" for stream in streams)}


def tall(width: int, video: dict[str, Any], even: bool = True) -> int:
    """The height a picture of ``video`` has at ``width``, even when a grey encoder is to take it."""
    height = width * video["height"] / video["width"]
    return max(2, round(height / 2) * 2 if even else round(height))


async def frames(path: Path, width: int, height: int, *, colour: bool = False, scale: str = "flags=area", pick: str = "") -> np.ndarray:
    """Every frame of a video at ``width`` x ``height``: grey, shape (count, height, width), or RGB with a last
    axis of 3. ``scale`` is what the scaler is told besides the size; ``pick`` an ffmpeg ``select`` expression for
    some of the frames, taken as they are with none repeated to fill the time between them."""
    chosen = f"select='{pick}'," if pick else ""
    filters = f"{chosen}scale={width}:{height}{':' + scale if scale else ''},format={'rgb24' if colour else 'gray'}"
    raw = await run("ffmpeg", "-v", "error", "-i", str(path), "-an", "-vf", filters, *(("-fps_mode", "passthrough") if pick else ()), "-f", "rawvideo", "-")
    size = width * height * (3 if colour else 1)
    return np.frombuffer(raw, np.uint8)[: len(raw) // size * size].reshape(-1, height, width, *((3,) if colour else ()))
