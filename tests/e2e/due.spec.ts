// Due dates: set one from Edit task, and a day that has passed shows as overdue on the row and in the details.
import { expect, test, type Page } from "@playwright/test"
import { signInLink } from "./helpers"
import { todayLocal } from "../../app/(app)/home/due"

const email = `due-${Date.now()}@example.com`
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

test("a due date from Edit shows on the row, and a past one is overdue; clearing it removes it", async () => {
  await page.goto("/home?task=SAA-2")
  const row = page.getByRole("button", { name: /^SAA-2, / })
  await page.getByRole("button", { name: "Edit task" }).click()
  const d = new Date(); d.setDate(d.getDate() - 2)
  await page.getByLabel("Due date").fill(todayLocal(d))
  await page.getByRole("button", { name: /^Save/ }).click()
  await expect(page.getByText("Saved SAA-2.")).toBeVisible()
  await expect(row.getByText(/^Overdue · /)).toBeVisible()
  await page.getByRole("button", { name: "Edit task" }).click()
  await page.getByLabel("Due date").fill("")
  await page.getByRole("button", { name: /^Save/ }).click()
  await expect(row.getByText(/Overdue|Due/)).toHaveCount(0)
})
