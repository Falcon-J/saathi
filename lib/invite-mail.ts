import type { Link } from "@/app/(app)/settings/actions"

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")

export function inviteMessage(workspace: string, inviter: string, link: { email: string; url: string }) {
  const subject = `${inviter} invited you to ${workspace} on Saathi`
  const text = `${inviter} invited you to ${workspace} on Saathi, where people and AI agents work from one shared plan.\n\nJoin: ${link.url}\n\nThe link works once, for 7 days, and only for ${link.email}. If you weren't expecting this, ignore it.`
  const html = `<!doctype html><html lang="en"><body style="margin:0;background:#f9f9f9;font-family:-apple-system,'Segoe UI',Helvetica,Arial,sans-serif;color:#202020;">
<div style="padding:40px 16px;"><div style="max-width:480px;margin:0 auto;background:#ffffff;border:1px solid #e8e8e8;border-radius:14px;padding:32px;">
<h1 style="margin:0;font-size:22px;line-height:28px;font-weight:600;">Join ${esc(workspace)} on Saathi</h1>
<p style="margin:12px 0 0;font-size:15px;line-height:24px;color:#646464;">${esc(inviter)} invited you. People and AI agents work from one shared plan, and you approve every result.</p>
<p style="margin:28px 0;"><a href="${esc(link.url)}" style="display:inline-block;padding:12px 22px;border-radius:8px;background:#5b5bd6;color:#ffffff;font-size:15px;font-weight:500;text-decoration:none;">Join ${esc(workspace)}</a></p>
<p style="margin:0;font-size:13px;line-height:20px;color:#707070;">The link works once, for 7 days, and only for ${esc(link.email)}. If you weren't expecting this, ignore this email.</p>
</div></div></body></html>`
  return { to: link.email, subject, html, text }
}

type Config = { key?: string; from?: string; fetch?: typeof fetch }

// Emails each invite through Resend. Returns the addresses it accepted; with no key or sender it sends nothing.
export async function sendInvites(links: Link[], workspace: string, inviter: string, cfg: Config = {}): Promise<string[]> {
  const key = cfg.key ?? process.env.RESEND_API_KEY, from = cfg.from ?? process.env.EMAIL_FROM
  if (!key || !from) return []
  const go = cfg.fetch ?? fetch
  const sent: string[] = []
  await Promise.all(links.map(async l => {
    const m = inviteMessage(workspace, inviter, l)
    try {
      const res = await go("https://api.resend.com/emails", {
        method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from, to: [m.to], subject: m.subject, html: m.html, text: m.text }),
      })
      if (res.ok) sent.push(l.email)
    } catch { /* the link is still on screen to share */ }
  }))
  return sent
}
