import { promises as fs } from "fs"
import path from "path"
import { NextResponse } from "next/server"
import { withCors } from "@/lib/cors"

const FILE = path.join(process.cwd(), "data", "vapid.json")

export async function GET() {
  try {
    const raw = await fs.readFile(FILE, "utf8")
    const obj = JSON.parse(raw || "{}")
    return withCors(NextResponse.json(obj))
  } catch (e) {
    return withCors(NextResponse.json({}))
  }
}

export function OPTIONS() {
  return withCors(new NextResponse(null, { status: 204 }))
}

export async function POST(req: Request) {
  try {
    const body = await req.json()
    await fs.writeFile(FILE, JSON.stringify(body, null, 2), "utf8")
    return NextResponse.json({ ok: true })
  } catch (e) {
    return NextResponse.json({ error: "failed" }, { status: 500 })
  }
}
