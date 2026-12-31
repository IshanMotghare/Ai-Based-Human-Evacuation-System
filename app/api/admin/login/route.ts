import { NextResponse } from "next/server"
import { getAdminPassword, getAdminSessionSecret, getAdminUsername } from "@/lib/security-config"

export async function POST(req: Request) {
  try {
    const { username, password } = await req.json()

    const validUser = getAdminUsername()
    const validPass = getAdminPassword()
    const sessionSecret = getAdminSessionSecret()

    if (!validUser || !validPass || !sessionSecret) {
      return NextResponse.json({ error: "Admin authentication is not configured" }, { status: 503 })
    }

    if (username !== validUser || password !== validPass) {
      return NextResponse.json({ error: "Invalid credentials" }, { status: 401 })
    }

    const response = NextResponse.json({ success: true })
    response.cookies.set("admin_session", sessionSecret, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: 60 * 60 * 8, // 8 hours
      path: "/",
    })
    return response
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 })
  }
}

export async function DELETE() {
  const response = NextResponse.json({ success: true })
  response.cookies.delete("admin_session")
  return response
}
