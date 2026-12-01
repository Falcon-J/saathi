"use client"
// "Waits on" and "Unlocks" as lists you can change. Adding or removing a link is one SQL call, the same as creating a task with a wait.
import { useState } from "react"
import { linkTasks, unlinkTasks } from "../actions"
import type { TaskView } from "./home"
import s from "../app.module.css"
import { failed } from "@/lib/action-error"

type Open = { ref: string; title: string; group: string }

export function Links({ ws, task, open, offline, onMessage }: {
  ws: string; task: TaskView; open: Open[]; offline: boolean; onMessage: (text: string) => void
}) {
  const [busy, setBusy] = useState(false)
  const done = task.group === "done"
  // A task that has started can't wait on more work, and a link only goes onto a task that hasn't started.
  const canWait = task.group === "wait"
  const run = async (call: Promise<{ ok: boolean; message?: string }>, okText: string) => {
    setBusy(true)
    const r = await call.catch(failed("Couldn't change that link. Try again."))
    setBusy(false)
    onMessage(r.ok ? okText : r.message ?? "Couldn't change that link. Try again.")
  }
  const row = (label: string, refs: string[], dir: "waits" | "unlocks") => {
    const pickable = open.filter(t => t.ref !== task.ref && !refs.includes(t.ref) && (dir === "waits" || t.group === "wait"))
    const editable = !done && (dir === "unlocks" || canWait)
    return (
      <>
        <dt>{label}</dt>
        <dd className={s.lk}>
          {refs.length === 0 && <span className={s["c-fa"]}>Nothing</span>}
          {refs.map(ref => (
            <span key={ref} className={s.node}>{ref}
              {editable && <button type="button" className={s.unlink} disabled={busy || offline} aria-label={`${dir === "waits" ? "Stop waiting on" : "Stop unlocking"} ${ref}`}
                onClick={() => void run(dir === "waits" ? unlinkTasks(ws, ref, task.ref) : unlinkTasks(ws, task.ref, ref), `${task.ref} no longer ${dir === "waits" ? "waits on" : "unlocks"} ${ref}.`)}>×</button>}
            </span>
          ))}
          {editable && pickable.length > 0 && (
            <select aria-label={dir === "waits" ? "Add a task it waits on" : "Add a task it unlocks"} value="" disabled={busy || offline}
              onChange={e => { const ref = e.target.value; if (ref) void run(dir === "waits" ? linkTasks(ws, ref, task.ref) : linkTasks(ws, task.ref, ref), `${dir === "waits" ? `${task.ref} waits on ${ref}` : `${ref} waits on ${task.ref}`}.`) }}>
              <option value="">Add…</option>
              {pickable.map(t => <option key={t.ref} value={t.ref}>{t.ref} · {t.title}</option>)}
            </select>
          )}
        </dd>
      </>
    )
  }
  return <>{row("Waits on", task.waits_on, "waits")}{row("Unlocks", task.unlocks, "unlocks")}</>
}
