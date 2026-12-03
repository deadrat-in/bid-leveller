"""LiteLLM Router + Instructor wrapper with retry-on-timeout, fallbacks, and disk cache."""

from __future__ import annotations

import hashlib
import json
import os
from pathlib import Path
from typing import TypeVar

import instructor
import litellm
from litellm import Router
from pydantic import BaseModel

litellm.suppress_debug_info = True
litellm.turn_off_message_logging = True
litellm.drop_params = True

T = TypeVar("T", bound=BaseModel)

FREE_TEXT_POOL = [
    "openrouter/openrouter/free",
    "openrouter/nvidia/nemotron-3.5-lightning:free",
    "openrouter/google/gemma-4-26b-a4b-it:free",
    "openrouter/google/gemma-4-31b-it:free",
    "openrouter/baidu/ernie-5.5-flash-preview:free",
    "openrouter/nvidia/nemotron-3-ultra-550b-a55b:free",
]

FREE_VISION_POOL = [
    "openrouter/nvidia/nemotron-3.5-super-vl:free",
    "openrouter/google/gemma-4-26b-a4b-it:free",
    "openrouter/google/gemma-4-31b-it:free",
]


def _cache_dir() -> Path:
    path = Path(os.getenv("LLM_CACHE_DIR", "/app/.cache/llm"))
    path.mkdir(parents=True, exist_ok=True)
    return path


def _cache_key(model: str, messages: list[dict], schema_name: str) -> str:
    payload = json.dumps(
        {"model": model, "messages": messages, "schema": schema_name},
        sort_keys=True,
    )
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


def _build_router(primary_model: str, is_vision: bool) -> tuple[Router, str]:
    api_base = os.getenv("LITELLM_API_BASE", "").strip()
    api_key = os.getenv("LITELLM_API_KEY", "").strip()
    base_url = None
    if api_base:
        cleaned = api_base.rstrip("/")
        base_url = cleaned if cleaned.endswith("/v1") else f"{cleaned}/v1"

    is_free = primary_model.endswith(":free") or primary_model == "openrouter/openrouter/free"
    if is_free:
        pool = FREE_VISION_POOL if is_vision else FREE_TEXT_POOL
        ordered = [primary_model] + [m for m in pool if m != primary_model]
    else:
        ordered = [primary_model]

    group_name = "vision-group" if is_vision else "text-group"
    model_list = []
    for m in ordered:
        params: dict = {
            "model": m,
            "timeout": 60,
            "max_tokens": 16384,
            "temperature": 0.0,
        }
        if base_url:
            params["api_base"] = base_url
        if api_key:
            params["api_key"] = api_key
        if m.startswith("openrouter/"):
            params["extra_body"] = {"reasoning": {"enabled": False}}
        model_list.append({"model_name": group_name, "litellm_params": params})

    router = Router(
        model_list=model_list,
        routing_strategy="simple-shuffle",
        num_retries=4,
        retry_after=2,
        timeout=60,
        allowed_fails=2,
        cooldown_time=15,
    )
    return router, group_name


def extract_structured(
    *,
    system_prompt: str,
    user_prompt: str,
    response_model: type[T],
    model_env: str = "EXTRACTION_MODEL",
    default_model: str = "openrouter/openrouter/free",
    image_b64: str | None = None,
    image_mime: str = "image/jpeg",
    use_cache: bool = True,
) -> T:
    """Call LiteLLM Router with Instructor MD_JSON, automatic retries/fallbacks, and disk cache."""
    primary = os.getenv(model_env, default_model)
    user_content: str | list[dict]
    if image_b64:
        user_content = [
            {"type": "text", "text": user_prompt},
            {"type": "image_url", "image_url": {"url": f"data:{image_mime};base64,{image_b64}"}},
        ]
    else:
        user_content = user_prompt

    messages = [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": user_content},
    ]

    key = _cache_key(primary, messages, response_model.__name__)
    cache_file = _cache_dir() / f"{key}.json"
    if use_cache and cache_file.exists():
        return response_model.model_validate_json(cache_file.read_text())

    print(f"  [LLM] Router({primary}) -> {response_model.__name__}...", flush=True)
    router, group_name = _build_router(primary, is_vision=bool(image_b64))
    client = instructor.from_litellm(router.completion, mode=instructor.Mode.MD_JSON)
    result = client.chat.completions.create(
        model=group_name,
        messages=messages,
        response_model=response_model,
        max_retries=2,
    )
    if use_cache:
        cache_file.write_text(result.model_dump_json(indent=2))
    return result
