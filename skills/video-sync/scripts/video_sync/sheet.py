"""Frame sheets: frames of a time range on one image, each labelled with its
time, so an agent sees motion (pops, doubled objects, half-drawn text, jumps
at cuts) in a single picture instead of one image per frame. The same sheet
shows the user's uploads in one look (``assets_sheet``)."""

from __future__ import annotations

import asyncio
import math
import shutil
from pathlib import Path

from . import decode

MAX_FRAMES = 40
MAX_FPS = 30
MAX_COLUMNS = 10
# A sheet stays readable after models scale images down to about 1600 px.
SHEET_WIDTH = 1600
SHEET_HEIGHT = 2400
# Between cells.
GAP = 4
# The least and the most height of a label's strip above a cell.
LABEL_MIN, LABEL_MAX = 20, 36
# Frames of each video on an uploads sheet, while the sheet has room.
ASSET_VIDEO_FRAMES = 3
# A picture is grabbed at most this wide before it goes on a sheet.
GRAB_WIDTH = 1600


def frame_times(start: float, end: float, fps: float) -> list[float]:
    """Times from ``start`` to ``end`` (inclusive) every 1/fps seconds."""
    if not math.isfinite(fps) or fps <= 0 or fps > MAX_FPS:
        raise ValueError(f"fps must be greater than 0 and at most {MAX_FPS}")
    if not math.isfinite(start) or not math.isfinite(end) or start < 0 or end < start:
        raise ValueError("the range must be <from> <to> with 0 <= from <= to")
    span = (end - start) * fps
    if not math.isfinite(span):
        raise ValueError(f"too many frames for one sheet (at most {MAX_FRAMES})")
    count = int(math.floor(span + 1e-6)) + 1
    if count > MAX_FRAMES:
        raise ValueError(
            f"{count} frames is too many for one sheet (at most {MAX_FRAMES}): "
            f"take a shorter range or a lower --fps (at {fps:g} fps, {(MAX_FRAMES - 1) / fps:.2f} s fit)"
        )
    return [round(start + i / fps, 3) for i in range(count)]


def validate_frame_times(times: list[float]) -> None:
    """Bound a point-list capture and identify any unusable timestamp."""
    if not 1 <= len(times) <= MAX_FRAMES:
        raise ValueError(f"--at takes 1 to {MAX_FRAMES} times per sheet (received {len(times)})")
    for n, at in enumerate(times, 1):
        if not math.isfinite(at) or at < 0:
            raise ValueError(f"frame #{n} ({at:g}): give a finite time in seconds at or after 0")


def exact_frame_times(times: list[float]) -> list[float]:
    """Keep the original sheet API's order and millisecond precision."""
    validate_frame_times(times)
    return [round(at, 3) for at in times]


def label_band(cell_width: int) -> int:
    """The height of the strip above a cell that carries its label: the label
    stands over the picture's top, never on it, where a film's title and a
    picked thing's top usually are (a label on the frame hid them)."""
    return max(LABEL_MIN, min(LABEL_MAX, cell_width // 12)) // 2 * 2


def layout(count: int, width: int, height: int, columns: int | None = None) -> tuple[int, int, int, int]:
    """Columns, rows and cell size (the picture's, without its label's strip):
    the grid with the largest cells that fits the sheet, strips included
    (every cell carries its time, so a row need not be a second; one column of
    a second's frames left portrait cells about 100 px wide). ``columns`` fixes
    their number: a row is then one thing (a place of a reference)."""
    best: tuple[float, int, int] | None = None
    for cols in ([columns] if columns else range(1, max(1, min(count, MAX_COLUMNS)) + 1)):
        rows = math.ceil(count / cols)
        room = (SHEET_HEIGHT - GAP * (rows - 1)) / rows
        tall = room / (height + width / 12)
        if width * tall / 12 < LABEL_MIN:
            tall = (room - LABEL_MIN) / height
        scale = min(1.0, (SHEET_WIDTH - GAP * (cols - 1)) / cols / width, tall)
        # Equal cells: fewer rows, so the sheet reads in fewer lines.
        if best is None or scale >= best[0] - 1e-9:
            best = (scale, cols, rows)
    scale, cols, rows = best
    # Even sizes keep scalers and encoders happy.
    return cols, rows, int(width * scale) // 2 * 2, int(height * scale) // 2 * 2


async def _size(path: Path) -> tuple[int, int]:
    facts = await decode.probe(path)
    return facts["width"], facts["height"]


async def make_sheet(frames: list[dict], out_path: Path, font: Path | None = None, size: tuple[int, int] | None = None,
                     columns: int | None = None) -> dict:
    """Join ``frames`` ({at, path, label?}, in time order) into one JPEG with
    a label above each frame (its time unless given), on a strip of its own.
    Cells take the shape of ``size`` (the first frame's unless given); a frame
    of another shape is fitted into its cell. Returns columns, rows, the cell
    size (the picture's) and the strip's height."""
    width, height = size or await _size(Path(frames[0]["path"]))
    cols, rows, cell_w, cell_h = layout(len(frames), width, height, columns)
    band = label_band(cell_w)
    full_h = cell_h + band
    work = out_path.parent / f".{out_path.stem}.work"
    shutil.rmtree(work, ignore_errors=True)
    work.mkdir(parents=True)
    try:
        for i, f in enumerate(frames):
            label = f.get("label") or ("%.3f" % f["at"]).rstrip("0").rstrip(".") + "s"
            (work / f"{i:03d}.txt").write_text(label, encoding="utf-8")
            shutil.copyfile(f["path"], work / f"{i:03d}.png")
        size = max(12, band - 8)
        fontfile = f"fontfile='{font}':" if font and font.exists() else ""
        # One input per frame keeps each label next to its own frame.
        inputs: list[str] = []
        graph = []
        for i in range(len(frames)):
            inputs += ["-i", str(work / f"{i:03d}.png")]
            graph.append(
                f"[{i}:v]scale={cell_w}:{cell_h}:force_original_aspect_ratio=decrease:flags=area,"
                f"pad={cell_w}:{cell_h}:-1:-1:color=0x101010,pad={cell_w}:{full_h}:0:{band}:color=0x101010,format=rgb24,"
                f"drawtext={fontfile}textfile='{work / f'{i:03d}.txt'}':x=6:y=({band}-th)/2:fontsize={size}:"
                f"fontcolor=white[f{i}]"
            )
        blanks = cols * rows - len(frames)
        cells = "".join(f"[f{i}]" for i in range(len(frames)))
        if blanks:
            pads = "".join(f"[b{i}]" for i in range(blanks))
            graph.append(f"color=c=0x101010:s={cell_w}x{full_h}:d=1,format=rgb24,split={blanks}{pads}")
            cells += pads
        if cols * rows == 1:
            # xstack needs two inputs; one frame is the sheet itself.
            graph[-1] = graph[-1].removesuffix("[f0]") + "[out]"
        else:
            positions = "|".join(f"{(i % cols) * (cell_w + GAP)}_{(i // cols) * (full_h + GAP)}" for i in range(cols * rows))
            graph.append(f"{cells}xstack=inputs={cols * rows}:layout={positions}:fill=0x808080[out]")
        proc = await asyncio.create_subprocess_exec(
            "ffmpeg", "-v", "error", "-y", *inputs, "-filter_complex", ";".join(graph), "-map", "[out]",
            "-frames:v", "1", "-q:v", "3", str(out_path),
            stdout=asyncio.subprocess.DEVNULL, stderr=asyncio.subprocess.PIPE,
        )
        _, err = await proc.communicate()
        if proc.returncode != 0 or not out_path.exists():
            raise RuntimeError("could not build the frame sheet: " + err.decode(errors="replace")[-400:])
    finally:
        shutil.rmtree(work, ignore_errors=True)
    return {"columns": cols, "rows": rows, "cellWidth": cell_w, "cellHeight": cell_h, "labelHeight": band}


async def _grab(source: Path, at: float | None, out: Path) -> bool:
    seek = ["-ss", f"{at:.3f}"] if at is not None else []
    proc = await asyncio.create_subprocess_exec(
        "ffmpeg", "-v", "error", "-y", *seek, "-i", str(source), "-frames:v", "1",
        "-vf", f"scale='min({GRAB_WIDTH},iw)':-2", str(out),
        stdout=asyncio.subprocess.DEVNULL, stderr=asyncio.subprocess.DEVNULL,
    )
    await proc.wait()
    return proc.returncode == 0 and out.exists()


async def assets_sheet(assets: list[dict], workspace: Path, out_path: Path, font: Path | None = None) -> dict:
    """The user's photos and videos on one image, numbered in the order of
    ``assets`` (a video by a few frames, each with its time), so an agent
    sees what it was given in one look before it plans the piece. Returns
    the sheet's layout (no ``path`` when nothing could go on it) and per
    asset its number, and why it is not on the sheet when it is not."""
    visual = [a for a in assets if a.get("kind") in ("image", "video")]
    videos = sum(1 for a in visual if a["kind"] == "video")
    per_video = ASSET_VIDEO_FRAMES if len(visual) + (ASSET_VIDEO_FRAMES - 1) * videos <= MAX_FRAMES else 1
    work = out_path.parent / f".{out_path.stem}.grab"
    shutil.rmtree(work, ignore_errors=True)
    work.mkdir(parents=True)
    frames: list[dict] = []
    listed: list[dict] = []
    shapes: set[tuple[int, int]] = set()
    try:
        for n, a in enumerate(assets, 1):
            entry = {"n": n, **{k: a[k] for k in ("assetId", "kind", "path", "originalFilename", "sourcePath") if a.get(k)}}
            listed.append(entry)
            if a.get("kind") not in ("image", "video"):
                entry["missing"] = "not a picture"
                continue
            if len(frames) >= MAX_FRAMES:
                entry["missing"] = "the sheet is full"
                continue
            media = a.get("media") or {}
            sdr = a.get("sdr") or {}
            source = workspace / (sdr["path"] if sdr.get("status") == "ready" and sdr.get("path") else a["path"])
            duration = float(media.get("durationSeconds") or 0)
            times = [duration * (k + 0.5) / per_video for k in range(per_video)] if a["kind"] == "video" and duration else [None]
            got = 0
            for at in times[: MAX_FRAMES - len(frames)]:
                grab = work / f"{len(frames):03d}.png"
                if await _grab(source, at, grab):
                    label = str(n) if at is None else f"{n}  {at:.1f}s"
                    frames.append({"at": at or 0, "label": label, "path": str(grab)})
                    got += 1
            if not got:
                entry["missing"] = "could not be read"
                continue
            if media.get("width") and media.get("height"):
                shapes.add((int(media["width"]), int(media["height"])))
        if not frames:
            return {"assets": listed}
        # Mixed shapes share square cells; one shape keeps its own.
        ratios = {round(w / h, 2) for w, h in shapes}
        size = next(iter(shapes)) if len(ratios) == 1 else (1000, 1000)
        sheet = await make_sheet(frames, out_path, font, size=size)
    finally:
        shutil.rmtree(work, ignore_errors=True)
    return {**sheet, "assets": listed}


# Frames of a reference's place on its row, and rows of places on one sheet: more go on the next sheet.
PLACE_FRAMES, PLACES_A_SHEET = 6, 8


def place_times(start: float, end: float, count: int = PLACE_FRAMES) -> list[float]:
    """``count`` moments of a place of the reference from its first frame to just before the next place,
    evenly apart: the first shows what the place starts on, the rest how its picture moves and turns."""
    span = max(0.0, end - start)
    return [round(start + span * k / count, 3) for k in range(count)]


async def places_sheets(source: Path, places: list[dict], seconds: float, out_dir: Path, name: str,
                        font: Path | None = None) -> list[str]:
    """Sheets of a reference video by the places a film is laid on (skills/reference-cut): a row a place,
    its frames from its start to the next place's, each labelled with the place's number, its role and the
    reference's second. Written as ``<out_dir>/<name>-places-<n>.jpg``; returns their paths."""
    if not places:
        raise ValueError("no places to draw")
    out_dir.mkdir(parents=True, exist_ok=True)
    for old in out_dir.glob(f"{name}-places-*.jpg"):
        old.unlink()
    work = out_dir / f".{name}-places.work"
    shutil.rmtree(work, ignore_errors=True)
    work.mkdir(parents=True)
    written: list[str] = []
    try:
        frames: list[dict] = []
        for n, place in enumerate(places):
            start = float(place["ref"])
            end = float(places[n + 1]["ref"]) if n + 1 < len(places) else seconds
            for k, at in enumerate(place_times(start, end)):
                out = work / f"{n:03d}-{k}.png"
                if not await _grab(source, min(at, max(0.0, seconds - 0.05)), out):
                    raise RuntimeError(f"could not take the frame at {at:g} s of {source.name}")
                label = f"#{place.get('n', n)} {place.get('role', '')} {at:.2f}s" if k == 0 else f"{at:.2f}s"
                frames.append({"at": at, "path": str(out), "label": label})
        width, height = await _size(Path(frames[0]["path"]))
        rows = PLACE_FRAMES * PLACES_A_SHEET
        for page, first in enumerate(range(0, len(frames), rows), 1):
            path = out_dir / f"{name}-places-{page}.jpg"
            await make_sheet(frames[first:first + rows], path, font, (width, height), columns=PLACE_FRAMES)
            written.append(str(path))
    finally:
        shutil.rmtree(work, ignore_errors=True)
    return written
