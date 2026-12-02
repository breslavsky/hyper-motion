"""The music library: the catalogue in music/, a track taken whole or as a piece with its map moved."""

import hashlib
import json
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

REPO = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPO / "skills/music-sync/scripts"))

from music_sync import library  # noqa: E402

sound = pytest.mark.skipif(not (shutil.which("ffmpeg") and shutil.which("ffprobe")), reason="needs ffmpeg and ffprobe on PATH")

MAP = {
    "seconds": 12.0,
    "grid": {"bpm": 120.0, "beat": 0.5, "firstBeat": 0.0, "fit": 0.9},
    "accents": [{"t": 3.0, "strength": 1.0, "kind": "full", "key": True}, {"t": 6.0, "strength": 0.8, "kind": "low", "key": True},
                {"t": 8.25, "strength": 0.3, "kind": "top", "key": False}],
    "parts": [{"from": 0.0, "to": 4.0, "level": "quiet", "rise": True}, {"from": 4.0, "to": 12.0, "level": "loud", "rise": False}],
    "entries": [{"t": 4.0, "hit": 4.0}],
    "gaps": [{"from": 10.0, "to": 10.4}],
    "sections": [{"from": 0.0, "to": 4.0, "kind": "intro", "energy": 2, "sure": True},
                 {"from": 4.0, "to": 12.0, "kind": "drop", "energy": 5, "sure": True}],
    "stems": {"drums": {"plays": [[0.0, 2.0], [4.0, 12.0]], "hits": [{"t": 4.0, "strength": 1.0}, {"t": 7.5, "strength": 0.9}]}},
}


def _library(tmp_path: Path) -> tuple[Path, Path, dict]:
    """A library of one track: its catalogue and map in a folder, its file where an address would serve it."""
    root, cdn = tmp_path / "music", tmp_path / "cdn"
    tone = tmp_path / "tone.m4a"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "sine=frequency=220:duration=12", "-ac", "2",
                    "-c:a", "aac", "-b:a", "96k", str(tone)], check=True)
    data = tone.read_bytes()
    entry = {"id": "tech-house-promo", "title": "Tech House", "genre": "tech-house", "use": "promo", "bpm": 120.0, "key": "G minor",
             "seconds": 12.0, "file": "tech-house/tech-house-promo.m4a", "sha256": hashlib.sha256(data).hexdigest(), "bytes": len(data),
             "starts": {"start": 0.0, "drop": 4.0}, "sections": [], "sound": "tech house, punchy kick"}
    (root / "maps").mkdir(parents=True)
    (root / "catalog.json").write_text(json.dumps({"tracks": [entry]}))
    (root / "maps" / "tech-house-promo.json").write_text(json.dumps(MAP))
    served = cdn / library.key(entry)
    served.parent.mkdir(parents=True)
    tone.rename(served)
    return root, cdn, entry


def test_the_catalogue_is_whole() -> None:
    tracks = library.entries()
    briefs = {b["id"]: b for b in json.loads((library.ROOT / "briefs.json").read_text())}
    assert tracks, "music/catalog.json lists no track"
    for t in tracks.values():
        assert t["id"] in briefs and t["use"] in library.USES and t["file"] == f"{t['genre']}/{t['id']}.m4a"
        assert set(t["starts"]) <= set(library.STARTS) and t["starts"]["start"] == 0.0
        assert all(0 <= at < t["seconds"] - 3 for at in t["starts"].values()), t["id"]
        found = library.map_of(t)
        assert found["seconds"] == t["seconds"] and found["accents"], t["id"]
        # A start other than the beginning stands on a beat of the track's own grid.
        beat, first = found["grid"]["beat"], found["grid"]["firstBeat"]
        for name, at in t["starts"].items():
            off = (at - first) % beat
            assert name == "start" or min(off, beat - off) < 0.002, (t["id"], name)
    assert {p.stem for p in (library.ROOT / "maps").glob("*.json")} == set(tracks)
    for b in briefs.values():
        assert b["use"] in library.USES and f"{b['bpm']} BPM" in b["prompt"] and "instrumental" in b["prompt"]


def test_no_audio_is_kept_in_the_repository() -> None:
    tracked = subprocess.run(["git", "ls-files", "--others", "--cached", "--exclude-standard", "music"], cwd=REPO,
                             capture_output=True, text=True).stdout.splitlines()
    assert {"music/catalog.json", "music/briefs.json", "music/SOURCE.json"} <= set(tracked)
    assert [f for f in tracked if not f.endswith((".json", ".md"))] == []


@sound
def test_a_track_is_fetched_once_and_only_as_the_catalogue_names_it(tmp_path: Path) -> None:
    root, cdn, entry = _library(tmp_path)
    base = cdn.as_uri()
    assert library.url(entry, base + "/") == f"{base}/{entry['sha256'][:16]}/tech-house/tech-house-promo.m4a"
    assert library.missing(root, base) == []
    got = library.fetched(entry, tmp_path / "cache", base)
    assert library.matches(got, entry)
    served = cdn / library.key(entry)
    served.write_bytes(b"another file")
    assert library.fetched(entry, tmp_path / "cache", base) == got  # the cache's, nothing asked again
    with pytest.raises(library.MusicLibraryError, match="not the file of music/catalog.json"):
        library.fetched(entry, tmp_path / "other", base)
    served.unlink()
    assert library.missing(root, base)
    with pytest.raises(library.MusicLibraryError, match="could not be fetched"):
        library.fetched(entry, tmp_path / "other", base)
    assert not list((tmp_path / "other").rglob("*.m4a*"))
    # A folder of the library's own files stands in for the address, when its file is the catalogue's.
    beside = tmp_path / "files"
    (beside / "tech-house").mkdir(parents=True)
    (beside / entry["file"]).write_bytes(got.read_bytes())
    assert library.matches(library.fetched(entry, tmp_path / "other", base, beside), entry)
    assert library.pull(tmp_path / "files", root, base) == 0


@sound
def test_a_piece_is_cut_on_its_start_with_its_map_moved(tmp_path: Path) -> None:
    root, cdn, entry = _library(tmp_path)
    source = library.fetched(entry, tmp_path / "cache", cdn.as_uri())
    whole = library.piece(entry)
    assert whole["whole"] and whole["stem"] == "tech-house-promo"
    assert library.cut(source, tmp_path / "out" / "whole.m4a", entry, MAP, whole) == MAP
    assert library.sha256(tmp_path / "out" / "whole.m4a") == entry["sha256"]
    what = library.piece(entry, "drop", 5)
    assert what == {"start": "drop", "at": 4.0, "end": 9.0, "rate": 1.0, "bpm": 120.0, "whole": False, "stem": "tech-house-promo-from-drop-5s"}
    target = tmp_path / "out" / "piece.m4a"
    found = library.cut(source, target, entry, library.map_of(entry, root), what)
    seconds = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(target)],
                                   capture_output=True, text=True, check=True).stdout)
    assert abs(seconds - 5.0) < 0.1 and found["seconds"] == 5.0
    assert [a["t"] for a in found["accents"]] == [2.0, 4.25]
    assert found["sections"] == [{"from": 0.0, "to": 5.0, "kind": "drop", "energy": 5, "sure": True}]
    assert found["stems"]["drums"] == {"plays": [[0.0, 5.0]], "hits": [{"t": 0.0, "strength": 1.0}, {"t": 3.5, "strength": 0.9}]}
    assert found["gaps"] == [] and found["entries"] == [] and library.first_beat(found, 120.0) == 0.0
    tags = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format_tags=encoder,title,comment", "-of", "json", str(target)],
                          capture_output=True, text=True, check=True).stdout
    assert "Lavf" not in tags  # a tagless file stays tagless when it is cut


@sound
def test_a_start_the_track_lacks_or_a_length_past_its_end_is_refused(tmp_path: Path) -> None:
    _, _, entry = _library(tmp_path)
    with pytest.raises(library.MusicLibraryError, match="no start 'build'.*drop"):
        library.piece(entry, "build")
    with pytest.raises(library.MusicLibraryError, match="8.0 s long"):
        library.piece(entry, "drop", 20)


@sound
def test_a_piece_played_at_another_tempo_is_as_long_as_asked_with_its_map_at_that_tempo(tmp_path: Path) -> None:
    root, cdn, entry = _library(tmp_path)
    source = library.fetched(entry, tmp_path / "cache", cdn.as_uri())
    what = library.piece(entry, "drop", 5, bpm=125)
    assert what["stem"] == "tech-house-promo-from-drop-5s-125bpm" and what["bpm"] == 125 and not what["whole"]
    assert abs(what["end"] - (4.0 + 5 * 125 / 120)) < 1e-9  # more of the track is taken, since it is played faster
    target = tmp_path / "out" / "fast.m4a"
    grid = {"bpm": 120.0, "beat": 0.5, "firstBeat": 0.0, "fit": 0.9}
    found = library.cut(source, target, entry, library.map_of(entry, root) | {"grid": grid}, what)
    seconds = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(target)],
                                   capture_output=True, text=True, check=True).stdout)
    assert abs(seconds - 5.0) < 0.1 and found["seconds"] == 5.0
    assert found["grid"]["bpm"] == 125.0 and found["grid"]["beat"] == 0.48 and library.first_beat(found, what["bpm"]) == 0.0
    assert [a["t"] for a in found["accents"]][:2] == [1.92, 4.08]  # 2.0 and 4.25 s of the piece, played 125/120 as fast
    assert found["sections"][0]["to"] == 5.0 and found["stems"]["drums"]["hits"][1]["t"] == 3.36
    assert library.piece(entry, bpm=120)["whole"]  # its own tempo is the file as it is
    with pytest.raises(library.MusicLibraryError, match="113 to 127 BPM, not at 100"):
        library.piece(entry, "drop", 5, bpm=100)


def test_a_moved_map_keeps_the_grid_on_its_beats() -> None:
    piece = library.moved_map(MAP | {"grid": {"bpm": 120.0, "beat": 0.5, "firstBeat": 0.1, "fit": 0.9}}, 4.2, 9.0)
    assert piece["grid"]["firstBeat"] == 0.4 and piece["seconds"] == 4.8
    # A grid measured at half the track's tempo has the track's beats on its own and between them.
    assert library.first_beat({"grid": {"bpm": 60.0, "beat": 1.0, "firstBeat": 0.7}}, 120.0) == 0.2


def test_find_filters_and_puts_the_nearest_tempo_first_counting_half_time() -> None:
    tracks = {t["id"]: t for t in [
        {"id": "a", "title": "Trailer", "genre": "trailer", "use": "hype", "bpm": 180.0, "seconds": 60, "sound": "taiko drums"},
        {"id": "b", "title": "Lo-fi", "genre": "lofi", "use": "bed", "bpm": 82.0, "seconds": 60, "sound": "rhodes"},
        {"id": "c", "title": "House", "genre": "tech-house", "use": "hype", "bpm": 126.0, "seconds": 30, "sound": "punchy kick"},
    ]}
    assert [t["id"] for t in library.find(tracks, bpm=90)] == ["a", "b", "c"]
    assert [t["id"] for t in library.find(tracks, use="hype", seconds=45)] == ["a"]
    assert [t["id"] for t in library.find(tracks, text="Punchy")] == ["c"]


@sound
def test_the_command_takes_a_track_into_a_project_with_a_map_lay_reads(tmp_path: Path) -> None:
    root, cdn, entry = _library(tmp_path)
    script = REPO / "skills/music-sync/scripts/music.py"
    project = tmp_path / "project"
    project.mkdir()
    where = ("--library", str(root), "--address", cdn.as_uri())
    run = lambda *args: subprocess.run([sys.executable, str(script), *args], cwd=project, capture_output=True, text=True)  # noqa: E731
    listed = run("tracks", "--use", "promo", *where[:2])
    assert listed.returncode == 0 and "tech-house-promo" in listed.stdout and "drop 4 s" in listed.stdout, listed.stderr
    taken = run("take", "tech-house-promo", "--from", "drop", "--seconds", "6", "--cache", str(tmp_path / "cache"), *where)
    assert taken.returncode == 0 and "assets/tech-house-promo-from-drop-6s.m4a" in taken.stdout, taken.stderr
    kept = json.loads((project / "derived/track/tech-house-promo-from-drop-6s.json").read_text())
    assert kept["of"] == "assets/tech-house-promo-from-drop-6s.m4a" and kept["sections"][0]["kind"] == "drop"
    # `lay` takes the library's map as the file's own: nothing is measured again.
    laid = run("lay", "assets/tech-house-promo-from-drop-6s.m4a", "--places", "2")
    assert laid.returncode == 0, laid.stderr + laid.stdout
    assert json.loads((project / "derived/track/tech-house-promo-from-drop-6s.json").read_text()) == kept
    refused = run("take", "tech-house-promo", "--from", "build", *where)
    assert refused.returncode == 1 and "no start 'build'" in refused.stderr


def test_every_command_prints_its_help() -> None:
    # A bare percent sign in a help text breaks argparse only when the help is asked for.
    script = REPO / "skills/music-sync/scripts/music.py"
    whole = subprocess.run([sys.executable, str(script), "--help"], capture_output=True, text=True)
    assert whole.returncode == 0, whole.stderr
    commands = whole.stdout.split("{", 1)[1].split("}", 1)[0].split(",")
    assert "take" in commands and "tracks" in commands
    for command in commands:
        said = subprocess.run([sys.executable, str(script), command, "--help"], capture_output=True, text=True)
        assert said.returncode == 0 and "usage:" in said.stdout, f"{command}: {said.stderr[-300:]}"
