import { NextResponse } from "next/server"
import { promises as fs } from "fs"
import path from "path"

const DB_PATH = path.join(process.cwd(), "data", "users.json")

async function readUsers() {
  try {
    const raw = await fs.readFile(DB_PATH, "utf8")
    return JSON.parse(raw || "[]")
  } catch (e) {
    return []
  }
}

async function writeUsers(users: any[]) {
  await fs.writeFile(DB_PATH, JSON.stringify(users, null, 2), "utf8")
}

export async function GET() {
  const users = await readUsers()
  return NextResponse.json(users)
}

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const { name, mobile } = body
    if (!name || !mobile) {
      return NextResponse.json({ error: "name and mobile required" }, { status: 400 })
    }

    const users = await readUsers()
    const id = Date.now().toString()
    const user = { id, name: String(name), mobile: String(mobile) }
    users.push(user)
    await writeUsers(users)
    return NextResponse.json(user, { status: 201 })
  } catch (err) {
    return NextResponse.json({ error: "invalid request" }, { status: 400 })
  }
}
