// Bulk actions: tick tasks, change them together, and cancel them after being told what it does.
import { expect, test, type Page } from "@playwright/test"
import { signInLink } from "./helpers"

const email = `bulk-${Date.now()}@example.com`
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

test("ticked tasks take a priority together, then are cancelled together", async () => {
  await page.goto("/home")
  await page.getByLabel("Select SAA-1").check()
  await page.getByLabel("Select SAA-2").check()
  const bar = page.getByRole("region", { name: "Selected tasks" })
  await expect(bar.getByText("2 selected")).toBeVisible()
  await bar.getByLabel("Set priority for selected").selectOption("Urgent")
  await expect(page.getByText("Priority set for 2 tasks.")).toBeVisible()
  await expect(page.getByRole("button", { name: /^SAA-1, .*urgent priority/ })).toBeVisible()
  await expect(page.getByRole("button", { name: /^SAA-2, .*urgent priority/ })).toBeVisible()

  await page.getByLabel("Select SAA-1").check()
  await page.getByLabel("Select SAA-2").check()
  await bar.getByRole("button", { name: "Cancel tasks…" }).click()
  const d = page.getByRole("dialog", { name: "Cancel 2 tasks?" })
  await expect(d.getByText("You can't bring them back.")).toBeVisible()
  await d.getByRole("button", { name: "Cancel tasks" }).click()
  await expect(page.getByText("Cancelled 2 tasks.")).toBeVisible()
  await expect(page.getByRole("button", { name: /^SAA-1, / })).toHaveCount(0)
})
