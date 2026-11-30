import { test } from "node:test"
import assert from "node:assert/strict"
import { H, layout, W } from "../../app/(app)/plan/graph.ts"

const chain = [{ ref: "A-1", waits: [] }, { ref: "A-2", waits: ["A-1"] }, { ref: "A-3", waits: ["A-2", "A-1"] }]

test("a task sits one column after the longest thing it waits on", () => {
  const { pos } = layout(chain)
  assert.deepEqual(chain.map(n => pos[n.ref].col), [0, 1, 2])
})

test("tasks in one column never overlap, and nothing is placed twice", () => {
  const n = [{ ref: "A", waits: [] }, { ref: "B", waits: [] }, { ref: "C", waits: ["A", "B"] }, { ref: "D", waits: ["A"] }]
  const { pos } = layout(n)
  const cells = Object.values(pos).map(p => `${p.x},${p.y}`)
  assert.equal(new Set(cells).size, n.length)
  const col1 = [pos.C, pos.D].sort((a, b) => a.y - b.y)
  assert.ok(col1[1].y - col1[0].y >= H)
  assert.ok(pos.C.x - pos.A.x >= W)
})

test("a column is ordered by its neighbours, so a straight chain stays level", () => {
  const n = [{ ref: "A", waits: [] }, { ref: "B", waits: [] }, { ref: "C", waits: ["B"] }, { ref: "D", waits: ["A"] }]
  const { pos } = layout(n)
  assert.ok(pos.D.y < pos.C.y)
})

test("links to tasks that aren't shown are ignored", () => {
  const { pos } = layout([{ ref: "A-2", waits: ["A-1"] }])
  assert.equal(pos["A-2"].col, 0)
})

test("a loop from a stale read finishes instead of hanging", () => {
  const { pos } = layout([{ ref: "A", waits: ["B"] }, { ref: "B", waits: ["A"] }])
  assert.equal(Object.keys(pos).length, 2)
})

test("an empty plan has no size, and 5,000 tasks lay out quickly", () => {
  assert.deepEqual(layout([]).pos, {})
  const many = Array.from({ length: 5000 }, (_, i) => ({ ref: `T-${i}`, waits: i % 7 ? [`T-${i - 1}`] : i > 6 ? [`T-${i - 7}`] : [] }))
  const t = performance.now()
  assert.equal(Object.keys(layout(many).pos).length, 5000)
  assert.ok(performance.now() - t < 1000)
})
