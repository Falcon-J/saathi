import { NextResponse, type NextRequest } from "next/server"

// Signed-out people come here from the invite page: remember the link for an hour, then sign up or in.
// After sign-in the proxy sends them back to the invite page, which asks them to join.
export async function GET(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const res = NextResponse.redirect(new URL("/signup", request.url))
  if (/^[a-f0-9]{48}$/.test(token)) {
    res.cookies.set("saathi_invite", token, { httpOnly: true, sameSite: "lax", secure: request.nextUrl.protocol === "https:", maxAge: 3600, path: "/" })
  }
  return res
}
