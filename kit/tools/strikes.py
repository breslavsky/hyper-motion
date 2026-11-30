#!/usr/bin/env python3
"""Whether a scene strikes where it says it does: its frames are rendered and looked at.

    python3 kit/tools/strikes.py [--scenes trash-drop,synth3d] [--write]

A definition that says where its scene strikes (source/lib/compiler/strike.cjs) is held to its
picture. Every one is rendered with the strike asked for on two beats, and a move of the picture
must start or land, or the picture cut, within two frames of it (the same detection music-sync's
`check` holds a film by). A scene that strikes as it ends has to have come to rest: its picture no
longer changes when the scene after it begins. --write keeps what was measured in strikes.json,
which a quick test holds to the definitions. Needs Chrome, ffmpeg, numpy and scipy, as a render does.
"""

from __future__ import annotations

import argparse
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
LIB = HERE.parent / "source/lib"
sys.path.insert(0, str(HERE.parents[1] / "skills/music-sync/scripts"))

import numpy as np  # noqa: E402
from music_sync import check  # noqa: E402
from music_sync.rhythm import frame_changes, visual_events  # noqa: E402

FPS, BPM, REACH, REST = 30, 120, 2, 0.5  # frames a strike may be off; how much a frame at rest may change, of 255
RECORD = HERE / "strikes.json"
# A scene of each definition that strikes and the beats it is asked to strike on (the whole scene's length for one that strikes as it ends).
SCENES = {
    "phone3d": [({"type": "phone3d", "menu": True}, (7, 8)), ({"type": "phone3d", "exit": "hold"}, (4, 5))],
    "ipad3d": [({"type": "ipad3d", "exit": "into"}, (8, 10))],
    "laptop3d": [({"type": "laptop3d", "exit": "into"}, (7, 8))],
    "dock-launch": [({"type": "dock-launch"}, (4, 6))],
    "trash-drop": [({"type": "trash-drop", "text": "The manual"}, (2, 3.5))],
    "kinetic-burst-words": [({"type": "kinetic-burst-words", "text": "One more"}, (2, 3))],
    "kinetic-matter-words": [({"type": "kinetic-matter-words", "text": "Hello.", "matters": ["water", "stone"]}, (1.5, 2))],
    "synth3d": [({"type": "synth3d", "words": ["a", "b", "c"]}, (1.5, 2))],
    "kinetic-swap-words": [({"type": "kinetic-swap-words", "text": "Edit a video.", "move": "Edit a", "draw": "assets/draw.mjs", "to": {"x": 0, "y": 0, "w": 1, "h": 1}}, (5, 6))],
}
DRAW = "export function draw(ctx, {t, w, h}) { ctx.fillStyle = '#eee'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = '#36c'; ctx.fillRect(w * .2, h * .2, w * .6, h * .6); }\n"
PAGE = """const {buildScene} = require('./lib/scene.cjs');
const fs = require('fs'), list = JSON.parse(fs.readFileSync('list.json', 'utf8')), head = new Set();
let body = '', end = 0;
const out = list.map((scene, i) => {
  const start = end, b = buildScene({id: 's' + i, aspect: '16:9', style: 'noir', brand: {name: 'Nook'}, music: {track: 'none', bpm: %d}, start, track: i + 1, scene});
  if (b.errors) throw new Error(scene.type + ': ' + b.errors.join('; '));
  b.head.forEach(line => head.add(line));
  body += `<div style="position:absolute;inset:0;z-index:${i + 1}">${b.mount.replace(/data-duration="[\\\\d.]+"/, `data-duration="${scene.beats * 60 / %d}"`)}</div>`;
  end += scene.beats * 60 / %d;
  return {start, end, strike: b.strike};
});
fs.writeFileSync('index.html', `<!doctype html><html><head><meta charset="utf-8">${[...head].join('')}<style>*{margin:0}#root{position:relative;width:1920px;height:1080px;overflow:hidden;background:#000}</style><script type="importmap">{"imports":{"three":"./lib/vendor/three/three.module.min.js"}}</script><script src="lib/vendor/gsap/gsap.min.js"></script></head><body><div id="root" data-composition-id="main" data-width="1920" data-height="1080" data-duration="${end}" data-fps="%d">${body}</div><script>window.__timelines={};const tl=gsap.timeline({paused:true});tl.set({},{},${end});window.__timelines.main=tl;</script></body></html>`);
console.log(JSON.stringify(out));
""" % (BPM, BPM, BPM, FPS)


def measured(names: list[str]) -> dict[str, list[dict]]:
    scenes = [(name, {**scene, "strike": strike, "beats": 0}) for name in names for scene, strikes in SCENES[name] for strike in strikes]
    definitions = json.loads(subprocess.run(["node", "-e", f"const d=require('{LIB}/compiler/strike.cjs');console.log(JSON.stringify({json.dumps([s for _, s in scenes])}.map(s=>d.ruleOf(s)?.edge??'')))"], check=True, capture_output=True, text=True).stdout)
    longest = {name: usual[1] for name, usual in json.loads((LIB / "beats.json").read_text()).items()}
    for (name, scene), edge in zip(scenes, definitions):
        scene["beats"] = scene["strike"] if edge == "end" else longest.get(name, 6)
    with tempfile.TemporaryDirectory() as folder:
        work = Path(folder)
        shutil.copytree(LIB, work / "lib")
        (work / "assets").mkdir()
        (work / "assets/draw.mjs").write_text(DRAW)
        (work / "list.json").write_text(json.dumps([scene for _, scene in scenes]))
        (work / "page.cjs").write_text(PAGE)
        told = subprocess.run(["node", "page.cjs"], cwd=work, capture_output=True, text=True)
        if told.returncode:
            sys.exit(told.stderr)
        laid = json.loads(told.stdout)
        shutil.copy(HERE.parent / "source/hyperframes.json", work) if (HERE.parent / "source/hyperframes.json").is_file() else None
        render = subprocess.run([str(HERE.parent / "node_modules/.bin/hyperframes"), "render", ".", "-o", "out.mp4", "--workers", "1"], cwd=work, capture_output=True, text=True, stdin=subprocess.DEVNULL)
        if not (work / "out.mp4").is_file():
            sys.exit(render.stdout[-1500:] + render.stderr[-1500:])
        _, frames, fps, _ = check.decoded(work / "out.mp4")
    moments = check.moments(visual_events(frame_changes(frames), fps))
    moved = np.abs(np.diff(frames.astype(int), axis=0)).mean(axis=(1, 2))
    found: dict[str, list[dict]] = {}
    for (name, scene), place in zip(scenes, laid):
        row = {"beats": scene["beats"], "strike": scene["strike"], **{key: scene[key] for key in ("exit", "menu") if key in scene}}
        if place["strike"].get("edge") == "end":
            row["rest"] = round(float(moved[round(place["end"] * fps) - 3 : round(place["end"] * fps) - 1].max()), 2)
            row["good"] = row["rest"] <= REST
        else:
            inside = moments[(moments > place["start"] + 1.5 / fps) & (moments < place["end"] - 1.5 / fps)]
            row["off"] = round(float(np.abs(inside - place["strike"]["at"]).min() * fps), 1) if len(inside) else None
            # A strike that falls between two frames is half a frame off whatever the picture does.
            at = place["strike"]["at"] * fps
            row["good"] = row["off"] is not None and row["off"] <= REACH + abs(at - round(at)) + 0.05
        found.setdefault(name, []).append(row)
    return found


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--scenes")
    ap.add_argument("--write", action="store_true")
    args = ap.parse_args()
    names = args.scenes.split(",") if args.scenes else list(SCENES)
    found = measured(names)
    for name, rows in found.items():
        for row in rows:
            print(f"{name} {json.dumps(row)}")
    if args.write:
        kept = json.loads(RECORD.read_text())["scenes"] if RECORD.is_file() and args.scenes else {}
        RECORD.write_text(json.dumps({"_": "Where scenes strike, measured on their frames (tools/strikes.py): frames off the moment they say, or what the picture still changes as it ends.", "scenes": {**kept, **found}}, indent=1) + "\n")
    sys.exit(0 if all(row["good"] for rows in found.values() for row in rows) else 1)


if __name__ == "__main__":
    main()
