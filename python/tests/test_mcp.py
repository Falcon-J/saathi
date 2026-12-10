"""Mirrors the contract tests in tests/e2e/mcp.spec.ts, with the database replaced by a fake."""
import sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent.parent))
import pytest
from fastapi.testclient import TestClient
from app import app

KEY = "sk_live_" + "a" * 32
AUTH = {"authorization": f"Bearer {KEY}"}
calls = []

async def fake_rpc(fn, args):
    calls.append((fn, args))
    if args["p_key"] != KEY:
        return {"ok": False, "code": "unauthorized", "message": "wrong", "hint": "new key"}
    if fn == "agent_hello":
        return {"ok": True}
    if fn == "agent_next_task":
        return {"ok": True, "task": {"ref": "SAA-1"}, "fence": "1"}
    if fn == "agent_heartbeat" and args["p_fence"] != 1:
        return {"ok": False, "code": "fenced", "message": "no longer yours", "hint": "Stop work on it."}
    return {"ok": True, "stop": False}

@pytest.fixture
def client():
    calls.clear()
    app.state.rpc = fake_rpc
    return TestClient(app)

def post(client, body, headers=AUTH):
    return client.post("/mcp", json=body, headers=headers)

LIST = {"jsonrpc": "2.0", "id": 1, "method": "tools/list"}

def call(name, **args):
    return {"jsonrpc": "2.0", "id": 2, "method": "tools/call", "params": {"name": name, "arguments": args}}

@pytest.mark.parametrize("auth", [None, "Bearer nope", "Bearer sk_live_" + "x" * 5])
def test_missing_or_malformed_key_is_401_with_hint_and_challenge(client, auth):
    r = post(client, LIST, {"authorization": auth} if auth else {})
    assert r.status_code == 401
    assert r.headers["www-authenticate"] == 'Bearer realm="saathi"'
    assert r.json()["code"] == "unauthorized" and r.json()["hint"]

def test_unknown_key_is_401_from_the_database(client):
    r = post(client, LIST, {"authorization": "Bearer sk_live_" + "x" * 32})
    assert r.status_code == 401 and r.json()["code"] == "unauthorized"

def test_foreign_origin_is_403_and_same_or_no_origin_passes(client):
    assert post(client, LIST, {**AUTH, "origin": "https://evil.example"}).status_code == 403
    assert post(client, LIST, {**AUTH, "origin": "http://testserver"}).status_code == 200
    assert post(client, LIST).status_code == 200

def test_listed_origin_is_allowed(client, monkeypatch):
    monkeypatch.setenv("MCP_ALLOWED_ORIGINS", "https://app.example")
    assert post(client, LIST, {**AUTH, "origin": "https://app.example"}).status_code == 200

def test_body_over_1mb_is_413_even_when_chunked(client):
    r = client.post("/mcp", content=iter([b" " * 600_000, b" " * 600_000]), headers=AUTH)
    assert r.status_code == 413 and r.json()["code"] == "too_large"

def test_bad_json_is_a_parse_error(client):
    r = client.post("/mcp", content=b"{nope", headers=AUTH)
    assert r.status_code == 400 and r.json()["error"]["code"] == -32700

def test_get_is_405(client):
    assert client.get("/mcp").status_code == 405

def test_tools_list_names_the_five_core_tools(client):
    names = [t["name"] for t in post(client, LIST).json()["result"]["tools"]]
    assert names == ["next_task", "heartbeat", "ask", "submit", "release"]

def test_next_task_forwards_to_the_sql_function_and_returns_structured_content(client):
    r = post(client, call("next_task")).json()["result"]
    assert r["structuredContent"]["task"]["ref"] == "SAA-1" and "isError" not in r
    assert calls == [("agent_next_task", {"p_key": KEY, "p_task": None, "p_lease": None, "p_request_id": None})]  # no extra hello call

def test_a_stale_fence_comes_back_as_an_error_result_with_a_hint(client):
    r = post(client, call("heartbeat", task="SAA-1", fence="0")).json()["result"]
    assert r["isError"] is True and r["structuredContent"]["code"] == "fenced"

def test_missing_argument_is_a_json_rpc_error(client):
    assert post(client, call("ask", task="SAA-1", fence="1")).json()["error"]["code"] == -32602

def test_initialize_then_notification(client):
    init = post(client, {"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {"protocolVersion": "2025-06-18"}}).json()
    assert init["result"]["serverInfo"]["name"] == "saathi"
    assert post(client, {"jsonrpc": "2.0", "method": "notifications/initialized"}).status_code == 202

def test_rate_limit_is_429_with_retry_after(client):
    async def limited(fn, args):
        return {"ok": False, "code": "rate_limited", "message": "slow down", "retry_after": 7}
    app.state.rpc = limited
    r = post(client, LIST)
    assert r.status_code == 429 and r.headers["retry-after"] == "7"
