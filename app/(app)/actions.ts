"use server"
import { revalidatePath } from "next/cache"
import { after } from "next/server"
import { serverClient } from "@/lib/supabase"
import { runDemo } from "./home/demo"

export type Decision = { kind: "approve" } | { kind: "stop" } | { kind: "send_back"; note: string } | { kind: "answer"; answer: string }
type Saved = { ok: boolean; message?: string }

// Every write here is one SQL function, which checks membership and the task's state. This runs it, refreshes Home and
// the task pages it touched, and turns a transport failure into a message the person can act on.
async function save<T extends Saved>(fn: string, args: Record<string, unknown>,
                                     { tasks = [], failure = "Couldn't save that. Try again." }: { tasks?: string[]; failure?: string } = {}): Promise<T> {
  const { data, error } = await (await serverClient()).rpc(fn, args)
  revalidatePath("/home")
  for (const t of tasks) revalidatePath(`/tasks/${encodeURIComponent(t)}`)
  if (error || !data) {
    console.error(`action: ${fn} failed`, error?.code, error?.message)
    return { ok: false, message: failure } as T
  }
  return data as T
}

// Approve, Stop agent, Send back and Answer.
export async function decide(ws: string, task: string, d: Decision): Promise<Saved> {
  const at = { p_ws: ws, p_task: task }
  return d.kind === "approve" ? save("approve_task", at)
    : d.kind === "stop" ? save("release_task", at)
    : d.kind === "send_back" ? save("send_back_task", { ...at, p_note: d.note })
    : save("answer_question", { ...at, p_answer: d.answer })
}

export type NewTask = { title: string; doneWhen: string; details: string; waitsOn: string; agent: string; priority: number }

// The new-task dialog. agent is an agent id, "me", or "" for any agent.
export async function createTask(ws: string, t: NewTask): Promise<Saved & { ref?: string }> {
  return save("create_task", {
    p_ws: ws, p_title: t.title, p_done_when: t.doneWhen, p_details: t.details, p_priority: t.priority,
    p_assignee_agent: t.agent && t.agent !== "me" ? t.agent : null, p_assign_me: t.agent === "me",
    p_waits_on: t.waitsOn ? [t.waitsOn] : [],
  }, { failure: "Couldn't create it. Try again." })
}

// Edit a task in place. The patch holds only the fields that change; the SQL function decides what a task's state allows.
export async function updateTask(ws: string, task: string, patch: Record<string, string | number>): Promise<Saved> {
  return save("update_task", { p_ws: ws, p_task: task, p_patch: patch }, { tasks: [task] })
}

export async function addComment(ws: string, task: string, text: string): Promise<Saved> {
  return save("add_comment", { p_ws: ws, p_task: task, p_text: text }, { failure: "Couldn't post that. Try again.", tasks: [task] })
}

// Change or cancel several tasks at once. All or nothing, decided in SQL.
export async function bulkUpdate(ws: string, tasks: string[], patch: Record<string, string | number>): Promise<Saved & { count?: number }> {
  return save("bulk_update_tasks", { p_ws: ws, p_tasks: tasks, p_patch: patch })
}
export async function bulkCancel(ws: string, tasks: string[]): Promise<Saved & { count?: number }> {
  return save("bulk_cancel_tasks", { p_ws: ws, p_tasks: tasks }, { failure: "Couldn't cancel them. Try again." })
}

// Cancel a task, or mark done one that is yours. The SQL function frees any agent and moves what waited on it.
export async function cancelTask(ws: string, task: string): Promise<Saved> {
  return save("cancel_task", { p_ws: ws, p_task: task }, { failure: "Couldn't cancel it. Try again.", tasks: [task] })
}
export async function completeTask(ws: string, task: string): Promise<Saved> {
  return save("complete_task", { p_ws: ws, p_task: task }, { tasks: [task] })
}

// "A waits on B" is link(before = B, after = A). The SQL refuses a loop or a task that has started.
export async function linkTasks(ws: string, before: string, after: string): Promise<Saved> {
  return save("link_tasks", { p_ws: ws, p_before: before, p_after: after }, { failure: "Couldn't change that link. Try again.", tasks: [after] })
}
export async function unlinkTasks(ws: string, before: string, after: string): Promise<Saved> {
  return save("unlink_tasks", { p_ws: ws, p_before: before, p_after: after }, { failure: "Couldn't change that link. Try again.", tasks: [after] })
}

// Catch up or dismiss the "Since" line.
export async function markVisit(ws: string) {
  await (await serverClient()).rpc("mark_visit", { p_ws: ws })
  revalidatePath("/home")
}

// Getting started step 1: the demo agent gets a key and works SAA-1 in the background, through the same functions /mcp calls.
// Opening Home runs it once; again is Send back.
export async function startDemo(ws: string, again = false): Promise<{ ok: boolean }> {
  const { data } = await (await serverClient()).rpc("start_demo", { p_ws: ws, p_again: again })
  const r = data as { ok: boolean; key?: string } | null
  if (!r?.ok || !r.key) return { ok: false }
  const key = r.key
  after(() => runDemo(key))
  return { ok: true }
}

// Getting started step 2: "Skip for now".
export async function skipConnect(ws: string) {
  await (await serverClient()).rpc("skip_connect", { p_ws: ws })
  revalidatePath("/home")
}
