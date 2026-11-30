import { createClient, type SupabaseClient } from "@supabase/supabase-js"

// For the few functions that run before anyone is signed in, such as invite_view. They are granted to service_role only.
let db: SupabaseClient | undefined
export async function serviceRpc<T>(fn: string, args: Record<string, unknown>): Promise<T | null> {
  db ??= createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data, error } = await db.rpc(fn, args)
  return error ? null : (data as T)
}
