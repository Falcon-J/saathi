"use server"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { serverClient } from "@/lib/supabase"

// Join the workspace. One SQL function checks the link is open and was sent to this person's email.
export async function join(token: string) {
  const { data } = await (await serverClient()).rpc("accept_invite", { p_token: token })
  const r = data as { ok?: boolean; code?: string } | null
  if (r?.ok) {
    ;(await cookies()).delete("saathi_invite")
    redirect("/home")
  }
  redirect(`/invite/${encodeURIComponent(token)}?e=${r?.code ?? "failed"}`)
}
