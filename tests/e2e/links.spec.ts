// Waits on and Unlocks on the task page: remove a link, then add it back.
import { expect, test, type Page } from "@playwright/test"
import { signInLink } from "./helpers"

const email = `links-${Date.now()}@example.com`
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

test("a link comes off and goes back on from the task page", async () => {
  await page.goto("/tasks/SAA-2")
  await expect(page.getByRole("button", { name: "Stop waiting on SAA-1" })).toBeVisible()
  await page.getByRole("button", { name: "Stop waiting on SAA-1" }).click()
  await expect(page.getByText("SAA-2 no longer waits on SAA-1.")).toBeVisible()
  await expect(page.getByRole("button", { name: "Stop waiting on SAA-1" })).toHaveCount(0)
  await page.getByLabel("Add a task it waits on").selectOption({ label: "SAA-1 · Fix the typo in README" })
  await expect(page.getByText("SAA-2 waits on SAA-1.")).toBeVisible()
  await expect(page.getByRole("button", { name: "Stop waiting on SAA-1" })).toBeVisible()
})
