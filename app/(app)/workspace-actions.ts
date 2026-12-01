"use server"
import { cookies } from "next/headers"
import { revalidatePath } from "next/cache"
import { getMe, serverClient } from "@/lib/supabase"
import { WS_COOKIE } from "@/lib/workspace"

const keep = async (id: string) => (await cookies()).set(WS_COOKIE, id, { path: "/", sameSite: "lax", httpOnly: true, maxAge: 60 * 60 * 24 * 365 })

// Switching only picks which of your workspaces the pages show; membership is checked here and again by every SQL function.
export async function switchWorkspace(id: string): Promise<{ ok: boolean }> {
  if (!(await getMe())?.workspaces.some(w => w.id === id)) return { ok: false }
  await keep(id)
  revalidatePath("/", "layout")
  return { ok: true }
}

export async function createWorkspace(name: string): Promise<{ ok: boolean; message?: string }> {
  const { data, error } = await (await serverClient()).rpc("create_workspace", { p_name: name })
  if (error || !data) return { ok: false, message: "Couldn't make it. Try again." }
  const r = data as { ok: boolean; message?: string; workspace_id?: string }
  if (!r.ok) return { ok: false, message: r.message }
  await keep(r.workspace_id!)
  revalidatePath("/", "layout")
  return { ok: true }
}
