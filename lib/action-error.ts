// A server action fails with a stock message when the page was loaded before a new deploy. Say so, instead of "Couldn't save that".
const stale = (e: unknown) => /server action|unexpected response|failed to fetch/i.test(String((e as Error | undefined)?.message ?? e))

export const failed = (what: string) => (e: unknown) => ({
  ok: false as const,
  message: stale(e) ? "This page is out of date. Reload the page, then try again." : what,
})
