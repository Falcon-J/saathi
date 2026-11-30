import { headers } from "next/headers"

// The address agents connect to is this site's own /mcp.
export async function mcpUrl() {
  const h = await headers()
  return `${h.get("x-forwarded-proto") ?? "http"}://${h.get("x-forwarded-host") ?? h.get("host")}/mcp`
}

// This site's own address, for links people share.
export async function siteUrl() {
  const h = await headers()
  return `${h.get("x-forwarded-proto") ?? "http"}://${h.get("x-forwarded-host") ?? h.get("host")}`
}
