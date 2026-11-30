import { execFileSync } from "node:child_process"
import { expect } from "@playwright/test"

const local = process.env.SUPABASE_DB_URL && process.env.MAILPIT_URL
  ? {}
  : JSON.parse(execFileSync("npx", ["-y", "supabase", "status", "-o", "json"], { encoding: "utf8" }))
const dbUrl: string = process.env.SUPABASE_DB_URL ?? local.DB_URL
const mailpit: string = process.env.MAILPIT_URL ?? local.MAILPIT_URL

export const sql = (q: string) => execFileSync("psql", [dbUrl, "-v", "ON_ERROR_STOP=1", "-Atqc", q], { encoding: "utf8" }).trim()

// The newest sign-in link Mailpit holds for this address, waiting for it to arrive.
export async function signInLink(email: string, after: number) {
  let link = ""
  await expect(async () => {
    const list = await (await fetch(`${mailpit}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`)).json()
    const latest = list.messages.find((m: { Created: string }) => Date.parse(m.Created) >= after - 1000)
    expect(latest).toBeTruthy()
    const message = await (await fetch(`${mailpit}/api/v1/message/${latest.ID}`)).json()
    link = message.HTML.match(/href="([^"]*\/auth\/confirm[^"]*)"/)[1].replaceAll("&amp;", "&")
  }).toPass({ timeout: 15_000 })
  return link
}

// Opening Home runs the demo agent once on SAA-1. Specs that drive SAA-1 with their own key wait for that run,
// then put the task back to Ready as a new workspace has it. Its claim stays in the history, so the demo doesn't rerun.
export async function resetDemo(email: string) {
  const mine = `from app.tasks t join app.members m on m.workspace_id = t.workspace_id join auth.users u on u.id = m.user_id
                where u.email = '${email}' and t.number = 1`
  await expect.poll(() => sql(`select t.status ${mine}`), { timeout: 20_000 }).toBe("review")
  sql(`update app.agent_keys set revoked_at = now() where revoked_at is null and agent_id in (select t.assignee_agent_id ${mine});
       delete from app.submissions where task_id in (select t.id ${mine});
       update app.tasks set status = 'ready', holder_agent_id = null, fence = 0, steps = '[]', steps_done = 0, step_now = null
        where id in (select t.id ${mine})`)
}
