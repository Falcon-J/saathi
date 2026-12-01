// Find, filter and sort the rows Home already holds. Plain functions so they can be tested without a page.
export type FilterRow = {
  ref: string; title: string; group: string; agent: string | null; mine: boolean
  priority: number; created_at: string; updated_at: string
}
export type Sort = "default" | "priority" | "new" | "updated"
export type Filters = { q: string; group: string; agent: string; priority: number; sort: Sort }

export const NO_FILTERS: Filters = { q: "", group: "", agent: "", priority: 0, sort: "default" }

// Sorting alone doesn't narrow the list, so it doesn't count as a filter.
export const filtering = (f: Filters) => !!(f.q.trim() || f.group || f.agent || f.priority)

// agent: "" any, "me" yours, "none" nobody, else an agent's name. priority: the lowest level to show, 0 for all.
export function filterRows<T extends FilterRow>(rows: T[], f: Filters): T[] {
  const q = f.q.trim().toLowerCase()
  const out = rows.filter(t =>
    (!q || t.ref.toLowerCase().includes(q) || t.title.toLowerCase().includes(q))
    && (!f.group || t.group === f.group)
    && (!f.agent || (f.agent === "me" ? t.mine : f.agent === "none" ? !t.agent && !t.mine : t.agent === f.agent))
    && t.priority >= f.priority)
  // Array.sort is stable, so the sections keep their own order when two rows tie.
  if (f.sort === "priority") out.sort((a, b) => b.priority - a.priority)
  else if (f.sort === "new") out.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
  else if (f.sort === "updated") out.sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at))
  return out
}
