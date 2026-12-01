import Link from "next/link"
import { getMe, serverClient } from "@/lib/supabase"
import { currentWorkspace } from "@/lib/workspace"
import { LooksProvider, type Look } from "./agent-look"
import { Nav } from "./nav"
import { Switcher } from "./switcher"
import s from "./app.module.css"

// The app frame: the nav with the needs-you count, then the page.
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const ws = await currentWorkspace()
  const all = ((await getMe())?.workspaces ?? []).map(w => ({ id: w.id, name: w.name }))
  const looks = ws ? ((await (await serverClient()).rpc("agent_looks", { p_ws: ws.id })).data ?? {}) as Record<string, Look> : {}
  const icon = { width: 16, height: 16, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.75,
                 strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const
  return (
    <div className={s.app}>
      <nav className={s.sb} aria-label="Main">
        <Link className={s.brand} href="/home" aria-label="Saathi home">
          <svg width="26" height="26" viewBox="0 0 40 40" aria-hidden="true"><rect x="2" y="8" width="20" height="20" rx="5" fill="var(--ink)" /><rect x="18" y="14" width="20" height="20" rx="5" fill="var(--primary)" /></svg>
          <span>Saathi</span>
        </Link>
        {ws && <Switcher current={ws.id} all={all.length ? all : [{ id: ws.id, name: ws.name }]} />}
        <Nav counts={{ "/home": ws?.needs_you ?? 0, "/agents": ws?.silent ?? 0 }} />
        <form className={`${s.nav} ${s["sb-end"]}`} action="/auth/signout" method="post">
          <button type="submit">
            <svg {...icon}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" /></svg>
            <span>Sign out</span>
          </button>
        </form>
      </nav>
      <main className={s.mn}><LooksProvider value={looks}>{children}</LooksProvider></main>
    </div>
  )
}
