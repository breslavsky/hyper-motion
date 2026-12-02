"""The skill video-sync: what it finds in a video, the places it lays, what its checks tell apart, and its command."""

import json
import shutil
import subprocess
import sys
from pathlib import Path

import numpy as np
import pytest

ROOT = Path(__file__).resolve().parents[1]
SKILL = ROOT / "skills/video-sync"
sys.path.insert(0, str(SKILL / "scripts"))
sys.path.insert(0, str(ROOT / "skills/music-sync/scripts"))

from music_sync import cut_sync  # noqa: E402
from video_sync import cuts, deep, describe, dynamics, lay, reference, render_faults, sheet  # noqa: E402

FPS = 30.0


def picture(seed: int, height: int = 90, width: int = 160) -> np.ndarray:
    """A picture of soft coloured shapes, another for every seed."""
    rng = np.random.default_rng(seed)
    y, x = np.mgrid[0:height, 0:width]
    out = np.zeros((height, width, 3))
    for _ in range(6):
        cx, cy, r = rng.uniform(0, width), rng.uniform(0, height), rng.uniform(12, 40)
        out += np.exp(-(((x - cx) ** 2 + (y - cy) ** 2) / (2 * r * r)))[..., None] * rng.uniform(60, 255, 3)
    return np.clip(out, 0, 255).astype(np.uint8)


def film(shots: list[tuple[int, int]]) -> np.ndarray:
    """Shots of (seed, frames), each drifting a pixel a frame so no frame is held."""
    frames = []
    for seed, count in shots:
        base = picture(seed, width=160 + count)
        frames += [base[:, i:i + 160] for i in range(count)]
    return np.stack(frames)


def test_the_cuts_are_the_first_frames_of_the_new_shots() -> None:
    found = cuts.find_cuts(film([(1, 40), (2, 35), (3, 45)]), FPS)
    assert [cut["frame"] for cut in found["cuts"]] == [40, 75] and all(cut["sure"] for cut in found["cuts"])
    assert [shot["frames"] for shot in found["shots"]] == [40, 35, 45] and found["second"] is None


def test_a_second_voice_merges_a_run_and_never_adds_a_cut() -> None:
    frames = film([(1, 40), (2, 40)])
    single = np.zeros(len(frames), np.float32)
    single[39] = 0.9
    seen = cuts.find_cuts(frames, FPS, (single, single))
    assert [cut["frame"] for cut in seen["cuts"]] == [40] and seen["cuts"][0]["transnet"] == pytest.approx(0.9)
    blind = cuts.find_cuts(frames, FPS, (np.zeros(len(frames), np.float32),) * 2)
    assert blind["cuts"] == [] and blind["second"]["vetoed"] == [40] and blind["changes"]   # a cut it does not see is a change


def test_a_flash_is_a_flash_and_a_pan_is_the_camera() -> None:
    grey = film([(4, 90)]) @ np.array([0.2126, 0.7152, 0.0722])
    kind = "black" if grey.mean() > 128 else "white"
    grey[30:32] = 0 if kind == "black" else 255
    measured = dynamics.measure(grey.astype(np.uint8), FPS)
    rate, happened = dynamics.rates(measured), dynamics.events(measured)
    assert [(flash["t"], flash["kind"]) for flash in happened["flashes"]] == [(1.0, kind)] and rate["cuts"] == 0
    assert rate["move"] >= 0.4 and happened["pans"] and abs(happened["pans"][0]["dx"]) > 0


def test_a_still_film_is_short_of_one_that_moves() -> None:
    moving = dynamics.measure((film([(5, 60), (6, 60)]) @ np.array([0.2126, 0.7152, 0.0722])).astype(np.uint8), FPS)
    still = dynamics.measure(np.repeat(picture(5).mean(axis=2).astype(np.uint8)[None], 120, 0) + (np.arange(120) % 2)[:, None, None].astype(np.uint8), FPS)
    result = dynamics.compare(dynamics.rates(moving), dynamics.rates(still))
    assert not result["ok"] and "motion" in {fail["measure"] for fail in result["fails"]}
    assert dynamics.compare(dynamics.rates(moving), dynamics.rates(moving))["ok"]


def mapped() -> dict:
    found = cuts.find_cuts(film([(1, 40), (2, 35), (3, 45)]), FPS)
    return {"fps": FPS, "events": {"cuts": [], "flashes": [], "shakes": [], "pans": [], "hits": []},
            "cuts": found["cuts"], "shots": found["shots"], "bursts": found["bursts"], "inserts": found["flashes"], "changes": found["changes"]}


def test_the_places_stand_on_the_cuts_and_fit_the_shots_there_are() -> None:
    cut = lay.places(mapped())
    assert [place["start"] for place in cut["places"]] == [0.0, round(40 / 30, 4), 2.5] and cut["length"] == 4.0
    assert len(lay.places(mapped(), count=2)["places"]) == 2
    twice = lay.places(mapped(), duration=8.0, fps=60)
    assert [place["start"] for place in twice["places"]] == [0.0, round(160 / 60, 4), 5.0]
    with pytest.raises(ValueError, match="no reference map"):
        lay.places({"fps": 30})


def test_a_grid_runs_through_the_place_starts() -> None:
    grid = lay.grid_through([0.75, 1.25, 2.25, 3.25], 120.0, 30.0)
    assert abs(grid["first"] - 0.25) < 1 / 30 and grid["on"] == 4   # a grid starts on a frame


def test_bars_and_a_frozen_stretch_are_faults() -> None:
    frames = (film([(7, 120)]) @ np.array([0.2126, 0.7152, 0.0722])).astype(np.uint8)
    barred = frames.copy()
    barred[:, :10] = 0
    assert {bar["side"] for bar in render_faults.bars(barred)} == {"top"} and not render_faults.bars(frames)
    held = np.concatenate([frames[:30], np.repeat(frames[30:31], 75, 0), frames[31:46]])
    assert [(run["from"], run["to"]) for run in render_faults.frozen(held[:, ::2, ::2][:, :36, :64], FPS)] == [(1.0, 3.5)]


def test_cuts_on_the_onsets_are_cut_on_the_sound() -> None:
    onsets = [0.5 * n for n in range(1, 40)]
    on = cut_sync.cut_sync(onsets[3:30:2], onsets, FPS, seconds=20.0)
    off = cut_sync.cut_sync([t + 0.21 for t in onsets[3:30:2]], onsets, FPS, seconds=20.0)
    assert on["share"] == 1.0 and off["share"] == 0.0 and on["verdict"] != off["verdict"]


def test_the_box_of_what_stands_on_the_ground() -> None:
    page = np.full((100, 200, 3), 238, np.uint8)
    assert describe.ground_box(page) is None
    page[20:60, 50:150] = 30
    assert describe.ground_box(page) == {"box": [0.25, 0.2, 0.5, 0.4], "ground": "#eeeeee"}
    assert describe.ground_box(np.random.default_rng(1).integers(0, 255, (100, 200, 3), dtype=np.uint8)) is None


def test_a_description_is_asked_place_by_place_and_read_whole(monkeypatch) -> None:
    cut = {"seconds": 4.0, "places": [{"n": 0, "ref": 0.0, "role": "cut"}, {"n": 1, "ref": 1.0, "role": "hit"}, {"n": 2, "ref": 3.9, "role": "cut"}]}
    places = describe.place_spans(cut)
    assert [(p["t0"], p["t1"]) for p in places] == [(0.0, 1.0), (1.0, 3.9)]   # the last is too short to describe
    measured, parts = describe.question(cut, places, [Path("a.jpg"), Path("b.jpg")])
    assert [part.get("image") for part in parts] == [None, None, Path("a.jpg"), None, Path("b.jpg")] and len(measured) == 2
    whole = {key: [] if key == "places" else "x" for key in describe.REQUIRED}
    assert describe.answered(json.dumps(whole)) == whole and deep._json("```json\n{\"a\": 1}\n```") == '{"a": 1}'
    with pytest.raises(describe.DescribeError, match="incomplete"):
        describe.answered('{"trick": "x"}')
    monkeypatch.delenv("FAL_KEY", raising=False)
    with pytest.raises(describe.DescribeError, match="FAL_KEY"):
        deep.ask(parts)


def test_a_place_is_drawn_by_six_moments() -> None:
    assert sheet.place_times(1.0, 2.2) == [1.0, 1.2, 1.4, 1.6, 1.8, 2.0]
    assert reference.name_of(Path("inputs/a1/original.mp4")) == "a1" and reference.name_of(Path("assets/ref.mp4")) == "ref"


@pytest.mark.skipif(not (shutil.which("ffmpeg") and shutil.which("ffprobe")), reason="needs ffmpeg")
def test_the_command_maps_lays_draws_and_checks_a_video(tmp_path) -> None:
    video = tmp_path / "assets/ref.mp4"
    video.parent.mkdir()
    subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "testsrc2=s=320x180:r=30:d=1.5", "-f", "lavfi", "-i", "smptebars=s=320x180:r=30:d=1.5",
                    "-filter_complex", "[0:v][1:v]concat=n=2:v=1", "-pix_fmt", "yuv420p", str(video)], check=True)

    def run(*args: str) -> subprocess.CompletedProcess:
        return subprocess.run([sys.executable, str(SKILL / "scripts/video.py"), *args], cwd=tmp_path, capture_output=True, text=True,
                              env={"PATH": __import__("os").environ["PATH"], "HOME": str(tmp_path), "HYPER_MOTION_MODELS": str(tmp_path / "none")})

    said = run("map", "assets/ref.mp4")
    assert said.returncode == 0 and "1 cuts, 2 shots" in said.stdout, said.stdout + said.stderr
    found = json.loads((tmp_path / "derived/reference/ref.dynamics.json").read_text())
    assert [cut["frame"] for cut in found["cuts"]] == [45] and found["sha1"] == lay.sha1(video)
    said = run("lay", "assets/ref.mp4", "--js", "cut.js")
    assert said.returncode == 0 and "2 places" in said.stdout and (tmp_path / "cut.js").read_text().count("window.referenceCut") == 1, said.stdout + said.stderr
    assert run("lay", "assets/ref.mp4", "--places", "5").returncode == 1
    assert run("sheet", "assets/ref.mp4").returncode == 0 and (tmp_path / "derived/reference/ref-places-1.jpg").is_file()
    said = run("check", "assets/ref.mp4", "assets/ref.mp4")
    assert said.returncode == 0 and "no render faults" in said.stdout, said.stdout + said.stderr
    assert json.loads((tmp_path / "derived/reference/ref.check.json").read_text())["ok"] is True
    assert run("faults", "assets/ref.mp4", "--frames", "10").returncode == 1
    said = run("describe", "assets/ref.mp4")
    assert said.returncode == 1 and "FAL_KEY" in said.stderr
