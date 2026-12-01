"use client"
// Times and "today" depend on the viewer's clock and time zone. The server doesn't know them, so it leaves them blank
// and the browser fills them in. Otherwise the server's own time zone shows until something re-renders, and the page mixes the two.
import { useSyncExternalStore, type ReactNode } from "react"

const never = () => () => {}
export function Local({ children }: { children: () => ReactNode }) {
  const client = useSyncExternalStore(never, () => true, () => false)
  return <>{client ? children() : null}</>
}
