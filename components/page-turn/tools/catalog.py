#!/usr/bin/env python3
"""Page Turn in the shared HyperFrames catalogue.

Agents find and install the kit through references/hyperframes/registry_search.py,
which copies a bundled item only when every file matches the SHA-256 written in
local-catalog.json. This tool writes the entry:

    python components/page-turn/tools/catalog.py           # write the entry
    python components/page-turn/tools/catalog.py --check   # exit 1 when it is behind

Run it after a change to one of FILES. A kit whose sums are behind is left out
of the catalogue, and tests/test_page_turn.py fails.
"""

from __future__ import annotations

import hashlib
import json
import sys
from pathlib import Path

HARNESS = Path(__file__).resolve().parents[3]
CATALOG = HARNESS / "catalog.json"
ROOT = "components/page-turn"
NAME = "page-turn"
# What a project gets: the component, its builder, the guide and where it is from.
FILES = ["turn.mjs", "build.mjs", "USAGE.md", "SOURCE.json"]

ENTRY = {
    "name": NAME,
    "kind": "kit",
    "root": ROOT,
    "title": "Page Turn",
    "description": (
        "A page that turns as a sheet of soft paper does: the free edge and a corner lead, the paper by the spine "
        "follows, the sheet bends without stretching, shows its back and throws a soft shadow on the page under "
        "it. For going from page to page in an album, a book, a diary, a magazine or a menu, in any format. A "
        "command builds a scene of picture pages from a short recipe; a film with pages of its own draws the "
        "sheet over them and hands over to it unseen."
    ),
    "tags": [
        "page turn", "page flip", "turning pages", "flipbook", "page curl", "album pages", "book pages",
        "перелистывание", "листать страницы", "страницы книги", "страницы альбома",
    ],
    "intentPhrases": [
        "page turn", "page turns", "page flip", "page curl", "turn the page", "turning pages", "flip the pages",
        "flip book", "flipbook", "leaf through", "pages turn",
        "перелистывание страниц", "перелистывание", "листать страницы", "листаются страницы", "перевернуть страницу",
        "как в книге",
    ],
    "intentGroups": [
        ["page", "pages", "sheet", "leaf", "leaves", "book", "album", "diary", "magazine",
         "страница", "страницы", "страниц", "страницу", "лист", "листы", "книга", "книге", "книги", "альбом",
         "альбома", "альбоме", "журнал", "дневник"],
        ["turn", "turns", "turning", "flip", "flips", "flipping", "curl", "curls",
         "перелистывание", "перелистывать", "перелистываются", "листать", "листается", "листаются", "переворот",
         "перевернуть", "переворачивается"],
    ],
    "command": "build.mjs",
    "guide": "USAGE.md",
    "note": (
        "A kit, not one composition. Pages that are pictures: write a recipe (USAGE.md says what it holds: the "
        "pages, how long each rests, the turn's seconds and softness) and run the returned command with it in "
        "the project's source folder; it writes the scene's composition and prints the host element, when each "
        "page turns and the moments for sound. Pages of the film's own (a photo with a caption, a clip): import "
        "turn.mjs in the page and mount the sheet over them on the page's own GSAP timeline, as USAGE.md shows. "
        "All files are local; no npm install is needed."
    ),
}


def kit_files() -> dict[str, str]:
    root = HARNESS / ROOT
    return {name: hashlib.sha256((root / name).read_bytes()).hexdigest() for name in FILES}


def written(raw: str) -> str:
    doc = json.loads(raw)
    # The file is shared with other components: its formatting is kept as it is,
    # so the only lines that change are this kit's.
    if json.dumps(doc, indent=2, ensure_ascii=False) + "\n" != raw:
        raise SystemExit(f"{CATALOG}: not in the expected formatting (indent 2, UTF-8); the kit's entry was not written")
    entry = {**ENTRY, "files": kit_files()}
    items = list(doc["items"])
    names = [row.get("name") for row in items]
    if NAME in names:
        items[names.index(NAME)] = entry
    else:
        # Pure Kinetic's kit writes itself last (kit-catalog.py); this one stays before it.
        place = names.index("kinetic-scenes") if "kinetic-scenes" in names else len(items)
        items.insert(place, entry)
    return json.dumps({**doc, "items": items}, indent=2, ensure_ascii=False) + "\n"


def main() -> int:
    raw = CATALOG.read_text(encoding="utf-8")
    new = written(raw)
    if "--check" in sys.argv[1:]:
        if new != raw:
            print(f"The kit's entry in {CATALOG.relative_to(HARNESS)} is behind {ROOT}: run {Path(__file__).relative_to(HARNESS)}", file=sys.stderr)
            return 1
        return 0
    if new != raw:
        CATALOG.write_text(new, encoding="utf-8")
        print(f"Wrote {NAME} ({len(FILES)} files) to {CATALOG.relative_to(HARNESS)}")
    else:
        print(f"{NAME} is current")
    return 0


if __name__ == "__main__":
    sys.exit(main())
