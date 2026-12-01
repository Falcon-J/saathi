// The Activity page: events by day, filter, search, Load earlier, the event pane and live updates.
import { expect, test, type Page } from "@playwright/test"
import { resetDemo, signInLink, sql } from "./helpers"

const email = `activity-${Date.now()}@example.com`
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
  await resetDemo(email)
})
test.afterAll(() => page.close())

test("the feed shows what happened, newest first, and opens an event beside the list", async () => {
  // Home refreshes itself while the demo agent finishes, which can swallow a click made mid-render, so click until it lands.
  await expect(async () => {
    await page.getByRole("link", { name: "Activity" }).click({ timeout: 2_000 })
    await expect(page).toHaveURL(/\/activity/, { timeout: 2_000 })
  }).toPass({ timeout: 20_000 })
  // The first visit renders on the server, which is slow on a cold CI machine. If the heading never shows, say what the page shows instead.
  await expect(page.getByRole("heading", { name: "Activity" })).toBeVisible({ timeout: 20_000 })
    .catch(async (e) => { throw new Error(`${e.message}\nThe page shows: ${(await page.locator("body").innerText()).slice(0, 400)}`) })
  const today = page.getByRole("region", { name: "Today" })
  await expect(today).toContainText("picked up") // the demo agent's claim
  await expect(today).toContainText("created")
  const row = today.getByRole("button", { name: /picked up SAA-1/ })
  await row.click()
  const pane = page.getByRole("complementary", { name: "Event detail" })
  await expect(pane).toContainText("Fix the typo in README")
  await expect(pane.getByRole("link", { name: "Open task" })).toHaveAttribute("href", "/tasks/SAA-1")
  await pane.getByRole("button", { name: "Close" }).click()
  await expect(row).not.toHaveAttribute("aria-current", "true")
})

test("Filter and search narrow the list, and clear brings it back", async () => {
  await page.getByRole("button", { name: "Filter" }).click()
  await page.getByLabel("Questions").click()
  await expect(page).toHaveURL(/what=ask/)
  await expect(page.getByText("Nothing matches.")).toBeVisible()
  await page.getByRole("button", { name: "Clear filters" }).click()
  await expect(page).not.toHaveURL(/what=/)

  await page.getByLabel("Search activity").fill("typo")
  await expect(page).toHaveURL(/q=typo/)
  const rows = page.getByRole("region", { name: "Today" }).getByRole("button")
  await expect(rows.first()).toContainText("SAA-1")
  await expect(page.getByRole("region", { name: "Today" }).getByRole("button", { name: /SAA-2/ })).toHaveCount(0)
  await page.getByRole("button", { name: "Clear" }).click()
  await expect(page).not.toHaveURL(/q=/)
})

test("Load earlier adds the next 50 without losing your place", async () => {
  sql(`insert into app.events (workspace_id, kind, data, user_id)
       select m.workspace_id, 'key.created', '{"last4":"abcd"}', m.user_id from generate_series(1, 60), app.members m
        join auth.users u on u.id = m.user_id where u.email = '${email}'`)
  await page.goto("/activity")
  const list = page.getByRole("region", { name: "Today" }).getByRole("button")
  await expect(list).toHaveCount(50)
  await page.getByRole("button", { name: "Load earlier" }).click()
  const total = Number(sql(`select count(*) from app.events e join app.members m on m.workspace_id = e.workspace_id join auth.users u on u.id = m.user_id where u.email = '${email}'`))
  await expect(list).toHaveCount(total, { timeout: 10_000 })
  await expect(page.getByRole("button", { name: "Load earlier" })).toBeHidden()
})

test("a new event shows up without a reload", async () => {
  await page.goto("/activity")
  await page.waitForTimeout(1000) // let the channel join
  sql(`select app.log(a.workspace_id, null, a.id, m.user_id, 'agent.paused') from app.agents a join app.members m on m.workspace_id = a.workspace_id
       join auth.users u on u.id = m.user_id where u.email = '${email}' limit 1`)
  await expect(page.getByRole("region", { name: "Today" })).toContainText("paused demo-agent", { timeout: 10_000 })
})

// Screenshots for the side-by-side check against plan/activity-v1. They are not assertions.
test("design shots", async () => {
  for (const scheme of ["light", "dark"] as const) {
    for (const size of [{ width: 1440, height: 900 }, { width: 360, height: 800 }]) {
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" })
      await page.setViewportSize(size)
      await page.goto("/activity")
      await page.screenshot({ path: `test-results/design/activity-${scheme}-${size.width}.png` })
    }
  }
})
