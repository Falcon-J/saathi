// The landing page: what it says, where its buttons go, Copy, the scroll beats, reduced motion and accessibility.
import AxeBuilder from "@axe-core/playwright"
import { expect, test } from "@playwright/test"

test("the hero says what Saathi does, and both buttons lead to sign up", async ({ page }) => {
  const errors: string[] = []
  page.on("pageerror", e => errors.push(e.message))
  page.on("console", m => { if (m.type() === "error") errors.push(m.text()) })
  await page.goto("/")
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Turn shared intent into clear progress.")
  await expect(page.locator("#hero").getByRole("link", { name: "Create your workspace" })).toHaveAttribute("href", "/signup")
  await expect(page.locator("#hero").getByRole("link", { name: "Sign in" }).first()).toHaveAttribute("href", "/signup?signin")
  await page.locator("#hero").getByRole("link", { name: "Create your workspace" }).click()
  await expect(page).toHaveURL(/\/signup$/)
  expect(errors).toEqual([])
})

test("Connect shows the real setup line, and Copy says Copied once it worked", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"])
  await page.goto("/")
  const line = page.locator("#mcp .cmd [aria-label=\"Setup line\"]")
  await expect(line).toContainText('claude mcp add --transport http saathi https://saathi-ten.vercel.app/mcp --header "Authorization: Bearer sk_live_')
  await page.locator("#copy").click()
  await expect(page.locator("#copy-msg")).toHaveText("Copied")
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/^claude mcp add --transport http saathi /)
})

test("How work moves follows the list: picking a beat scrolls to it", async ({ page }) => {
  await page.goto("/")
  await page.locator("#how").scrollIntoViewIfNeeded()
  await page.getByRole("button", { name: /Proof/ }).click()
  await expect(page.locator("#stage")).toHaveAttribute("data-b", "3")
  await expect(page.getByRole("button", { name: /Proof/ })).toHaveAttribute("aria-current", "step")
})

test("with reduced motion the hero art stands still", async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: "reduce" })
  const page = await ctx.newPage()
  await page.goto("/")
  await expect.poll(() => page.evaluate(() => (document.querySelector(".landing .lf") as SVGSVGElement).animationsPaused())).toBe(true)
  await ctx.close()
})

for (const scheme of ["light", "dark"] as const) {
  for (const size of [{ width: 1440, height: 900 }, { width: 360, height: 800 }]) {
    test(`axe finds nothing serious, ${scheme} at ${size.width}`, async ({ browser }) => {
      const ctx = await browser.newContext({ colorScheme: scheme, viewport: size, reducedMotion: "reduce" })
      const page = await ctx.newPage()
      await page.goto("/")
      await page.evaluate(() => (document.querySelector("#big") as HTMLElement).scrollIntoView())
      await page.waitForTimeout(1500) // let the counters settle
      const r = await new AxeBuilder({ page }).analyze()
      const bad = r.violations.filter(v => v.impact === "serious" || v.impact === "critical")
      expect(bad.map(v => `${v.id}: ${v.nodes.slice(0, 3).map(n => n.target.join(" ")).join(" | ")}`)).toEqual([])
      await ctx.close()
    })
  }
}

test("the dot field shows in the gutters, and nothing overflows sideways", async ({ browser }) => {
  for (const width of [1440, 820, 360]) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: "reduce" })
    const page = await ctx.newPage()
    await page.goto("/")
    // A solid background on .landing would hide the fixed canvas behind it.
    expect(await page.locator(".landing").evaluate(e => getComputedStyle(e).backgroundColor)).toBe("rgba(0, 0, 0, 0)")
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
    await ctx.close()
  }
})

test("the How work moves card stays inside its stage on short phones and tablets", async ({ browser }) => {
  for (const size of [{ width: 375, height: 667 }, { width: 768, height: 600 }, { width: 1280, height: 720 }]) {
    const ctx = await browser.newContext({ viewport: size, reducedMotion: "reduce" })
    const page = await ctx.newPage()
    await page.goto("/")
    for (let i = 0; i < 5; i++) {
      await page.evaluate(i => { const how = document.querySelector(".how") as HTMLElement; scrollTo(0, how.offsetTop + (how.offsetHeight - innerHeight) * (i + 0.5) / 5) }, i)
      await expect(page.locator("#stage")).toHaveAttribute("data-b", String(i))
      await expect.poll(() => page.evaluate(() => {
        const s = document.querySelector("#stage")!.getBoundingClientRect(), t = document.querySelector("#stage .task:not(.sm)")!.getBoundingClientRect()
        return t.top >= s.top - 1 && t.bottom <= s.bottom + 1
      }), { message: `${size.width}x${size.height} beat ${i}` }).toBe(true)
    }
    await ctx.close()
  }
})

test("footer link columns sit in one row from tablet up", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 820, height: 900 } })
  const page = await ctx.newPage()
  await page.goto("/")
  const tops = await page.locator(".foot .col h4").evaluateAll(els => els.map(e => Math.round(e.getBoundingClientRect().top + scrollY)))
  expect(new Set(tops).size).toBe(1)
  await ctx.close()
})

// Screenshots for the side-by-side check against plan/landing-v6. They are not assertions.
test("design shots", async ({ browser }) => {
  for (const scheme of ["light", "dark"] as const) {
    for (const size of [{ width: 1440, height: 900 }, { width: 360, height: 800 }]) {
      const ctx = await browser.newContext({ colorScheme: scheme, viewport: size, reducedMotion: "reduce" })
      const page = await ctx.newPage()
      await page.goto("/")
      await page.screenshot({ path: `test-results/design/landing-${scheme}-${size.width}.png` })
      await page.screenshot({ path: `test-results/design/landing-full-${scheme}-${size.width}.png`, fullPage: true })
      await ctx.close()
    }
  }
})

test("pages carry the security headers", async ({ request }) => {
  const res = await request.get("/")
  expect(res.headers()["x-content-type-options"]).toBe("nosniff")
  expect(res.headers()["x-frame-options"]).toBe("DENY")
})
