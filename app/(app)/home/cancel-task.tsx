"use client"
// Cancel task: says what it will do before it does it. Mounted only while open.
import { useEffect, useRef, useState } from "react"
import { cancelTask } from "../actions"
import type { TaskView } from "./home"
import s from "../app.module.css"
import { failed } from "@/lib/action-error"

export function CancelTask({ ws, task, offline, onDone, onClose }: {
  ws: string; task: TaskView; offline: boolean; onDone: (text: string) => void; onClose: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  useEffect(() => { ref.current?.showModal() }, [])
  const held = task.status === "working" || task.status === "question"

  const go = async () => {
    setBusy(true)
    const r = await cancelTask(ws, task.ref).catch(failed("Couldn't cancel it. Try again."))
    setBusy(false)
    if (!r.ok) { setErr(r.message ?? "Couldn't cancel it. Try again."); return }
    ref.current?.close()
    onDone(`Cancelled ${task.ref}.`)
  }

  return (
    <dialog ref={ref} className={s.dlg} aria-labelledby="c-l" onClose={onClose} onMouseDown={e => { if (e.target === e.currentTarget) ref.current?.close() }}>
      <div className={s["d-hd"]}><span id="c-l">Cancel {task.ref}?</span></div>
      <div className={s["d-bd"]}>
        <p>{task.title}</p>
        <ul className={s.cancel}>
          {held && task.agent && <li>{task.agent} is stopped and gives it up.</li>}
          {task.unlocks.length > 0 && <li>{task.unlocks.join(", ")} stop{task.unlocks.length === 1 ? "s" : ""} waiting on it.</li>}
          <li>It leaves your lists. You can&apos;t bring it back.</li>
        </ul>
        {err && <p className={s.err} role="alert">{err}</p>}
      </div>
      <div className={s["d-ft"]}>
        <button className={`${s.btn} ${s["btn-line"]}`} type="button" autoFocus onClick={() => ref.current?.close()}>Keep task</button>
        <button className={`${s.btn} ${s["btn-ink"]}`} type="button" disabled={busy || offline} onClick={() => void go()}>Cancel task</button>
      </div>
    </dialog>
  )
}
