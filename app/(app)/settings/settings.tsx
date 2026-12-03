"use client"
// Settings from settings-v1: the workspace name, people and roles, and invites. Only owners can change things.
// Remove and Cancel wait 5 s so Undo can stop them. Each invite is also emailed when Resend is set up; the link can always be shared by hand.
import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { useLive } from "../live"
import { settingsAction, type Link, type Result, type SettingsAction } from "./actions"
import s from "../app.module.css"
import c from "./settings.module.css"
import { failed } from "@/lib/action-error"
import { Local } from "../local"

export type View = {
  name: string; role: "owner" | "member"
  people: { id: string; name: string; email: string; role: "owner" | "member"; me: boolean }[]
  invites: { id: string; email: string; sent_at: string; days_left: number }[]
}
const initials = (x: string) => x.split(/[\s@.]/).filter(Boolean).slice(0, 2).map(w => w[0]).join("").toUpperCase()
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/
const since = (at: string) => { const d = Math.floor((Date.now() - Date.parse(at)) / 864e5); return d < 1 ? "Sent today" : d === 1 ? "Sent yesterday" : `Sent ${d} days ago` }

function Leave({ name, onLeave, onClose }: { name: string; onLeave: () => Promise<string | null>; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => { ref.current?.showModal() }, [])
  const go = async () => { setBusy(true); const e = await onLeave(); setBusy(false); if (e) setErr(e) }
  return (
    <dialog ref={ref} className={s.dlg} aria-labelledby="lv-l" onClose={onClose} onMouseDown={e => { if (e.target === e.currentTarget) ref.current?.close() }}>
      <div className={s["d-hd"]}><span id="lv-l">Leave {name}?</span></div>
      <div className={s["d-bd"]}>
        <ul className={s.cancel}>
          <li>You lose access to its tasks, agents and Activity.</li>
          <li>Tasks assigned to you become unassigned.</li>
          <li>An owner has to invite you again to come back.</li>
        </ul>
        {err && <p className={s.err} role="alert">{err}</p>}
      </div>
      <div className={s["d-ft"]}>
        <button className={`${s.btn} ${s["btn-line"]}`} type="button" autoFocus onClick={() => ref.current?.close()}>Stay</button>
        <button className={`${s.btn} ${s["btn-ink"]}`} type="button" disabled={busy} onClick={() => void go()}>Leave workspace</button>
      </div>
    </dialog>
  )
}

function Delete({ name, onDelete, onClose }: { name: string; onDelete: (typed: string) => Promise<string | null>; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const [typed, setTyped] = useState("")
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => { ref.current?.showModal() }, [])
  const go = async () => { setBusy(true); const e = await onDelete(typed); setBusy(false); if (e) setErr(e) }
  return (
    <dialog ref={ref} className={s.dlg} aria-labelledby="dw-l" onClose={onClose} onMouseDown={e => { if (e.target === e.currentTarget) ref.current?.close() }}>
      <form onSubmit={e => { e.preventDefault(); if (typed.trim() === name) void go() }}>
        <div className={s["d-hd"]}><span id="dw-l">Delete {name}?</span></div>
        <div className={s["d-bd"]}>
          <ul className={s.cancel}>
            <li>Its tasks, agents, invites and history are deleted for everyone in it.</li>
            <li>Agent keys stop working.</li>
            <li>You can&apos;t bring it back.</li>
          </ul>
          <label htmlFor="dw-name">Type the workspace name to confirm</label>
          <input className={s.in} id="dw-name" value={typed} autoComplete="off" autoFocus onChange={e => { setTyped(e.target.value); setErr(null) }} />
          {err && <p className={s.err} role="alert">{err}</p>}
        </div>
        <div className={s["d-ft"]}>
          <button className={`${s.btn} ${s["btn-line"]}`} type="button" onClick={() => ref.current?.close()}>Keep it</button>
          <button className={`${s.btn} ${s["btn-ink"]}`} type="submit" disabled={busy || typed.trim() !== name}>Delete workspace</button>
        </div>
      </form>
    </dialog>
  )
}

export function Settings({ ws, view, at }: { ws: string; view: View; at: string }) {
  const { offline, retryIn, retry } = useLive(ws)
  const owner = view.role === "owner"
  const [name, setName] = useState(view.name)
  const [saved, setSaved] = useState(false)
  const me = view.people.find(p => p.me)
  const router = useRouter()
  const [mine, setMine] = useState(me?.name ?? "")
  const [mineSaved, setMineSaved] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [inviting, setInviting] = useState(false)
  const [emails, setEmails] = useState("")
  const [err, setErr] = useState("")
  const [links, setLinks] = useState<Link[]>([])
  const [emailed, setEmailed] = useState<string[]>([])
  const [hidden, setHidden] = useState<string[]>([])
  const [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(null)
  const timer = useRef(0)
  const note = (text: string, undo?: () => void) => { clearTimeout(timer.current); setToast({ text, undo }); timer.current = window.setTimeout(() => setToast(null), 5000) }
  const call = (a: SettingsAction): Promise<Result> => settingsAction(ws, a).catch(failed("Couldn't save that. Try again."))
  const fail = (r: Result) => note(r.message ?? "Couldn't save that. Try again.")
  const copy = (url: string) => void navigator.clipboard?.writeText(url).catch(() => {})

  // Wait 5 s, then act, unless Undo brings the row back first. Reloading or closing the tab inside the 5 s drops it, which is the safe way to fail.
  const later = (id: string, text: string, a: SettingsAction) => {
    setHidden(h => [...h, id])
    const t = window.setTimeout(async () => {
      const r = await call(a)
      if (!r.ok) { setHidden(h => h.filter(x => x !== id)); fail(r) }
    }, 5000)
    note(text, () => { clearTimeout(t); setHidden(h => h.filter(x => x !== id)); setToast(null) })
  }

  const rename = async () => {
    const r = await call({ kind: "rename", name })
    if (r.ok) { setName(r.name ?? name); setSaved(true) } else fail(r)
  }
  const saveMine = async () => {
    const r = await call({ kind: "myname", name: mine })
    if (r.ok) { setMine(r.name ?? mine); setMineSaved(true) } else fail(r)
  }
  const leave = async () => {
    const r = await call({ kind: "leave" })
    if (!r.ok) return r.message ?? "Couldn't save that. Try again."
    router.push("/home"); router.refresh()
    return null
  }
  const remove = async (typed: string) => {
    const r = await call({ kind: "delete", name: typed })
    if (!r.ok) return r.message ?? "Couldn't delete it. Try again."
    router.push("/home"); router.refresh()
    return null
  }
  const send = async () => {
    const list = emails.split(/[,\s]+/).filter(Boolean)
    if (!list.length) return setErr("Add at least one email.")
    const wrong = list.find(x => !EMAIL.test(x))
    if (wrong) return setErr(`"${wrong}" isn't a full email address.`)
    const r = await call({ kind: "invite", emails: list })
    if (!r.ok) return setErr(r.message ?? "Couldn't save that. Try again.")
    setLinks(r.links ?? []); setEmailed(r.emailed ?? []); setInviting(false); setEmails(""); setErr("")
  }
  const resend = async (id: string, email: string) => {
    const r = await call({ kind: "resend", invite: id })
    if (!r.ok || !r.links?.[0]) return fail(r)
    copy(r.links[0].url)
    note(r.emailed?.length ? `New invite emailed to ${email}, and the link is copied. It works for 7 days.` : `New link for ${email} copied. It works for 7 days.`)
  }
  const role = async (id: string, who: string, to: "owner" | "member") => {
    const r = await call({ kind: "role", user: id, role: to })
    note(r.ok ? `${who} is now ${to === "owner" ? "an owner" : "a member"}` : r.message ?? "Couldn't save that. Try again.")
  }
  const off = offline

  const lead = emailed.length === links.length ? "Invites emailed. You can also share the links yourself."
    : emailed.length ? `Emailed ${emailed.length} of ${links.length}. Share the rest by hand.` : links.length === 1 ? "Share this link." : "Share these links."
  const people = view.people.filter(p => !hidden.includes(p.id))
  const invites = view.invites.filter(i => !hidden.includes(i.id))
  return (
    <>
      <header className={s.tb}><h1>Settings</h1></header>
      <div className={c.scroll}>
        <div className={c.wrap}>
          {offline && (
            <div className={s.off} role="status">
              <p suppressHydrationWarning>Can&apos;t reach Saathi. Showing settings from <Local>{() => new Date(at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</Local>.</p>
              <span className={s.mono}>Trying again in {retryIn} s</span>
              <button className={`${s.btn} ${s["btn-line"]}`} type="button" onClick={retry}>Retry now</button>
            </div>
          )}
          <section className={c.blk} aria-labelledby="h-ws">
            <div className={c.bh}><div><h2 id="h-ws">Workspace</h2><p>Everyone in it sees this name.</p></div></div>
            <label className={c.lbl} htmlFor="ws-name">Name</label>
            <form className={c.fld} onSubmit={e => { e.preventDefault(); void rename() }}>
              <input className={c.in} id="ws-name" value={name} maxLength={40} autoComplete="off" readOnly={!owner} onChange={e => { setName(e.target.value); setSaved(false) }} />
              {owner && <button className={`${s.btn} ${s["btn-line"]}`} type="submit" disabled={off || !name.trim() || name.trim() === view.name}>Save</button>}
              {saved && <span className={c.saved} role="status">Saved</span>}
            </form>
            {!owner && <p className={c.hint}>Only owners can change this.</p>}
          </section>

          <section className={c.blk} aria-labelledby="h-me">
            <div className={c.bh}><div><h2 id="h-me">You</h2><p>Your name shows on tasks you approve and in Activity.</p></div></div>
            <label className={c.lbl} htmlFor="my-name">Your name</label>
            <form className={c.fld} onSubmit={e => { e.preventDefault(); void saveMine() }}>
              <input className={c.in} id="my-name" value={mine} maxLength={80} autoComplete="off" onChange={e => { setMine(e.target.value); setMineSaved(false) }} />
              <button className={`${s.btn} ${s["btn-line"]}`} type="submit" disabled={off || !mine.trim() || mine.trim() === me?.name}>Update name</button>
              {mineSaved && <span className={c.saved} role="status">Name updated</span>}
            </form>
            <p className={c.hint}>
              <button className={`${s.btn} ${s["btn-ghost"]}`} type="button" disabled={off} onClick={() => setLeaving(true)}>Leave workspace</button>
              {owner && <button className={`${s.btn} ${s["btn-ghost"]}`} type="button" disabled={off} onClick={() => setDeleting(true)}>Delete workspace</button>}
            </p>
          </section>

          <section className={c.blk} aria-labelledby="h-pp">
            <div className={c.bh}>
              <div><h2 id="h-pp">People <span className={s.mono}>{people.length}</span></h2><p>People approve work. Agents live on the Agents page.</p></div>
              {owner && !inviting && <button className={`${s.btn} ${s["btn-ink"]}`} type="button" onClick={() => { setInviting(true); setLinks([]) }}>Invite</button>}
            </div>
            {inviting && (
              <form className={c.inv} onSubmit={e => { e.preventDefault(); void send() }} noValidate>
                <label className={c.lbl0} htmlFor="emails">Emails, separated by commas</label>
                <div className={c.fld}>
                  <input className={`${c.in} ${err ? c.bad : ""}`} id="emails" type="text" inputMode="email" placeholder="asha@example.com" autoComplete="off" autoFocus
                         value={emails} aria-invalid={!!err} aria-describedby="inv-err" onChange={e => { setEmails(e.target.value); setErr("") }} />
                  <button className={`${s.btn} ${s["btn-ink"]}`} type="submit" disabled={off}>Create invites</button>
                  <button className={`${s.btn} ${s["btn-ghost"]}`} type="button" onClick={() => { setInviting(false); setErr(""); setEmails("") }}>Cancel</button>
                </div>
                <p className={c.err} id="inv-err" role="alert">{err}</p>
                <p className={c.hint}>Each person gets an email with their link. It works for 7 days, and only for that email.</p>
              </form>
            )}
            {links.length > 0 && (
              <div className={c.inv} role="status" aria-label="Invite links">
                <p className={c.lbl0}>{lead} Each works for 7 days and only for its email.</p>
                <ul className={c.links}>{links.map(l => (
                  <li key={l.email}><b>{l.email}</b><code>{l.url}</code>
                    <button className={`${s.btn} ${s["btn-line"]}`} type="button" aria-label={`Copy link for ${l.email}`} onClick={() => { copy(l.url); note(`Link for ${l.email} copied.`) }}>Copy link</button></li>))}
                </ul>
                <button className={`${s.btn} ${s["btn-ghost"]}`} type="button" onClick={() => { setLinks([]); setEmailed([]) }}>Done</button>
              </div>
            )}
            <ul className={c.rows}>{people.map(p => (
              <li key={p.id}>
                <span className={c.av} aria-hidden="true">{initials(p.name)}</span>
                <span className={c.who}><b>{p.name}{p.me ? " (you)" : ""}</b><span>{p.email}</span></span>
                <span className={c.act}>
                  {p.me || !owner ? <span className={c.role}>{p.role === "owner" ? "Owner" : "Member"}</span> : <>
                    <label className={c.sr} htmlFor={`r-${p.id}`}>Role for {p.name}</label>
                    <select className={c.sel} id={`r-${p.id}`} value={p.role} disabled={off} onChange={e => void role(p.id, p.name, e.target.value as "owner" | "member")}>
                      <option value="member">Member</option><option value="owner">Owner</option>
                    </select>
                    <button className={`${s.btn} ${s["btn-ghost"]}`} type="button" disabled={off} aria-label={`Remove ${p.name}`}
                            onClick={() => later(p.id, `Removed ${p.name}`, { kind: "remove", user: p.id })}>Remove</button>
                  </>}
                </span>
              </li>))}
            </ul>
          </section>

          <section className={c.blk} aria-labelledby="h-iv">
            <div className={c.bh}><div><h2 id="h-iv">Invites <span className={s.mono}>{invites.length || ""}</span></h2><p>Waiting for them to join. Each invite ends after 7 days.</p></div></div>
            <ul className={c.rows}>{invites.length ? invites.map(i => (
              <li key={i.id}>
                <span className={`${c.av} ${c.wait}`} aria-hidden="true">{initials(i.email)}</span>
                <span className={c.who}><b>{i.email}</b><span><span className={c.waiting}>Waiting</span> · {since(i.sent_at)} · {i.days_left === 1 ? "1 day left" : `${i.days_left} days left`}</span></span>
                {owner && <span className={c.act}>
                  <button className={`${s.btn} ${s["btn-line"]}`} type="button" disabled={off} aria-label={`Resend invite to ${i.email}`} onClick={() => void resend(i.id, i.email)}>Resend</button>
                  <button className={`${s.btn} ${s["btn-ghost"]}`} type="button" disabled={off} aria-label={`Cancel invite for ${i.email}`}
                          onClick={() => later(i.id, `Invite for ${i.email} cancelled`, { kind: "cancel", invite: i.id })}>Cancel</button>
                </span>}
              </li>)) : <li className={c.empty}>No open invites.</li>}
            </ul>
          </section>
        </div>
      </div>
      {deleting && <Delete name={view.name} onDelete={remove} onClose={() => setDeleting(false)} />}
      {leaving && <Leave name={view.name} onLeave={leave} onClose={() => setLeaving(false)} />}
      <div className={`${s.toast} ${toast ? s.on : ""}`} role="status">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>
        <span>{toast?.text}</span>
        {toast?.undo && <button className={s.btn} type="button" onClick={toast.undo}>Undo</button>}
      </div>
    </>
  )
}
