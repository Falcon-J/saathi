// A due date is a day, not a moment. Whether it is late depends on the viewer's own day, so it is decided in the browser.
export type Due = "overdue" | "today" | "soon" | "later"

export const todayLocal = (now = new Date()) =>
  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`

// ISO days compare as text. "soon" is tomorrow.
export function dueState(due: string, today: string): Due {
  if (due < today) return "overdue"
  if (due === today) return "today"
  const t = new Date(`${today}T12:00:00`); t.setDate(t.getDate() + 1)
  return due === todayLocal(t) ? "soon" : "later"
}

export function dueLabel(due: string, today: string) {
  const s = dueState(due, today)
  if (s === "today") return "Due today"
  if (s === "soon") return "Due tomorrow"
  const d = new Date(`${due}T12:00:00`).toLocaleDateString([], { month: "short", day: "numeric" })
  return s === "overdue" ? `Overdue · ${d}` : `Due ${d}`
}
