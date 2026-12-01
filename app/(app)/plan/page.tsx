import { serverClient } from "@/lib/supabase"
import { currentWorkspace } from "@/lib/workspace"
import { Plan, type PlanTask } from "./plan"

export const metadata = { title: "Plan" }

// Plan: one read for every task and what it waits on. A failed read throws to the error page.
export default async function Page() {
  const ws = await currentWorkspace()
  if (!ws) throw new Error("No workspace to show")
  const { data, error } = await (await serverClient()).rpc("plan_view", { p_ws: ws.id })
  if (error || !data) throw new Error("plan_view failed")
  const view = data as { tasks: PlanTask[]; agents: { id: string; name: string }[] }
  return <Plan ws={ws.id} tasks={view.tasks} agents={view.agents} at={new Date().toISOString()} />
}
