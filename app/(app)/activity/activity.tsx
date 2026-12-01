"use client"
// The Activity feed from activity-v1: events by day, "Since" chips, filter, search, Load earlier and a pane for one event.
// Filters and search live in the URL, so the server pages with them. Load earlier appends the next 50 to what you see.
import { useRef, useState, useSyncExternalStore, useTransition } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useLive } from "../live"
import { NamedTile } from "../agent-look"
import { earlier } from "./actions"
import { GROUPS } from "./groups"
import s from "../app.module.css"
import a from "./activity.module.css"
import { Local } from "../local"

export type Ev = {
  id: number; at: string; kind: string; what: string; who: string; who_kind: "person" | "agent" | "saathi"; me: boolean
  agent: string | null; ref: string | null; title: string | null; data: { email?: string; person?: string; role?: string; note?: string; answer?: string; name?: string; last4?: string; can_plan?: boolean; max?: number; waits_on?: string; from?: string; to?: string; text?: string }
}
export type Since = { at: string | null; approved: number; finished: number; problems: number }
export type Filters = { what: string[]; who: "people" | "agents" | null; q: string }
const WHO = [["people", "People"], ["agents", "Agents and Saathi"]] as const

// "You approved SAA-14": the verb that follows the name. The task ref and title come after it.
const verb = (e: Ev) => {
  const d = e.data, ag = e.agent ?? "an agent"
  switch (e.kind) {
    case "task.approved": return "approved"
    case "task.sent_back": return "sent back"
    case "task.answered": return "answered on"
    case "task.submitted": return "finished"
    case "task.question": return "asked about"
    case "task.silent": return "went silent on"
    case "task.released": return "let go of"
    case "task.claimed": return "picked up"
    case "task.progress": return "made progress on"
    case "task.created": return "created"
    case "task.edited": return "edited"
    case "task.commented": return `commented: ${String(d.text).slice(0, 120)}`
    case "task.cancelled": return "cancelled"
    case "task.completed": return "marked done"
    case "task.linked": return `made${d.waits_on ? ` it wait on ${d.waits_on}:` : ""}`
    case "task.unlinked": return "unlinked"
    case "workspace.created": return "created the workspace"
    case "workspace.renamed": return `renamed the workspace to ${d.name}`
    case "member.invited": return `invited ${d.email}`
    case "member.uninvited": return `cancelled the invite for ${d.email}`
    case "member.joined": return "joined the workspace"
    case "member.role": return `made ${d.person} ${d.role === "owner" ? "an owner" : "a member"}`
    case "member.removed": return `removed ${d.person}`
    case "member.left": return "left the workspace"
    case "key.created": return `made a key ending ${d.last4} for ${ag}`
    case "key.revoked": return `revoked the key for ${ag}`
    case "agent.connected": return `connected as ${d.name}`
    case "agent.permission": return d.can_plan ? `let ${ag} plan tasks` : `stopped ${ag} planning tasks`
    case "agent.renamed": return `renamed ${d.from ?? ag} to ${d.to}`
    case "agent.paused": return `paused ${ag}`
    case "agent.resumed": return `resumed ${ag}`
    case "agent.look": return `changed the icon and color of ${ag}`
    case "agent.limit": return `set ${ag} to ${d.max} at a time`
    default: return "did something to"
  }
}
const note = (e: Ev) => e.data.note ?? e.data.answer ?? null
const name = (e: Ev) => (e.me ? "You" : e.who)
const useMounted = () => useSyncExternalStore(() => () => {}, () => true, () => false)
const clock = (at: string) => new Date(at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
const day = (at: string, local: boolean) => {
  const d = new Date(at), n = new Date(), k = (x: Date) => (local ? x.toDateString() : x.toUTCString().slice(0, 16))
  const y = new Date(n); y.setDate(n.getDate() - 1)
  return k(d) === k(n) ? "Today" : k(d) === k(y) ? "Yesterday" : d.toLocaleDateString(local ? [] : "en-US", { weekday: "short", day: "numeric", month: "short", ...(local ? {} : { timeZone: "UTC" }) })
}
const Av = ({ e }: { e: Ev }) => e.who_kind === "saathi"
  ? <span className={s.av} aria-hidden="true"><svg width="14" height="14" viewBox="0 0 40 40"><rect x="2" y="8" width="20" height="20" rx="5" fill="var(--ink)" /><rect x="18" y="14" width="20" height="20" rx="5" fill="var(--primary)" /></svg></span>
  : e.who_kind === "agent" ? <NamedTile name={e.who} />
  : <span className={s.av} aria-hidden="true">{e.me ? "Y" : e.who.slice(0, 1).toUpperCase()}</span>
const X = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>

export function Activity({ ws, events, more, since, filters, at }: { ws: string; events: Ev[]; more: boolean; since: Since; filters: Filters; at: string }) {
  const { offline, retryIn, retry } = useLive(ws)
  const router = useRouter(), path = usePathname()
  const [, go] = useTransition()
  const local = useMounted()
  const [extra, setExtra] = useState<Ev[]>([])
  const [rest, setRest] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const [sel, setSel] = useState<number | null>(null)
  const [pop, setPop] = useState(false)
  const timer = useRef(0)

  const seen = new Set(events.map(e => e.id))
  const all = [...events, ...extra.filter(e => !seen.has(e.id))]
  const hasMore = rest ?? more
  const x = all.find(e => e.id === sel) ?? null
  const n = filters.what.length + (filters.who ? 1 : 0)
  const push = (f: Filters) => {
    const p = new URLSearchParams()
    if (f.what.length) p.set("what", f.what.join(","))
    if (f.who) p.set("who", f.who)
    if (f.q) p.set("q", f.q)
    go(() => router.replace(p.size ? `${path}?${p}` : path))
  }
  const toggle = (k: string) => push({ ...filters, what: filters.what.includes(k) ? filters.what.filter(w => w !== k) : [...filters.what, k] })
  const more50 = async () => {
    setBusy(true); setFailed(false)
    const r = await earlier(ws, all[all.length - 1].id, filters)
    setBusy(false)
    if (!r) return setFailed(true)
    setExtra([...extra, ...r.events]); setRest(r.more)
  }
  const days: [string, Ev[]][] = []
  for (const e of all) { const d = day(e.at, local); const last = days[days.length - 1]; if (last?.[0] === d) last[1].push(e); else days.push([d, [e]]) }
  const sum = [["approve", since.approved, "approved", "c-ok"], ["finish", since.finished, "finished", "c-you"], ["problem", since.problems, "problem", "c-er"]] as const
  const sums = sum.filter(c => c[1] > 0)

  return (
    <>
      <header className={s.tb} onKeyDown={e => { if (e.key === "Escape") { setPop(false); if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur() } }}>
        <div className={a.crumb}><h1>Activity</h1><span className={a.live} title="New events show up as they happen"><i aria-hidden="true" />Live</span></div>
        <label className={a.srch}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input type="search" placeholder="Search activity" aria-label="Search activity" autoComplete="off" defaultValue={filters.q}
                 onChange={e => { const q = e.target.value; clearTimeout(timer.current); timer.current = window.setTimeout(() => push({ ...filters, q: q.trim() }), 300) }} />
        </label>
        <div className={a.fw}>
          <button className={`${s.btn} ${s["btn-line"]}`} type="button" aria-expanded={pop} aria-controls="filter-pop" onClick={() => setPop(!pop)}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4" /></svg>
            <span>Filter</span>{n > 0 && <span className={a.fn}>{n}</span>}
          </button>
          {pop && (
            <div className={a.pop} id="filter-pop" role="group" aria-label="Filter activity">
              <p>What</p>
              {GROUPS.map(([k, l]) => <label key={k}><input type="checkbox" checked={filters.what.includes(k)} onChange={() => toggle(k)} />{l}</label>)}
              <p>Who</p>
              {WHO.map(([k, l]) => <label key={k}><input type="checkbox" checked={filters.who === k} onChange={() => push({ ...filters, who: filters.who === k ? null : k })} />{l}</label>)}
            </div>
          )}
        </div>
      </header>
      <div className={`${s.split} ${x ? "" : a.plain}`}>
        <div className={a.feed}>
          <div className={s.wrap}>
            {offline && (
              <div className={s.off} role="status">
                <p suppressHydrationWarning>Can&apos;t reach Saathi. Showing activity up to <Local>{() => clock(at)}</Local>.</p>
                <span className={s.mono}>Trying again in {retryIn} s</span>
                <button className={`${s.btn} ${s["btn-line"]}`} type="button" onClick={retry}>Retry now</button>
              </div>
            )}
            {n + (filters.q ? 1 : 0) > 0 && (
              <div className={a.chips}>
                {filters.what.map(k => <button key={k} className={a.chip} type="button" aria-label={`Remove filter ${GROUPS.find(g => g[0] === k)?.[1]}`} onClick={() => toggle(k)}>{GROUPS.find(g => g[0] === k)?.[1]}<X /></button>)}
                {filters.who && <button className={a.chip} type="button" aria-label={`Remove filter ${WHO.find(w => w[0] === filters.who)?.[1]}`} onClick={() => push({ ...filters, who: null })}>{WHO.find(w => w[0] === filters.who)?.[1]}<X /></button>}
                <button className={a.clr} type="button" onClick={() => push({ what: [], who: null, q: "" })}>Clear</button>
              </div>
            )}
            {!n && !filters.q && sums.length > 0 && since.at && (
              <p className={a.sum}><span suppressHydrationWarning>Since <Local>{() => clock(since.at!)}</Local>:</span>
                {sums.map(c => <button key={c[0]} type="button" className={s[c[3]]} onClick={() => push({ ...filters, what: [c[0]] })}>{c[1]} {c[2]}</button>)}
              </p>
            )}
            {!all.length ? (
              n || filters.q ? (
                <p className={a.none}>Nothing matches. <button className={`${s.btn} ${s["btn-ghost"]}`} type="button" onClick={() => push({ what: [], who: null, q: "" })}>Clear filters</button></p>
              ) : (
                <div className={a.empty}><h2>Nothing has happened yet</h2><p>Every claim, approval and unlock shows up here, with who did it, when and why.</p></div>
              )
            ) : days.map(([d, rows]) => (
              <section key={d} aria-label={d}>
                <h2 className={a.day}>{d} <span className={s.mono}>{rows.length}</span></h2>
                <ul className={s.rows}>{rows.map(e => (
                  <li key={e.id}>
                    <button className={s.row} type="button" aria-current={e.id === sel ? "true" : undefined} onClick={() => setSel(e.id === sel ? null : e.id)}
                            aria-label={`${name(e)} ${verb(e)} ${e.ref ?? ""} ${e.title ?? ""}, ${clock(e.at)}`.replace(/\s+/g, " ")}>
                      <Av e={e} />
                      <span className={s.t}><b>{name(e)}</b> {verb(e)} {e.ref && <span className={s.mono}>{e.ref}</span>} {e.title}</span>
                      <span className={s.m} suppressHydrationWarning><Local>{() => clock(e.at)}</Local></span>
                    </button>
                  </li>))}
                </ul>
              </section>
            ))}
            {all.length > 0 && hasMore && (
              <div className={a.more}>
                {failed && <span role="alert">Couldn&apos;t load more.</span>}
                <button className={`${s.btn} ${s["btn-line"]}`} type="button" disabled={busy || offline} onClick={more50}>{busy ? "Loading…" : "Load earlier"}</button>
              </div>
            )}
          </div>
        </div>
        <aside className={`${s.pane} ${x ? s.open : ""}`} aria-label="Event detail">
          <div className={s["p-hd"]}>
            <span className={s.mono} suppressHydrationWarning>{x && <Local>{() => `${day(x.at, local)} at ${clock(x.at)}`}</Local>}</span>
            <button className={`${s.btn} ${s["btn-ico"]}`} type="button" aria-label="Close" onClick={() => setSel(null)}><X /></button>
          </div>
          <div className={s["p-bd"]} aria-live="polite">
            {x && <>
              <h2>{name(x)} {verb(x)} {x.ref}</h2>
              {x.title && <p>{x.title}</p>}
              {note(x) && <><p className={s.h3}>{x.kind === "task.answered" ? "Answer" : "Note"}</p><p>{note(x)}</p></>}
              {x.ref && <Link className={`${s.btn} ${s["btn-line"]}`} href={`/tasks/${encodeURIComponent(x.ref)}`}>Open task</Link>}
            </>}
          </div>
        </aside>
      </div>
    </>
  )
}
