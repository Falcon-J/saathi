import { rpc } from "@/mcp/server"

const STEPS = ["Reading README.md", "Fixing the typo", "Running the tests"]
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))

// The demo agent: the same agent functions /mcp calls, played by the server so a first visit has something to approve.
// Each call is fenced and checked by the key, so a stale run (a send back, a revoked key) stops on its own.
export async function runDemo(key: string) {
  const claim = await rpc("agent_next_task", { p_key: key })
  const task = (claim.task as { ref?: string } | undefined)?.ref
  if (!claim.ok || !task) return
  const held = { p_key: key, p_task: task, p_fence: Number(claim.fence) }
  try {
    for (let done = 0; done <= STEPS.length; done++) {
      await sleep(900)
      if (!(await rpc("agent_heartbeat", { ...held, p_steps: done === 0 ? STEPS : undefined, p_done: done })).ok) return
    }
    const r = await rpc("agent_submit", { ...held, p_summary: "Fixed the typo in README.md.", p_scope_ok: true,
                                          p_checks: [{ name: "spellcheck", result: "pass" }, { name: "tests", result: "pass" }],
                                          p_changes: { files: 1, added: 1, removed: 1 } })
    if (!r.ok) throw new Error("submit refused")
  } catch {
    // Give the task back so Try again can run it, like any agent that can't finish.
    await rpc("agent_release", { ...held, p_note: "The demo stopped." }).catch(() => {})
  }
}
