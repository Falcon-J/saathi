// Home's search, filters and the "/" shortcut.
import { expect, test, type Page } from "@playwright/test"
import { signInLink } from "./helpers"

const email = `search-${Date.now()}@example.com`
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

test("/ opens search, which narrows the list, and Mine and Clear work", async () => {
  const list = page.getByRole("button", { name: /^SAA-\d/ })
  await expect(list.first()).toBeVisible()
  await expect(async () => { await page.keyboard.press("/"); await expect(page.getByLabel("Search tasks")).toBeFocused({ timeout: 500 }) }).toPass()
  await page.getByLabel("Search tasks").fill("changelog")
  await expect(page.getByRole("button", { name: /^SAA-2,/ })).toBeVisible()
  await expect(page.getByRole("button", { name: /^SAA-1,/ })).toHaveCount(0)
  await page.getByLabel("Assigned to").selectOption("me")
  await expect(page.getByRole("heading", { name: "No tasks match" })).toBeVisible()
  await page.getByRole("button", { name: "Clear" }).click()
  await expect(page.getByRole("button", { name: /^SAA-2,/ })).toBeVisible()
  await expect(page.getByLabel("Search tasks")).toHaveValue("")
})
