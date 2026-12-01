// A comment on a task joins its history and shows on Activity; an empty one is refused.
import { expect, test, type Page } from "@playwright/test"
import { signInLink } from "./helpers"

const email = `comments-${Date.now()}@example.com`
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

test("a comment lands in the task's history and on Activity", async () => {
  await page.goto("/home?task=SAA-2")
  await page.getByRole("button", { name: "Comment", exact: true }).click()
  await expect(page.getByRole("alert").filter({ hasText: "Write something first." })).toBeVisible()
  await page.getByLabel("Add a comment").fill("Check the date format too")
  await page.getByRole("button", { name: "Comment", exact: true }).click()
  await expect(page.getByText("Commented on SAA-2.")).toBeVisible()
  await expect(page.getByText("You: Check the date format too")).toBeVisible()
  await page.goto("/activity")
  await expect(page.getByText("commented: Check the date format too")).toBeVisible()
})
