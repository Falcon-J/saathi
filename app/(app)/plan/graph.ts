// Our own layered layout (plan/plan-page-production-notes.md): a task's column is its longest path from the start,
// then two sweeps reorder each column by its neighbours to cut crossings. It is linear in tasks and links, so a
// thousand tasks take a few milliseconds where a general graph layout takes seconds.
export const W = 252, H = 68, GX = 72, GY = 16, PAD = 48
export type Node = { ref: string; waits: string[] }
export type Layout = { pos: Record<string, { x: number; y: number; col: number }>; width: number; height: number }

export function layout(nodes: Node[]): Layout {
  const byRef = new Map(nodes.map(n => [n.ref, n]))
  const waits = (n: Node) => n.waits.filter(r => byRef.has(r))
  const col: Record<string, number> = {}
  // A loop can't be saved, but a stale read must not hang the page: a task met again while still being ranked counts as column 0.
  const rank = (n: Node, open = new Set<string>()): number => {
    if (col[n.ref] !== undefined) return col[n.ref]
    if (open.has(n.ref)) return 0
    open.add(n.ref)
    const c = Math.max(-1, ...waits(n).map(r => rank(byRef.get(r)!, open))) + 1
    open.delete(n.ref)
    return col[n.ref] = c
  }
  nodes.forEach(n => rank(n))
  const cols: Node[][] = Array.from({ length: Math.max(-1, ...nodes.map(n => col[n.ref])) + 1 }, () => [])
  nodes.forEach(n => cols[col[n.ref]].push(n))
  const unlocks: Record<string, string[]> = {}
  nodes.forEach(n => waits(n).forEach(r => (unlocks[r] ||= []).push(n.ref)))
  const order: Record<string, number> = {}
  const index = () => cols.forEach(c => c.forEach((n, i) => order[n.ref] = i))
  const mean = (refs: string[], fallback: number) => refs.length ? refs.reduce((s, r) => s + order[r], 0) / refs.length : fallback
  index()
  // Down the columns by what each task waits on, then back up by what it unlocks. Ties keep their order.
  for (const sweep of [1, -1]) {
    const from = sweep === 1 ? 1 : cols.length - 2
    for (let c = from; c >= 0 && c < cols.length; c += sweep) {
      const key = (n: Node) => mean(sweep === 1 ? waits(n) : unlocks[n.ref] ?? [], order[n.ref])
      const k = new Map(cols[c].map(n => [n.ref, key(n)]))
      cols[c].sort((a, b) => k.get(a.ref)! - k.get(b.ref)! || order[a.ref] - order[b.ref])
      cols[c].forEach((n, i) => order[n.ref] = i)
    }
  }
  const pos: Layout["pos"] = {}
  cols.forEach((c, i) => c.forEach((n, j) => pos[n.ref] = { x: PAD + i * (W + GX), y: PAD + j * (H + GY), col: i }))
  const rows = Math.max(0, ...cols.map(c => c.length))
  return { pos, width: nodes.length ? PAD * 2 + cols.length * W + (cols.length - 1) * GX : 0, height: nodes.length ? PAD * 2 + rows * H + (rows - 1) * GY : 0 }
}
