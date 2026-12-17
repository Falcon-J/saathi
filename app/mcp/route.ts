// POST /mcp: Streamable HTTP for any MCP client, authenticated by `Authorization: Bearer sk_live_…`.
// Keys only, with no OAuth discovery, so clients that prefer OAuth still send the header.
import { handler, rpc } from "@/mcp/server"
import { originAllowed, readLimited } from "@/mcp/guards"

const bearer = /^bearer (sk_live_[A-Za-z0-9]{32})$/i
type Message = { method?: unknown; params?: { clientInfo?: { name?: unknown }; _meta?: Record<string, { name?: unknown }> } }

const deny = (status: number, body: Record<string, unknown>) => Response.json(body, {
  status, headers: {
    ...(typeof body.retry_after === "number" && { "retry-after": String(body.retry_after) }),
    ...(status === 401 && { "www-authenticate": 'Bearer realm="saathi"' }),
  },
})

// The client's own name names the agent: from initialize (2025 clients), the request _meta (2026 clients), or the User-Agent.
function clientName(messages: Message[], req: Request) {
  for (const m of messages) {
    const name = m?.params?.clientInfo?.name ?? m?.params?._meta?.["io.modelcontextprotocol/clientInfo"]?.name
    if (typeof name === "string" && name) return name.slice(0, 80)
  }
  return req.headers.get("user-agent")?.split(/[\s/]/)[0]?.slice(0, 80) || undefined
}

export async function POST(req: Request) {
  if (!originAllowed(req)) return deny(403, { code: "forbidden_origin", message: "This Origin is not allowed.", hint: "Call /mcp from an agent, or add the Origin to MCP_ALLOWED_ORIGINS." })
  const key = req.headers.get("authorization")?.match(bearer)?.[1]
  if (!key) {
    return deny(401, { code: "unauthorized", message: "The key is missing or malformed.",
                       hint: "Send Authorization: Bearer sk_live_… with a key from Agents › Connect." })
  }
  const text = await readLimited(req)
  if (text === null) return deny(413, { code: "too_large", message: "The request is over 1 MB." })
  const body: unknown = (() => { try { return JSON.parse(text) } catch { return undefined } })()
  if (body === undefined) return deny(400, { jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } })
  const messages = (Array.isArray(body) ? body : [body]) as Message[]
  const client = clientName(messages, req)

  // A tool call checks the key inside its own SQL function, and a planner tool checks can_plan there too, so tool calls
  // get every tool. Anything else (initialize, tools/list) checks the key here, in one call that also says whether to list
  // the planner tools.
  let plan = true
  if (!messages.every(m => m?.method === "tools/call")) {
    const r = await rpc("agent_hello", { p_key: key, p_client: client })
    if (!r.ok) return deny(r.code === "rate_limited" ? 429 : r.code === "unavailable" ? 503 : 401, { ...r, ok: undefined })
    plan = r.can_plan === true
  }
  return handler.fetch(req, { authInfo: { token: key, clientId: client ?? "", scopes: plan ? ["plan"] : [] }, parsedBody: body })
}

const notAllowed = () => new Response(null, { status: 405, headers: { allow: "POST" } })
export { notAllowed as GET, notAllowed as DELETE }
