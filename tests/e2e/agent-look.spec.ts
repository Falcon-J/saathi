// An agent's icon and color: picked on the Agents page, shown on its row and on other pages, and reset.
import { expect, test, type Page } from "@playwright/test"
import { resetDemo, signInLink, sql } from "./helpers"

const email = `look-${Date.now()}@example.com`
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

test("picking an icon and a color shows on the agent everywhere, and Reset undoes it", async () => {
  await page.getByRole("link", { name: "Agents" }).click()
  await page.getByRole("button", { name: /demo-agent/ }).click()
  await page.getByRole("button", { name: "Change icon and color for demo-agent" }).click()
  const dialog = page.getByRole("dialog", { name: "Icon and color for demo-agent" })

  // The grid searches by name.
  await dialog.getByLabel("Search icons").fill("rock")
  await expect(dialog.getByRole("button", { name: "rocket" })).toBeVisible()
  await expect(dialog.getByRole("button", { name: "zap" })).toHaveCount(0)
  await dialog.getByLabel("Search icons").fill("nothing like this")
  await expect(dialog.getByText("No icon matches")).toBeVisible()
  await dialog.getByLabel("Search icons").fill("")

  await dialog.getByRole("button", { name: "zap" }).click()
  await expect(dialog.getByRole("button", { name: "zap" })).toHaveAttribute("aria-pressed", "true")
  await dialog.getByRole("button", { name: "amber" }).click()
  await expect(dialog.getByRole("button", { name: "amber" })).toHaveAttribute("aria-pressed", "true")
  expect(sql(`select icon || '/' || color from app.agents where name = 'demo-agent' and workspace_id in
              (select workspace_id from app.members m join auth.users u on u.id = m.user_id where u.email = '${email}')`)).toBe("zap/amber")
  await dialog.getByRole("button", { name: "Done" }).click()
  await expect(page.getByRole("button", { name: /demo-agent/ }).locator("[data-color=amber] svg")).toBeVisible()

  // Another page that only knows the agent by name draws the same tile.
  await page.getByRole("link", { name: "Plan" }).click()
  await expect(page.locator("[data-color=amber] svg").first()).toBeVisible()

  await page.getByRole("link", { name: "Agents" }).click()
  await page.getByRole("button", { name: "Change icon and color for demo-agent" }).click()
  await dialog.getByRole("button", { name: "Reset icon and color" }).click()
  await expect(dialog.getByRole("button", { name: "Reset icon and color" })).toBeDisabled()
  await dialog.getByRole("button", { name: "Done" }).click()
  await expect(page.getByRole("button", { name: /demo-agent/ }).locator("[data-color]")).toHaveCount(0)
})
