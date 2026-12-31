import { NextResponse } from "next/server"
import { registeredUsers } from "@/lib/user-store"
import { getLiveState } from "@/lib/live-state"
import { sendPushNotification } from "@/lib/push-server"

export async function POST(req: Request) {
  try {
    const user = await req.json()
    if (!user.id || !user.name || !user.mobile) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 })
    }

    user.timestamp = new Date().toISOString()
    const requestedHelp = user.status === "help_needed"
    user.status = requestedHelp ? "help_needed" : "inside"

    registeredUsers.set(user.id, user)

    if (requestedHelp) {
      getLiveState().alerts.unshift({
        id: `a-help-${user.id}-${Date.now()}`,
        type: "critical",
        message: `${user.name} requested emergency assistance`,
        timestamp: new Date().toLocaleTimeString("en-US", { hour12: false }),
        sensorId: "",
        zone: user.lastZone || "Unknown zone",
      })
      void sendPushNotification("Emergency assistance requested", `${user.name} needs help in ${user.lastZone || "an unknown zone"}.`)
    }

    return NextResponse.json({ success: true, user })
  } catch {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 })
  }
}

export async function GET() {
  const users = Array.from(registeredUsers.values())
  return NextResponse.json(users)
}
