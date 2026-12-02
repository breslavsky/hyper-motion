"""A reference video's map: everything code measures in it, as one record a film can be laid on.

Its dynamics (dynamics.py: the six rates, and the flashes, shakes, pans and hits with their times), the cut
detector's cuts, shots, bursts and changes (cuts.py), and, when the caller can hear, whether it is cut on its
sound. The map carries one list of cuts, the detector's: the dynamics' own count of cuts is a rate for
comparing two films, not a list. lay.py turns the record into places.
"""

from __future__ import annotations

import asyncio
from pathlib import Path
from typing import Any, Awaitable, Callable

from . import cuts, dynamics


def name_of(media: Path) -> str:
    """What a reference's map, cut and sheets are named by: its file's name, or for an upload of a Motion Fab project
    (inputs/<asset id>/original.<ext>, every one called alike) its asset id. lay.py names them the same way."""
    return media.parent.name if media.stem == "original" else media.stem


async def map_video(media: Path, sync: Callable[[Path, list[float]], Awaitable[dict[str, Any]]] | None = None) -> dict[str, Any]:
    """The map of a video. ``sync``: what says whether the video is cut on its sound, given the video and its cuts
    in seconds (music-sync's cut_sync.sync_of); kept as the map's ``sync``."""
    found, cut = await asyncio.gather(dynamics.map_video(media), cuts.cut_video(media))
    found = {**found, "events": {**found["events"], "cuts": [c["t"] for c in cut["cuts"]]},
             "cuts": cut["cuts"], "shots": cut["shots"], "bursts": cut["bursts"], "inserts": cut["flashes"], "changes": cut["changes"],
             "detector": {key: cut[key] for key in ("fps", "frames", "seconds", "maybe", "second") if key in cut}}
    if sync is not None:
        found["sync"] = await sync(media, [c["t"] for c in cut["cuts"]])
    return found


def cut_report(found: dict[str, Any]) -> dict[str, Any]:
    """The cut detector's report (cuts.describe takes it) from a map."""
    return {**found["detector"], "cuts": found["cuts"], "shots": found["shots"], "bursts": found["bursts"], "flashes": found["inserts"], "changes": found["changes"]}
