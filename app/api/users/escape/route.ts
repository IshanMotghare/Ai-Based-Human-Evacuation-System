import { NextResponse } from "next/server"
import { registeredUsers } from "@/lib/user-store"

// POST /api/users/escape — marks a user as "escaped/safe"
export async function POST(req: Request) {
  try {
    const { userId } = await req.json()
    if (!userId) return NextResponse.json({ error: "Missing userId" }, { status: 400 })

    const user = registeredUsers.get(userId)
    if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 })

    user.status = "escaped"
    user.escapedAt = new Date().toISOString()
    registeredUsers.set(userId, user)

    return NextResponse.json({ success: true, status: "escaped" })
  } catch {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 })
  }
}
