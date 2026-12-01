"""soundtrack: write a video's soundtrack as code, on the video's beat grid.

A script places samples of a sound library, drum and effect sounds synthesized
here, and notes played by the Surge XT synthesizer on a beat grid, mixes them on
buses with effects and ducking, and writes a WAV or M4A at a target loudness:

    from soundtrack import Track, sound, synth, Surge

    t = Track(bars=8, bpm=120)
    t.pattern(synth.kick(), "x...x...x...x...", bars=8, bus="drums")
    t.pattern(sound("hat-cab"), "..x...x...x...x.", bars=8, bus="drums", gain_db=-8)
    bass = Surge("Basses/Attacky").render([(b * 4, "C2", 3.5) for b in range(8)], t.grid)
    t.add(bass, beat=0, bus="music")
    t.bus("music").lowpass(4000)
    t.duck("music", by="drums", depth_db=-6)
    t.mix("derived/audio/music.m4a", lufs=-14)

Everything is deterministic (seeded noise), stereo float32 at 48 kHz.

It needs numpy, scipy, soundfile and pyloudnorm, and ffmpeg to write an M4A.

The sound library is a folder with a `catalog.json`: `HARNESS_SOUNDS` when it is
set (Motion Fab's own, in a project run with `harness audio <script.py>`), else
the folder `sounds` beside this file (the kit's open sounds, all CC0, whose files
come from our public CDN the first time each is used). Surge XT is Motion Fab's
build and is not part of the kit: without it use `synth.*` and library sounds.
"""

from __future__ import annotations

import json
import os
import re
import subprocess
import sys
import tempfile
from functools import lru_cache
from pathlib import Path

import numpy as np
import pyloudnorm
import soundfile as sf
from scipy import signal
from scipy.ndimage import maximum_filter1d, minimum_filter1d, uniform_filter1d

SR = 48000
# The folder this file is loaded from, links unresolved: Motion Fab loads it through a link
# (core/sound), beside which its build of Surge XT lies.
HERE = Path(os.path.abspath(__file__)).parent
LIBRARY = Path(os.environ.get("HARNESS_SOUNDS") or (HERE / "sounds" if (HERE / "sounds" / "catalog.json").is_file() else HERE.parent.parent / "sounds"))
# Where the files of a catalogue that names an address (`public`) are kept on this machine.
CACHE = Path(os.environ.get("SOUNDTRACK_CACHE") or "~/.cache/hyper-motion/sounds").expanduser()
SURGE = HERE / "vendor" / "surge"

__all__ = ["SR", "Grid", "Track", "Bus", "sound", "sounds", "load", "pitch", "note", "freq", "synth", "Surge", "measure"]


# --- notes ----------------------------------------------------------------

_NOTE = {"c": 0, "d": 2, "e": 4, "f": 5, "g": 7, "a": 9, "b": 11}


def note(n: str | int) -> int:
    """MIDI note number of "C2", "F#3", "Bb1" (C4 = 60) or an int."""
    if isinstance(n, (int, np.integer)):
        return int(n)
    m = re.fullmatch(r"([A-Ga-g])([#b]?)(-?\d)", n.strip())
    if not m:
        raise ValueError(f"not a note: {n!r} (use names like C2, F#3, Bb1)")
    semis = _NOTE[m.group(1).lower()] + {"#": 1, "b": -1, "": 0}[m.group(2)]
    return 12 * (int(m.group(3)) + 1) + semis


def freq(n: str | int | float) -> float:
    """Frequency in Hz of a note name, MIDI number or Hz (a float is returned as is)."""
    if isinstance(n, float):
        return n
    return 440.0 * 2 ** ((note(n) - 69) / 12)


# --- audio helpers ----------------------------------------------------------


def _stereo(x: np.ndarray) -> np.ndarray:
    x = np.asarray(x, dtype=np.float32)
    if x.ndim == 1:
        return np.stack([x, x])
    if x.shape[0] == 1:
        return np.concatenate([x, x])
    if x.shape[0] != 2 and x.shape[1] in (1, 2):
        return _stereo(x.T)
    return x[:2]


def _resample(x: np.ndarray, sr_in: int, sr_out: int) -> np.ndarray:
    if sr_in == sr_out:
        return x
    g = np.gcd(sr_in, sr_out)
    return signal.resample_poly(x, sr_out // g, sr_in // g, axis=-1).astype(np.float32)


def _db(db: float) -> float:
    return float(10 ** (db / 20))


def _pan(x: np.ndarray, pan: float) -> np.ndarray:
    # constant power, -1 left .. 1 right
    a = (np.clip(pan, -1, 1) + 1) * np.pi / 4
    return x * np.array([[np.cos(a)], [np.sin(a)]], dtype=np.float32) * np.float32(np.sqrt(2))


def load(path: str | Path, *, start: float = 0, seconds: float | None = None, sr: int = SR) -> np.ndarray:
    """Any audio file (the project's own uploads, a voice-over, a track of the music library) as stereo float32 at
    `sr`, from `start` seconds and `seconds` long when given. What libsndfile cannot open (AAC in .m4a, a video's
    sound) is decoded by ffmpeg."""
    try:
        data, rate = sf.read(str(path), dtype="float32", always_2d=True)
    except sf.LibsndfileError:
        window = (["-ss", f"{start:.6f}"] if start else []) + (["-t", f"{seconds:.6f}"] if seconds is not None else [])
        raw = subprocess.run(
            ["ffmpeg", "-v", "error", *window, "-i", str(path), "-vn", "-ac", "2", "-ar", str(sr), "-f", "f32le", "-"],
            capture_output=True, check=True,
        ).stdout
        return np.frombuffer(raw, np.float32).reshape(-1, 2).T.copy()
    x = _resample(_stereo(data.T), rate, sr)
    first = int(round(start * sr))
    return x[:, first:first + int(round(seconds * sr))] if seconds is not None else x[:, first:]


def pitch(x: np.ndarray, semitones: float) -> np.ndarray:
    """Repitch by resampling (tape style: shorter and higher, or longer and lower)."""
    if not semitones:
        return x
    ratio = 2 ** (semitones / 12)
    n = max(1, int(round(x.shape[-1] / ratio)))
    return signal.resample(x, n, axis=-1).astype(np.float32)


@lru_cache(maxsize=1)
def _catalog() -> dict:
    return json.loads((LIBRARY / "catalog.json").read_text())


def _is_file(path: Path) -> bool:
    """Path.is_file that says no to a path the sandbox closes (Seatbelt answers a stat of
    sounds/files with EPERM, which pathlib raises instead of returning False)."""
    try:
        return path.is_file()
    except OSError:
        return False


def _library_file(entry: dict) -> Path:
    """The file of a library sound. The files are in the project store's bucket, not
    in the repository (core/sound_library.py): in a project, the copy the worker put in
    derived/internal/sounds, asked for the first time the project uses the sound; in
    the harness repository, sounds/files (`python -m core.sound_library pull`)."""
    workspace = os.environ.get("HARNESS_WORKSPACE")
    mine = Path(workspace) / "derived" / "internal" / "sounds" / entry["file"] if workspace else None
    if mine is not None and _is_file(mine):
        return mine
    beside = LIBRARY / "files" / entry["file"]
    if _is_file(beside):
        return beside
    if mine is not None and os.environ.get("HARNESS_PROJECT_ID") and os.environ.get("HARNESS_AGENT_TOKEN"):
        _ask_worker([entry["id"]])
        if _is_file(mine):
            return mine
    if _catalog().get("public"):
        return _fetched(entry, _catalog()["public"])
    raise FileNotFoundError(f"the file of {entry['id']!r} is not here: in a project the worker fetches it; "
                            "in the harness repository run `.venv/bin/python -m core.sound_library pull`")


def _fetched(entry: dict, public: str) -> Path:
    """A sound of a catalogue whose files are served at an address (`public` of the catalogue:
    `<public>/<first 16 of the SHA-256>/<file's name>`), kept on this machine after the first use
    and never taken unless it is the catalogue's file."""
    import hashlib
    import urllib.error
    import urllib.request

    kept = CACHE / entry["sha256"][:16] / Path(entry["file"]).name
    if _is_file(kept) and hashlib.sha256(kept.read_bytes()).hexdigest() == entry["sha256"]:
        return kept
    url = f"{public.rstrip('/')}/{entry['sha256'][:16]}/{Path(entry['file']).name}"
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "soundtrack"}), timeout=60) as resp:
            data = resp.read()
    except (urllib.error.URLError, OSError) as exc:
        raise RuntimeError(f"the sound {entry['id']!r} could not be fetched from {url}: {exc}") from exc
    if hashlib.sha256(data).hexdigest() != entry["sha256"]:
        raise RuntimeError(f"{url} is not the catalogue's file of {entry['id']!r}")
    kept.parent.mkdir(parents=True, exist_ok=True)
    part = kept.with_name(kept.name + ".part")
    part.write_bytes(data)
    part.replace(kept)
    return kept


def _ask_worker(ids: list[str]) -> None:
    """Has the worker copy library sounds into the project (POST /agent/v1/<project>/sounds)."""
    import urllib.error
    import urllib.request

    base = os.environ.get("HARNESS_URL", "http://127.0.0.1:8780").rstrip("/")
    req = urllib.request.Request(f"{base}/agent/v1/{os.environ['HARNESS_PROJECT_ID']}/sounds",
                                 data=json.dumps({"ids": ids}).encode(), method="POST")
    req.add_header("X-Harness-Agent-Token", os.environ["HARNESS_AGENT_TOKEN"])
    req.add_header("Content-Type", "application/json")
    try:
        with urllib.request.urlopen(req, timeout=120) as resp:
            resp.read()
    except urllib.error.HTTPError as exc:
        raise RuntimeError(f"the sound library could not give {', '.join(ids)}: {exc.read().decode(errors='replace')[:400]}") from exc
    except urllib.error.URLError as exc:
        raise RuntimeError(f"the sound library is not reachable ({exc.reason})") from exc


def sounds(category: str | None = None, tag: str | None = None) -> list[dict]:
    """Entries of the sound library (id, category, tags, durationSeconds...)."""
    return [s for s in _catalog()["sounds"] if (not category or s["category"] == category) and (not tag or tag in s["tags"])]


class Sound(np.ndarray):
    """A library sound: stereo audio that knows the point of it to land on an event, `cue`, in
    seconds (the catalogue's `sync` at `syncSeconds`: the onset of a hit, the peak of a whoosh,
    where a riser breaks off), which `Track.add(..., sync="cue")` uses."""

    cue = 0.0

    def __array_finalize__(self, obj) -> None:
        self.cue = getattr(obj, "cue", 0.0)


def sound(sid: str, *, semitones: float = 0, gain_db: float = 0, reverse: bool = False, trim: float | None = None,
          lufs: float | None = None) -> Sound:
    """A library sound by id ("bd-808", "click-3"), stereo at 48 kHz; optional repitch, gain, reverse, trim (s).
    `lufs` levels it first by the catalogue's loudness of its loud part (-20 sits a small effect
    under a voice, -14 is as loud as the mix), so sounds of different packs match; `gain_db` then adds."""
    entry = next((s for s in _catalog()["sounds"] if s["id"] == sid), None)
    if entry is None:
        close = [s["id"] for s in _catalog()["sounds"] if sid.split("-")[0] in s["id"]][:8]
        raise KeyError(f"no sound {sid!r} in the library" + (f"; similar: {', '.join(close)}" if close else ""))
    x = load(_library_file(entry))
    if trim:
        x = x[:, : int(trim * SR)]
    # The catalogue's sync point, in seconds, moved by what is done to the sound.
    cue = entry.get("syncSeconds", 0.0)
    cue = min(cue, x.shape[-1] / SR)
    if reverse:
        x = x[:, ::-1].copy()
        cue = x.shape[-1] / SR - cue
    if lufs is not None and entry.get("lufs") is not None:
        gain_db += lufs - entry["lufs"]
    out = np.asarray(pitch(x, semitones) * np.float32(_db(gain_db)), dtype=np.float32).view(Sound)
    out.cue = cue / 2 ** (semitones / 12)
    return out


SYNC_POINTS = ("start", "onset", "peak", "end", "cue")


def sync_point(x: np.ndarray, sync: str | float = "start") -> float:
    """Seconds into `x` of the moment that should land on the event: "start" (0), "onset" (the
    first sample within 20 dB of the peak: library sounds often open with a few ms of silence),
    "peak" (the loudest 20 ms: a whoosh passing the camera), "end" (the last sample within 20 dB
    of the peak: a riser or a reversed cymbal ending on the hit), "cue" (the one the library
    gives a sound from `sound()`), or a number of seconds."""
    if not isinstance(sync, str):
        return float(sync)
    if sync == "cue":
        return float(getattr(x, "cue", 0.0))
    if sync not in SYNC_POINTS:
        raise ValueError(f"sync must be one of {', '.join(SYNC_POINTS)} or seconds, not {sync!r}")
    level = np.max(np.abs(_stereo(x)), axis=0) if x.size else np.zeros(1, np.float32)
    top = float(np.max(level))
    if sync == "start" or top == 0:
        return 0.0
    if sync == "peak":
        rms = np.sqrt(np.maximum(uniform_filter1d(level.astype(np.float64) ** 2, size=max(1, int(0.02 * SR))), 0))
        return int(np.argmax(rms)) / SR
    loud = np.flatnonzero(level >= top * 0.1)
    return int(loud[0] if sync == "onset" else loud[-1]) / SR


def measure(x: np.ndarray, sr: int = SR) -> dict:
    """Integrated loudness (LUFS), true peak (dBTP, 4x oversampled) and length of stereo audio."""
    meter = pyloudnorm.Meter(sr)
    lufs = meter.integrated_loudness(x.T.astype(np.float64)) if x.shape[-1] > sr * 0.4 else float("-inf")
    tp = np.max(np.abs(signal.resample_poly(x, 4, 1, axis=-1))) if x.size else 0.0
    return {"lufs": round(float(lufs), 2), "truePeakDb": round(float(20 * np.log10(max(tp, 1e-9))), 2), "seconds": round(x.shape[-1] / sr, 3)}


# A second kick 10-60 ms from the first flams; closer is one hit, farther two beats.
FLAM_MS = (10, 60)
# Doubled on this many hits, and this share of the beat's hits: a layer, not a fill.
DOUBLED_MIN, DOUBLED_SHARE = 4, 0.25
# A beat: this many low hits, and this share of the gaps between them a whole number of the usual
# gap (within this tolerance). Booms and whooshes at the picture's moments are not one: in a dense
# track a hit lands near some low note of it by chance.
BEAT_MIN, BEAT_SHARE, BEAT_TOLERANCE = 8, 0.7, 0.12
_HIT_RATE, _HIT_FFT, _HIT_HOP = 16000, 256, 16


def _low_hits(x: np.ndarray, sr: int = SR) -> tuple[np.ndarray, np.ndarray]:
    """Times (s) of the attacks of `x` below 300 Hz, where a kick outweighs a full track's pads,
    and how much kick-band energy follows each (40 ms)."""
    x = np.asarray(x, np.float64)
    x = x.mean(axis=0) if x.ndim > 1 else x
    if sr != _HIT_RATE:
        x = signal.resample_poly(x, _HIT_RATE, sr)
    if len(x) < _HIT_FFT * 2 or not np.any(x):
        return np.array([]), np.array([])
    f, t, z = signal.stft(x, fs=_HIT_RATE, nperseg=_HIT_FFT, noverlap=_HIT_FFT - _HIT_HOP, boundary=None, padded=False)
    a = np.abs(z)
    spec = np.log1p(a / a.max() * 1e4)
    flux = np.concatenate([[0], np.maximum(0, np.diff(spec[(f >= 30) & (f <= 300)], axis=1)).sum(axis=0)])
    low = (a[(f >= 30) & (f <= 150)] ** 2).sum(axis=0)
    step = _HIT_HOP / _HIT_RATE
    peaks, _ = signal.find_peaks(flux, distance=int(0.008 / step), prominence=0.1 * flux.max())
    span = int(0.04 / step)
    gain = np.array([low[p : p + span].max() - low[max(0, p - 3) : p + 1].mean() for p in peaks])
    return t[peaks] - _HIT_FFT / 2 / _HIT_RATE, gain


def _is_beat(times: np.ndarray) -> bool:
    if len(times) < BEAT_MIN:
        return False
    gaps = np.diff(times)
    usual = np.median(gaps)
    if usual <= 0:
        return False
    k = np.maximum(1, np.round(gaps / usual))
    return float(np.mean((k <= 4) & (np.abs(gaps - k * usual) <= BEAT_TOLERANCE * usual))) >= BEAT_SHARE


def doubled_beats(parts: dict[str, np.ndarray], sr: int = SR) -> list[dict]:
    """Pairs of `parts` (buses, files) where a beat of one lands 10-60 ms from the low hits (kick,
    bass) of the other on many of its hits: a beat laid over a track that has its own, so every kick
    flams. Each part alone, all on one timeline."""
    hits = {}
    for name, x in parts.items():
        t, gain = _low_hits(x, sr)
        hits[name] = (t, gain)
    top = max((g.max() for _, g in hits.values() if len(g)), default=0.0)
    hits = {name: t[g >= 0.2 * top] for name, (t, g) in hits.items() if len(t)}
    found = []
    names = sorted(hits)
    for i, a in enumerate(names):
        for b in names[i + 1 :]:
            best = None
            for beat, other in ((hits[a], hits[b]), (hits[b], hits[a])):
                if not len(other) or not _is_beat(beat):
                    continue
                near = np.abs(beat[:, None] - other[None, :]).min(axis=1) * 1000
                gaps = near[(near >= FLAM_MS[0]) & (near <= FLAM_MS[1])]
                if len(gaps) >= DOUBLED_MIN and len(gaps) >= DOUBLED_SHARE * len(beat):
                    if best is None or len(gaps) / len(beat) > best["doubled"] / best["hits"]:
                        best = {"parts": [a, b], "doubled": int(len(gaps)), "hits": int(len(beat)),
                                "medianMs": round(float(np.median(gaps)))}
            if best:
                found.append(best)
    return found


# --- grid -----------------------------------------------------------------


class Grid:
    """Beat grid: `bpm`, `offset` (seconds of beat 0) and bars of `beats_per_bar` beats.

    Use the same bpm and offset in the composition (the 3d-simple engine's
    mount({ bpm, beatOffset })), so picture hits land on the sound's beats.
    """

    def __init__(self, bpm: float = 120, offset: float = 0.0, beats_per_bar: int = 4):
        self.bpm, self.offset, self.beats_per_bar = float(bpm), float(offset), beats_per_bar

    @property
    def beat_seconds(self) -> float:
        return 60.0 / self.bpm

    def time(self, beat: float = 0, bar: float = 0) -> float:
        """Seconds of a beat (counted from beat 0, plus whole bars)."""
        return self.offset + (beat + bar * self.beats_per_bar) * self.beat_seconds

    def beat(self, seconds: float) -> float:
        return (seconds - self.offset) / self.beat_seconds

    def sample(self, beat: float = 0, bar: float = 0, sr: int = SR) -> int:
        return int(round(self.time(beat, bar) * sr))


# --- buses and track ----------------------------------------------------------


class Bus:
    """A mix bus: what is placed on it, then its effects in the order they were added."""

    def __init__(self, name: str, n: int):
        self.name = name
        self.audio = np.zeros((2, n), dtype=np.float32)
        self.fx: list = []
        self.volume_db = 0.0

    def gain(self, db: float) -> Bus:
        self.volume_db += db
        return self

    def lowpass(self, hz: float, order: int = 2) -> Bus:
        self.fx.append(lambda x: _filter(x, "lowpass", hz, order))
        return self

    def highpass(self, hz: float, order: int = 2) -> Bus:
        self.fx.append(lambda x: _filter(x, "highpass", hz, order))
        return self

    def saturate(self, drive: float = 0.5) -> Bus:
        """Soft clipping warmth (drive 0..1)."""
        k = 1 + 6 * drive
        self.fx.append(lambda x: (np.tanh(x * k) / np.tanh(k)).astype(np.float32))
        return self

    def delay(self, seconds: float, feedback: float = 0.35, mix: float = 0.25, pingpong: bool = True) -> Bus:
        def fx(x):
            d = max(1, int(seconds * SR))
            wet = np.zeros_like(x)
            tap = x.copy()
            for i in range(1, 12):
                tap = tap * np.float32(feedback)
                if np.max(np.abs(tap)) < 1e-4:
                    break
                if pingpong and i % 2:
                    tap = tap[::-1]
                shifted = np.zeros_like(x)
                shifted[:, d * i :] = tap[:, : x.shape[1] - d * i] if d * i < x.shape[1] else 0
                wet += shifted
            return x + wet * np.float32(mix / max(feedback, 1e-3))

        self.fx.append(fx)
        return self

    def reverb(self, seconds: float = 1.8, mix: float = 0.25, predelay: float = 0.012, tone: float = 6000, seed: int = 7) -> Bus:
        """A smooth stereo room/hall (decaying noise impulse response)."""
        ir = _impulse(seconds, predelay, tone, seed)
        self.fx.append(lambda x: (x * np.float32(1 - mix * 0.5) + _convolve(x, ir) * np.float32(mix)).astype(np.float32))
        return self

    def automate(self, points: list[tuple[float, float]]) -> Bus:
        """Volume automation in dB at seconds: [(0, -30), (2, 0), (14, 0), (15, -60)], linear in dB."""
        ts, dbs = zip(*sorted(points))

        def fx(x):
            t = np.arange(x.shape[1]) / SR
            return x * (10 ** (np.interp(t, ts, dbs) / 20)).astype(np.float32)

        self.fx.append(fx)
        return self

    def render(self) -> np.ndarray:
        x = self.audio
        for f in self.fx:
            x = f(x)
        return x * np.float32(_db(self.volume_db))


class Track:
    """A soundtrack of fixed length (`seconds`, or `bars` of the grid) made of buses."""

    def __init__(self, seconds: float | None = None, *, bars: float | None = None, bpm: float = 120, offset: float = 0.0, beats_per_bar: int = 4):
        self.grid = Grid(bpm, offset, beats_per_bar)
        if seconds is None:
            if bars is None:
                raise ValueError("Track needs seconds= or bars=")
            seconds = self.grid.time(bar=bars)
        self.seconds = float(seconds)
        self.n = int(round(self.seconds * SR))
        self.buses: dict[str, Bus] = {}
        self._ducks: list[tuple[str, str, float, float, float]] = []

    def bus(self, name: str) -> Bus:
        if name not in self.buses:
            self.buses[name] = Bus(name, self.n)
        return self.buses[name]

    def add(self, audio: np.ndarray, *, at: float | None = None, beat: float | None = None, bar: float = 0,
            bus: str = "fx", gain_db: float = 0, pan: float = 0, fade_out: float = 0,
            sync: str | float = "start") -> Track:
        """Place audio so that its sync point lands at `at` seconds, or at `beat` (+ `bar`) of the grid.
        `sync` (see `sync_point`): "start", "onset" (the transient), "peak" (a whoosh's pass-by),
        "end" (a riser or reverse cymbal into the hit), "cue" (the point the library gives a
        `sound()`: what `harness sounds` prints as `sync`) or seconds into the sound. Audio before 0
        or past the end is cut."""
        start = int(round(at * SR)) if at is not None else self.grid.sample(beat or 0, bar)
        start -= int(round(sync_point(audio, sync) * SR))
        x = _stereo(audio) * np.float32(_db(gain_db))
        if pan:
            x = _pan(x, pan)
        if fade_out:
            k = min(x.shape[1], int(fade_out * SR))
            x = x.copy()
            x[:, -k:] *= np.linspace(1, 0, k, dtype=np.float32)
        a, b = max(0, start), min(self.n, start + x.shape[1])
        if b > a:
            self.bus(bus).audio[:, a:b] += x[:, a - start : b - start]
        return self

    def pattern(self, audio: np.ndarray, steps: str, *, bar: float = 0, bars: float = 1, step: float = 0.25,
                bus: str = "drums", gain_db: float = 0, pan: float = 0, swing: float = 0, humanize: float = 0, seed: int = 1) -> Track:
        """Repeat a step pattern ("x" hit, "X" accent +4 dB, "o" ghost -9 dB, "." rest; spaces and | ignored)
        from `bar` for `bars` bars. `step` is the step length in beats (0.25 = 16ths); `swing` (0..0.5)
        delays every second step by that fraction of a step; `humanize` (s) jitters hits, seeded."""
        cells = [c for c in steps if c not in " |"]
        if not cells:
            return self
        rng = np.random.default_rng(seed)
        per_bar = self.grid.beats_per_bar
        total = int(round(bars * per_bar / step))
        for i in range(total):
            c = cells[i % len(cells)]
            if c == ".":
                continue
            beat = bar * per_bar + i * step + (swing * step if i % 2 else 0)
            t = self.grid.time(beat) + (rng.uniform(-humanize, humanize) if humanize else 0)
            g = gain_db + {"X": 4.0, "o": -9.0}.get(c, 0.0)
            self.add(audio, at=max(0.0, t), bus=bus, gain_db=g, pan=pan)
        return self

    def duck(self, bus: str, *, by: str, depth_db: float = -6, attack: float = 0.004, release: float = 0.2) -> Track:
        """Sidechain: lower `bus` while `by` sounds (the kick pumping the music, music under a voice)."""
        self._ducks.append((bus, by, depth_db, attack, release))
        return self

    def mix(self, path: str | Path | None = None, *, lufs: float | None = -14.0, true_peak: float = -1.0,
            fade_in: float = 0.0, fade_out: float = 0.0, quiet: bool = False) -> np.ndarray:
        """Render the buses, apply ducking, sum, normalize to `lufs` (None keeps the level), limit to
        `true_peak` dBTP, fade, and write `path` (.wav 24-bit, or .m4a AAC 192k through ffmpeg)."""
        rendered = {name: b.render() for name, b in self.buses.items()}
        doubled = [] if quiet else doubled_beats(rendered)
        for bus, by, depth, attack, release in self._ducks:
            if bus in rendered and by in rendered:
                rendered[bus] = rendered[bus] * _duck_gain(rendered[by], depth, attack, release)
        out = np.zeros((2, self.n), dtype=np.float32)
        for x in rendered.values():
            out += x
        meter = pyloudnorm.Meter(SR)
        raw = out
        for _ in range(2):  # the limiter takes some loudness away: correct once
            if lufs is not None and np.any(raw):
                current = meter.integrated_loudness(out.T.astype(np.float64))
                if np.isfinite(current) and abs(lufs - current) > 0.3:
                    raw = raw * np.float32(_db(lufs - current))
            out = _limit(raw, _db(true_peak - 0.3))
        if fade_in:
            k = int(fade_in * SR)
            out[:, :k] *= np.linspace(0, 1, k, dtype=np.float32)
        if fade_out:
            k = int(fade_out * SR)
            out[:, -k:] *= np.linspace(1, 0, k, dtype=np.float32) ** 2
        if path:
            _write(Path(path), out)
        if not quiet:
            info = measure(out)
            print(f"soundtrack: {info['seconds']}s, {info['lufs']} LUFS, true peak {info['truePeakDb']} dBTP"
                  + (f" -> {path}" if path else ""), file=sys.stderr)
            for d in doubled:
                a, b = d["parts"]
                print(f"soundtrack: warning: the beat is doubled: buses {a!r} and {b!r} hit the low end "
                      f"{d['medianMs']} ms apart on {d['doubled']} of {d['hits']} hits, so the kicks flam and the bass "
                      "sounds doubled. A generated or uploaded track already has its drums and bass: take your kick, "
                      "clap, hat or bass layer off it and keep only the effects; when the track misses the grid, take "
                      "the grid from the track instead", file=sys.stderr)
        return out


# --- DSP ------------------------------------------------------------------


def _filter(x: np.ndarray, kind: str, hz, order: int = 2) -> np.ndarray:
    nyq = SR / 2
    wn = np.clip(np.asarray(hz, dtype=float) / nyq, 1e-4, 0.999)
    sos = signal.butter(order, wn, btype=kind, output="sos")
    return signal.sosfilt(sos, x, axis=-1).astype(np.float32)


def _sweep_filter(x: np.ndarray, kind: str, hz_from: float, hz_to: float, q: float = 2.0, block: int = 256) -> np.ndarray:
    """A filter whose cutoff moves exponentially from hz_from to hz_to over x (block-wise, state kept)."""
    n = x.shape[-1]
    out = np.zeros_like(x)
    zi = None
    for i in range(0, n, block):
        p = i / max(1, n - 1)
        hz = hz_from * (hz_to / hz_from) ** p
        if kind == "bandpass":
            bw = hz / q
            wn = [max(20, hz - bw / 2) / (SR / 2), min(SR / 2 - 100, hz + bw / 2) / (SR / 2)]
        else:
            wn = min(hz, SR / 2 - 100) / (SR / 2)
        sos = signal.butter(2, wn, btype=kind, output="sos")
        if zi is None or zi.shape[0] != sos.shape[0]:
            zi = np.zeros((sos.shape[0], x.shape[0], 2)) if x.ndim == 2 else np.zeros((sos.shape[0], 2))
        seg, zi = signal.sosfilt(sos, x[..., i : i + block], axis=-1, zi=zi)
        out[..., i : i + block] = seg
    return out.astype(np.float32)


def _impulse(seconds: float, predelay: float, tone: float, seed: int) -> np.ndarray:
    rng = np.random.default_rng(seed)
    n = int(seconds * SR)
    t = np.arange(n) / SR
    env = np.exp(-6.9 * t / seconds)  # -60 dB at `seconds`
    ir = rng.standard_normal((2, n)).astype(np.float32) * env.astype(np.float32)
    ir = _filter(ir, "lowpass", tone, 1)
    ir = np.concatenate([np.zeros((2, int(predelay * SR)), dtype=np.float32), ir], axis=1)
    return ir / np.sqrt(np.sum(ir**2, axis=1, keepdims=True) + 1e-9) * np.float32(0.7)


def _convolve(x: np.ndarray, ir: np.ndarray) -> np.ndarray:
    return signal.fftconvolve(x, ir, axes=-1)[:, : x.shape[1]].astype(np.float32)


def _follow(x: np.ndarray, attack: float, release: float) -> np.ndarray:
    level = np.max(np.abs(x), axis=0)
    level = maximum_filter1d(level, size=max(1, int(attack * SR)))
    a = np.exp(-1.0 / max(1.0, release * SR))
    # one-pole release over the held peaks (peaks pass through the max)
    smooth = signal.lfilter([1 - a], [1, -a], level)
    return np.maximum(level, smooth).astype(np.float32)


def _duck_gain(trigger: np.ndarray, depth_db: float, attack: float, release: float) -> np.ndarray:
    env = _follow(trigger, attack, release)
    peak = float(np.max(env)) or 1.0
    amount = np.clip(env / (peak * 0.5), 0, 1)  # full depth at half the trigger's peak and above
    return (10 ** (depth_db * amount / 20)).astype(np.float32)


def _limit(x: np.ndarray, ceiling: float, lookahead: float = 0.004, release: float = 0.08) -> np.ndarray:
    """Look-ahead peak limiter with a 4x oversampled safety pass."""
    k = max(1, int(lookahead * SR))
    peak = np.max(np.abs(x), axis=0)
    need = np.minimum(1.0, ceiling / np.maximum(peak, 1e-9))
    need = minimum_filter1d(need, size=2 * k + 1)
    a = np.exp(-1.0 / (release * SR))
    smooth = 1 - signal.lfilter([1 - a], [1, -a], 1 - need)
    g = np.minimum(need, smooth).astype(np.float32)
    y = x * g
    tp = np.max(np.abs(signal.resample_poly(y, 4, 1, axis=-1))) if y.size else 0
    if tp > ceiling:
        y *= np.float32(ceiling / tp)
    return y


def _write(path: Path, x: np.ndarray) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.suffix.lower() == ".wav":
        sf.write(str(path), x.T, SR, subtype="PCM_24")
        return
    with tempfile.TemporaryDirectory() as tmp:
        wav = Path(tmp) / "mix.wav"
        sf.write(str(wav), x.T, SR, subtype="PCM_24")
        codec = ["-c:a", "aac", "-b:a", "192k"] if path.suffix.lower() in (".m4a", ".aac", ".mp4") else []
        subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(wav), *codec, str(path)], check=True)


# --- synthesized sounds -----------------------------------------------------


class synth:
    """Drum and effect sounds made from oscillators and noise (no third-party recordings).
    Each returns stereo float32 at 48 kHz, peaking around -1 dBFS; `seed` picks the noise."""

    @staticmethod
    def _env(n: int, decay: float, attack: float = 0.0005) -> np.ndarray:
        t = np.arange(n) / SR
        env = np.exp(-t / max(decay, 1e-4) * 4.6)  # -40 dB at `decay`
        a = max(1, int(attack * SR))
        env[:a] *= np.linspace(0, 1, a)
        return env

    @staticmethod
    def _out(x: np.ndarray, width: float = 0.0, seed: int = 0) -> np.ndarray:
        x = np.asarray(x, dtype=np.float32)
        st = _stereo(x)
        if width:
            d = int(0.0004 * SR * width) + 1  # tiny Haas offset for width
            st[1] = np.concatenate([np.zeros(d, np.float32), st[1, :-d]])
        p = np.max(np.abs(st)) or 1.0
        return st / np.float32(p) * np.float32(0.89)

    @staticmethod
    def kick(tone: float = 48, *, punch: float = 1.0, decay: float = 0.6, click: float = 0.4, drive: float = 0.3) -> np.ndarray:
        """808/909-style kick: a sine falling from about 4x `tone` Hz, a click and some drive."""
        n = int((decay + 0.05) * SR)
        t = np.arange(n) / SR
        f = tone * (1 + 3 * punch * np.exp(-t / 0.03))
        phase = 2 * np.pi * np.cumsum(f) / SR
        body = np.sin(phase) * synth._env(n, decay)
        rng = np.random.default_rng(3)
        c = _filter(rng.standard_normal(n), "highpass", 2500)[: n] * synth._env(n, 0.006)
        x = body + click * 0.6 * c
        k = 1 + 4 * drive
        return synth._out(np.tanh(x * k))

    @staticmethod
    def snare(tone: float = 185, *, noise: float = 0.75, decay: float = 0.2, seed: int = 0) -> np.ndarray:
        """909-style snare: two tuned sines and bright noise."""
        n = int((decay + 0.05) * SR)
        t = np.arange(n) / SR
        rng = np.random.default_rng(seed)
        body = (np.sin(2 * np.pi * tone * t) + 0.6 * np.sin(2 * np.pi * tone * 1.62 * t)) * synth._env(n, decay * 0.5)
        nz = _filter(rng.standard_normal(n), "bandpass", [1800, 9000], 2) * synth._env(n, decay)
        return synth._out((1 - noise) * body + noise * 1.6 * nz, width=0.3)

    @staticmethod
    def clap(*, decay: float = 0.28, spread: float = 0.011, seed: int = 0) -> np.ndarray:
        """Hand clap: a few noise bursts, then a tail, band-passed."""
        n = int((decay + 4 * spread + 0.05) * SR)
        rng = np.random.default_rng(seed)
        nz = _filter(rng.standard_normal(n), "bandpass", [900, 5000], 2)
        env = np.zeros(n)
        for i in range(4):
            s = int(i * spread * SR)
            env[s:] += synth._env(n - s, 0.012 if i < 3 else decay) * (0.8 if i < 3 else 1.0)
        return synth._out(nz * env, width=0.6)

    @staticmethod
    def hat(*, open: bool = False, decay: float | None = None, tone: float = 1.0, seed: int = 0) -> np.ndarray:
        """Metallic hi-hat (six square oscillators at 808-like ratios plus noise); open=True rings longer."""
        d = decay if decay is not None else (0.42 if open else 0.055)
        n = int((d + 0.03) * SR)
        t = np.arange(n) / SR
        ratios = [205.3, 304.4, 369.6, 522.7, 800.0, 540.0]
        metal = sum(np.sign(np.sin(2 * np.pi * r * tone * 2 * t)) for r in ratios)
        rng = np.random.default_rng(seed)
        x = _filter(metal * 0.4 + rng.standard_normal(n) * 0.6, "highpass", 7000, 4) * synth._env(n, d)
        return synth._out(x, width=0.5)

    @staticmethod
    def riser(seconds: float = 2.0, *, start: float = 300, end: float = 6000, tone: float = 0.4, seed: int = 0) -> np.ndarray:
        """Build-up into a hit: noise through a rising band-pass plus a rising saw, getting louder.
        Place it so it ends on the hit: add(riser, at=hit, sync="end")."""
        n = int(seconds * SR)
        t = np.arange(n) / SR
        rng = np.random.default_rng(seed)
        nz = _sweep_filter(rng.standard_normal(n), "bandpass", start, end, q=1.5)
        f = (start / 2) * (end / start) ** (t / seconds) / 4
        saw = 2 * ((np.cumsum(f) / SR) % 1) - 1
        amp = (t / seconds) ** 2.2
        return synth._out((nz * (1 - tone) + saw * tone * 0.5) * amp, width=0.8)

    @staticmethod
    def downer(seconds: float = 1.5, *, start: float = 5000, end: float = 200, seed: int = 0) -> np.ndarray:
        """The reverse: a falling, fading sweep after a hit."""
        n = int(seconds * SR)
        t = np.arange(n) / SR
        rng = np.random.default_rng(seed)
        nz = _sweep_filter(rng.standard_normal(n), "bandpass", start, end, q=1.5)
        return synth._out(nz * (1 - t / seconds) ** 2, width=0.8)

    @staticmethod
    def whoosh(seconds: float = 0.6, *, low: float = 400, high: float = 4500, seed: int = 0) -> np.ndarray:
        """Air past the camera for a transition: a band-pass sweeping up and back, swelling and fading.
        Put its peak (about half-way) on the cut: add(whoosh, at=cut, sync="peak")."""
        n = int(seconds * SR)
        t = np.arange(n) / SR
        rng = np.random.default_rng(seed)
        half = n // 2
        nz = rng.standard_normal(n)
        up = _sweep_filter(nz[:half], "bandpass", low, high, q=1.2)
        down = _sweep_filter(nz[half:], "bandpass", high, low * 1.5, q=1.2)
        amp = np.sin(np.pi * np.clip(t / seconds, 0, 1)) ** 2 * np.exp(-((t / seconds - 0.45) ** 2) / 0.08)
        return synth._out(np.concatenate([up, down]) * amp, width=1.0)

    @staticmethod
    def boom(tone: float = 42, *, seconds: float = 2.4, noise: float = 0.35, seed: int = 0) -> np.ndarray:
        """Cinematic impact: a sub drop, a noise thump and a dark tail. Put it exactly on the hit."""
        n = int(seconds * SR)
        t = np.arange(n) / SR
        f = tone * (1 + 2.5 * np.exp(-t / 0.06))
        sub = np.sin(2 * np.pi * np.cumsum(f) / SR) * synth._env(n, seconds * 0.8, 0.001)
        rng = np.random.default_rng(seed)
        thump = _filter(rng.standard_normal(n), "lowpass", 900, 2) * synth._env(n, 0.25)
        x = _stereo(np.tanh((sub + noise * 2 * thump) * 1.8))
        tail = _convolve(x, _impulse(seconds * 0.7, 0.01, 2500, seed + 1))
        return synth._out(x + 0.35 * tail)

    @staticmethod
    def sub_drop(seconds: float = 1.4, *, start: float = 110, end: float = 32) -> np.ndarray:
        """A sine falling in pitch: the floor dropping out before a drop or reveal."""
        n = int(seconds * SR)
        t = np.arange(n) / SR
        f = start * (end / start) ** (t / seconds)
        x = np.sin(2 * np.pi * np.cumsum(f) / SR) * (1 - t / seconds) ** 1.5
        return synth._out(np.tanh(x * 1.5))

    @staticmethod
    def click(*, tone: float = 2400, decay: float = 0.03, seed: int = 0) -> np.ndarray:
        """A short UI tick for text pops and counters."""
        n = int((decay + 0.01) * SR)
        t = np.arange(n) / SR
        rng = np.random.default_rng(seed)
        x = np.sin(2 * np.pi * tone * t) * synth._env(n, decay) + 0.3 * rng.standard_normal(n) * synth._env(n, 0.004)
        return synth._out(x)

    @staticmethod
    def tone(n: str | int | float = "A4", seconds: float = 0.5, *, wave: str = "sine", attack: float = 0.005, release: float = 0.08, cutoff: float | None = None) -> np.ndarray:
        """A plain note (sine, triangle, saw or square) with a short envelope, optionally low-passed."""
        count = int(seconds * SR)
        t = np.arange(count) / SR
        ph = (freq(n) * t) % 1
        x = {"sine": np.sin(2 * np.pi * ph), "triangle": 4 * np.abs(ph - 0.5) - 1, "saw": 2 * ph - 1, "square": np.sign(ph - 0.5)}[wave]
        env = np.minimum(1, t / max(attack, 1e-4)) * np.clip((seconds - t) / max(release, 1e-4), 0, 1)
        x = x * env
        if cutoff:
            x = _filter(x, "lowpass", cutoff, 2)
        return synth._out(x)


# --- Surge XT ---------------------------------------------------------------


@lru_cache(maxsize=1)
def _surgepy():
    if not (SURGE / "STAMP").exists():
        raise RuntimeError("Surge XT is not installed on this worker (deploy/build-surgepy.sh); use synth.* or library sounds")
    os.environ.setdefault("SURGE_DATA_HOME", str(SURGE / "data"))
    sys.path.insert(0, str(SURGE))
    import surgepy

    return surgepy


class Surge:
    """A Surge XT instance with a factory patch ("Basses/Attacky", "Pads/...") rendering notes offline.

    Surge.patches("Basses") lists names. `raw` is the surgepy object for parameters and modulation.
    """

    def __init__(self, patch: str | None = None):
        sp = _surgepy()
        self.raw = sp.createSurge(SR)
        self.block = self.raw.getBlockSize()
        if patch:
            self.raw.loadPatch(str(self._patch_path(patch)))
        self.patch = patch

    @staticmethod
    def patches(category: str | None = None) -> list[str]:
        base = SURGE / "data" / "patches_factory"
        names = sorted(f"{p.parent.name}/{p.stem}" for p in base.glob("*/*.fxp"))
        return [n for n in names if not category or n.split("/")[0].lower() == category.lower()]

    @staticmethod
    def _patch_path(patch: str) -> Path:
        p = SURGE / "data" / "patches_factory" / f"{patch}.fxp"
        if not p.exists():
            cat = patch.split("/")[0]
            raise KeyError(f"no Surge patch {patch!r}; some in {cat}: {', '.join(Surge.patches(cat)[:12]) or 'see Surge.patches()'}")
        return p

    def render(self, notes: list, grid: Grid | None = None, *, tail: float = 2.0, channel: int = 0) -> np.ndarray:
        """Play notes and return the audio (from time 0 of the grid's beat 0 minus its offset, i.e. place
        it with add(audio, beat=0)). notes: [(beat, note, length_beats, velocity=100), ...] with notes as
        names ("C2") or MIDI numbers; without a grid, beats are seconds."""
        g = grid or Grid(bpm=60, offset=0)
        events = []
        for item in notes:
            beat, n, length = item[0], item[1], item[2]
            vel = int(item[3]) if len(item) > 3 else 100
            on = (beat * g.beat_seconds)
            events.append((on, 1, note(n), vel))
            events.append((on + length * g.beat_seconds, 0, note(n), 0))
        events.sort(key=lambda e: (e[0], e[1]))
        end = (max(e[0] for e in events) if events else 0) + tail
        blocks = int(np.ceil(end * SR / self.block))
        buf = self.raw.createMultiBlock(blocks)
        pos = 0
        for at, on, n, vel in events:
            b = min(blocks, int(at * SR / self.block))
            if b > pos:
                self.raw.processMultiBlock(buf, pos, b - pos)
                pos = b
            if on:
                self.raw.playNote(channel, n, vel, 0)
            else:
                self.raw.releaseNote(channel, n, 0)
        if blocks > pos:
            self.raw.processMultiBlock(buf, pos, blocks - pos)
        self.raw.allNotesOff()
        return np.asarray(buf, dtype=np.float32)
