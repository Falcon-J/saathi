"use client"
// Search, filter and sort for Home's list. "/" jumps to the search box.
import type { RefObject } from "react"
import { NO_FILTERS, filtering, type Filters, type Sort } from "./filter"
import s from "../app.module.css"

const GROUPS: [string, string][] = [["you", "Needs you"], ["work", "Working"], ["wait", "Waiting"], ["done", "Done"]]
const LEVELS: [number, string][] = [[1, "Low and up"], [2, "Normal and up"], [3, "High and up"], [4, "Urgent"]]
const SORTS: [Sort, string][] = [["default", "Default order"], ["priority", "Priority"], ["new", "Newest"], ["updated", "Recently updated"]]

export function FilterBar({ f, set, agents, inputRef, count }: {
  f: Filters; set: (f: Filters) => void; agents: string[]; inputRef: RefObject<HTMLInputElement | null>; count: number
}) {
  const on = filtering(f)
  return (
    <div className={s.fl} role="search" aria-label="Find tasks">
      <input ref={inputRef} className={s.in} type="search" value={f.q} placeholder="Search tasks" aria-label="Search tasks" autoComplete="off"
             onChange={e => set({ ...f, q: e.target.value })} />
      <select aria-label="Status" value={f.group} onChange={e => set({ ...f, group: e.target.value })}>
        <option value="">Any status</option>{GROUPS.map(([g, n]) => <option key={g} value={g}>{n}</option>)}</select>
      <select aria-label="Assigned to" value={f.agent} onChange={e => set({ ...f, agent: e.target.value })}>
        <option value="">Anyone</option><option value="me">Mine</option><option value="none">Nobody</option>
        {agents.map(n => <option key={n} value={n}>{n}</option>)}</select>
      <select aria-label="Filter by priority" value={f.priority} onChange={e => set({ ...f, priority: Number(e.target.value) })}>
        <option value={0}>Any priority</option>{LEVELS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select>
      <select aria-label="Sort by" value={f.sort} onChange={e => set({ ...f, sort: e.target.value as Sort })}>
        {SORTS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select>
      {on && <button className={`${s.btn} ${s["btn-ghost"]}`} type="button" onClick={() => set({ ...NO_FILTERS, sort: f.sort })}>Clear</button>}
      <span className={s.sr} role="status">{on ? `${count} ${count === 1 ? "task matches" : "tasks match"}` : ""}</span>
    </div>
  )
}
