import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync, readdirSync, statSync } from "node:fs"
import { join } from "node:path"

// Keeps new screens on the design system: tokens only, inset rings instead of borders.
const root = new URL("../../app/", import.meta.url).pathname
const files = (dir: string): string[] => readdirSync(dir).flatMap(n => {
  const p = join(dir, n)
  return statSync(p).isDirectory() ? (n === "landing" ? [] : files(p)) : p.endsWith(".css") && n !== "tokens.css" ? [p] : []
})
const tokens = readFileSync(join(root, "tokens.css"), "utf8")
const defined = new Set([...tokens.matchAll(/(--[\w-]+)\s*:/g)].map(m => m[1]))
const cssFiles = files(root).map(p => [p.slice(root.length), readFileSync(p, "utf8")] as const)

test("app styles use no raw colours", () => {
  for (const [f, c] of cssFiles) {
    const bad = [...c.replace(/mask:[^;}]*/g, "").matchAll(/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/g)].map(m => m[0])
    assert.deepEqual(bad, [], `${f} has raw colours, use a token from tokens.css`)
  }
})

test("app styles use only defined tokens", () => {
  for (const [f, c] of cssFiles)
    for (const m of c.matchAll(/var\((--[\w-]+)/g))
      assert.ok(defined.has(m[1]) || /^--(c|font-(sans|mono|pixel)|font-geist[\w-]*)$/.test(m[1]), `${f} uses unknown ${m[1]}`)
})

test("boxes get rings from box-shadow, not 1px borders", () => {
  for (const [f, c] of cssFiles) assert.doesNotMatch(c.replace(/\.spin[^}]*}/g, ""), /[\s{;]border:\s*[\d.]+px\s+solid/, `${f} draws a border, use an inset box-shadow ring`)
})
