// Battle test: many agents against the real HTTP path (PostgREST → SQL functions).
// Not part of `npm test`. Run against a local or scratch database, never production:
//   SUPABASE_URL=… BT_JWT_SECRET=… SUPABASE_DB_URL=… node tests/load/battle.ts
// Prints one JSON report on stdout and exits 1 if any invariant broke.
import { execFileSync } from "node:child_process"
import { createHmac } from "node:crypto"
import { createClient } from "@supabase/supabase-js"

const url = process.env.SUPABASE_URL!
const dbUrl = process.env.SUPABASE_DB_URL!
const AGENTS = Number(process.env.BT_AGENTS ?? 100)
const TASKS = Number(process.env.BT_TASKS ?? 500)
const ROUNDS = Number(process.env.BT_ROUNDS ?? 100)
const secret = process.env.BT_JWT_SECRET!
const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url")
const jwt = (claims: object) => { const h = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ ...claims, exp: Math.floor(Date.now() / 1000) + 3600 })}`; return `${h}.${createHmac("sha256", secret).update(h).digest("base64url")}` }
const clientFor = (claims: object) => createClient(url, jwt(claims), { auth: { persistSession: false, autoRefreshToken: false } })
const db = createClient(url, process.env.SUPABASE_SECRET_KEY ?? jwt({ role: "service_role" }), { auth: { persistSession: false } })
const sql = (q: string) => execFileSync("psql", [dbUrl, "-v", "ON_ERROR_STOP=1", "-Atqc", q], { encoding: "utf8" }).trim()

type R = { ok: boolean; code?: string; task?: { ref: string } | null; fence?: string; retry_after?: number }
const lat: Record<string, number[]> = {}
async function call(fn: string, args: Record<string, unknown>): Promise<R> {
  const t0 = performance.now()
  const { data, error } = await db.rpc(fn, args)
  ;(lat[fn] ??= []).push(performance.now() - t0)
  if (error) throw new Error(`${fn}: ${error.message ?? JSON.stringify(error)} ${error.code ?? ""} ${error.details ?? ""}`)
  return data as R
}
const pct = (xs: number[], p: number) => { const s = [...xs].sort((a, b) => a - b); return +s[Math.min(s.length - 1, Math.ceil(p * s.length) - 1)].toFixed(1) }
const stats = (xs: number[]) => ({ n: xs.length, p50_ms: pct(xs, 0.5), p95_ms: pct(xs, 0.95), p99_ms: pct(xs, 0.99), max_ms: pct(xs, 1) })

const report: Record<string, unknown> = { agents: AGENTS, tasks: TASKS }
const failures: string[] = []
const check = (name: string, ok: boolean, detail?: unknown) => { if (!ok) failures.push(`${name}: ${JSON.stringify(detail)}`); return ok }

// ---- fixture: one owner, one workspace, AGENTS keys
const ws = crypto.randomUUID(), owner = crypto.randomUUID()
const as = (u: string) => `select set_config('request.jwt.claims', '{"sub":"${u}"}', false);`
sql(`insert into auth.users (id, email, aud, role) values ('${owner}', '${owner}@battle.test', 'authenticated', 'authenticated');
     insert into app.workspaces (id, name, created_by) values ('${ws}', 'battle', '${owner}');
     insert into app.members (workspace_id, user_id, role) values ('${ws}', '${owner}', 'owner');`)
const mkAgents = (n: number) => sql(`${as(owner)} select public.create_agent('${ws}') ->> 'key' from generate_series(1, ${n});`).split("\n").slice(1)
const mkTasks = (n: number, tag: string) => sql(`${as(owner)} select public.create_task('${ws}', '${tag} ' || g) from generate_series(1, ${n}) g;`)
const people = clientFor({ role: "authenticated", sub: owner })
const keys = mkAgents(AGENTS)
sql(`update app.agents set max_at_once = 10 where workspace_id = '${ws}'`)

// ---- 1. Contended claims: AGENTS agents each claim up to 3 times at once while TASKS/2 tasks are ready.
{
  mkTasks(TASKS / 2, "race")
  const t0 = performance.now()
  const results = await Promise.all(keys.flatMap(k => [0, 1, 2].map(() => call("agent_next_task", { p_key: k }))))
  const secs = (performance.now() - t0) / 1000
  const claimed = results.filter(r => r.task)
  const refs = new Set(claimed.map(r => r.task!.ref))
  const dupClaims = sql(`select count(*) from (select task_id, data ->> 'fence' f from app.events where kind = 'task.claimed' and workspace_id = '${ws}' group by 1, 2 having count(*) > 1) x`)
  const working = Number(sql(`select count(*) from app.tasks where workspace_id = '${ws}' and status = 'working'`))
  check("claim.unique_refs", refs.size === claimed.length, { claimed: claimed.length, distinct: refs.size })
  check("claim.db_matches", working === claimed.length, { working, claimed: claimed.length })
  check("claim.no_dup_fence", dupClaims === "0", dupClaims)
  report.contended_claim = { calls: results.length, claimed: claimed.length, double_claims: claimed.length - refs.size, duplicate_fence_events: Number(dupClaims),
                             seconds: +secs.toFixed(2), claims_per_sec: +(claimed.length / secs).toFixed(0), ...stats(lat.agent_next_task) }
  lat.agent_next_task = []
}

// ---- 2. Winner-takes-one: ROUNDS rounds, 20 agents race for one task. Exactly one wins every round.
{
  let wrong = 0
  for (let r = 0; r < ROUNDS; r++) {
    const only = sql(`${as(owner)} select public.create_task('${ws}', 'solo ${r}') ->> 'ref'`).split("\n")[1]
    // Everyone else is full or idle: free the agents first so all 20 are eligible.
    sql(`update app.tasks set status = 'done' where workspace_id = '${ws}' and status in ('working','ready') and title <> 'solo ${r}'`)
    sql(`update app.agents set rate_count = 0, rate_window = null where workspace_id = '${ws}'`)
    const out = await Promise.all(keys.slice(0, 20).map(k => call("agent_next_task", { p_key: k })))
    if (out.filter(x => x.task?.ref === only).length !== 1) wrong++
  }
  check("solo.exactly_one_winner", wrong === 0, { wrong })
  report.winner_takes_one = { rounds: ROUNDS, racers_per_round: 20, rounds_with_wrong_winner_count: wrong }
  lat.agent_next_task = []
}

// ---- 3. Throughput: agents run claim → heartbeat → submit; one owner approves. Every call is a real HTTP request.
{
  sql(`update app.tasks set status = 'done' where workspace_id = '${ws}' and status <> 'done'`)
  mkTasks(TASKS, "work")
  let submitted = 0, fenced = 0
  const t0 = performance.now()
  await Promise.all(keys.map(async k => {
    for (let guard = 0; guard < 40; guard++) {
      const c = await call("agent_next_task", { p_key: k })
      if (!c.task) return
      await call("agent_heartbeat", { p_key: k, p_task: c.task.ref, p_fence: Number(c.fence), p_now: "working" })
      const s = await call("agent_submit", { p_key: k, p_task: c.task.ref, p_fence: Number(c.fence), p_summary: "done",
                                              p_checks: [{ name: "tests", result: "pass" }] })
      if (s.ok) submitted++; else if (s.code === "fenced") fenced++
      else if (s.code === "rate_limited") { await new Promise(r => setTimeout(r, (s.retry_after ?? 1) * 1000)) }
      else check("throughput.submit", false, s)
      if (s.ok) { const a = await people.rpc("approve_task", { p_ws: ws, p_task: c.task.ref }); if (!(a.data as R)?.ok) check("throughput.approve", false, a.data) }
    }
  }))
  const secs = (performance.now() - t0) / 1000
  const done = Number(sql(`select count(*) from app.tasks where workspace_id = '${ws}' and title like 'work %' and status = 'done'`))
  report.throughput = { tasks_seeded: TASKS, submitted, approved_done: done, fenced, seconds: +secs.toFixed(2), completed_per_sec: +(done / secs).toFixed(1),
                        total_http_calls: Object.values(lat).reduce((a, b) => a + b.length, 0),
                        per_call: Object.fromEntries(Object.entries(lat).map(([k, v]) => [k, stats(v)])) }
  check("throughput.every_submit_approved", submitted === done, { submitted, done })
  for (const k of Object.keys(lat)) lat[k] = []
}

// ---- 4. Crash recovery: AGENTS/2 agents claim and die. Time passes. Other agents take over; the dead ones are fenced.
{
  sql(`update app.tasks set status = 'done' where workspace_id = '${ws}' and status <> 'done'`)
  const half = Math.floor(AGENTS / 2), dead = keys.slice(0, half), live = keys.slice(half)
  sql(`update app.tasks set status = 'done' where workspace_id = '${ws}' and status <> 'done'`)
  mkTasks(half, "crash")
  const held = (await Promise.all(dead.map(k => call("agent_next_task", { p_key: k })))).filter(r => r.task)
  sql(`update app.tasks set lease_until = now() - interval '1 second' where workspace_id = '${ws}' and status = 'working'`)
  const t0 = performance.now()
  sql(`select app.sweep()`)
  const recovered = (await Promise.all(live.map(k => call("agent_next_task", { p_key: k })))).filter(r => r.task)
  const recoverMs = performance.now() - t0
  // Dead agents come back and try to write.
  const zombies = await Promise.all(held.map((r, i) => call("agent_submit", { p_key: dead[i], p_task: r.task!.ref, p_fence: Number(r.fence), p_summary: "late",
                                                                            p_checks: [{ name: "tests", result: "pass" }] })))
  const landed = sql(`select count(*) from app.submissions s join app.tasks t on t.id = s.task_id where t.workspace_id = '${ws}' and t.title like 'crash %'`)
  const second = new Set(recovered.map(r => r.fence))
  check("crash.all_recovered", recovered.length === held.length, { held: held.length, recovered: recovered.length })
  check("crash.zombies_fenced", zombies.every(z => z.code === "fenced"), zombies.map(z => z.code))
  check("crash.no_stale_write", landed === "0", landed)
  report.crash_recovery = { crashed_holders: held.length, recovered_by_other_agents: recovered.length, recovered_fence_values: [...second],
                            zombie_submits_refused: zombies.filter(z => z.code === "fenced").length, stale_writes_landed: Number(landed), sweep_and_reclaim_ms: +recoverMs.toFixed(0) }
}

// ---- 5. Abuse: rate limit, bad keys, replay, hostile input.
{
  const k = keys[AGENTS - 1]
  sql(`update app.tasks set status = 'done' where workspace_id = '${ws}' and status <> 'done'`)
  sql(`update app.agents set rate_count = 0, rate_window = null where workspace_id = '${ws}'`)
  const burst = await Promise.all(Array.from({ length: 200 }, () => call("agent_get_task", { p_key: k, p_task: "SAA-1" })))
  const limited = burst.filter(r => r.code === "rate_limited")
  const passed = burst.length - limited.length
  check("abuse.limit_120", passed === 120, { passed })
  check("abuse.retry_after", limited.every(r => typeof r.retry_after === "number" && r.retry_after >= 1 && r.retry_after <= 60), limited[0])

  const fake = () => "sk_live_" + Array.from({ length: 32 }, () => "abcdefghijklmnopqrstuvwxyz0123456789"[Math.floor(Math.random() * 36)]).join("")
  const bad = await Promise.all([...Array.from({ length: 300 }, () => call("agent_next_task", { p_key: fake() })),
    call("agent_next_task", { p_key: "" }), call("agent_next_task", { p_key: "sk_live_x" }), call("agent_next_task", { p_key: "' or 1=1 --" }),
    call("agent_next_task", { p_key: "sk_live_" + "A".repeat(10000) })])
  check("abuse.bad_keys_refused", bad.every(r => r.code === "unauthorized"), bad.find(r => r.code !== "unauthorized"))

  sql(`update app.agents set rate_count = 0, rate_window = null where workspace_id = '${ws}'`)
  const k2 = keys[0]
  sql(`update app.tasks set status = 'done' where workspace_id = '${ws}' and status <> 'done'`)
  mkTasks(3, "replay")
  const a1 = await call("agent_next_task", { p_key: k2, p_request_id: "r-1" }), a2 = await call("agent_next_task", { p_key: k2, p_request_id: "r-1" })
  check("abuse.replay_same_result", JSON.stringify(a1) === JSON.stringify(a2) && a1.fence === "1", { a1, a2 })
  const held = Number(sql(`select count(*) from app.tasks where holder_agent_id = (select agent_id from app.agent_keys where hash = app.key_hash('${k2}')) and status = 'working'`))
  check("abuse.replay_one_claim", held === 1, held)

  const hostile = await Promise.all([
    call("agent_submit", { p_key: k2, p_task: a1.task!.ref, p_fence: 999, p_summary: "x", p_checks: [] }),
    call("agent_submit", { p_key: k2, p_task: "SAA-1; drop table app.tasks;--", p_fence: 1, p_summary: "x", p_checks: [] }),
    call("agent_ask", { p_key: k2, p_task: a1.task!.ref, p_fence: Number(a1.fence), p_question: "x".repeat(100000) }).catch(e => ({ ok: false, code: "pg_error:" + e.message })),
  ])
  const tablesOk = sql(`select count(*) from app.tasks where workspace_id = '${ws}'`) !== "0"
  check("abuse.hostile_input_harmless", tablesOk && hostile[0].code === "fenced", hostile)
  report.abuse = { burst_calls: 200, burst_allowed: passed, burst_rate_limited: limited.length, wrong_key_calls: bad.length, wrong_key_unauthorized: bad.filter(r => r.code === "unauthorized").length,
                   replay_same_result: JSON.stringify(a1) === JSON.stringify(a2), hostile_codes: hostile.map(h => h.code ?? (h.ok ? "ok" : "?")) }
}

// ---- 6. Access: the Data API roles cannot reach agent functions or raw tables; people only see their own workspace.
{
  const anon = clientFor({ role: "anon" })
  const intruder = crypto.randomUUID()
  sql(`insert into auth.users (id, email, aud, role) values ('${intruder}', '${intruder}@battle.test', 'authenticated', 'authenticated')`)
  const authed = clientFor({ role: "authenticated", sub: intruder })
  const agentFns = sql(`select string_agg(proname, ',') from pg_proc where pronamespace = 'public'::regnamespace and proname like 'agent\\_%'`).split(",")
  const leaks: string[] = []
  for (const who of [["anon", anon], ["authenticated", authed]] as const)
    for (const fn of agentFns) {
      const { data, error } = await who[1].rpc(fn, { p_key: keys[0], p_task: "SAA-1", p_fence: 1 })
      if (!error || (data && (data as R).ok)) leaks.push(`${who[0]}:${fn}`)
    }
  const rawTables = await Promise.all(["tasks", "agents", "agent_keys", "members", "events"].map(async t => (await authed.from(t).select("*").limit(1)).error ? 0 : 1))
  const peek = await authed.rpc("create_task", { p_ws: ws, p_title: "intruder" })
  const peek2 = await authed.rpc("create_agent", { p_ws: ws })
  const taskCount = sql(`select count(*) from app.tasks where title = 'intruder'`)
  const keyLeak = JSON.stringify(sql(`select count(*) from app.agent_keys where hash::text like '%sk_live%'`))
  check("access.no_agent_fn_for_data_api_roles", leaks.length === 0, leaks)
  check("access.no_raw_tables", rawTables.every(x => x === 0), rawTables)
  check("access.nonmember_cannot_write", taskCount === "0" && (peek2.data as R)?.ok !== true, { peek: peek.data, peek2: peek2.data })
  report.access = { agent_functions_tested: agentFns.length, roles_tested: ["anon", "authenticated (non-member)"], leaked_calls: leaks.length,
                    raw_table_reads_allowed: rawTables.reduce((a: number, b) => a + b, 0), non_member_writes_landed: Number(taskCount), plaintext_keys_stored: keyLeak === '"0"' ? 0 : 1 }
}

report.failures = failures
console.log(JSON.stringify(report, null, 2))
process.exit(failures.length ? 1 : 0)
