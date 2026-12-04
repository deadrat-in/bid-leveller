from fastapi.testclient import TestClient

from app.api.guardrails import reset_rate_limiter
from app.main import app

client = TestClient(app)


def test_app_password_gate(monkeypatch) -> None:
    reset_rate_limiter()
    monkeypatch.setenv("APP_PASSWORD", "secret123")

    res = client.post("/api/rfx/draft", json={"prompt": "test"})
    assert res.status_code == 401

    res_bad = client.post(
        "/api/rfx/draft",
        json={"prompt": "test"},
        headers={"X-App-Password": "wrong"},
    )
    assert res_bad.status_code == 401

    # Valid password passes the guardrail (hits validation 400 on empty prompt)
    res_ok = client.post(
        "/api/rfx/draft",
        json={"prompt": ""},
        headers={"X-App-Password": "secret123"},
    )
    assert res_ok.status_code == 400


def test_rate_limit_enforced(monkeypatch) -> None:
    reset_rate_limiter()
    monkeypatch.delenv("APP_PASSWORD", raising=False)
    monkeypatch.setenv("RATE_LIMIT_PER_MIN", "2")

    for _ in range(2):
        r = client.post("/api/rfx/draft", json={"prompt": ""})
        assert r.status_code == 400

    blocked = client.post("/api/rfx/draft", json={"prompt": ""})
    assert blocked.status_code == 429


def test_rate_limit_uses_cf_connecting_ip(monkeypatch) -> None:
    reset_rate_limiter()
    monkeypatch.delenv("APP_PASSWORD", raising=False)
    monkeypatch.setenv("RATE_LIMIT_PER_MIN", "1")

    r1 = client.post("/api/rfx/draft", json={"prompt": ""}, headers={"CF-Connecting-IP": "1.1.1.1"})
    assert r1.status_code == 400

    # Same visitor IP is blocked, different visitor IP is allowed
    r1_blocked = client.post(
        "/api/rfx/draft", json={"prompt": ""}, headers={"CF-Connecting-IP": "1.1.1.1"}
    )
    assert r1_blocked.status_code == 429

    r2 = client.post("/api/rfx/draft", json={"prompt": ""}, headers={"CF-Connecting-IP": "2.2.2.2"})
    assert r2.status_code == 400
