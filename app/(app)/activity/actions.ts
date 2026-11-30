"use server"
import { serverClient } from "@/lib/supabase"
import type { Ev, Filters } from "./activity"

// Load earlier: the next 50 events before a cursor, with the same filters. One SQL function, which checks membership.
export async function earlier(ws: string, before: number, f: Filters): Promise<{ events: Ev[]; more: boolean } | null> {
  const { data, error } = await (await serverClient()).rpc("activity_page", {
    p_ws: ws, p_before: before, p_what: f.what.length ? f.what : undefined, p_who: f.who ?? undefined, p_q: f.q.slice(0, 80) || undefined })
  if (error || !data) return null
  return data as { events: Ev[]; more: boolean }
}
