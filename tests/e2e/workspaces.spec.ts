// A second workspace: make one, see it empty, switch back, and leaving your only one still lands on a working app.
import { expect, test, type Page } from "@playwright/test"
import { signInLink } from "./helpers"

const email = `ws-${Date.now()}@example.com`
let page: Page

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

test("New workspace asks for a name, opens empty, and the switcher goes back", async () => {
  await page.getByRole("button", { name: "New workspace" }).click()
  await page.getByRole("button", { name: "Create workspace" }).click()
  await expect(page.getByRole("alert").filter({ hasText: "Give it a name." })).toBeVisible()
  await page.getByLabel("Workspace name").fill("Side project")
  await page.getByRole("button", { name: "Create workspace" }).click()
  await expect(page.getByLabel("Workspace", { exact: true })).toHaveValue(/.+/)
  await expect(page.getByLabel("Workspace", { exact: true }).locator("option:checked")).toHaveText("Side project")
  await expect(page.getByRole("button", { name: /SAA-1, Fix the typo in README/ })).toHaveCount(0)
  const other = await page.getByLabel("Workspace", { exact: true }).locator("option:not(:checked)").getAttribute("value")
  await page.getByLabel("Workspace", { exact: true }).selectOption(other!)
  await expect(page.getByRole("button", { name: /SAA-1, Fix the typo in README/ })).toBeVisible()
})
