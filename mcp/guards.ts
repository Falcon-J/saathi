// Request checks for /mcp that need no database: Origin and body size.

// Browsers send Origin; agents and curl do not. A request with an Origin that is not this
// server (or one listed in MCP_ALLOWED_ORIGINS, comma separated) is refused, which stops DNS rebinding.
export function originAllowed(req: Request, extra = process.env.MCP_ALLOWED_ORIGINS ?? "") {
  const origin = req.headers.get("origin")
  if (origin === null) return true
  const allowed = extra.split(",").map(s => s.trim()).filter(Boolean)
  if (allowed.includes(origin)) return true
  try { return new URL(origin).host === (req.headers.get("host") ?? new URL(req.url).host) } catch { return false }
}

// Reads the body as text and stops at `max` bytes, so a chunked body cannot skip the limit.
export async function readLimited(req: Request, max = 1_000_000): Promise<string | null> {
  if (Number(req.headers.get("content-length")) > max) return null
  if (!req.body) return ""
  const reader = req.body.getReader(), chunks: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > max) { await reader.cancel(); return null }
    chunks.push(value)
  }
  return Buffer.concat(chunks).toString("utf8")
}
