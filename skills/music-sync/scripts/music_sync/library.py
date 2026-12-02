"""The music library: tracks a film is cut to, each with its map made once.

``music/catalog.json`` of this repository names every track (id, genre, use,
tempo, key, length, the points it can start from, its sections, the prompt it
was made from) with the SHA-256 and size of its file; ``music/maps/<id>.json``
is its whole map, as ``track_map`` and ``track_parts`` measure one, made when
the track came into the library. The files are not in the repository: each is
on the public CDN, ``<PUBLIC>/<first 16 of its hash>/<file>``, fetched on first
use and checked against the catalogue.

A track is taken whole, or as a piece: from one of its starts (``start``,
``build``, ``drop``, each on a beat) and to a length, cut here with the map
moved to the piece's start, so nobody cuts a track by hand, where a cut off the
beat or a map of the uncut file sends every scene past its hit.

Only the standard library and ffmpeg: nothing is paid and no key is needed.
"""

from __future__ import annotations

import hashlib
import json
import re
import shutil
import subprocess
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[4] / "music"
PUBLIC = "https://motion-fab-share.b-cdn.net/music"  # where the files are
CATALOG = "catalog.json"
MAPS = "maps"  # every track's whole map, by id
USES = ("promo", "hype", "bed", "story")
STARTS = ("start", "build", "drop")
ID = re.compile(r"[a-z0-9][a-z0-9-]*")
FILE = re.compile(r"[a-z0-9-]+/[a-z0-9][a-z0-9-]*\.m4a")
MIN_SECONDS = 3.0
FADE_IN_S = 0.01  # a cut inside a sounding note clicks without it
STRETCH = 0.06  # the most a track is sped up or slowed to a tempo asked for: past it the ear hears the change
FADE_OUT_S = 1.5  # a track cut short ends on this fade, never on a hard stop mid-bar
AGENT = "hyper-motion-music"  # the CDN refuses a request that names no client


class MusicLibraryError(Exception):
    pass


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            digest.update(chunk)
    return digest.hexdigest()


def catalog(root: Path = ROOT) -> dict[str, Any]:
    try:
        return json.loads((root / CATALOG).read_text(encoding="utf-8"))
    except (OSError, ValueError) as exc:
        raise MusicLibraryError(f"music/{CATALOG} cannot be read: {exc}") from exc


def entries(root: Path = ROOT) -> dict[str, dict[str, Any]]:
    """Every track of the catalogue by id, each with its file, hash and size."""
    out: dict[str, dict[str, Any]] = {}
    for t in catalog(root).get("tracks", []):
        if (not ID.fullmatch(str(t.get("id"))) or not FILE.fullmatch(str(t.get("file")))
                or not re.fullmatch(r"[0-9a-f]{64}", str(t.get("sha256"))) or not isinstance(t.get("bytes"), int)):
            raise MusicLibraryError(f"music/{CATALOG}: {t.get('id')!r} needs an id, a file, its sha256 and bytes")
        out[t["id"]] = t
    return out


def key(entry: dict[str, Any]) -> str:
    """A track's file under the library's address: by its hash, so a file changed is another address."""
    return f"{entry['sha256'][:16]}/{entry['file']}"


def url(entry: dict[str, Any], base: str = PUBLIC) -> str:
    return f"{base.rstrip('/')}/{key(entry)}"


def map_of(entry: dict[str, Any], root: Path = ROOT) -> dict[str, Any]:
    try:
        return json.loads((root / MAPS / f"{entry['id']}.json").read_text(encoding="utf-8"))
    except (OSError, ValueError) as exc:
        raise MusicLibraryError(f"music/{MAPS}/{entry['id']}.json cannot be read: {exc}") from exc


def matches(path: Path, entry: dict[str, Any]) -> bool:
    return path.is_file() and path.stat().st_size == entry["bytes"] and sha256(path) == entry["sha256"]


def find(tracks: dict[str, dict[str, Any]], use: str | None = None, genre: str | None = None, bpm: float | None = None,
         seconds: float | None = None, text: str | None = None) -> list[dict[str, Any]]:
    """The tracks that fit, the nearest tempo first (half and double time count as the tempo)."""
    words = (text or "").lower().split()
    found = []
    for t in tracks.values():
        if use and t["use"] != use or genre and t["genre"] != genre:
            continue
        if seconds is not None and t["seconds"] < seconds:
            continue
        hay = " ".join((t["id"], t["title"], t.get("sound", ""))).lower()
        if any(w not in hay for w in words):
            continue
        found.append(t)
    if bpm:
        found.sort(key=lambda t: min(abs(t["bpm"] * k / bpm - 1) for k in (0.5, 1, 2)))
    return found


def summary(t: dict[str, Any]) -> dict[str, Any]:
    """What a track is picked by."""
    return {k: t[k] for k in ("id", "title", "genre", "use", "bpm", "key", "seconds", "starts", "sections", "sound") if k in t}


def listing(root: Path = ROOT, **filters: Any) -> dict[str, Any]:
    tracks = entries(root)
    genres: dict[str, str] = {}
    for t in tracks.values():
        genres.setdefault(t["genre"], t["title"])
    return {"tracks": [summary(t) for t in find(tracks, **filters)], "genres": genres, "uses": list(USES), "total": len(tracks)}


# ------------------------------------------------------------- a map moved


def _shift(t: float, start: float) -> float:
    return round(t - start, 3)


def _spans(items: list[dict[str, Any]], start: float, end: float) -> list[dict[str, Any]]:
    out = []
    for item in items:
        a, b = max(item["from"], start), min(item["to"], end)
        if b - a > 0.05:
            out.append({**item, "from": _shift(a, start), "to": _shift(b, start)})
    return out


def moved_map(found: dict[str, Any], start: float, end: float) -> dict[str, Any]:
    """The map of the piece of a track from ``start`` to ``end`` seconds, its times counted from the piece's start.
    Every list of times the map holds is cut and moved; the grid keeps its tempo and finds its first beat in the piece."""
    out = {k: v for k, v in found.items() if k not in ("accents", "parts", "entries", "gaps", "sections", "stems", "grid", "seconds", "of", "file")}
    out["seconds"] = round(end - start, 2)
    grid = found.get("grid")
    if grid:
        first = (grid["firstBeat"] - start) % grid["beat"]
        out["grid"] = {**grid, "firstBeat": round(first - grid["beat"] if first > grid["beat"] - 0.03 else first, 3)}
    else:
        out["grid"] = None
    inside = lambda t: start - 0.001 <= t < end  # noqa: E731
    out["accents"] = [{**a, "t": _shift(a["t"], start)} for a in found.get("accents", []) if inside(a["t"])]
    out["parts"] = _spans(found.get("parts", []), start, end)
    out["gaps"] = _spans(found.get("gaps", []), start, end)
    out["entries"] = [{"t": _shift(e["t"], start), "hit": None if e.get("hit") is None or not inside(e["hit"]) else _shift(e["hit"], start)}
                      for e in found.get("entries", []) if inside(e["t"]) and e["t"] > start + 0.05]
    if found.get("sections"):
        out["sections"] = _spans(found["sections"], start, end)
    if found.get("stems"):
        out["stems"] = {}
        for name, part in found["stems"].items():
            plays = [[_shift(max(a, start), start), _shift(min(b, end), start)] for a, b in part.get("plays", []) if min(b, end) - max(a, start) > 0.05]
            hits = [{**h, "t": _shift(h["t"], start)} for h in part.get("hits", []) if inside(h["t"])]
            out["stems"][name] = {**part, "plays": plays, "hits": hits}
    return out


def paced(found: dict[str, Any], rate: float) -> dict[str, Any]:
    """The map of a track played ``rate`` times as fast: every time divided by it, the grid at the new tempo."""
    at = lambda t: round(t / rate, 3)  # noqa: E731
    span = lambda item: {**item, "from": at(item["from"]), "to": at(item["to"])}  # noqa: E731
    out = {**found, "seconds": round(found["seconds"] / rate, 2)}
    grid = found.get("grid")
    if grid:
        out["grid"] = {**grid, "bpm": round(grid["bpm"] * rate, 3), "beat": round(grid["beat"] / rate, 4), "firstBeat": at(grid["firstBeat"])}
    out["accents"] = [{**a, "t": at(a["t"])} for a in found.get("accents", [])]
    for name in ("parts", "gaps", "sections"):
        if found.get(name):
            out[name] = [span(item) for item in found[name]]
    out["entries"] = [{**e, "t": at(e["t"]), "hit": None if e.get("hit") is None else at(e["hit"])} for e in found.get("entries", [])]
    if found.get("stems"):
        out["stems"] = {name: {**part, "plays": [[at(a), at(b)] for a, b in part.get("plays", [])],
                               "hits": [{**h, "t": at(h["t"])} for h in part.get("hits", [])]} for name, part in found["stems"].items()}
    return out


def first_beat(found: dict[str, Any], bpm: float) -> float:
    """The second of the first beat at the track's own tempo (`bpm` of the catalogue): the map's grid may be measured at
    half or twice it, whose beats fall on the same places."""
    grid = found.get("grid") or {}
    first = float(grid.get("firstBeat") or 0.0)
    return round(first % (60 / bpm), 3) if bpm else round(first, 3)


# ------------------------------------------------------------- a track taken


def piece(entry: dict[str, Any], start: str | None = None, seconds: float | None = None, bpm: float | None = None) -> dict[str, Any]:
    """The piece asked for: the start's name, its second and the end in the track, and the name its file takes. With
    ``bpm`` the piece is played at that tempo, for a film whose cuts stand on a grid of its own: ``rate`` is how much
    faster, and ``seconds`` is the length of what comes out."""
    rate = 1.0 if not bpm else bpm / entry["bpm"]
    if abs(rate - 1) > STRETCH:
        low, high = entry["bpm"] * (1 - STRETCH), entry["bpm"] * (1 + STRETCH)
        raise MusicLibraryError(f"{entry['id']} is at {entry['bpm']:g} BPM and is played at {low:.0f} to {high:.0f} BPM, not at {bpm:g}: "
                                "take a track nearer that tempo")
    starts = entry.get("starts") or {"start": 0.0}
    name = start or "start"
    if name not in starts:
        raise MusicLibraryError(f"{entry['id']} has no start {name!r}; it starts from: {', '.join(f'{k} ({v:g} s)' for k, v in starts.items())}")
    at = float(starts[name])
    left = (entry["seconds"] - at) / rate
    if seconds is not None and not MIN_SECONDS <= seconds <= left + 0.01:
        raise MusicLibraryError(f"{entry['id']} from {name} is {left:.1f} s long: ask for {MIN_SECONDS:g} to {left:.1f} s")
    stem = entry["id"] + ("" if name == "start" else f"-from-{name}") + ("" if seconds is None else f"-{seconds:g}s") + ("" if rate == 1 else f"-{bpm:g}bpm")
    return {"start": name, "at": at, "end": at + (seconds if seconds is not None else left) * rate, "rate": rate, "bpm": float(bpm or entry["bpm"]),
            "whole": name == "start" and seconds is None and rate == 1, "stem": stem}


def download(entry: dict[str, Any], dest: Path, base: str = PUBLIC) -> Path:
    """The track's file at ``dest``, from the library's address; always the bytes the catalogue names."""
    dest.parent.mkdir(parents=True, exist_ok=True)
    tmp = dest.with_name(dest.name + ".part")
    try:
        with urllib.request.urlopen(urllib.request.Request(url(entry, base), headers={"User-Agent": AGENT}), timeout=120) as got, tmp.open("wb") as out:
            shutil.copyfileobj(got, out)
    except (OSError, urllib.error.URLError) as exc:
        tmp.unlink(missing_ok=True)
        raise MusicLibraryError(f"{entry['id']} could not be fetched from the library right now ({exc}); try again in a minute") from exc
    if sha256(tmp) != entry["sha256"]:
        tmp.unlink(missing_ok=True)
        raise MusicLibraryError(f"{entry['id']} at {url(entry, base)} is not the file of music/{CATALOG}")
    tmp.replace(dest)
    return dest


def fetched(entry: dict[str, Any], cache: Path, base: str = PUBLIC, beside: Path | None = None) -> Path:
    """The track's file on this machine: the cache's, else a copy of the one in ``beside`` (a folder of the
    library's files, on the machine of whoever builds it), else fetched."""
    local = cache / key(entry)
    if local.exists():
        return local
    if beside is not None and matches(beside / entry["file"], entry):
        local.parent.mkdir(parents=True, exist_ok=True)
        tmp = local.with_name(local.name + ".part")
        shutil.copyfile(beside / entry["file"], tmp)
        tmp.replace(local)
        return local
    return download(entry, local, base)


def cut(source: Path, target: Path, entry: dict[str, Any], found: dict[str, Any], what: dict[str, Any]) -> dict[str, Any]:
    """Writes the piece ``what`` (of ``piece``) of a track's file to ``target``; returns the map of what was written."""
    target.parent.mkdir(parents=True, exist_ok=True)
    tmp = target.with_name(target.stem + ".part.m4a")
    if what["whole"]:
        shutil.copyfile(source, tmp)
        tmp.replace(target)
        return found
    at, end, rate = what["at"], what["end"], what.get("rate", 1.0)
    length = (end - at) / rate  # of what is written
    fades = ([] if rate == 1 else [f"atempo={rate:.6f}"]) + [f"afade=t=in:d={FADE_IN_S}"]
    if end < entry["seconds"] - 0.05:
        fade = min(FADE_OUT_S, length / 4)
        fades.append(f"afade=t=out:st={length - fade:.3f}:d={fade:.3f}")
    try:
        done = subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{at:.3f}", "-t", f"{end - at:.3f}", "-i", str(source), "-map", "0:a",
                               "-af", ",".join(fades), "-c:a", "aac", "-b:a", "192k", "-map_metadata", "-1", "-fflags", "+bitexact",
                               "-flags:a", "+bitexact", str(tmp)], capture_output=True)
    except OSError as exc:
        raise MusicLibraryError(f"the track could not be cut: ffmpeg is needed on PATH ({exc})") from exc
    if done.returncode:
        tmp.unlink(missing_ok=True)
        raise MusicLibraryError(f"the track could not be cut: {done.stderr.decode(errors='replace').strip()[-300:]}")
    tmp.replace(target)
    moved = moved_map(found, at, end)
    return moved if rate == 1 else paced(moved, rate)


# ------------------------------------------------------------- the address held to the catalogue


def missing(root: Path = ROOT, base: str = PUBLIC) -> list[str]:
    """Tracks of the catalogue the library's address does not serve at their size."""
    problems = []
    for e in entries(root).values():
        try:
            with urllib.request.urlopen(urllib.request.Request(url(e, base), method="HEAD", headers={"User-Agent": AGENT}), timeout=30) as got:
                size = got.headers.get("Content-Length")
        except (OSError, urllib.error.URLError) as exc:
            problems.append(f"{e['id']}: not at {url(e, base)} ({exc})")
            continue
        if size is not None and int(size) != e["bytes"]:
            problems.append(f"{e['id']}: {url(e, base)} is {size} bytes, the catalogue says {e['bytes']}")
    return problems


def pull(dest: Path, root: Path = ROOT, base: str = PUBLIC) -> int:
    """Brings down every file of the catalogue the folder ``dest`` lacks or holds changed; says how many."""
    got = 0
    for e in entries(root).values():
        if not matches(dest / e["file"], e):
            download(e, dest / e["file"], base)
            got += 1
    return got
