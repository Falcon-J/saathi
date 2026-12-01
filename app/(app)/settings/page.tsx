import { serverClient } from "@/lib/supabase"
import { currentWorkspace } from "@/lib/workspace"
import { Settings, type View } from "./settings"

export const metadata = { title: "Settings" }

// Settings: the workspace name, who is in it, and open invites. A failed read throws to the error page.
export default async function Page() {
  const ws = await currentWorkspace()
  if (!ws) throw new Error("No workspace to show")
  const { data, error } = await (await serverClient()).rpc("settings_view", { p_ws: ws.id })
  if (error || !data) throw new Error("settings_view failed")
  return <Settings ws={ws.id} view={data as View} at={new Date().toISOString()} />
}
