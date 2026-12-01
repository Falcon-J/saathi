import { cookies } from "next/headers"
import { cache } from "react"
import { getMe, serverClient, type Me } from "./supabase"

export const WS_COOKIE = "saathi_ws"

// The workspace being shown: the one picked in the switcher if you still belong to it, else your oldest.
// With none (you left your only one), a fresh one is made, so no page is ever empty-handed.
export const currentWorkspace = cache(async () => {
  let me = await getMe()
  if (me && !me.workspaces.length) {
    const supabase = await serverClient()
    await supabase.rpc("bootstrap_workspace")
    me = (await supabase.rpc("whoami")).data as Me | null
  }
  if (!me) return undefined
  const picked = (await cookies()).get(WS_COOKIE)?.value
  return me.workspaces.find(w => w.id === picked) ?? me.workspaces[0]
})
