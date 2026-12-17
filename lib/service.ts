import { createClient, type SupabaseClient } from "@supabase/supabase-js"

// The one client that uses the secret key. It reaches functions granted to service_role only: the agent API behind /mcp,
// and the few that run before anyone is signed in, such as invite_view. Each of those checks its own key or token.
let db: SupabaseClient | undefined
export const service = () => db ??= createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!,
                                                 { auth: { persistSession: false, autoRefreshToken: false } })

export async function serviceRpc<T>(fn: string, args: Record<string, unknown>): Promise<T | null> {
  const { data, error } = await service().rpc(fn, args)
  return error ? null : (data as T)
}
