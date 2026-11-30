"""The skill music-sync: what it measures in a track, the places it lays, and what its check tells apart."""

import json
import subprocess
import sys
from pathlib import Path

import numpy as np
import pytest

SKILL = Path(__file__).resolve().parents[1] / "skills/music-sync"
sys.path.insert(0, str(SKILL / "scripts"))

from music_sync import check, lay, sections, track_map, track_parts  # noqa: E402
from music_sync.rhythm import SR  # noqa: E402


def beat(seconds: float = 24.0, bpm: float = 120.0, first: float = 0.25, from_s: float = 0.0) -> np.ndarray:
    """A kick on every beat and a hat between, with a pad that opens half way."""
    y, t, rng = np.zeros(round(seconds * SR)), np.arange(round(0.12 * SR)) / SR, np.random.default_rng(1)
    kick = np.sin(2 * np.pi * 60 * t) * np.exp(-t * 30) + 0.4 * rng.standard_normal(len(t)) * np.exp(-t * 120)
    hat = rng.standard_normal(len(t)) * np.exp(-t * 150) * 0.08
    step = 60 / bpm
    for n in range(int((seconds - first) / step)):
        for sound, at in ((kick, first + n * step), (hat, first + (n + 0.5) * step)):
            i = round(at * SR)
            if at >= from_s and i + len(t) < len(y):
                y[i : i + len(t)] += sound
    half = len(y) // 2
    y[half:] += 0.25 * np.sin(2 * np.pi * 440 * np.arange(len(y) - half) / SR)
    return y


def test_the_map_has_the_tempo_the_hits_and_where_the_sound_changes() -> None:
    y = beat()
    found = track_map.measure(y)
    assert abs(found["grid"]["bpm"] - 120) < 0.5
    keys = [hit["t"] for hit in found["accents"] if hit["key"]]
    assert sum(min(abs((t - 0.25) % 0.5), 0.5 - abs((t - 0.25) % 0.5)) < 0.04 for t in keys) >= 0.9 * len(keys)
    parts = sections.measured(y, found)
    assert [part["from"] for part in parts][0] == 0.0 and not parts[0]["border"]
    assert any(part["border"] and abs(part["from"] - 12.0) <= 0.8 for part in parts), parts
    grid = found["grid"]
    for part in parts[1:]:
        off = (part["from"] - grid["firstBeat"]) / grid["beat"]
        assert abs(off - round(off)) < 0.06, "a part begins on a beat"


def test_the_grid_goes_to_the_kicks_and_stays_when_they_are_on_it() -> None:
    hits = [{"t": 0.25 + 0.5 * n, "kind": "full", "strength": 0.9} for n in range(20)]
    assert sections.on_the_low_hits({"grid": {"beat": 0.5, "firstBeat": 0.0}, "accents": hits})["firstBeat"] == pytest.approx(0.25)
    assert sections.on_the_low_hits({"grid": {"beat": 0.5, "firstBeat": 0.25}, "accents": hits})["firstBeat"] == 0.25


def test_the_beats_of_the_hits_are_counted_from_the_grid_that_was_moved() -> None:
    old, new = {"beat": 0.5, "firstBeat": 0.19}, {"beat": 0.5, "firstBeat": 0.44}
    hits = [{"t": 0.44, "beat": 0.5}, {"t": 1.44, "beat": 2.5}, {"t": 1.1}]
    assert track_parts.relabelled(hits, old, new) == [{"t": 0.44, "beat": 0.0}, {"t": 1.44, "beat": 2.0}, {"t": 1.1}]
    assert track_parts.relabelled(hits, old, old) == hits and track_parts.relabelled(hits, None, new) == hits


def test_the_silences_of_a_pumping_track_are_no_stops() -> None:
    pumps = [{"from": n, "to": n + 0.3} for n in range(20)]
    track = {"seconds": 24, "grid": {"beat": 0.5}, "entries": [{"t": 8.3}], "gaps": [*pumps, {"from": 21, "to": 22}]}
    assert sections.stops(track) == [{"from": 8, "to": 8.3}, {"from": 21, "to": 22}]
    assert sections.stops({**track, "gaps": pumps[:2]}) == pumps[:2]


def test_the_places_are_in_order_and_as_many_as_asked() -> None:
    found = track_map.measure(beat())
    cut = lay.places(found, length=12, count=8)
    starts = [place["start"] for place in cut["places"]]
    assert len(starts) == 8 and starts == sorted(starts) and starts[0] == 0
    assert all(abs(t * 30 - round(t * 30)) < 0.01 for t in starts), "a place starts on a frame"


def test_a_place_begins_where_the_track_opens_into_a_louder_part_though_stronger_hits_crowd_it() -> None:
    hits = [{"t": 0.5 * n, "strength": 0.9, "kind": "top", "key": True, "beat": 1} for n in range(1, 40)]
    hits[15] = {**hits[15], "strength": 0.35}
    track = {"seconds": 24, "grid": {"bpm": 120, "beat": 0.5, "firstBeat": 0.0}, "accents": hits, "entries": [], "gaps": [],
             "parts": [{"from": 0.0, "to": 24.0, "level": "loud", "rise": False}]}
    theme = [{"from": 0.0, "energy": 3, "border": True}, {"from": 8.05, "energy": 5, "border": True}, {"from": 14.0, "energy": 5, "border": True}, {"from": 18.0, "energy": 4, "border": True}]
    for count in (4, 7, 12):
        assert 8.0 not in [p["start"] for p in lay.places(track, count=count)["places"]] or count == 12
        cut = lay.places({**track, "sections": theme}, count=count)
        begun = [p for p in cut["places"] if p.get("part")]
        # Only the rise, on the hit it begins with: a border where nothing gets louder is seldom one.
        assert len(cut["places"]) == count and [(p["start"], p["part"]) for p in begun] == [(8.0, 2)]
    assert "a louder part of the track begins on place" in lay.describe({"track": "a.mp3", **cut})
    # From inside the louder part there is nothing to begin.
    assert not [p for p in lay.places({**track, "sections": theme}, start=9, count=4)["places"] if p.get("part")]


def test_the_check_tells_a_film_on_its_places_from_one_beside_them_and_from_one_that_flickers() -> None:
    places = [1.0, 2.5, 4.0, 5.2, 7.1, 8.4]
    on = check.held(places, np.array(places), 30, 10)
    assert on["share"] == 1.0 and on["chance"] < 0.3 and not on["misses"]
    beside = check.held(places, np.array(places) + 0.2, 30, 10)
    assert beside["share"] == 0.0 and beside["misses"][0]["nearest"] == pytest.approx(0.2)
    assert check.held(places, np.arange(0, 10, 0.08), 30, 10)["chance"] > 0.9


def test_the_sound_of_the_film_is_held_against_the_track_to_the_hundredth_though_music_repeats() -> None:
    track = beat(12) + 0.02 * np.random.default_rng(2).standard_normal(12 * SR)
    late = np.concatenate([np.zeros(round(0.5 * SR)), track])[: len(track)]
    assert check.same_sound(track, track)[1] == 0
    alike, shift = check.same_sound(late, track)
    assert alike > 0.5 and shift == pytest.approx(0.5, abs=0.01), "a beat late is not in place"
    assert check.same_sound(np.random.default_rng(5).standard_normal(len(track)), track)[0] < check.SAME_SOUND


def test_the_commands_say_what_is_wrong(tmp_path: Path) -> None:
    def run(*args: str) -> subprocess.CompletedProcess:
        return subprocess.run([sys.executable, str(SKILL / "scripts/music.py"), *args], cwd=tmp_path, capture_output=True, text=True)

    assert "no such file" in run("map", "none.mp3").stderr
    (tmp_path / "a.mp3").write_bytes(b"x")
    (tmp_path / "f.mp4").write_bytes(b"x")
    assert "lay" in run("check", "f.mp4", "a.mp3").stderr
    kept = tmp_path / "derived/track"
    kept.mkdir(parents=True)
    (kept / "a.cut.json").write_text(json.dumps({"sha1": "another", "places": []}))
    assert "another version" in run("check", "f.mp4", "a.mp3").stderr
