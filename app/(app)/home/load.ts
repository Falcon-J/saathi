import { serverClient } from "@/lib/supabase"
import { currentWorkspace } from "@/lib/workspace"
import { mcpUrl } from "@/lib/mcp-url"
import type { HomeData, TaskView } from "./home"
import type { Steps } from "./getting-started"

// Home and the task page read the same way: one call for the list, one for the open task.
// A failed read throws to error.tsx (a redirect to /signup would bounce straight back here).
export async function load(asked?: string) {
  const ws = await currentWorkspace()
  if (!ws) throw new Error("No workspace to show")
  const supabase = await serverClient()
  const view = (ref: string) => supabase.rpc("task_view", { p_ws: ws.id, p_task: ref })
  const [home, picked, steps] = await Promise.all([supabase.rpc("home_view", { p_ws: ws.id }), asked ? view(asked) : null,
                                                  supabase.rpc("getting_started_view", { p_ws: ws.id })])
  if (home.error || !home.data) throw new Error("home_view failed")
  const data = home.data as HomeData
  const first = data.tasks.find(t => t.group === "you") ?? data.tasks[0]
  const open = asked ? picked : first ? await view(first.ref) : null
  const task = (open?.data as { task?: TaskView } | null)?.task ?? null
  // A failed read of the steps hides them; Home still works.
  const gs = steps.error || !steps.data ? null : steps.data as Steps
  return { ws: ws.id, data, task, gs: gs?.show ? gs : null, mcp: await mcpUrl(), at: new Date().toISOString() }
}
