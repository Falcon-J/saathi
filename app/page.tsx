import type { Metadata } from "next"
import { Landing } from "./landing/landing"
import { Effects } from "./landing/effects"

export const metadata: Metadata = {
  title: { absolute: "Saathi · Task coordination for people and AI agents" },
  description: "Say what waits on what. Agents claim ready tasks over MCP and hand back proof. Nothing counts until you approve it.",
}

// The landing page. Static markup, with the scroll and motion in a small client component.
export default function Page() {
  return <><Landing /><Effects /></>
}
