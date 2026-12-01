"use client"
// What you can do to the tasks you ticked: set their priority, give them to someone, or cancel them. All or nothing.
import { useEffect, useRef, useState } from "react"
import { bulkCancel, bulkUpdate } from "../actions"
import s from "../app.module.css"

const NAMES = ["No priority", "Low", "Normal", "High", "Urgent"]

function ConfirmCancel({ n, busy, err, onGo, onClose }: { n: number; busy: boolean; err: string; onGo: () => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { ref.current?.showModal() }, [])
  return (
    <dialog ref={ref} className={s.dlg} aria-labelledby="bc-l" onClose={onClose} onMouseDown={e => { if (e.target === e.currentTarget) ref.current?.close() }}>
      <div className={s["d-hd"]}><span id="bc-l">Cancel {n} {n === 1 ? "task" : "tasks"}?</span></div>
      <div className={s["d-bd"]}>
        <ul className={s.cancel}>
          <li>Any agent working on them is stopped and gives them up.</li>
          <li>Tasks that waited on them stop waiting.</li>
          <li>They leave your lists. You can&apos;t bring them back.</li>
        </ul>
        {err && <p className={s.err} role="alert">{err}</p>}
      </div>
      <div className={s["d-ft"]}>
        <button className={`${s.btn} ${s["btn-line"]}`} type="button" autoFocus onClick={() => ref.current?.close()}>Keep them</button>
        <button className={`${s.btn} ${s["btn-ink"]}`} type="button" disabled={busy} onClick={onGo}>Cancel {n === 1 ? "task" : "tasks"}</button>
      </div>
    </dialog>
  )
}

export function BulkBar({ ws, picked, agents, people, offline, onDone, onClear }: {
  ws: string; picked: string[]; offline: boolean
  agents: { id: string; name: string }[]; people: { id: string; name: string; me: boolean }[]
  onDone: (text: string) => void; onClear: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState("")
  const [confirming, setConfirming] = useState(false)
  const n = picked.length
  const change = async (patch: Record<string, string | number>, said: string) => {
    setBusy(true); setErr("")
    const r = await bulkUpdate(ws, picked, patch).catch(() => ({ ok: false, message: "Couldn't save that. Try again." }))
    setBusy(false)
    if (!r.ok) return setErr(r.message ?? "Couldn't save that. Try again.")
    onDone(`${said} for ${n} ${n === 1 ? "task" : "tasks"}.`)
  }
  const cancel = async () => {
    setBusy(true); setErr("")
    const r = await bulkCancel(ws, picked).catch(() => ({ ok: false, message: "Couldn't cancel them. Try again." }))
    setBusy(false)
    if (!r.ok) return setErr(r.message ?? "Couldn't cancel them. Try again.")
    setConfirming(false)
    onDone(`Cancelled ${n} ${n === 1 ? "task" : "tasks"}.`)
  }
  const dis = busy || offline
  return (
    <div className={s.bulk} role="region" aria-label="Selected tasks">
      <b>{n} selected</b>
      <select aria-label="Set priority for selected" value="" disabled={dis} onChange={e => void change({ priority: Number(e.target.value) }, "Priority set")}>
        <option value="" disabled>Priority…</option>{NAMES.map((x, i) => <option key={x} value={i}>{x}</option>)}
      </select>
      <select aria-label="Assign selected to" value="" disabled={dis} onChange={e => void change({ assignee: e.target.value }, "Assigned")}>
        <option value="" disabled>Assign to…</option>
        <option value="none">Any agent</option>{agents.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}<option value="me">Me</option>
        {people.filter(p => !p.me).map(p => <option key={p.id} value={`user:${p.id}`}>{p.name}</option>)}
      </select>
      <button className={`${s.btn} ${s["btn-line"]}`} type="button" disabled={dis} onClick={() => { setErr(""); setConfirming(true) }}>Cancel tasks…</button>
      <button className={`${s.btn} ${s["btn-ghost"]}`} type="button" onClick={onClear}>Clear selection</button>
      {err && !confirming && <p className={s.err} role="alert">{err}</p>}
      {confirming && <ConfirmCancel n={n} busy={busy} err={err} onGo={() => void cancel()} onClose={() => setConfirming(false)} />}
    </div>
  )
}
