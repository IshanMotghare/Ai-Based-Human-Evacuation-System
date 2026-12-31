import { NextResponse } from "next/server"
import { promises as fs } from "fs"
import path from "path"

const DB = path.join(process.cwd(), "data", "users.json")

async function readUsers() {
  try {
    const raw = await fs.readFile(DB, "utf8")
    return JSON.parse(raw || "[]")
  } catch (e) {
    return []
  }
}

async function writeUsers(u: any[]) {
  await fs.writeFile(DB, JSON.stringify(u, null, 2), "utf8")
}

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const { id, zoneName } = body
    if (!id || !zoneName) {
      return NextResponse.json({ error: 'id and zoneName required' }, { status: 400 })
    }
    const users = await readUsers()
    const idx = users.findIndex((u: any) => u.id === id)
    if (idx >= 0) {
      users[idx].zoneName = zoneName
    } else {
      users.push({ id, name: body.name || '', mobile: body.mobile || '', zoneName })
    }
    await writeUsers(users)
    return NextResponse.json({ ok: true })
  } catch (e) {
    return NextResponse.json({ error: 'invalid request' }, { status: 400 })
  }
}
