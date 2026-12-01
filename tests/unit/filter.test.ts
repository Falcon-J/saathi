import { test } from "node:test"
import assert from "node:assert/strict"
import { filterRows, filtering, NO_FILTERS, type FilterRow } from "../../app/(app)/home/filter.ts"

const row = (ref: string, over: Partial<FilterRow> = {}): FilterRow => ({
  ref, title: `Task ${ref}`, group: "wait", agent: null, mine: false, priority: 0,
  created_at: "2026-12-01T10:00:00Z", updated_at: "2026-12-01T10:00:00Z", ...over })
const rows = [
  row("SAA-1", { title: "Fix the typo", group: "you", agent: "claude-code", priority: 2 }),
  row("SAA-2", { title: "Add changelog", mine: true, priority: 4, created_at: "2026-12-01T12:00:00Z" }),
  row("SAA-3", { title: "Write docs", group: "work", agent: "cursor", updated_at: "2026-12-01T15:00:00Z" }),
]
const refs = (r: FilterRow[]) => r.map(t => t.ref)

test("search matches the ref or the title, ignoring case", () => {
  assert.deepEqual(refs(filterRows(rows, { ...NO_FILTERS, q: "TYPO" })), ["SAA-1"])
  assert.deepEqual(refs(filterRows(rows, { ...NO_FILTERS, q: "saa-3" })), ["SAA-3"])
})
test("status, agent and priority narrow the list together", () => {
  assert.deepEqual(refs(filterRows(rows, { ...NO_FILTERS, group: "work" })), ["SAA-3"])
  assert.deepEqual(refs(filterRows(rows, { ...NO_FILTERS, agent: "me" })), ["SAA-2"])
  assert.deepEqual(refs(filterRows(rows, { ...NO_FILTERS, agent: "cursor" })), ["SAA-3"])
  assert.deepEqual(refs(filterRows(rows, { ...NO_FILTERS, agent: "none" })), [])
  assert.deepEqual(refs(filterRows(rows, { ...NO_FILTERS, priority: 3 })), ["SAA-2"])
  assert.deepEqual(refs(filterRows(rows, { ...NO_FILTERS, priority: 2, group: "you" })), ["SAA-1"])
})
test("sorting reorders without dropping rows, and ties keep their order", () => {
  assert.deepEqual(refs(filterRows(rows, { ...NO_FILTERS, sort: "priority" })), ["SAA-2", "SAA-1", "SAA-3"])
  assert.deepEqual(refs(filterRows(rows, { ...NO_FILTERS, sort: "new" })), ["SAA-2", "SAA-1", "SAA-3"])
  assert.deepEqual(refs(filterRows(rows, { ...NO_FILTERS, sort: "updated" })), ["SAA-3", "SAA-1", "SAA-2"])
  assert.deepEqual(refs(filterRows(rows, NO_FILTERS)), ["SAA-1", "SAA-2", "SAA-3"])
})
test("only narrowing counts as filtering", () => {
  assert.equal(filtering(NO_FILTERS), false)
  assert.equal(filtering({ ...NO_FILTERS, sort: "priority" }), false)
  assert.equal(filtering({ ...NO_FILTERS, q: " " }), false)
  assert.equal(filtering({ ...NO_FILTERS, priority: 1 }), true)
})
