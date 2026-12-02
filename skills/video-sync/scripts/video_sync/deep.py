"""The deeper reading, with a model: what happens in every place of a video, asked of a vision model on fal.ai.

Optional, and the only part of this skill that leaves the machine or costs anything: the strips of frames of
every place (describe.py) are sent to fal.ai's router of vision models with the user's own key, ``FAL_KEY``,
and fal charges that account by the tokens used; the answer says what it cost. Without the key nothing here
runs and the rest of the skill is whole.
"""

from __future__ import annotations

import asyncio
import base64
import json
import os
import time
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any

from . import describe

ENDPOINT = "openrouter/router/vision"
# The model that watches, any the router takes (``FAL_VISION_MODEL``).
MODEL = "google/gemini-2.5-flash"
QUEUE = "https://queue.fal.run"
ATTEMPTS, WAIT_S = 2, 300


def key() -> str | None:
    return os.environ.get("FAL_KEY") or None


def model_asked(model: str | None = None) -> str:
    return model or os.environ.get("FAL_VISION_MODEL") or MODEL


def _call(method: str, url: str, body: dict[str, Any] | None = None) -> dict[str, Any]:
    request = urllib.request.Request(url, method=method, data=None if body is None else json.dumps(body).encode(),
                                     headers={"Authorization": f"Key {key()}", "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(request, timeout=120) as response:
            return json.loads(response.read() or b"{}")
    except urllib.error.HTTPError as exc:
        raise describe.DescribeError(f"fal.ai answered HTTP {exc.code}: {exc.read().decode(errors='replace')[:300]}") from exc
    except (urllib.error.URLError, TimeoutError, ValueError) as exc:
        raise describe.DescribeError(f"fal.ai is not reachable: {exc}") from exc


def ask(parts: list[dict[str, Any]], model: str | None = None) -> tuple[str, float | None]:
    """A question of describe.question asked on fal.ai: the model's text and what the request cost, in dollars."""
    if not key():
        raise describe.DescribeError("FAL_KEY is not set: the description needs a fal.ai key (https://fal.ai/dashboard/keys)")
    texts, images = [], []
    for part in parts:
        if "image" in part:
            images.append("data:image/jpeg;base64," + base64.b64encode(Path(part["image"]).read_bytes()).decode())
            texts.append(f"(image {len(images)} of the request)")
        else:
            texts.append(part["text"])
    sent = _call("POST", f"{QUEUE}/{ENDPOINT}", {"model": model_asked(model), "prompt": "\n\n".join(texts),
                                                 "system_prompt": "Answer with one JSON object and nothing else: no markdown, no code fence.",
                                                 "image_urls": images, "temperature": 0.2})
    status_url, result_url = sent.get("status_url"), sent.get("response_url")
    if not (status_url and result_url):
        raise describe.DescribeError("fal.ai did not take the request")
    until = time.time() + WAIT_S
    while _call("GET", status_url).get("status") != "COMPLETED":
        if time.time() > until:
            raise describe.DescribeError("the model did not answer in time")
        time.sleep(2)
    result = _call("GET", result_url)
    cost = (result.get("usage") or {}).get("cost")
    return str(result.get("output") or ""), None if cost is None else float(cost)


def _json(text: str) -> str:
    """The object in an answer that was wrapped in a code fence or a sentence after all."""
    first, last = text.find("{"), text.rfind("}")
    return text[first:last + 1] if 0 <= first < last else text


async def describe_video(video: Path, cut: dict[str, Any], work: Path, model: str | None = None) -> dict[str, Any]:
    """What happens in every place of ``video`` laid as ``cut``: the model's description with the measures it was given."""
    places, strips = await describe.measure(video, cut, work)
    if not places:
        raise describe.DescribeError("the cut has no place long enough to describe")
    measured, parts = describe.question(cut, places, strips)
    failure: Exception = describe.DescribeError("no answer")
    spent = 0.0
    for _ in range(ATTEMPTS):
        text, cost = await asyncio.to_thread(ask, parts, model)
        spent += cost or 0.0
        try:
            return {**describe.answered(_json(text)), "measured": measured, "model": model_asked(model), "costUsd": round(spent, 5)}
        except describe.DescribeError as exc:
            failure = exc
    raise failure
