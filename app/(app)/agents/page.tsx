import { getMe, serverClient } from "@/lib/supabase"
import { mcpUrl } from "@/lib/mcp-url"
import { Agents, type Agent } from "./agents"

export const metadata = { title: "Agents" }

// Agents: the roster, with the open agent (?agent=<id>, or the first) in the pane.
export default async function Page({ searchParams }: { searchParams: Promise<{ agent?: string }> }) {
  const ws = (await getMe())?.workspaces[0]
  if (!ws) throw new Error("No workspace to show")
  const { data, error } = await (await serverClient()).rpc("agents_view", { p_ws: ws.id })
  if (error || !data) throw new Error("agents_view failed")
  return <Agents ws={ws.id} wsName={ws.name} agents={(data as { agents: Agent[] }).agents} picked={(await searchParams).agent ?? null}
                 mcpUrl={await mcpUrl()} at={new Date().toISOString()} />
}
