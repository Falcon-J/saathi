import test from "node:test"
import assert from "node:assert/strict"
import { originAllowed, readLimited } from "../../mcp/guards.ts"

const req = (headers: Record<string, string> = {}) => new Request("https://saathi.test/mcp", { method: "POST", headers })

test("no Origin header is allowed, because agents are not browsers", () => {
  assert.equal(originAllowed(req(), ""), true)
})
test("an Origin on the same host is allowed", () => {
  assert.equal(originAllowed(req({ origin: "https://saathi.test", host: "saathi.test" }), ""), true)
})
test("a foreign or malformed Origin is refused", () => {
  assert.equal(originAllowed(req({ origin: "https://evil.example", host: "saathi.test" }), ""), false)
  assert.equal(originAllowed(req({ origin: "null", host: "saathi.test" }), ""), false)
})
test("a listed Origin is allowed", () => {
  assert.equal(originAllowed(req({ origin: "https://app.example" }), "https://x.example, https://app.example"), true)
})

const streamOf = (chunks: string[]) => new ReadableStream<Uint8Array>({
  start(c) { chunks.forEach(s => c.enqueue(new TextEncoder().encode(s))); c.close() },
})
const chunked = (chunks: string[]) => new Request("https://saathi.test/mcp", { method: "POST", body: streamOf(chunks), duplex: "half" } as RequestInit)

test("a body under the limit is read whole", async () => {
  assert.equal(await readLimited(chunked(['{"a":', "1}"]), 100), '{"a":1}')
})
test("a chunked body over the limit is refused even with no Content-Length", async () => {
  const r = chunked(["x".repeat(60), "x".repeat(60)])
  assert.equal(r.headers.get("content-length"), null)
  assert.equal(await readLimited(r, 100), null)
})
test("a declared length over the limit is refused without reading", async () => {
  assert.equal(await readLimited(req({ "content-length": "101" }), 100), null)
})
