// Getting started on Home: a demo agent does the sample task, you approve it, connect a real agent and give it a task.
import { expect, test, type Page } from "@playwright/test"
import { signInLink } from "./helpers"

const email = `gs-${Date.now()}@example.com`
let page: Page

const mcp = (k: string, body: object) => fetch("http://localhost:3000/mcp", {
  method: "POST",
  headers: { "content-type": "application/json", accept: "application/json, text/event-stream", "mcp-protocol-version": "2025-06-18", authorization: `Bearer ${k}` },
  body: JSON.stringify({ jsonrpc: "2.0", id: 1, ...body }),
})

test.describe.configure({ mode: "serial" })

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage()
  await page.goto("/signup")
  const sent = Date.now()
  await page.getByLabel("Work email").fill(email)
  await page.getByRole("button", { name: "Email me a link" }).click()
  await page.goto(await signInLink(email, sent))
  await expect(page).toHaveURL(/\/home/)
})
test.afterAll(() => page.close())

test("the demo agent does the sample task, and approving it opens step 2", async () => {
  const gs = page.getByRole("region", { name: "Getting started" })
  await expect(gs).toContainText("Three steps")
  await expect(gs).toContainText("0 of 3")
  await expect(gs).toContainText("Running the tests", { timeout: 20_000 })
  await gs.getByRole("button", { name: /^Approve/ }).click()
  await expect(gs).toContainText("1 of 3")
  await expect(page.getByRole("region", { name: /Done today/ })).toContainText("Fix the typo in README")
})

test("Connect shows the line for your tool and notices the first call", async () => {
  const gs = page.getByRole("region", { name: "Getting started" })
  const cmd = gs.locator("code")
  await expect(cmd).toContainText("claude mcp add --transport http saathi http://localhost:3000/mcp --header \"Authorization: Bearer sk_live_")
  const key = (await cmd.textContent())!.match(/sk_live_[A-Za-z0-9]{32}/)![0]
  await expect(gs.getByText("Listening for your agent")).toBeVisible()
  const r = await mcp(key, { method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "Claude Code", version: "2" } } })
  expect(r.status).toBe(200)
  await expect(gs.getByText("Connected: claude-code")).toBeVisible({ timeout: 10_000 })
  await expect(gs).toContainText("2 of 3")
})

test("a task of your own finishes the list", async () => {
  const gs = page.getByRole("region", { name: "Getting started" })
  await gs.getByRole("button", { name: "Create task" }).click()
  await expect(gs.getByLabel("Your first task")).toHaveAttribute("aria-invalid", "true")
  await gs.getByRole("button", { name: "Write tests for login" }).click()
  await gs.getByRole("button", { name: "Create task" }).click()
  await expect(page.getByRole("status").filter({ hasText: "You're set." })).toBeVisible()
  await expect(gs).toBeHidden()
  await expect(page.getByRole("region", { name: /Waiting|Working|Needs you/ }).filter({ hasText: "Write tests for login" })).toBeVisible()
})

// Screenshots for the side-by-side check against plan/getting-started-v1. They are not assertions.
test("design shots", async ({ browser }) => {
  const p = await browser.newPage()
  const e = `gs-shots-${Date.now()}@example.com`
  await p.goto("/signup")
  const sent = Date.now()
  await p.getByLabel("Work email").fill(e)
  await p.getByRole("button", { name: "Email me a link" }).click()
  await p.goto(await signInLink(e, sent))
  await expect(p.getByRole("region", { name: "Getting started" })).toContainText("Running the tests", { timeout: 20_000 })
  for (const scheme of ["light", "dark"] as const) {
    for (const size of [{ width: 1440, height: 900 }, { width: 360, height: 800 }]) {
      await p.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" })
      await p.setViewportSize(size)
      await p.screenshot({ path: `test-results/design/getting-started-${scheme}-${size.width}.png` })
    }
  }
  await p.close()
})
