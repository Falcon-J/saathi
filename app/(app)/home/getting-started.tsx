"use client"
// Getting started from getting-started-v1: watch the demo agent, connect your own, give it a task. Each step is
// worked out on the server from what already happened, so reloading or finishing in another tab keeps its place.
import { useEffect, useRef, useState } from "react"
import { decide, createTask, skipConnect, startDemo } from "../actions"
import { agentAction } from "../agents/actions"
import { command, Copy, TABS } from "../agents/agents"
import type { Row } from "./home"
import s from "../app.module.css"
import g from "./getting-started.module.css"
import ag from "../agents/agents.module.css"

export type Steps = {
  show: boolean; connected: string | null; skipped: boolean; made: boolean; pending: string | null
  demo: { state: "idle" | "working" | "review" | "done"; ref: string; title: string; steps: string[]; steps_done: number; summary: string | null } | null
}
type State = "open" | "done" | "locked"
const IDEAS = ["Write tests for login", "Fix one lint warning"]
const CHIP = { idle: ["c-lock", "Starting"], working: ["c-work", "Working"], review: ["c-you", "Needs you"], done: ["c-ok", "Done"] } as const

export function GettingStarted({ ws, gs, mcp, offline, waiting, onSet }: {
  ws: string; gs: Steps; mcp: string; offline: boolean; waiting: Row | undefined; onSet: (text: string) => void
}) {
  const [tab, setTab] = useState<(typeof TABS)[number]>("Claude Code")
  const [pend, setPend] = useState<{ id: string; key: string } | null>(null)
  const [failed, setFailed] = useState(false)
  const [bad, setBad] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [stuck, setStuck] = useState(false)
  // Connected stays on screen for a moment, so you see it happen. A page that loads already connected goes straight on.
  const [waited] = useState(!gs.connected)
  const [lingered, setLingered] = useState(false)
  const connecting = useRef(false), demoStarted = useRef(false)
  const demo = gs.demo

  const s1: State = !demo || demo.state === "done" ? "done" : "open"
  const s2done = (gs.connected !== null && (!waited || lingered)) || gs.skipped
  const s2: State = s1 !== "done" ? "locked" : s2done ? "done" : "open"
  const s3: State = gs.made ? "done" : s2 === "done" ? "open" : "locked"
  const count = [s1, s2, s3].filter(x => x === "done").length

  useEffect(() => {
    if (!gs.connected) return
    const t = setTimeout(() => setLingered(true), 1400)
    return () => clearTimeout(t)
  }, [gs.connected])

  // The demo starts by itself the first time Home opens. The database refuses a second automatic run.
  useEffect(() => {
    if (demo?.state !== "idle" || demoStarted.current || offline) return
    demoStarted.current = true
    void startDemo(ws).then(r => setStuck(!r.ok), () => setStuck(true))
  }, [demo?.state, ws, offline])
  // Send back, and Try again when a run didn't start: the only ways to run the demo a second time.
  const again = async () => {
    setStuck(false)
    const r = await startDemo(ws, true).catch(() => ({ ok: false }))
    if (!r.ok) setStuck(true)
  }
  const sendBack = async () => {
    const r = await decide(ws, demo!.ref, { kind: "send_back", note: "Look again." })
    if (r.ok) await again()
  }

  // Step 2 makes its key when it opens.
  useEffect(() => {
    if (s2 !== "open" || connecting.current || offline) return
    connecting.current = true
    // An agent made earlier that never called in gets a new key, so reloading doesn't pile up agents.
    void agentAction(ws, gs.pending ? { kind: "rotate", agent: gs.pending } : { kind: "connect" }).then(r => r.ok && r.key ? setPend({ id: r.agent_id ?? gs.pending!, key: r.key }) : setFailed(true), () => setFailed(true))
  }, [s2, ws, offline, gs.pending])

  const skip = async () => {
    await skipConnect(ws)
    // A key nobody copied is dropped, so skipping leaves no stray agent.
    if (pend) void agentAction(ws, { kind: "revoke", agent: pend.id })
  }
  const create = async (form: HTMLFormElement) => {
    const title = String(new FormData(form).get("title") ?? "").trim()
    if (!title) { setBad(true); form.querySelector<HTMLInputElement>("input")?.focus(); return }
    setBusy(true); setErr(null)
    const r = await createTask(ws, { title, doneWhen: "The task is done and its checks pass.", details: "", waitsOn: "", agent: "", priority: 0 })
      .catch(() => ({ ok: false, message: undefined as string | undefined }))
    setBusy(false)
    if (!r.ok) { setErr(r.message ?? "Couldn't create it. Try again."); return }
    onSet(`You're set. ${gs.connected ?? "Any agent you connect"} can take it.`)
  }

  const head = (title: string, sum: string, skipped = false) =>
    <div className={g.sh}><b>{title}</b><span className={`${g.sum} ${skipped ? g.skipped : ""}`}>{sum}</span></div>
  const chip = demo ? CHIP[demo.state] : CHIP.done
  const shown = demo ? demo.steps.slice(0, Math.min(demo.steps.length, demo.steps_done + (demo.state === "working" ? 1 : 0))) : []
  const line = (text: string, ok = false) => <li key={text} className={ok ? g.pf : ""}>{text}</li>
  const cmd = pend ? command(tab, mcp, pend.key) : ""
  const li = (n: number, state: State, h: React.ReactNode, body: React.ReactNode) => (
    <li className={g.st} data-s={state}>
      <div className={g.rail}><span className={g.sq} aria-hidden="true">{n}</span><span className={g.ln} /></div>
      <div>{h}<div className={g.body}>{body}</div></div>
    </li>
  )

  return (
    <section className={g.gs} aria-label="Getting started">
      <div className={g.hd}>
        <div><p className={g.lbl}>Getting started</p><h2>Three steps. <span>About five minutes.</span></h2></div>
        <div className={g.prog} role="img" aria-label={`${count} of 3 done`}>
          {[0, 1, 2].map(i => <i key={i} className={i < count ? g.on : ""} />)}<b>{count} of 3</b>
        </div>
      </div>
      <ol className={g.steps}>
        {li(1, s1, head("Watch an agent work", "Approved"), demo && <>
          <p className={g.d}>A demo agent takes a sample task. You decide if it&apos;s done.</p>
          <div className={`${g.task} ${demo.state === "review" ? g.you : ""}`}>
            <div className={g.row}>
              <span className={s.av} aria-hidden="true">DE</span><span className={g.id}>{demo.ref}</span><b>{demo.title}</b>
              <span className={`${g.chip} ${g[chip[0]]}`} role="status"><i />{chip[1]}</span>
            </div>
            {shown.length > 0 && <ol className={g.log} aria-live="polite">{shown.map(x => line(x))}{demo.state === "review" && demo.summary && line(demo.summary, true)}</ol>}
            {demo.state === "review" && (
              <div className={g.acts}>
                <button className={`${s.btn} ${s["btn-acc"]}`} type="button" disabled={offline} onClick={() => void decide(ws, demo.ref, { kind: "approve" })}>Approve</button>
                <button className={`${s.btn} ${s["btn-ghost"]}`} type="button" disabled={offline}
                        onClick={() => void sendBack()}>Send back</button>
              </div>
            )}
          </div>
          {stuck && demo.state === "idle" && (
            <p className={s.err} role="alert">The demo didn&apos;t start. <button className={`${s.btn} ${s["btn-line"]}`} type="button" disabled={offline} onClick={() => void again()}>Try again</button></p>
          )}
          {waiting && (
            <div className={g.next}><span className={g.wire} />
              <div className={g.task}><div className={g.row}><span className={s.av} aria-hidden="true">DE</span><span className={g.id}>{waiting.ref}</span><b>{waiting.title}</b>
                <span className={`${g.chip} ${g["c-lock"]}`}><i />Waits on {demo.ref}</span></div></div>
            </div>
          )}
        </>)}
        {li(2, s2, head("Connect your agent", gs.skipped && !gs.connected ? "Skipped" : "Connected", gs.skipped && !gs.connected), <>
          <p className={g.d}>Pick your tool and run one line. This page updates by itself.</p>
          <div className={ag.seg} role="tablist" aria-label="Your tool">
            {TABS.map(t => <button key={t} type="button" role="tab" aria-selected={t === tab} onClick={() => setTab(t)}>{t}</button>)}
          </div>
          <div className={`${ag.cmd} ${tab === "Claude Code" ? ag.sh : ""}`}>
            <code>{failed ? "Couldn't make a key. Reload to try again." : pend ? cmd : "Making a key…"}</code>
            <Copy key={`${tab}${pend?.key}`} text={cmd} />
          </div>
          <p className={ag.hint}>{tab === "Claude Code" ? "Run it in your project folder." : tab === "Cursor" ? "Add it to ~/.cursor/mcp.json, then restart Cursor." : `Any MCP client works. Point it at ${mcp} with this header.`}</p>
          <div className={`${ag.wait} ${gs.connected ? ag.ok : ""}`} aria-live="polite">
            <span className={ag.dot} />{gs.connected ? `Connected: ${gs.connected}` : "Listening for your agent"}
          </div>
          <div className={g["row-end"]}><button className={`${s.btn} ${s["btn-ghost"]}`} type="button" disabled={offline || !!gs.connected} onClick={() => void skip()}>Skip for now</button></div>
        </>)}
        {li(3, s3, head("Give it a real task", "Created"), <>
          <p className={g.d}>Something small from your own repo.</p>
          <form className={g.nt} noValidate onSubmit={e => { e.preventDefault(); void create(e.currentTarget) }}>
            <input name="title" aria-label="Your first task" autoComplete="off" maxLength={200} aria-invalid={bad || undefined}
                   placeholder={bad ? "Type a task, or pick one below" : "Add a health check endpoint"} onInput={() => bad && setBad(false)} />
            <button className={`${s.btn} ${s["btn-acc"]} ${g.go}`} type="submit" disabled={offline || busy}>Create task</button>
          </form>
          {err && <p className={s.err} role="alert">{err}</p>}
          <div className={g.ideas}><span>Or try</span>
            {IDEAS.map(x => <button key={x} type="button" onClick={e => {
              const input = e.currentTarget.closest("div")!.previousElementSibling!.querySelector("input")!
              input.value = x; input.focus(); setBad(false)
            }}>{x}</button>)}
          </div>
          <p className={g.to}><span className={s.av} aria-hidden="true">{(gs.connected ?? "any").slice(0, 2).toUpperCase()}</span>{gs.connected ? `Goes to ${gs.connected}` : "Any agent can take it"}</p>
        </>)}
      </ol>
    </section>
  )
}
