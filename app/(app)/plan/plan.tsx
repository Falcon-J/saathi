"use client"
// The Plan page from plan-v1: every task as a map of what waits on what, a list on a phone, and the open task in a pane.
// Pan by scrolling, zoom with the buttons, F fits the plan. Arrow keys move between linked tasks and Enter opens one.
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { Avatar, Glyph } from "../home/home"
import { NewTask } from "../home/new-task"
import { useLive } from "../live"
import { H, W, GX, layout } from "./graph"
import s from "../app.module.css"
import p from "./plan.module.css"
import { Local } from "../local"

type Group = "you" | "work" | "wait" | "done"
export type PlanTask = {
  ref: string; title: string; group: Group; status: string; agent: string | null
  steps_done: number; steps_total: number; done_when: string | null; waits: string[]
}
const NAME: Record<Group, string> = { you: "Needs you", work: "Working", wait: "Waiting", done: "Done" }
const CLS: Record<Group, string> = { you: "c-you", work: "c-work", wait: "c-bl", done: "c-ok" }
const clamp = (k: number) => Math.min(2, Math.max(0.3, k))
const time = (at: string) => new Date(at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })

export function Plan({ ws, tasks, agents, at }: { ws: string; tasks: PlanTask[]; agents: { id: string; name: string }[]; at: string }) {
  const { offline, retryIn, retry } = useLive(ws)
  const [scope, setScope] = useState<"open" | "all">("open")
  const [sel, setSel] = useState<string | null>(null)
  const [k, setK] = useState(1)
  const [toast, setToast] = useState<string | null>(null)
  const cv = useRef<HTMLDivElement | null>(null), dialog = useRef<HTMLDialogElement>(null), fitted = useRef(false)

  const byRef = useMemo(() => new Map(tasks.map(t => [t.ref, t])), [tasks])
  const unlocks = useMemo(() => {
    const m = new Map<string, string[]>()
    tasks.forEach(t => t.waits.forEach(r => m.set(r, [...(m.get(r) ?? []), t.ref])))
    return m
  }, [tasks])
  const shown = useMemo(() => tasks.filter(t => scope === "all" || t.group !== "done"), [tasks, scope])
  const lay = useMemo(() => layout(shown.map(t => ({ ref: t.ref, waits: t.waits }))), [shown])
  // A blocker that isn't in the read is an old finished task, so it no longer holds anything up.
  const left = (t: PlanTask) => t.waits.filter(r => byRef.has(r) && byRef.get(r)!.group !== "done")
  const x = sel ? shown.find(t => t.ref === sel) : undefined
  const open = shown.filter(t => t.group !== "done")

  const fit = useCallback((el = cv.current) => {
    if (!el || !lay.width) return
    setK(clamp(Math.min(1, el.clientWidth / lay.width, el.clientHeight / lay.height)))
    el.scrollTo(0, 0)
  }, [lay])
  // The first draw fits the plan to the frame.
  const frame = useCallback((el: HTMLDivElement | null) => {
    cv.current = el
    if (el && !fitted.current && lay.width && el.clientWidth) { fitted.current = true; fit(el) }
  }, [lay, fit])
  const go = (ref: string) => { if (byRef.get(ref)?.group === "done") setScope("all"); setSel(ref) }

  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 5000); return () => clearTimeout(t) }, [toast])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || document.querySelector("dialog[open]") || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName ?? "")) return
      const c = e.key.toLowerCase()
      if (c === "f") fit()
      else if (c === "0") setK(1)
      else if (c === "c") { e.preventDefault(); dialog.current?.showModal() }
      else if (e.key === "Escape") setSel(null)
    }
    addEventListener("keydown", key)
    return () => removeEventListener("keydown", key)
  }, [fit])

  // Left goes to what a task waits on, right to what it unlocks, up and down to its neighbours in the column.
  const arrow = (e: React.KeyboardEvent) => {
    const from = (e.target as HTMLElement).dataset.ref
    if (!from || !e.key.startsWith("Arrow")) return
    const here = lay.pos[from], inCol = shown.filter(t => lay.pos[t.ref].col === here.col).sort((a, b) => lay.pos[a.ref].y - lay.pos[b.ref].y)
    const i = inCol.findIndex(t => t.ref === from)
    const next = { ArrowLeft: byRef.get(from)!.waits, ArrowRight: unlocks.get(from) ?? [],
                   ArrowUp: [inCol[i - 1]?.ref], ArrowDown: [inCol[i + 1]?.ref] }[e.key]?.find(r => r && lay.pos[r])
    if (!next) return
    e.preventDefault()
    const el = cv.current?.querySelector<HTMLElement>(`[data-ref="${CSS.escape(next)}"]`)
    el?.focus({ preventScroll: true }); el?.scrollIntoView({ block: "nearest", inline: "nearest" })
  }

  const fact = (t: PlanTask) => t.group === "you" ? <span className={s["c-you"]}>{t.status === "question" ? "Question" : "Review"}</span>
    : t.group === "work" ? <span>{t.steps_total ? `${Math.min(t.steps_done + 1, t.steps_total)} of ${t.steps_total}` : "Working"}</span>
    : t.group === "done" ? <span className={s["c-fa"]}>Done</span>
    : <span className={s["c-bl"]}>{left(t).length === 1 ? `After ${left(t)[0]}` : left(t).length ? `Waits on ${left(t).length}` : t.agent ? "Up next" : "No agent free"}</span>
  const label = (t: PlanTask) => `${t.ref}, ${t.title}, ${NAME[t.group].toLowerCase()}`
  const edge = (a: string, b: string) => {
    const f = lay.pos[a], g = lay.pos[b], x1 = f.x + W, y1 = f.y + H / 2, y2 = g.y + H / 2
    return { d: `M${x1} ${y1}C${x1 + GX / 2} ${y1} ${g.x - GX / 2} ${y2} ${g.x} ${y2}`, hi: sel === a || sel === b }
  }
  const links = (refs: string[], none: string) => (
    <ul className={p.lk}>
      {refs.some(r => byRef.has(r)) ? refs.filter(r => byRef.has(r)).map(r => { const t = byRef.get(r)!; return (
        <li key={r}><button type="button" onClick={() => go(r)}>
          <Glyph g={t.group} /><span className={p.mono}>{t.ref}</span><span className={p.t}>{t.title}</span>
          <span className={s[CLS[t.group]]}>{NAME[t.group]}</span>
        </button></li>) }) : <li><span className={p.none}>{none}</span></li>}
    </ul>
  )

  const needsYou = open.filter(t => t.group === "you").length
  const groups = (["you", "work", "wait", "done"] as Group[]).map(g => [g, shown.filter(t => t.group === g)] as const).filter(([, r]) => r.length)
  return (
    <>
      <header className={s.tb}>
        <div className={p.crumb}><span>Plan</span>{tasks.length > 0 && <span className={`${p.mono} ${p["hide-s"]}`}>{open.length} open · {needsYou} need you</span>}</div>
        {tasks.length > 0 && <div className={p.seg} role="group" aria-label="Show">
          {(["open", "all"] as const).map(v => <button key={v} type="button" aria-pressed={scope === v} onClick={() => { setScope(v); if (v === "open" && sel && byRef.get(sel)?.group === "done") setSel(null) }}>{v === "open" ? "Open" : "All"}</button>)}
        </div>}
        {tasks.length > 0 && <button className={`${s.btn} ${s["btn-ghost"]} ${p["hide-s"]}`} type="button" onClick={() => fit()}>Fit <kbd>F</kbd></button>}
        <button className={`${s.btn} ${s["btn-line"]}`} type="button" onClick={() => dialog.current?.showModal()}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
          <span>New task</span><kbd>C</kbd>
        </button>
      </header>
      <div className={`${s.split} ${x ? "" : p.plain}`}>
        <div className={p.stage}>
          {offline && (
            <div className={p.banner} role="status">
              <span suppressHydrationWarning>Can&apos;t reach Saathi. Showing the plan from <Local>{() => time(at)}</Local>.</span>
              <span className={s.mono}>Trying again in {retryIn} s</span>
              <button className={`${s.btn} ${s["btn-line"]}`} type="button" onClick={retry}>Retry now</button>
            </div>
          )}
          {!shown.length ? (
            <div className={p.empty}>
              <h2>{tasks.length ? "Nothing open" : "No tasks yet"}</h2>
              <p>{tasks.length ? "Everything is done. Show All to see it." : "Tasks and what they wait on show up here as a map."}</p>
              <button className={`${s.btn} ${s["btn-acc"]}`} type="button" onClick={() => tasks.length ? setScope("all") : dialog.current?.showModal()}>{tasks.length ? "Show all" : "New task"}</button>
            </div>
          ) : <>
            <div className={p.cv} ref={frame} onKeyDown={arrow} role="group" aria-label="Plan map. Use arrow keys to move between tasks, Enter to open.">
              <div className={p.world} style={{ width: lay.width * k, height: lay.height * k }}>
                <div className={p.scale} style={{ transform: `scale(${k})`, width: lay.width, height: lay.height }}>
                  <svg className={p.edges} width={lay.width} height={lay.height} aria-hidden="true">
                    {shown.flatMap(t => t.waits.filter(r => lay.pos[r]).map(r => {
                      const e = edge(r, t.ref)
                      return <path key={`${r}>${t.ref}`} d={e.d} data-edge={`${r}>${t.ref}`}
                                   className={`${byRef.get(r)?.group === "done" ? "" : p.wt} ${e.hi ? p.hi : sel ? p.lo : ""}`} />
                    }))}
                  </svg>
                  {shown.map(t => {
                    const near = !sel || t.ref === sel || t.waits.includes(sel) || unlocks.get(t.ref)?.includes(sel)
                    return (
                      <button key={t.ref} type="button" data-ref={t.ref} className={`${p.gn} ${p[t.group]} ${near ? "" : p.lo}`}
                              style={{ left: lay.pos[t.ref].x, top: lay.pos[t.ref].y }} aria-pressed={sel === t.ref} aria-label={label(t)} onClick={() => setSel(t.ref)}>
                        <span className={p.l1}><Glyph g={t.group} /><span className={p.id}>{t.ref}</span><span className={p.m}>{fact(t)}</span></span>
                        <span className={p.l2}><span className={p.t}>{t.title}</span><Avatar name={t.agent} /></span>
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
            <div className={p.key} aria-hidden="true"><span><Glyph g="next" />Can start</span><span><Glyph g="wait" />Still waiting</span></div>
            <div className={p.zoom}>
              <button className={`${s.btn} ${s["btn-ico"]}`} type="button" aria-label="Zoom out" onClick={() => setK(clamp(k * 0.8))}>−</button>
              <button className={`${p.zl} ${s.mono}`} type="button" aria-label={`Zoom ${Math.round(k * 100)}%. Reset to 100%`} onClick={() => setK(1)}>{Math.round(k * 100)}%</button>
              <button className={`${s.btn} ${s["btn-ico"]}`} type="button" aria-label="Zoom in" onClick={() => setK(clamp(k * 1.25))}>+</button>
            </div>
          </>}
        </div>

        <div className={p.plist} role="region" aria-label="Task list">
          {groups.map(([g, rows]) => (
            <section key={g} aria-label={NAME[g]}>
              <h2 className={s.sec}>{NAME[g]} <span className={s.mono}>{rows.length}</span></h2>
              <ul className={s.rows}>{rows.map(t => (
                <li key={t.ref}><button className={s.row} type="button" aria-label={label(t)} onClick={() => setSel(t.ref)}>
                  <Glyph g={t.group} /><span className={s.id}>{t.ref}</span><span className={s.t}>{t.title}</span><span className={s.m}>{fact(t)}</span>
                </button></li>))}</ul>
            </section>
          ))}
        </div>

        <aside className={`${s.pane} ${x ? s.open : ""}`} aria-label="Task detail">
          <div className={s["p-hd"]}>
            <span className={s.mono}>{x?.ref}</span>
            <button className={`${s.btn} ${s["btn-ico"]}`} type="button" aria-label="Close" onClick={() => setSel(null)}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
            </button>
          </div>
          <div className={s["p-bd"]} aria-live="polite">
            {x && <>
              <h2>{x.title}</h2>
              <p className={s.tags}>
                <span className={s[CLS[x.group]]}><Glyph g={x.group} />{NAME[x.group]}</span>
                <span><Avatar name={x.agent} />{x.agent ?? "Unassigned"}</span>
              </p>
              {x.done_when && <div className={`${s.dw} ${x.group === "done" ? s.met : ""}`}><div><b>Done when</b>{x.done_when}</div></div>}
              <p className={s.h3}>Waits on</p>
              {links(x.waits, "Nothing. It can start.")}
              <p className={s.h3}>Unlocks</p>
              {links(unlocks.get(x.ref) ?? [], "Nothing waits on it.")}
              <Link className={`${s.btn} ${s["btn-line"]} ${p["open-link"]}`} href={`/tasks/${encodeURIComponent(x.ref)}`}>Open task</Link>
            </>}
          </div>
        </aside>

        <div className={`${s.toast} ${toast ? s.on : ""}`} role="status">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>
          <span>{toast}</span>
        </div>
      </div>
      <NewTask ref={dialog} ws={ws} offline={offline} agents={agents} open={open} onCreated={ref => setToast(`${ref} created.`)} />
    </>
  )
}
