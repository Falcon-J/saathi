# Saathi `/mcp` in FastAPI

The same HTTP contract as `app/mcp/route.ts`, in Python: Origin check, bearer key, 1 MB body limit (also for chunked bodies), 401 with `WWW-Authenticate`, 429 with `retry-after`, JSON-RPC errors. It serves the five tools of the core loop (`next_task`, `heartbeat`, `ask`, `submit`, `release`). Each tool is one Postgres function reached through Supabase's REST `rpc` endpoint, so the SQL still owns the key, fence and input checks.

```bash
pip install -r requirements.txt
python -m pytest tests            # database replaced by a fake
docker build -t saathi-mcp-py .
docker run -p 8000:8000 -e SUPABASE_URL=… -e SUPABASE_SECRET_KEY=… saathi-mcp-py
```

Not covered: the other tools (`get_task`, `list_tasks`, `add_comment`, planner tools) and the MCP SDK's 2026 discovery features. The tests use a fake database, so they prove the HTTP contract, not the SQL; the TypeScript e2e suite covers the SQL.
