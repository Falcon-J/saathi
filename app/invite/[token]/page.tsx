import Link from "next/link"
import { join } from "./actions"
import { serviceRpc } from "@/lib/service"
import { serverClient } from "@/lib/supabase"
import s from "./invite.module.css"

export const metadata = { title: "Join a workspace" }

type View = { state: "valid" | "expired" | "used" | "cancelled" | "unknown"; workspace?: string; inviter?: string; email?: string }
const WHY: Record<string, string> = {
  unknown: "This invite link isn't valid. Ask for a new one.",
  expired: "This invite has ended. Ask for a new one.",
  cancelled: "This invite was cancelled. Ask for a new one.",
  used: "This invite was already used.",
  failed: "Couldn't join. Try again.",
}

// The page an invite link opens. Anyone with the link can read who invited them. Only the invited email can join.
export default async function Page({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ e?: string }> }) {
  const { token } = await params
  const { e } = await searchParams
  const v = (/^[a-f0-9]{48}$/.test(token) ? await serviceRpc<View>("invite_view", { p_token: token }) : null) ?? { state: "unknown" as const }
  const supabase = await serverClient()
  const { data } = await supabase.auth.getClaims()
  const mail = typeof data?.claims?.email === "string" ? data.claims.email : null
  const state = v.state === "valid" && e && WHY[e] ? (e as keyof typeof WHY) : v.state
  const wrong = e === "wrong_email" && v.state === "valid"

  return (
    <main className={s.page}>
      <Link className={s.brand} href="/" aria-label="Saathi home">
        <svg width="28" height="28" viewBox="0 0 40 40" aria-hidden="true"><rect x="2" y="8" width="20" height="20" rx="5" fill="var(--ink)" /><rect x="18" y="14" width="20" height="20" rx="5" fill="var(--primary)" /></svg>
        <span>Saathi</span>
      </Link>
      <div className={s.card}>
        {v.state === "valid" && !(state in WHY) ? <>
          <h1>{v.inviter} invited you to {v.workspace}</h1>
          <p>The invite is for <b>{v.email}</b>.{wrong ? "" : mail ? "" : " Sign in with that email to join."}</p>
          {wrong && <p role="alert" className={s.err}>You are signed in as {mail ?? "another account"}. This invite is for {v.email}.</p>}
          {mail && !wrong
            ? <form action={join.bind(null, token)}><button className={s.btn} type="submit">Join {v.workspace}</button></form>
            : mail
              ? <form action="/auth/signout" method="post"><button className={s.btn} type="submit">Sign out</button></form>
              : <Link className={s.btn} href={`/invite/${token}/start`}>Sign in to join</Link>}
        </> : <>
          <h1>{v.state === "valid" ? "Couldn't join" : "This invite can't be used"}</h1>
          <p role="alert">{WHY[state] ?? WHY.unknown}</p>
          <Link className={s.btn} href={mail ? "/home?skip" : "/signup"}>{mail ? "Go to Home" : "Sign up"}</Link>
        </>}
      </div>
    </main>
  )
}
