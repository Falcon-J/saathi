"use server"
import { revalidatePath } from "next/cache"
import { after } from "next/server"
import { serverClient } from "@/lib/supabase"
import { runDemo } from "./home/demo"

export type Decision = { kind: "approve" } | { kind: "stop" } | { kind: "send_back"; note: string } | { kind: "answer"; answer: string }

// Approve, Stop agent, Send back and Answer. Each is one SQL function, which checks membership and the task's state.
export async function decide(ws: string, task: string, d: Decision): Promise<{ ok: boolean; message?: string }> {
  const supabase = await serverClient()
  const { data, error } =
    d.kind === "approve" ? await supabase.rpc("approve_task", { p_ws: ws, p_task: task })
    : d.kind === "stop" ? await supabase.rpc("release_task", { p_ws: ws, p_task: task })
    : d.kind === "send_back" ? await supabase.rpc("send_back_task", { p_ws: ws, p_task: task, p_note: d.note })
    : await supabase.rpc("answer_question", { p_ws: ws, p_task: task, p_answer: d.answer })
  revalidatePath("/home")
  if (error || !data) return { ok: false, message: "Couldn't save that. Try again." }
  return data as { ok: boolean; message?: string }
}

export type NewTask = { title: string; doneWhen: string; details: string; waitsOn: string; agent: string; priority: number }

// The new-task dialog. agent is an agent id, "me", or "" for any agent.
export async function createTask(ws: string, t: NewTask): Promise<{ ok: boolean; ref?: string; message?: string }> {
  const supabase = await serverClient()
  const { data, error } = await supabase.rpc("create_task", {
    p_ws: ws, p_title: t.title, p_done_when: t.doneWhen, p_details: t.details, p_priority: t.priority,
    p_assignee_agent: t.agent && t.agent !== "me" ? t.agent : null, p_assign_me: t.agent === "me",
    p_waits_on: t.waitsOn ? [t.waitsOn] : [],
  })
  revalidatePath("/home")
  if (error || !data) return { ok: false, message: "Couldn't create it. Try again." }
  return data as { ok: boolean; ref?: string; message?: string }
}

// Edit a task in place. The patch holds only the fields that change; the SQL function decides what a task's state allows.
export async function updateTask(ws: string, task: string, patch: Record<string, string | number>): Promise<{ ok: boolean; message?: string }> {
  const { data, error } = await (await serverClient()).rpc("update_task", { p_ws: ws, p_task: task, p_patch: patch })
  revalidatePath("/home")
  revalidatePath(`/tasks/${encodeURIComponent(task)}`)
  if (error || !data) return { ok: false, message: "Couldn't save that. Try again." }
  return data as { ok: boolean; message?: string }
}

// Add a comment to a task's history.
export async function addComment(ws: string, task: string, text: string): Promise<{ ok: boolean; message?: string }> {
  const { data, error } = await (await serverClient()).rpc("add_comment", { p_ws: ws, p_task: task, p_text: text })
  revalidatePath("/home")
  revalidatePath(`/tasks/${encodeURIComponent(task)}`)
  if (error || !data) return { ok: false, message: "Couldn't post that. Try again." }
  return data as { ok: boolean; message?: string }
}

// Change or cancel several tasks at once. All or nothing, decided in SQL.
export async function bulkUpdate(ws: string, tasks: string[], patch: Record<string, string | number>): Promise<{ ok: boolean; message?: string; count?: number }> {
  const { data, error } = await (await serverClient()).rpc("bulk_update_tasks", { p_ws: ws, p_tasks: tasks, p_patch: patch })
  revalidatePath("/home")
  if (error || !data) return { ok: false, message: "Couldn't save that. Try again." }
  return data as { ok: boolean; message?: string; count?: number }
}
export async function bulkCancel(ws: string, tasks: string[]): Promise<{ ok: boolean; message?: string; count?: number }> {
  const { data, error } = await (await serverClient()).rpc("bulk_cancel_tasks", { p_ws: ws, p_tasks: tasks })
  revalidatePath("/home")
  if (error || !data) return { ok: false, message: "Couldn't cancel them. Try again." }
  return data as { ok: boolean; message?: string; count?: number }
}

// Cancel a task, or mark done one that is yours. The SQL function frees any agent and moves what waited on it.
export async function cancelTask(ws: string, task: string): Promise<{ ok: boolean; message?: string }> {
  const { data, error } = await (await serverClient()).rpc("cancel_task", { p_ws: ws, p_task: task })
  revalidatePath("/home")
  revalidatePath(`/tasks/${encodeURIComponent(task)}`)
  if (error || !data) return { ok: false, message: "Couldn't cancel it. Try again." }
  return data as { ok: boolean; message?: string }
}
export async function completeTask(ws: string, task: string): Promise<{ ok: boolean; message?: string }> {
  const { data, error } = await (await serverClient()).rpc("complete_task", { p_ws: ws, p_task: task })
  revalidatePath("/home")
  revalidatePath(`/tasks/${encodeURIComponent(task)}`)
  if (error || !data) return { ok: false, message: "Couldn't save that. Try again." }
  return data as { ok: boolean; message?: string }
}

// "A waits on B" is link(before = B, after = A). Both are one SQL call, and the SQL refuses a loop or a task that has started.
export async function linkTasks(ws: string, before: string, after: string): Promise<{ ok: boolean; message?: string }> {
  const { data, error } = await (await serverClient()).rpc("link_tasks", { p_ws: ws, p_before: before, p_after: after })
  revalidatePath("/home")
  revalidatePath(`/tasks/${encodeURIComponent(after)}`)
  if (error || !data) return { ok: false, message: "Couldn't change that link. Try again." }
  return data as { ok: boolean; message?: string }
}
export async function unlinkTasks(ws: string, before: string, after: string): Promise<{ ok: boolean; message?: string }> {
  const { data, error } = await (await serverClient()).rpc("unlink_tasks", { p_ws: ws, p_before: before, p_after: after })
  revalidatePath("/home")
  revalidatePath(`/tasks/${encodeURIComponent(after)}`)
  if (error || !data) return { ok: false, message: "Couldn't change that link. Try again." }
  return data as { ok: boolean; message?: string }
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
