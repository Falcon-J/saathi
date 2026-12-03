"use client"
// Which workspace you are in, and a way to make another. Only shown once you have a choice to make, or the button to make one.
import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { createWorkspace, switchWorkspace } from "./workspace-actions"
import s from "./app.module.css"
import { failed } from "@/lib/action-error"

function NewWorkspace({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const router = useRouter()
  const [name, setName] = useState("")
  const [err, setErr] = useState("")
  const [busy, setBusy] = useState(false)
  useEffect(() => { ref.current?.showModal() }, [])
  const go = async () => {
    if (!name.trim()) return setErr("Give it a name.")
    setBusy(true)
    const r = await createWorkspace(name).catch(failed("Couldn't make it. Try again."))
    setBusy(false)
    if (!r.ok) return setErr(r.message ?? "Couldn't make it. Try again.")
    ref.current?.close()
    router.push("/home"); router.refresh()
  }
  return (
    <dialog ref={ref} className={s.dlg} aria-labelledby="nw-l" onClose={onClose} onMouseDown={e => { if (e.target === e.currentTarget) ref.current?.close() }}>
      <form onSubmit={e => { e.preventDefault(); void go() }}>
        <div className={s["d-hd"]}><span id="nw-l">New workspace</span></div>
        <div className={s["d-bd"]}>
          <label htmlFor="nw-name">Workspace name</label>
          <input className={s.in} id="nw-name" value={name} maxLength={40} autoComplete="off" autoFocus aria-invalid={!!err} aria-describedby="nw-err" onChange={e => { setName(e.target.value); setErr("") }} />
          <p className={s.err} id="nw-err" role="alert">{err}</p>
          <p className={s.calm}>It starts empty, and you are its owner. Your other workspaces stay as they are.</p>
        </div>
        <div className={s["d-ft"]}>
          <button className={`${s.btn} ${s["btn-line"]}`} type="button" onClick={() => ref.current?.close()}>Cancel</button>
          <button className={`${s.btn} ${s["btn-ink"]}`} type="submit" disabled={busy}>Create workspace</button>
        </div>
      </form>
    </dialog>
  )
}

export function Switcher({ current, all }: { current: string; all: { id: string; name: string }[] }) {
  const router = useRouter()
  const [adding, setAdding] = useState(false)
  return (
    <div className={s.wsw}>
      {all.length > 1
        ? <select aria-label="Workspace" value={current} onChange={async e => { if ((await switchWorkspace(e.target.value)).ok) { router.push("/home"); router.refresh() } }}>
            {all.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
          </select>
        : <span className={s.wsn}>{all[0]?.name}</span>}
      <button className={`${s.btn} ${s["btn-ghost"]}`} type="button" onClick={() => setAdding(true)}>New workspace</button>
      {adding && <NewWorkspace onClose={() => setAdding(false)} />}
    </div>
  )
}
