// An owner deletes a workspace by typing its name; the other workspace is what's left.
import { expect, test, type Page } from "@playwright/test"
import { signInLink } from "./helpers"

const email = `delws-${Date.now()}@example.com`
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

test("Delete workspace says what goes, needs the name typed, then leaves the other workspace", async () => {
  await page.getByRole("button", { name: "New workspace" }).click()
  await page.getByLabel("Workspace name").fill("Doomed")
  await page.getByRole("button", { name: "Create workspace" }).click()
  await expect(page.getByLabel("Workspace", { exact: true }).locator("option:checked")).toHaveText("Doomed")
  await page.goto("/settings")
  await page.getByRole("button", { name: "Delete workspace" }).click()
  const d = page.getByRole("dialog", { name: "Delete Doomed?" })
  await expect(d.getByText("You can't bring it back.")).toBeVisible()
  await expect(d.getByRole("button", { name: "Delete workspace" })).toBeDisabled()
  await d.getByLabel("Type the workspace name to confirm").fill("Doomed")
  await d.getByRole("button", { name: "Delete workspace" }).click()
  await expect(page).toHaveURL(/\/home/)
  await expect(page.getByLabel("Workspace", { exact: true })).toHaveCount(0) // one workspace left, so no picker
  await expect(page.getByRole("button", { name: /^SAA-1, Fix the typo in README/ })).toBeVisible()
})
