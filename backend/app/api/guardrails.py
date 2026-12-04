"""Spending-cap guardrails: optional shared password and per-IP rate limiting for LLM endpoints."""

from __future__ import annotations

import os
import time
from collections import defaultdict, deque

from fastapi import Header, HTTPException, Request

_REQUEST_LOG: dict[str, deque[float]] = defaultdict(deque)


def reset_rate_limiter() -> None:
    _REQUEST_LOG.clear()


def _client_ip(request: Request) -> str:
    """Resolve visitor IP behind reverse proxies / Cloudflare Tunnel."""
    cf_ip = request.headers.get("cf-connecting-ip", "").strip()
    if cf_ip:
        return cf_ip
    xff = request.headers.get("x-forwarded-for", "").strip()
    if xff:
        return xff.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def require_llm_access(
    request: Request,
    x_app_password: str | None = Header(default=None),
) -> None:
    """Enforce optional APP_PASSWORD and per-IP RATE_LIMIT_PER_MIN on LLM-backed routes."""
    expected_pw = os.getenv("APP_PASSWORD", "").strip()
    if expected_pw and x_app_password != expected_pw:
        raise HTTPException(status_code=401, detail="Invalid or missing X-App-Password")

    limit = int(os.getenv("RATE_LIMIT_PER_MIN", "30"))
    if limit <= 0:
        return

    client_ip = _client_ip(request)
    now = time.monotonic()
    window = _REQUEST_LOG[client_ip]
    while window and now - window[0] > 60.0:
        window.popleft()
    if len(window) >= limit:
        raise HTTPException(
            status_code=429,
            detail=f"Rate limit exceeded ({limit} LLM requests/min). Please retry shortly.",
        )
    window.append(now)
