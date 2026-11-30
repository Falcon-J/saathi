"use server"
import { revalidatePath } from "next/cache"
import { serverClient } from "@/lib/supabase"
import { siteUrl } from "@/lib/mcp-url"

export type Link = { email: string; url: string }
export type Result = { ok: boolean; code?: string; message?: string; name?: string; links?: Link[] }
export type SettingsAction =
  | { kind: "rename"; name: string } | { kind: "invite"; emails: string[] } | { kind: "resend"; invite: string } | { kind: "cancel"; invite: string }
  | { kind: "role"; user: string; role: "owner" | "member" } | { kind: "remove"; user: string }

// Every control on Settings. Each is one SQL function, which checks that you are an owner and keeps the last owner in place.
export async function settingsAction(ws: string, a: SettingsAction): Promise<Result> {
  const supabase = await serverClient()
  const { data, error } =
    a.kind === "rename" ? await supabase.rpc("rename_workspace", { p_ws: ws, p_name: a.name })
    : a.kind === "invite" ? await supabase.rpc("invite", { p_ws: ws, p_emails: a.emails })
    : a.kind === "resend" ? await supabase.rpc("resend_invite", { p_ws: ws, p_invite: a.invite })
    : a.kind === "cancel" ? await supabase.rpc("cancel_invite", { p_ws: ws, p_invite: a.invite })
    : a.kind === "role" ? await supabase.rpc("set_role", { p_ws: ws, p_user: a.user, p_role: a.role })
    : await supabase.rpc("remove_member", { p_ws: ws, p_user: a.user })
  revalidatePath("/settings")
  if (error || !data) return { ok: false, message: "Couldn't save that. Try again." }
  const r = data as Result & { invites?: { email: string; token: string }[]; email?: string; token?: string }
  if (!r.ok) return { ok: false, code: r.code, message: r.message }
  const base = await siteUrl()
  const links = (r.invites ?? (r.token ? [{ email: r.email!, token: r.token }] : [])).map(i => ({ email: i.email, url: `${base}/invite/${i.token}` }))
  return { ok: true, name: r.name, links: links.length ? links : undefined }
}
