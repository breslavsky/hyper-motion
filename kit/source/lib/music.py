"""The film's soundtrack, written from film.json: the film's track (`music.file`: a track of
the music library, the user's own or one a tool made), from the beat its plan starts on and as long
as the film, and a sound on every cue of the plan: a tick as a part lands, a click of the cursor, a whoosh into a scene, a hit on a slam and on
the end card, a riser into it. The sounds are the kit's of the film's look (`lib/sounds.json`:
soft, punch, tech, play, cinema; `music.kit` names another), library sounds mixed into the
track. In step with the picture because every time is the plan's own (`node lib/film.cjs plan`).
After a change to film.json run it again, in the film's folder, and then `fit` as before:

    python lib/music.py            # writes assets/music.m4a (numpy, scipy, soundfile, pyloudnorm; ffmpeg)

The mixer is this folder's soundtrack.py. In a Motion Fab project the same script is the
project's `source/music.py`, run with `harness audio source/music.py` on Motion Fab's sound
library. Anywhere else the sounds that are not ours to hand out are played by the kit's open
sounds (`open` of lib/sounds.json, lib/sounds/catalog.json: CC0, fetched from our CDN once).

The kit synthesizes no music: a film with no `music.file` plays the sounds of its picture alone.
A film with a voice-over (scenes with "voice") has every take laid where its scene begins, the
music lowered under it.
"""

import hashlib
import json
import math
import os
import subprocess
import sys
from pathlib import Path

# Said here, because a Python without them answers only with the name of one missing module.
NEEDS = "lib/music.py needs Python 3.10 or newer with numpy, scipy, soundfile and pyloudnorm (lib/requirements.txt): python3 -m venv .venv && .venv/bin/pip install -r lib/requirements.txt && .venv/bin/python lib/music.py. A film with no sound is built by `node lib/film.cjs fit --silent`."
if sys.version_info < (3, 10):
    sys.exit(f"This is Python {sys.version_info.major}.{sys.version_info.minor} ({sys.executable}). {NEEDS}")
try:
    import numpy as np
    from soundtrack import Track, sound, sounds, synth
except ModuleNotFoundError as exc:
    sys.exit(f"{sys.executable} has no module {exc.name}. {NEEDS}")

# The film's folder: this file is the kit's (lib/music.py) or a copy beside the kit (music.py).
HERE = Path(os.path.abspath(__file__)).parent
HERE = HERE.parent if HERE.name == "lib" else HERE
OUT = HERE / "assets" / "music.m4a"
asked = subprocess.run(["node", str(HERE / "lib" / "film.cjs"), "plan", str(HERE / "film.json")], capture_output=True, text=True)
if asked.returncode:
    sys.exit(asked.stderr.strip() or asked.stdout.strip() or "the film's plan could not be read: run `node lib/film.cjs` to see why")
plan = json.loads(asked.stdout)

seconds = plan["duration"]
bpm = plan["bpm"]
B = plan["beat"]

# The sounds of the picture: the kit of the film's look (lib/sounds.json), for each kind of cue
# the library sounds that play it, taken in turn. A kind a kit leaves out is synthesized, and one
# whose list is empty is silent.
SOUNDS = json.loads((HERE / "lib" / "sounds.json").read_text(encoding="utf-8"))
KITS = SOUNDS["kits"]
# A sound the library at hand does not have (outside Motion Fab) is played by its open one.
HAVE = {s["id"] for s in sounds()}
OPEN = SOUNDS.get("open", {})
SYNTH = {
    "hit": lambda i, strength: (synth.boom(tone=52, seconds=0.7, noise=0.25), -8, "start"),
    "whoosh": lambda i, strength: (synth.whoosh(0.45 if strength < 1.15 else 0.7, seed=i + 1), -12, "peak"),
    "riser": lambda i, strength: (synth.riser(2 * B + 0.6), -14, "end"),
}
turn: dict[str, int] = {}


def faded(audio, seconds: float = 0.12):
    """A sound cut short ends in a fade, not a click."""
    n = min(audio.shape[-1], int(seconds * 48000))
    out = audio.copy()
    out[..., -n:] *= np.linspace(1, 0, n, dtype=np.float32)
    out.cue = audio.cue
    return out


def played(kind: str, i: int, strength: float, kit: str | None = None):
    """The sound of a cue: (audio, level in dB at strength 1, the point of it that lands on the cue)."""
    kit = kit or plan["kit"]
    takes = KITS[kit].get(kind)
    if takes is None:
        return SYNTH[kind](i, strength) if kind in SYNTH else None
    if not takes:
        return None
    # A strong whoosh is the kit's longest one; the others take turns, so no sound repeats in a row.
    key = f"{kit}:{kind}"
    take = takes[-1] if kind == "whoosh" and strength >= 1.15 else takes[turn.get(key, 0) % len(takes)]
    turn[key] = turn.get(key, 0) + 1
    if take["id"] not in HAVE:
        if OPEN.get(take["id"]) is None:
            return SYNTH[kind](i, strength) if kind in SYNTH else None
        take = {**take, "id": OPEN[take["id"]]}
    audio = sound(take["id"], lufs=take["lufs"], semitones=take.get("semitones", 0), trim=take.get("trim"))
    cut = take.get("trim") and audio.shape[-1] >= int(take["trim"] * 48000)
    return (faded(audio) if cut else audio), 0, "cue"


track = Track(seconds=seconds, bpm=bpm)
music = bool(plan.get("file"))
if plan.get("file"):
    # The film's own track (`music.file`): the stretch of it the film plays over, from the moment the
    # plan starts on, at the film's volume. Any sound or video file: ffmpeg reads it.
    heard = subprocess.run(
        ["ffmpeg", "-v", "error", "-ss", str(plan["from"]), "-t", str(seconds), "-i", plan["file"], "-vn", "-ac", "2", "-ar", "48000", "-f", "f32le", "-"],
        capture_output=True, check=True,
    ).stdout
    bed = np.frombuffer(heard, np.float32).reshape(-1, 2).T
    track.add(bed, at=0, bus="music", gain_db=20 * math.log10(max(0.05, plan["volume"])))

# Fewer sounds, each heard. A cut used to play three at once (the whoosh into the scene, a tick
# as its first part lands, the hit of its word), and a list or a typed line a sound on every
# part: "a bit too many" to the ear. Where sounds fall closer than GAP only the one that matters
# most is played; keys of a typed line may follow one another faster, and give way to anything.
RANK = {"hit": 5, "shot": 5, "chime": 4, "whoosh": 3, "ping": 3, "glitch": 3, "sparkle": 2, "select": 2, "click": 2, "pop": 2, "tick": 1, "type": 0}
GAP = 0.22
KEYS = 0.11


def thinned(cues: list[dict]) -> list[dict]:
    kept: list[dict] = []
    order = sorted(cues, key=lambda c: (-RANK.get(c["kind"], 1), -c.get("strength", 1), c["t"]))
    for cue in order:
        if cue["kind"] == "riser":  # long, and before what it leads to: it is never in the way
            kept.append(cue)
            continue
        near = KEYS if cue["kind"] == "type" else GAP
        if all(other["kind"] == "riser" or abs(other["t"] - cue["t"]) >= (KEYS if other["kind"] == "type" and cue["kind"] == "type" else near) for other in kept):
            kept.append(cue)
    return sorted(kept, key=lambda c: c["t"])


# A cue whose kit has silenced its kind is gone before the thinning, so it takes no other sound with it.
for i, cue in enumerate(thinned([c for c in plan["cues"] if KITS[c.get("kit") or plan["kit"]].get(c["kind"]) != []])):
    kind, at, strength = cue["kind"], cue["t"], cue.get("strength", 1)
    if kind == "tick" and strength < 1 and music:
        continue  # the quiet ticks are the beat's own under a track
    take = played(kind, i, strength, cue.get("kit"))
    if take is None:
        continue
    audio, base, sync = take
    # A riser ends as the end card lands, two beats after its cue.
    track.add(audio, at=at + 2 * B if kind == "riser" else at, sync=sync, bus="fx", gain_db=base + 20 * math.log10(max(0.2, min(1.5, strength))) + 20 * math.log10(cue.get("gain", 1)))
# The end card lands on the kit's own note.
ends = [scene for scene in plan["scenes"] if scene["type"] == "endcard"]
end = ends[-1] if ends else None
end_sound = end.get("sound", {}) if end else {}
logo_kind = end_sound.get("mapping", {}).get("logo", "logo")
logo = played(logo_kind, 0, 1, end_sound.get("kit")) if end and logo_kind and not end_sound.get("mute") and end_sound.get("gain", 1) > 0 else None
if logo:
    track.add(logo[0], at=end["start"], sync=logo[2], bus="fx", gain_db=logo[1] + 20 * math.log10(end_sound.get("gain", 1)))

# How much lower the music sits all through a film with a voice-over, in dB.
VOICE_BED_DB = -8
# The voice-over: every take where its scene begins (`voice` of the plan: the kit has made each run of scenes as
# long as its line), on a bus of its own. The music gives way under it and the sounds of the picture a little,
# so no word is covered. A take is any sound file: ffmpeg reads it.
for line in plan.get("voice", []):
    said = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", line["file"], "-vn", "-ac", "2", "-ar", "48000", "-f", "f32le", "-"],
        capture_output=True, check=True,
    ).stdout
    track.add(np.frombuffer(said, np.float32).reshape(-1, 2).T.copy(), at=line["at"], bus="voice")
if plan.get("voice"):
    # Under a narration the music is a bed: lower all through (between the lines too, or it comes within a few LU
    # of the voice and the lines are hard to follow), and lower again while a line is said.
    if "music" in track.buses:
        track.bus("music").gain(VOICE_BED_DB)
    track.duck("music", by="voice", depth_db=-6, release=0.4)
    track.duck("fx", by="voice", depth_db=-4, release=0.25)

OUT.parent.mkdir(parents=True, exist_ok=True)
# The sounds of the picture alone keep their own level: brought up to -14 LUFS they would be loud clicks.
# A voice-over is brought to it, as every voice of the platform is.
track.mix(str(OUT), lufs=-14 if music or plan.get("voice") else None, fade_out=0.25)
# Which film this soundtrack was made for, and the file as it was made: the template's checks hold the film to
# the one and the track to the other (a voice mixed into it by hand is not this script's soundtrack).
made = {"film": plan["mark"], "sha256": hashlib.sha256(OUT.read_bytes()).hexdigest()}
OUT.with_suffix(".json").write_text(json.dumps(made) + "\n", encoding="utf-8")
