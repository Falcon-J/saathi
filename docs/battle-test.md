# Battle test results

Run on 2026-12-10 with `tests/load/battle.ts` (database path) and `tests/load/mcp-battle.ts` (`/mcp` path). `npm run test:battle` runs both, and CI runs them on every PR.

## What was tested, and where

- **Database path:** 100 agents call the SQL functions through PostgREST, the same route the app uses (`supabase-js` → HTTP → `public.agent_*`).
- **`/mcp` path:** the built Next.js app (`next start`) in front of the same database, called by a real MCP client and by 100 plain JSON-RPC agents.
- **Where:** one 4-core container running Postgres 16, PostgREST 12.2.3, a small gateway standing in for Supabase's, Next.js and the load generator all at once. Nothing touched production or saathi-dev.
- **Read the latency as a ceiling for this box, not for Supabase.** The load generator and the server compete for the same 4 cores. Hosted Supabase and Vercel add network time and also remove the contention.

## Results

| Check | Result |
|---|---|
| Contended claims: 300 simultaneous `next_task` calls from 100 agents, 250 ready tasks | 250 claimed, **0 double claims**, 0 duplicate fences |
| Winner takes one: 100 rounds, 20 agents racing for 1 task | exactly one winner in **100 of 100** rounds |
| Throughput through PostgREST: claim, heartbeat, submit, then a person approves, 500 tasks, 100 agents | **157.7 tasks/s**, 1600 HTTP calls, 500 of 500 done, 0 fenced |
| Latency per call, same run | `next_task` p50 143.9 ms, p95 191.5 ms, p99 289.4 ms; `heartbeat` p95 205.3 ms; `submit` p95 213.4 ms |
| Through `/mcp`: 100 agents, 600 tasks, every call an HTTP request to the app | **77.8 tasks/s**, 246 requests/s, p50 84.1 ms, p95 310.7 ms, p99 473.6 ms, 600 of 600 done, 0 double claims, all HTTP 200 |
| Crash recovery: 50 agents claim and go silent, leases expire | **50 of 50** tasks reclaimed by other agents at fence 2 in 135 ms, **50 of 50** late writes from the dead agents refused as `fenced`, 0 stale writes stored |
| Rate limit: 200 calls in one burst from one agent | exactly 120 allowed, 80 refused with `retry_after` between 1 and 60 (HTTP 429 on `/mcp`) |
| Auth abuse: 304 calls with wrong, malformed or injected keys; 200 on `/mcp` | all `unauthorized` / HTTP 401; no key 401; foreign Origin 403; body over 1 MB 413; bad JSON 400 |
| Replay: same `request_id` twice | identical answer, one claim |
| Hostile input: stale fence, SQL in a task ref, 100 KB question | refused with `fenced`, `not_found`, `invalid`; tables intact |
| Access: all 14 `agent_*` functions called as `anon` and as a signed-in non-member | 0 calls got through; 0 raw table reads; 0 writes by a non-member; no plaintext keys stored |
| One real MCP client doing a full job (claim, heartbeat, ask, human answers, heartbeat gets the answer, submit, approve) | passes in 292 ms; a write with an old fence after done is `fenced` |

A larger one-off run with 300 agents and 3,000 tasks also had 0 double claims and 3,000 of 3,000 done, at 184 tasks/s with `next_task` p95 700 ms. The box was saturated, so treat it as a stress result.

## What failed, and what changed

1. **The 120 calls a minute limit was really about 60.** `/mcp` asks `agent_caps` before every request to choose which tools to list, and that lookup counted as a call. An agent that sent 200 `tools/list` requests got only 64 through. `agent_caps` no longer counts. The same burst now lets exactly 120 through.
2. **`retry_after` could be 61.** With many simultaneous calls the rate window can start a moment after a later call began, so the computed wait went past the 60 second window. It is now capped at 60.

Both are fixed in `20261210120000_rate_limit_fixes.sql`, with a pgTAP test.

## Not covered

- Hosted Supabase, Vercel cold starts and real network latency. Numbers above are from one machine.
- Realtime fan-out to open browsers, and the web UI under load.
- Runs longer than a few minutes. No soak test.
- The pgTAP test for the fixes runs in CI. This sandbox has no pgTAP, so the SQL was checked by hand here.
- Row level security for the browser's own tables is not exercised, because the Data API exposes no tables. The test shows the exposed surface is closed instead.
