import { NextResponse } from "next/server"
import { promises as fs } from "fs"
import path from "path"
import { withCors } from "@/lib/cors"

const DB = path.join(process.cwd(), "data", "subscriptions.json")

async function readSubs() {
  try {
    const r = await fs.readFile(DB, "utf8")
    return JSON.parse(r || "[]")
  } catch (e) {
    return []
  }
}

async function writeSubs(s: any[]) {
  await fs.writeFile(DB, JSON.stringify(s, null, 2), "utf8")
}

export async function POST(req: Request) {
  try {
    const body = await req.json()
    if (!body?.endpoint || !body?.keys?.p256dh || !body?.keys?.auth) {
      return withCors(NextResponse.json({ error: "Invalid push subscription" }, { status: 400 }))
    }
    const subs = await readSubs()
    const nextSubs = subs.filter((subscription: any) => subscription.endpoint !== body.endpoint)
    nextSubs.push(body)
    await writeSubs(nextSubs)
    return withCors(NextResponse.json({ ok: true }))
  } catch (e) {
    return withCors(NextResponse.json({ error: "failed" }, { status: 500 }))
  }
}

export function OPTIONS() {
  return withCors(new NextResponse(null, { status: 204 }))
}

export async function GET() {
  const subs = await readSubs()
  return withCors(NextResponse.json(subs))
}
