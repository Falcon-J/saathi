// Battle test for POST /mcp over real HTTP: one end-to-end agent run, then many agents at once.
// Run against a local or scratch deployment, never production:
//   MCP_URL=http://localhost:3000/mcp SUPABASE_DB_URL=… node tests/load/mcp-battle.ts
import { execFileSync } from "node:child_process"
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client"

const mcp = process.env.MCP_URL ?? "http://localhost:3000/mcp"
const dbUrl = process.env.SUPABASE_DB_URL!
const AGENTS = Number(process.env.BT_AGENTS ?? 50)
const TASKS = Number(process.env.BT_TASKS ?? 150)
const sql = (q: string) => execFileSync("psql", [dbUrl, "-v", "ON_ERROR_STOP=1", "-Atqc", q], { encoding: "utf8" }).trim()
const pct = (xs: number[], p: number) => { const s = [...xs].sort((a, b) => a - b); return +s[Math.min(s.length - 1, Math.ceil(p * s.length) - 1)].toFixed(1) }
const failures: string[] = []
const check = (name: string, ok: boolean, detail?: unknown) => { if (!ok) failures.push(`${name}: ${JSON.stringify(detail)}`); return ok }
const report: Record<string, unknown> = {}
type Out = { ok?: boolean; code?: string; status?: string; fence?: string; task?: { ref: string } | null; answer?: { text?: string } }

const ws = crypto.randomUUID(), owner = crypto.randomUUID()
const as = `select set_config('request.jwt.claims', '{"sub":"${owner}"}', false);`
const person = (q: string) => sql(as + q).split("\n").slice(1).join("\n")
sql(`insert into auth.users (id, email, aud, role) values ('${owner}', '${owner}@battle.test', 'authenticated', 'authenticated');
     insert into app.workspaces (id, name, created_by) values ('${ws}', 'mcp battle', '${owner}');
     insert into app.members (workspace_id, user_id, role) values ('${ws}', '${owner}', 'owner');`)
const keys = person(`select public.create_agent('${ws}') ->> 'key' from generate_series(1, ${AGENTS + 1});`).split("\n")
sql(`update app.agents set max_at_once = 10 where workspace_id = '${ws}'`)

// ---- 1. A real MCP client does one full job: claim, heartbeat, ask, get an answer, submit, a person approves.
{
  person(`select public.create_task('${ws}', 'Migrate the users table', 'The migration runs on a copy of prod.');`)
  const client = new Client({ name: "battle-agent", version: "1.0.0" })
  await client.connect(new StreamableHTTPClientTransport(new URL(mcp), { requestInit: { headers: { authorization: `Bearer ${keys[0]}` } } }))
  const tools = (await client.listTools()).tools.map(t => t.name)
  const call = async (name: string, args: Record<string, unknown> = {}) => (await client.callTool({ name, arguments: args })).structuredContent as Out
  const t0 = performance.now()
  const claim = await call("next_task")
  const ref = claim.task!.ref, fence = Number(claim.fence)
  await call("heartbeat", { task: ref, fence, steps: ["read", "migrate", "verify"], done: 1, now: "migrating" })
  await call("ask", { task: ref, fence, question: "Drop the legacy column?", options: ["yes", "no"] })
  const waiting = await call("heartbeat", { task: ref, fence })
  person(`select public.answer_question('${ws}', '${ref}', 'no, keep it')`)
  const answered = await call("heartbeat", { task: ref, fence })
  const submitted = await call("submit", { task: ref, fence, summary: "Migrated on a copy; legacy column kept.", checks: [{ name: "migration", result: "pass" }] })
  const approved = JSON.parse(person(`select public.approve_task('${ws}', '${ref}')`))
  const stale = await call("heartbeat", { task: ref, fence: fence - 1 })
  check("e2e.answer_arrives", answered.answer?.text === "no, keep it" && !waiting.answer, { waiting, answered })
  check("e2e.submitted", submitted.status === "review", submitted)
  check("e2e.approved", approved.ok === true, approved)
  report.end_to_end = { tools_listed: tools.length, tool_names: tools, steps: ["next_task", "heartbeat", "ask", "heartbeat", "answer", "heartbeat", "submit", "approve"],
                        answer_delivered_to_agent: answered.answer?.text === "no, keep it", final_status: sql(`select status from app.tasks where workspace_id = '${ws}' and title like 'Migrate%'`),
                        stale_fence_after_done: stale.code, total_ms: +(performance.now() - t0).toFixed(0) }
  await client.close()
}

// ---- 2. Many agents at once through /mcp, as plain JSON-RPC posts (what most clients send).
const lat: number[] = []
const status: Record<string, number> = {}
async function tool(key: string, name: string, args: Record<string, unknown>) {
  const t0 = performance.now()
  const r = await fetch(mcp, { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream", "mcp-protocol-version": "2025-06-18", authorization: `Bearer ${key}` },
                               body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }) })
  lat.push(performance.now() - t0)
  status[r.status] = (status[r.status] ?? 0) + 1
  const text = await r.text()
  if (!r.ok) return { code: "http_" + r.status } as Out
  const msg = JSON.parse(text.startsWith("{") ? text : text.split("\n").find(l => l.startsWith("data: "))!.slice(6))
  return (msg.result?.structuredContent ?? { code: "no_result" }) as Out
}
{
  person(`select public.create_task('${ws}', 'load ' || g) from generate_series(1, ${TASKS}) g;`)
  let done = 0, fenced = 0
  const t0 = performance.now()
  await Promise.all(keys.slice(1, AGENTS + 1).map(async k => {
    for (let n = 0; n < 40; n++) {
      const c = await tool(k, "next_task", {})
      if (!c.task) return
      await tool(k, "heartbeat", { task: c.task!.ref, fence: Number(c.fence), now: "working" })
      const s = await tool(k, "submit", { task: c.task!.ref, fence: Number(c.fence), summary: "done", checks: [{ name: "tests", result: "pass" }] })
      if (s.status === "review") done++; else if (s.code === "fenced") fenced++; else check("load.submit", false, s)
    }
  }))
  const secs = (performance.now() - t0) / 1000
  // A person approves afterwards, so the blocking SQL client stays out of the timing.
  person(`select public.approve_task('${ws}', 'SAA-' || number) from app.tasks where workspace_id = '${ws}' and title like 'load %' and status = 'review'`)
  const dupes = sql(`select count(*) from (select task_id, data ->> 'fence' f from app.events where kind = 'task.claimed' and workspace_id = '${ws}' group by 1, 2 having count(*) > 1) x`)
  const total = Number(sql(`select count(*) from app.tasks where workspace_id = '${ws}' and title like 'load %' and status = 'done'`))
  check("load.all_done", total === TASKS && done === TASKS, { total, done })
  check("load.no_dup_claims", dupes === "0", dupes)
  report.mcp_load = { agents: AGENTS, tasks: TASKS, completed: total, double_claims: Number(dupes), fenced_submits: fenced, seconds: +secs.toFixed(2), tasks_per_sec: +(total / secs).toFixed(1),
                      http_requests: lat.length, requests_per_sec: +(lat.length / secs).toFixed(0), status_codes: status,
                      p50_ms: pct(lat, 0.5), p95_ms: pct(lat, 0.95), p99_ms: pct(lat, 0.99), max_ms: pct(lat, 1) }
}

// ---- 3. Abuse at the HTTP edge.
{
  const k = keys[AGENTS]
  sql(`update app.agents set rate_count = 0, rate_window = null where workspace_id = '${ws}'`)
  const post = (headers: Record<string, string>, body: string) => fetch(mcp, { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream", ...headers }, body })
  const list = JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" })
  const burst = await Promise.all(Array.from({ length: 200 }, () => post({ authorization: `Bearer ${k}` }, list)))
  const codes = burst.map(r => r.status)
  const limited = burst.filter(r => r.status === 429)
  const retry = limited.map(r => Number(r.headers.get("retry-after")))
  check("edge.429_has_retry_after", limited.length > 0 && retry.every(n => n >= 1 && n <= 60), retry.slice(0, 3))
  const bad = await Promise.all(Array.from({ length: 200 }, (_, i) => post({ authorization: `Bearer sk_live_${String(i).padStart(32, "x")}` }, list)))
  const noKey = await post({}, list)
  const origin = await post({ authorization: `Bearer ${keys[1]}`, origin: "https://evil.example" }, list)
  const huge = await post({ authorization: `Bearer ${keys[1]}` }, JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", pad: "x".repeat(1_100_000) }))
  const junk = await post({ authorization: `Bearer ${keys[1]}` }, "{not json")
  check("edge.bad_keys_401", bad.every(r => r.status === 401), [...new Set(bad.map(r => r.status))])
  check("edge.no_key_401", noKey.status === 401, noKey.status)
  check("edge.origin_403", origin.status === 403, origin.status)
  check("edge.huge_413", huge.status === 413, huge.status)
  check("edge.junk_400", junk.status === 400, junk.status)
  report.edge = { burst_requests: 200, burst_ok: codes.filter(c => c === 200).length, burst_429: limited.length, retry_after_range_s: [Math.min(...retry), Math.max(...retry)],
                  wrong_key_requests: 200, wrong_key_401: bad.filter(r => r.status === 401).length, no_key: noKey.status, foreign_origin: origin.status, body_over_1mb: huge.status, malformed_json: junk.status }
}

report.failures = failures
console.log(JSON.stringify(report, null, 2))
process.exit(failures.length ? 1 : 0)
