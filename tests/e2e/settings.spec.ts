// Settings and invites: rename, invite a second person who joins from the link, roles, Remove with Undo, Cancel.
import { expect, test, type BrowserContext, type Page } from "@playwright/test"
import { resetDemo, signInLink, sql } from "./helpers"

const stamp = Date.now()
const owner = `owner-${stamp}@example.com`
const guest = `guest-${stamp}@example.com`
const stranger = `stranger-${stamp}@example.com`
const ownerWs = `(select m.workspace_id from app.members m join auth.users u on u.id = m.user_id where u.email = '${owner}' order by m.joined_at limit 1)`
// Someone who joins keeps their own workspace too, so count only memberships in the owner's.
const count = (email: string) => sql(`select count(*) from app.members m join auth.users u on u.id = m.user_id where u.email = '${email}' and m.workspace_id = ${ownerWs}`)
const people = () => sql(`select count(*) from app.members where workspace_id = ${ownerWs}`)
let ctxA: BrowserContext, ctxB: BrowserContext
let a: Page, b: Page
let link = ""

async function signUp(page: Page, email: string) {
  await page.goto("/signup")
  const sent = Date.now()
  await page.getByLabel("Work email").fill(email)
  await page.getByRole("button", { name: "Email me a link" }).click()
  await page.goto(await signInLink(email, sent))
}

test.describe.configure({ mode: "serial" })

test.beforeAll(async ({ browser }) => {
  ctxA = await browser.newContext(); ctxB = await browser.newContext()
  a = await ctxA.newPage(); b = await ctxB.newPage()
  await signUp(a, owner)
  await expect(a).toHaveURL(/\/home/)
  await resetDemo(owner)
})
test.afterAll(async () => { await ctxA.close(); await ctxB.close() })

test("an owner renames the workspace", async () => {
  await a.getByRole("link", { name: "Settings" }).click()
  await expect(a.getByRole("heading", { name: "Settings" })).toBeVisible()
  const save = a.getByRole("button", { name: "Save" })
  await expect(save).toBeDisabled()
  await a.getByLabel("Name", { exact: true }).fill("Saathi Labs")
  await save.click()
  await expect(a.getByRole("status").filter({ hasText: "Saved" })).toBeVisible()
  expect(sql(`select w.name from app.workspaces w join app.members m on m.workspace_id = w.id join auth.users u on u.id = m.user_id where u.email = '${owner}'`)).toBe("Saathi Labs")
})

test("Invite checks the emails, then gives a link for each", async () => {
  await a.getByRole("button", { name: "Invite", exact: true }).click()
  await a.getByLabel("Emails, separated by commas").fill("dev@example")
  await a.getByRole("button", { name: "Create invites" }).click()
  await expect(a.getByRole("alert").filter({ hasText: "\"dev@example\" isn't a full email address." })).toBeVisible()
  await a.getByLabel("Emails, separated by commas").fill(guest)
  await a.getByRole("button", { name: "Create invites" }).click()
  const panel = a.getByRole("status", { name: "Invite links" })
  link = (await panel.locator("code").textContent())!
  expect(link).toMatch(/\/invite\/[a-f0-9]{48}$/)
  await panel.getByRole("button", { name: "Done" }).click()
  await expect(a.getByText(guest)).toBeVisible()
  await expect(a.getByText(/Waiting · Sent today · 7 days left/)).toBeVisible()
})

test("Resend makes a new link and the old one stops working", async () => {
  await a.getByRole("button", { name: `Resend invite to ${guest}` }).click()
  await expect(a.getByRole("status").filter({ hasText: `New link for ${guest} copied` })).toBeVisible()
  await b.goto(link)
  await expect(b.getByText("This invite link isn't valid.")).toBeVisible()
  // Inviting the same email again refreshes the one invite and shows its link.
  await a.getByRole("button", { name: "Invite", exact: true }).click()
  await a.getByLabel("Emails, separated by commas").fill(guest)
  await a.getByRole("button", { name: "Create invites" }).click()
  link = (await a.getByRole("status", { name: "Invite links" }).locator("code").textContent())!
  await a.getByRole("button", { name: "Done" }).click()
  await expect(a.getByRole("button", { name: /^Resend invite to/ })).toHaveCount(1)
})

test("the invited person signs up from the link and joins", async () => {
  await b.goto(link)
  await expect(b.getByRole("heading", { name: /invited you to Saathi Labs/ })).toBeVisible()
  await b.getByRole("link", { name: "Sign in to join" }).click()
  await signUp(b, guest)
  await expect(b).toHaveURL(/\/invite\//)
  await b.getByRole("button", { name: "Join Saathi Labs" }).click()
  await expect(b).toHaveURL(/\/home/)
  expect(people()).toBe("2")
  await b.goto("/settings")
  await expect(b.getByText(`${guest}`)).toBeVisible()
  await expect(b.getByRole("button", { name: "Invite", exact: true })).toHaveCount(0)
  await expect(b.getByLabel("Name", { exact: true })).toHaveAttribute("readonly", "")
  await expect(a.getByText("Waiting ·")).toHaveCount(0, { timeout: 10_000 }) // the owner's list updates, with the invite gone
})

test("you can change your own name, and leaving says what it costs first", async () => {
  await b.goto("/settings")
  const was = guest.split("@")[0] // later tests find this person by that name, so put it back
  await b.getByLabel("Your name").fill("Gus Guest")
  await b.getByRole("button", { name: "Update name" }).click()
  await expect(b.getByText("Name updated")).toBeVisible()
  await b.getByLabel("Your name").fill(was)
  await b.getByRole("button", { name: "Update name" }).click()
  await expect(b.getByText("Name updated")).toBeVisible()
  await b.getByRole("button", { name: "Leave workspace" }).click()
  const d = b.getByRole("dialog", { name: /^Leave / })
  await expect(d.getByText("Tasks assigned to you become unassigned.")).toBeVisible()
  await d.getByRole("button", { name: "Stay" }).click()
  await expect(d).toBeHidden()
})

test("a link only works for the email it was sent to", async () => {
  await a.getByRole("button", { name: "Invite", exact: true }).click()
  await a.getByLabel("Emails, separated by commas").fill(stranger)
  await a.getByRole("button", { name: "Create invites" }).click()
  const other = (await a.getByRole("status", { name: "Invite links" }).locator("code").textContent())!
  await a.getByRole("button", { name: "Done" }).click()
  await b.goto(other)
  await b.getByRole("button", { name: "Join Saathi Labs" }).click()
  await expect(b.getByText(`This invite is for ${stranger}.`)).toBeVisible()
  expect(count(stranger)).toBe("0")
})

test("roles change, Remove can be undone, and Cancel ends an invite", async () => {
  await a.goto("/settings")
  await a.getByLabel(`Role for ${guest.split("@")[0]}`).selectOption("owner")
  await expect(a.getByRole("status").filter({ hasText: "is now an owner" })).toBeVisible()
  expect(sql(`select m.role from app.members m join auth.users u on u.id = m.user_id where u.email = '${guest}' and m.workspace_id = ${ownerWs}`)).toBe("owner")
  await a.getByLabel(`Role for ${guest.split("@")[0]}`).selectOption("member")

  await a.getByRole("button", { name: `Remove ${guest.split("@")[0]}` }).click()
  const toast = a.getByRole("status").filter({ hasText: `Removed ${guest.split("@")[0]}` })
  await expect(toast).toBeVisible()
  await toast.getByRole("button", { name: "Undo" }).click()
  await expect(a.getByText(guest)).toBeVisible()
  await a.waitForTimeout(5500)
  expect(count(guest)).toBe("1")

  await a.getByRole("button", { name: `Cancel invite for ${stranger}` }).click()
  await expect(a.getByRole("listitem").filter({ hasText: stranger })).toBeHidden()
  await expect.poll(() => sql(`select count(*) from app.invites where email = '${stranger}' and cancelled_at is not null`), { timeout: 10_000 }).toBe("1")

  await a.getByRole("button", { name: `Remove ${guest.split("@")[0]}` }).click()
  await expect.poll(people, { timeout: 12_000 }).toBe("1")
  await expect(a.getByText(guest)).toBeHidden()
})

// Screenshots for the side-by-side check against plan/settings-v1. They are not assertions.
test("design shots", async () => {
  for (const scheme of ["light", "dark"] as const) {
    for (const size of [{ width: 1440, height: 900 }, { width: 360, height: 800 }]) {
      await a.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" })
      await a.setViewportSize(size)
      await a.goto("/settings")
      await expect(a.getByRole("heading", { name: "Workspace" })).toBeVisible()
      await a.screenshot({ path: `test-results/design/settings-${scheme}-${size.width}.png` })
    }
  }
})
