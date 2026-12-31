import { NextResponse } from "next/server"
import { promises as fs } from "fs"
import path from "path"
import webpush from "web-push"

const SUBS = path.join(process.cwd(), "data", "subscriptions.json")
const VAPID = path.join(process.cwd(), "data", "vapid.json")

async function readJSON(p: string) {
  try {
    const r = await fs.readFile(p, "utf8")
    return JSON.parse(r || "{}")
  } catch (e) {
    return null
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const vap = await readJSON(VAPID)
    if (!vap || !vap.publicKey || !vap.privateKey) {
      return NextResponse.json({ error: "vapid not configured" }, { status: 500 })
    }
    webpush.setVapidDetails('mailto:you@example.com', vap.publicKey, vap.privateKey)

    const subs = (await readJSON(SUBS)) || []
    const payload = JSON.stringify({ title: body.title || "Alert", body: body.body || "Notification" })

    const results = []
    for (const s of subs) {
      try {
        await webpush.sendNotification(s, payload)
        results.push({ ok: true })
      } catch (err) {
        results.push({ ok: false, error: err?.message })
      }
    }

    return NextResponse.json({ results })
  } catch (e) {
    return NextResponse.json({ error: "failed" }, { status: 500 })
  }
}
