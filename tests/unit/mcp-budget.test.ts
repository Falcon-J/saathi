import test from "node:test"
import assert from "node:assert/strict"
import { createMcpHandler, McpServer } from "@modelcontextprotocol/server"
import { registerTools } from "../../mcp/tools.ts"

// tools/list goes into every agent's context, so its size is a budget.
async function listBytes(planner: boolean) {
  const handler = createMcpHandler(async () => {
    const server = new McpServer({ name: "saathi", version: "0.1.0" })
    registerTools(server, async () => ({ ok: true }), undefined, planner)
    return server
  }, { legacy: "stateless" })
  const res = await handler.fetch(new Request("http://x/mcp", {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
  }), { authInfo: { token: "t", clientId: "c", scopes: [] } })
  const line = (await res.text()).split("\n").find(l => l.includes('"tools"'))!
  const tools = JSON.parse(line.replace(/^data: /, "")).result.tools
  return { count: tools.length, bytes: JSON.stringify(tools).length }
}

test("tools/list stays inside its size budget", async () => {
  const worker = await listBytes(false)
  assert.equal(worker.count, 8)
  assert.ok(worker.bytes <= 3500, `worker keys: ${worker.bytes} bytes`)
  const planner = await listBytes(true)
  assert.equal(planner.count, 11)
  assert.ok(planner.bytes <= 4700, `planner keys: ${planner.bytes} bytes`)
})
