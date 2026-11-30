// The Plan page: the map of what waits on what, the pane, the list on a phone, New task and Open or All.
import { expect, test, type Page } from "@playwright/test"
import { signInLink, sql } from "./helpers"

const email = `plan-${Date.now()}@example.com`
let page: Page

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

test("the map shows each task and the link between them", async () => {
  await page.getByRole("link", { name: "Plan" }).click()
  await expect(page.getByRole("link", { name: "Plan" })).toHaveAttribute("aria-current", "page")
  const map = page.getByRole("group", { name: /Plan map/ })
  await expect(map.getByRole("button", { name: /^SAA-1, Fix the typo in README/ })).toBeVisible()
  await expect(map.getByRole("button", { name: "SAA-2, Add a CHANGELOG entry, waiting" })).toBeVisible()
  await expect(map.locator("[data-edge='SAA-1>SAA-2']")).toHaveCount(1)
  await expect(page.getByText(/2 open/)).toBeVisible()
})

test("a task opens in the pane with what it waits on and unlocks, and links move between them", async () => {
  const map = page.getByRole("group", { name: /Plan map/ })
  await map.getByRole("button", { name: /^SAA-2,/ }).click()
  const pane = page.getByRole("complementary", { name: "Task detail" })
  await expect(pane.getByRole("heading", { name: "Add a CHANGELOG entry" })).toBeVisible()
  await expect(pane.getByText("CHANGELOG.md lists the README fix.")).toBeVisible()
  await pane.getByRole("button", { name: /SAA-1/ }).click()
  await expect(pane.getByRole("heading", { name: "Fix the typo in README" })).toBeVisible()
  await expect(pane.getByRole("button", { name: /SAA-2/ })).toBeVisible()
  await expect(pane.getByRole("link", { name: "Open task" })).toHaveAttribute("href", "/tasks/SAA-1")
  await page.keyboard.press("Escape")
  await expect(pane).not.toBeVisible()
})

test("arrow keys move between linked tasks", async () => {
  const map = page.getByRole("group", { name: /Plan map/ })
  await map.getByRole("button", { name: /^SAA-1,/ }).focus()
  await page.keyboard.press("ArrowRight")
  await expect(map.getByRole("button", { name: /^SAA-2,/ })).toBeFocused()
  await page.keyboard.press("ArrowLeft")
  await expect(map.getByRole("button", { name: /^SAA-1,/ })).toBeFocused()
})

test("New task opens from the plan and the new task appears on the map", async () => {
  await page.getByRole("button", { name: /New task/ }).click()
  const dialog = page.getByRole("dialog", { name: "New task" })
  await dialog.getByLabel("Task title").fill("Add a health check")
  await dialog.getByLabel("Done when").fill("GET /health returns 200.")
  await dialog.getByRole("button", { name: /^Create/ }).click()
  await expect(page.getByRole("status").filter({ hasText: "SAA-3 created." })).toBeVisible()
  await expect(page.getByRole("group", { name: /Plan map/ }).getByRole("button", { name: /^SAA-3, Add a health check/ })).toBeVisible()
})

test("Open hides finished work and All brings it back", async () => {
  sql(`update app.tasks t set status = 'done', done_at = now(), holder_agent_id = null from app.members m join auth.users u on u.id = m.user_id
        where m.workspace_id = t.workspace_id and u.email = '${email}' and t.number = 3`)
  await page.reload()
  const map = page.getByRole("group", { name: /Plan map/ })
  await expect(map.getByRole("button", { name: /^SAA-3,/ })).toBeHidden()
  await page.getByRole("button", { name: "All", exact: true }).click()
  await expect(map.getByRole("button", { name: "SAA-3, Add a health check, done" })).toBeVisible()
})

test("a phone gets a list instead of the map", async () => {
  await page.setViewportSize({ width: 360, height: 800 })
  const list = page.getByRole("region", { name: "Task list" })
  await expect(list.getByRole("button", { name: /^SAA-2,/ })).toBeVisible()
  await expect(page.getByRole("group", { name: /Plan map/ })).toBeHidden()
  await list.getByRole("button", { name: /^SAA-2,/ }).click()
  await expect(page.getByRole("complementary", { name: "Task detail" }).getByRole("heading", { name: "Add a CHANGELOG entry" })).toBeVisible()
  await page.setViewportSize({ width: 1280, height: 720 })
})

// Screenshots for the side-by-side check against plan/plan-v1. They are not assertions.
test("design shots", async () => {
  await page.getByRole("button", { name: "Close" }).click()
  for (const scheme of ["light", "dark"] as const) {
    for (const size of [{ width: 1440, height: 900 }, { width: 360, height: 800 }]) {
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" })
      await page.setViewportSize(size)
      await page.goto("/plan")
      await page.screenshot({ path: `test-results/design/plan-${scheme}-${size.width}.png` })
    }
  }
})
