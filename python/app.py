"""Saathi /mcp in FastAPI: the same contract as app/mcp/route.ts, for the five tools of the core loop.

Every tool is one Postgres function reached through Supabase's REST `rpc` endpoint. The SQL checks the key,
the fence and the input; this service only does HTTP: Origin, bearer key, body size, JSON-RPC.
"""
import json
import os
import re

import httpx
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse, Response

MAX_BODY = 1_000_000
BEARER = re.compile(r"^bearer (sk_live_[A-Za-z0-9]{32})$", re.I)
INSTRUCTIONS = ("You work on tasks in a Saathi workspace. Call next_task to claim ready work, heartbeat about every minute, "
                "ask if unsure, submit with real checks, release if you cannot finish. A fenced error means stop.")

def _fence(f) -> int:
    return int(f) if re.fullmatch(r"\d{1,15}", str(f)) else -1

# name -> (sql function, schema properties, required, argument mapper)
TOOLS = {
    "next_task": ("agent_next_task", {"task": {"type": "string"}, "lease": {"type": "number"}, "request_id": {"type": "string"}}, [],
                  lambda a: {"p_task": a.get("task"), "p_lease": a.get("lease"), "p_request_id": a.get("request_id")}),
    "heartbeat": ("agent_heartbeat", {"task": {"type": "string"}, "fence": {"type": "string"}, "steps": {"type": "array", "items": {"type": "string"}},
                                      "done": {"type": "number"}, "now": {"type": "string"}, "lease": {"type": "number"}}, ["task", "fence"],
                  lambda a: {"p_task": a["task"], "p_fence": _fence(a["fence"]), "p_steps": a.get("steps"), "p_done": a.get("done"),
                             "p_now": a.get("now"), "p_lease": a.get("lease")}),
    "ask": ("agent_ask", {"task": {"type": "string"}, "fence": {"type": "string"}, "question": {"type": "string"},
                          "options": {"type": "array", "items": {"type": "string"}}}, ["task", "fence", "question"],
            lambda a: {"p_task": a["task"], "p_fence": _fence(a["fence"]), "p_question": a["question"], "p_options": a.get("options", [])}),
    "submit": ("agent_submit", {"task": {"type": "string"}, "fence": {"type": "string"}, "summary": {"type": "string"},
                                "checks": {"type": "array", "items": {"type": "object"}}, "scope_ok": {"type": "boolean"}},
               ["task", "fence", "summary", "checks"],
               lambda a: {"p_task": a["task"], "p_fence": _fence(a["fence"]), "p_summary": a["summary"], "p_checks": a["checks"],
                          "p_changes": a.get("changes"), "p_scope_ok": a.get("scope_ok")}),
    "release": ("agent_release", {"task": {"type": "string"}, "fence": {"type": "string"}, "note": {"type": "string"}}, ["task", "fence", "note"],
                lambda a: {"p_task": a["task"], "p_fence": _fence(a["fence"]), "p_note": a["note"]}),
}

async def supabase_rpc(fn: str, args: dict) -> dict:
    """Calls a Postgres function with the service key. Postgres data errors (22xxx, 23xxx) mean bad input."""
    url, key = os.environ["SUPABASE_URL"], os.environ["SUPABASE_SECRET_KEY"]
    async with httpx.AsyncClient(timeout=10) as c:
        r = await c.post(f"{url}/rest/v1/rpc/{fn}", json=args, headers={"apikey": key, "authorization": f"Bearer {key}"})
    if r.status_code >= 500 or not r.is_success and not str(r.json().get("code", "")).startswith(("22", "23")):
        return {"ok": False, "code": "unavailable", "message": "Saathi can't reach its database right now.", "hint": "Try again in a few seconds."}
    if not r.is_success:
        return {"ok": False, "code": "invalid", "message": "Saathi refused one of the values you sent.", "hint": "Check the input against the tool's schema."}
    return r.json()

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
app.state.rpc = supabase_rpc  # tests replace this

def deny(status: int, body: dict, headers: dict | None = None) -> Response:
    h = dict(headers or {})
    if isinstance(body.get("retry_after"), (int, float)):
        h["retry-after"] = str(int(body["retry_after"]))
    if status == 401:
        h["www-authenticate"] = 'Bearer realm="saathi"'
    return JSONResponse(body, status_code=status, headers=h)

def origin_allowed(req: Request) -> bool:
    origin = req.headers.get("origin")
    if origin is None:
        return True
    extra = [s.strip() for s in os.environ.get("MCP_ALLOWED_ORIGINS", "").split(",") if s.strip()]
    return origin in extra or origin.split("://", 1)[-1] == req.headers.get("host", req.url.netloc)

async def read_limited(req: Request, limit: int = MAX_BODY) -> bytes | None:
    if int(req.headers.get("content-length") or 0) > limit:
        return None
    body = b""
    async for chunk in req.stream():
        body += chunk
        if len(body) > limit:
            return None
    return body

def rpc_error(id_, code: int, message: str) -> dict:
    return {"jsonrpc": "2.0", "id": id_, "error": {"code": code, "message": message}}

async def handle(msg: dict, key: str, rpc) -> dict | None:
    id_, method, params = msg.get("id"), msg.get("method"), msg.get("params") or {}
    if id_ is None:  # a notification gets no answer
        return None
    if method == "initialize":
        return {"jsonrpc": "2.0", "id": id_, "result": {"protocolVersion": params.get("protocolVersion", "2025-06-18"),
                "capabilities": {"tools": {"listChanged": False}}, "serverInfo": {"name": "saathi", "version": "0.1.0"}, "instructions": INSTRUCTIONS}}
    if method == "ping":
        return {"jsonrpc": "2.0", "id": id_, "result": {}}
    if method == "tools/list":
        tools = [{"name": n, "inputSchema": {"type": "object", "properties": p, "required": req}} for n, (_, p, req, _) in TOOLS.items()]
        return {"jsonrpc": "2.0", "id": id_, "result": {"tools": tools}}
    if method == "tools/call":
        name, args = params.get("name"), params.get("arguments") or {}
        if name not in TOOLS:
            return rpc_error(id_, -32602, f"Unknown tool: {name}")
        fn, _, required, build = TOOLS[name]
        if any(k not in args for k in required):
            return rpc_error(id_, -32602, f"Missing argument: {', '.join(k for k in required if k not in args)}")
        out = await rpc(fn, {"p_key": key, **build(args)})
        ok = out.pop("ok", False)
        return {"jsonrpc": "2.0", "id": id_, "result": {"content": [{"type": "text", "text": json.dumps(out)}], "structuredContent": out,
                                                        **({} if ok else {"isError": True})}}
    return rpc_error(id_, -32601, f"Method not found: {method}")

@app.post("/mcp")
async def mcp(req: Request):
    if not origin_allowed(req):
        return deny(403, {"code": "forbidden_origin", "message": "This Origin is not allowed.",
                          "hint": "Call /mcp from an agent, or add the Origin to MCP_ALLOWED_ORIGINS."})
    m = BEARER.match(req.headers.get("authorization", ""))
    if not m:
        return deny(401, {"code": "unauthorized", "message": "The key is missing or malformed.",
                          "hint": "Send Authorization: Bearer sk_live_… with a key from Agents › Connect."})
    key = m.group(1)
    raw = await read_limited(req)
    if raw is None:
        return deny(413, {"code": "too_large", "message": "The request is over 1 MB."})
    try:
        body = json.loads(raw)
    except ValueError:
        return JSONResponse(rpc_error(None, -32700, "Parse error"), status_code=400)
    msgs = body if isinstance(body, list) else [body]
    rpc = req.app.state.rpc
    # A tool call checks the key inside its own SQL function. Anything else checks it here, once.
    if not all(isinstance(x, dict) and x.get("method") == "tools/call" for x in msgs):
        r = await rpc("agent_hello", {"p_key": key, "p_client": (req.headers.get("user-agent") or "").split("/")[0][:80] or None})
        if not r.get("ok"):
            status = 429 if r.get("code") == "rate_limited" else 503 if r.get("code") == "unavailable" else 401
            return deny(status, {k: v for k, v in r.items() if k != "ok"})
    answers = [a for a in [await handle(x, key, rpc) for x in msgs if isinstance(x, dict)] if a is not None]
    if not answers:
        return Response(status_code=202)
    return JSONResponse(answers if isinstance(body, list) else answers[0])

@app.api_route("/mcp", methods=["GET", "DELETE"])
async def not_allowed():
    return Response(status_code=405, headers={"allow": "POST"})
