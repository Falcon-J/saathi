import { serverClient } from "@/lib/supabase"
import { currentWorkspace } from "@/lib/workspace"
import { Activity, type Ev, type Since } from "./activity"
import { GROUPS } from "./groups"

export const metadata = { title: "Activity" }

// Activity: the newest 50 events for ?what=a,b&who=people|agents&q=text. A failed read throws to the error page.
export default async function Page({ searchParams }: { searchParams: Promise<{ what?: string; who?: string; q?: string }> }) {
  const sp = await searchParams
  const ws = await currentWorkspace()
  if (!ws) throw new Error("No workspace to show")
  const what = (sp.what ?? "").split(",").filter(k => GROUPS.some(g => g[0] === k))
  const who = sp.who === "people" || sp.who === "agents" ? sp.who : null
  const q = (sp.q ?? "").slice(0, 80)
  const { data, error } = await (await serverClient()).rpc("activity_page", {
    p_ws: ws.id, p_what: what.length ? what : undefined, p_who: who ?? undefined, p_q: q || undefined })
  if (error || !data) throw new Error("activity_page failed")
  const v = data as { events: Ev[]; more: boolean; since: Since }
  return <Activity key={`${what}|${who}|${q}`} ws={ws.id} events={v.events} more={v.more} since={v.since} filters={{ what, who, q }} at={new Date().toISOString()} />
}
