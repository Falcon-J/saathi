import assert from "node:assert/strict"
import { test } from "node:test"
import { inviteMessage, sendInvites } from "../../lib/invite-mail.ts"

const link = { email: "asha@example.com", url: "https://saathi.example/invite/abc" }

test("the message names the workspace and the inviter, and links to the invite", () => {
  const m = inviteMessage("Saathi Labs", "Ria", link)
  assert.equal(m.to, "asha@example.com")
  assert.match(m.subject, /Saathi Labs/)
  assert.match(m.html, /Ria/)
  assert.match(m.html, /https:\/\/saathi\.example\/invite\/abc/)
  assert.match(m.text, /https:\/\/saathi\.example\/invite\/abc/)
})

test("names are escaped in the html", () => {
  const m = inviteMessage("<b>x</b>", "A&B", link)
  assert.ok(!m.html.includes("<b>x</b>"))
  assert.match(m.html, /A&amp;B/)
})

test("without a key or sender nothing is sent", async () => {
  let called = 0
  const sent = await sendInvites([link], "W", "Ria", { key: "", from: "", fetch: (async () => { called++; return new Response("{}") }) as typeof fetch })
  assert.deepEqual(sent, [])
  assert.equal(called, 0)
})

test("it returns only the addresses Resend accepted", async () => {
  const fetch = (async (_u: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body))
    return new Response("{}", { status: body.to[0] === "bad@example.com" ? 422 : 200 })
  }) as typeof globalThis.fetch
  const sent = await sendInvites([link, { email: "bad@example.com", url: "u" }], "W", "Ria", { key: "re_x", from: "Saathi <hi@example.com>", fetch })
  assert.deepEqual(sent, ["asha@example.com"])
})
