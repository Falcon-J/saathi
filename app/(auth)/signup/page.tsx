import Link from "next/link"
import { Dots } from "./dots"
import { SignupForm } from "./signup-form"
import s from "./signup.module.css"

export const metadata = { title: "Sign up" }

// One page for sign up and sign in: both paths make the account on first use. Centered, one column.
export default async function Page({ searchParams }: { searchParams: Promise<{ signin?: string; error?: string }> }) {
  const q = await searchParams
  const signin = q.signin !== undefined
  return (
    <div className={s.page}>
      <Dots />
      <main className={s.main}>
        <Link className={s.brand} href="/" aria-label="Saathi home">
          <svg width="32" height="32" viewBox="0 0 40 40" aria-hidden="true">
            <rect x="2" y="8" width="20" height="20" rx="5" fill="var(--ink)" />
            <rect x="18" y="14" width="20" height="20" rx="5" fill="var(--primary)" />
          </svg>
          <span>Saathi</span>
        </Link>
        <div className={s.inner}>
          <h1 className={s.title}>{signin ? "Log in to Saathi" : "Create your Saathi account"}</h1>
          <p className={s.lede}>{signin ? "Your plan, your agents, and what needs your approval." : "People and AI agents work from one shared plan. You approve every result."}</p>
          <SignupForm error={q.error ?? ""} signin={signin} />
          <p className={s.alt}>
            {signin ? <>New here? <Link href="/signup">Sign up</Link></> : <>Have an account? <Link href="/signup?signin">Log in</Link></>}
          </p>
        </div>
      </main>
    </div>
  )
}
