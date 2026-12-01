import { test } from "node:test"
import assert from "node:assert/strict"
import { dueState, dueLabel, todayLocal } from "../../app/(app)/home/due.ts"

test("a due day is overdue before today, today on it, soon the day after", () => {
  assert.equal(dueState("2026-12-01", "2026-12-02"), "overdue")
  assert.equal(dueState("2026-12-02", "2026-12-02"), "today")
  assert.equal(dueState("2026-12-03", "2026-12-02"), "soon")
  assert.equal(dueState("2026-12-04", "2026-12-02"), "later")
})
test("tomorrow is found across a month end", () => {
  assert.equal(dueState("2027-01-01", "2026-12-31"), "soon")
})
test("labels say what it means", () => {
  assert.equal(dueLabel("2026-12-02", "2026-12-02"), "Due today")
  assert.equal(dueLabel("2026-12-03", "2026-12-02"), "Due tomorrow")
  assert.match(dueLabel("2026-11-30", "2026-12-02"), /^Overdue · /)
})
test("today is the local day", () => {
  assert.equal(todayLocal(new Date(2026, 0, 5, 23, 59)), "2026-01-05")
})
