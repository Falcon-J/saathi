"use client"
// Add a comment to a task. It joins the task's history, where everyone in the workspace sees it.
import { useState } from "react"
import { addComment } from "../actions"
import s from "../app.module.css"
import { failed } from "@/lib/action-error"

export function CommentBox({ ws, task, offline, onMessage }: { ws: string; task: string; offline: boolean; onMessage: (text: string) => void }) {
  const [text, setText] = useState("")
  const [err, setErr] = useState("")
  const [busy, setBusy] = useState(false)
  const send = async () => {
    if (!text.trim()) return setErr("Write something first.")
    setBusy(true)
    const r = await addComment(ws, task, text).catch(failed("Couldn't post that. Try again."))
    setBusy(false)
    if (!r.ok) return setErr(r.message ?? "Couldn't post that. Try again.")
    setText(""); setErr(""); onMessage(`Commented on ${task}.`)
  }
  return (
    <form className={s.cmt} onSubmit={e => { e.preventDefault(); void send() }}
          onKeyDown={e => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); e.currentTarget.requestSubmit() } }}>
      <textarea aria-label="Add a comment" placeholder="Add a comment" value={text} maxLength={2000} aria-invalid={!!err}
                aria-describedby="cmt-err" onChange={e => { setText(e.target.value); setErr("") }} />
      <p className={s.err} id="cmt-err" role="alert">{err}</p>
      <button className={`${s.btn} ${s["btn-line"]}`} type="submit" disabled={busy || offline}>Comment</button>
    </form>
  )
}
