"use client"
// Edit a task in place. While an agent works on it only the priority changes; the form says so and offers nothing else.
import { useEffect, useRef, useState } from "react"
import { updateTask } from "../actions"
import type { TaskView } from "./home"
import s from "../app.module.css"
import { failed } from "@/lib/action-error"

const LEVELS = ["none", "low", "normal", "high", "urgent"]
const NAMES = ["No priority", "Low", "Normal", "High", "Urgent"]

// Mounted only while editing, so its labels never sit beside New task's in the page.
export function EditTask({ ws, task, agents, people, offline, onSaved, onClose }: {
  ws: string; task: TaskView; offline: boolean
  agents: { id: string; name: string }[]; people: { id: string; name: string; me: boolean }[]; onSaved: (text: string) => void; onClose: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { ref.current?.showModal() }, [])
  const [err, setErr] = useState<{ title?: boolean; server?: string }>({})
  const [busy, setBusy] = useState(false)
  const held = task.status === "working" || task.status === "question"
  const first = LEVELS.indexOf(task.priority)

  const submit = async (form: HTMLFormElement) => {
    const d = new FormData(form), v = (n: string) => String(d.get(n) ?? "").trim()
    if (!held && !v("title")) { setErr({ title: true }); form.querySelector<HTMLInputElement>("[name=title]")?.focus(); return }
    const patch: Record<string, string | number> = { priority: Number(v("priority")), due: v("due") }
    if (!held) Object.assign(patch, { title: v("title"), done_when: v("done_when"), scope: v("scope"), details: v("details"), assignee: v("assignee") })
    setBusy(true)
    const r = await updateTask(ws, task.ref, patch).catch(failed("Couldn't save that. Try again."))
    setBusy(false)
    if (!r.ok) { setErr({ server: r.message ?? "Couldn't save that. Try again." }); return }
    setErr({})
    ref.current?.close()
    onSaved(`Saved ${task.ref}.`)
  }

  return (
    <dialog ref={ref} className={s.dlg} aria-labelledby="e-l" onClose={onClose} onMouseDown={e => { if (e.target === e.currentTarget) ref.current?.close() }}>
      <form noValidate onSubmit={e => { e.preventDefault(); void submit(e.currentTarget) }}
            onKeyDown={e => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); e.currentTarget.requestSubmit() } }}>
        <div className={s["d-hd"]}><span id="e-l">Edit {task.ref}</span>
          <button className={`${s.btn} ${s["btn-ico"]}`} type="button" aria-label="Close" onClick={() => ref.current?.close()}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg></button>
        </div>
        <div className={s["d-bd"]}>
          {held && <p className={s.calm}>An agent is working on this. Only the priority and due date can change. Stop the agent to edit the rest.</p>}
          <input className={s["d-title"]} name="title" defaultValue={task.title} aria-label="Task title" disabled={held}
                 aria-invalid={err.title || undefined} maxLength={200} autoComplete="off" autoFocus={!held}
                 placeholder={err.title ? "Give it a title first" : "Task title"} onInput={() => err.title && setErr({})} />
          <div className={s["d-dw"]}>
            <input name="done_when" defaultValue={task.done_when ?? ""} placeholder="Done when… what the agent must show to finish"
                   aria-label="Done when" maxLength={1000} autoComplete="off" disabled={held} />
          </div>
          <div className={s["d-dw"]}>
            <input name="scope" defaultValue={task.scope ?? ""} placeholder="Scope, such as a folder (optional)" aria-label="Scope"
                   maxLength={200} autoComplete="off" disabled={held} />
          </div>
          <textarea className={s["d-det"]} name="details" defaultValue={task.details ?? ""} placeholder="Details, links or files (optional)"
                    aria-label="Details" maxLength={4000} disabled={held} />
          {err.server && <p className={s.err} role="alert">{err.server}</p>}
          <div className={s.chips}>
            <label className={`${s.chip} ${s.set}`}>
              <span>Who</span>
              <select name="assignee" aria-label="Who" defaultValue={task.assignee ?? "none"} disabled={held}>
                <option value="none">Any agent</option>{agents.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}<option value="me">Me</option>
                {people.filter(p => !p.me).map(p => <option key={p.id} value={`user:${p.id}`}>{p.name}</option>)}
              </select>
            </label>
            <label className={`${s.chip} ${s.set}`}>
              <span>Due</span>
              <input name="due" type="date" aria-label="Due date" defaultValue={task.due ?? ""} />
            </label>
            <label className={`${s.chip} ${s.set}`}>
              <span>Priority</span>
              <select name="priority" aria-label="Priority" defaultValue={String(Math.max(first, 0))}>
                {NAMES.map((n, i) => <option key={n} value={i}>{n}</option>)}
              </select>
            </label>
          </div>
        </div>
        <div className={s["d-ft"]}>
          <button className={`${s.btn} ${s["btn-ink"]}`} type="submit" disabled={busy || offline}>Save <kbd>⌘ ↵</kbd></button>
        </div>
      </form>
    </dialog>
  )
}
