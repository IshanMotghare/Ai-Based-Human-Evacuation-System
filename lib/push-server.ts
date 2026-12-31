import { promises as fs } from "fs"
import path from "path"
import webpush from "web-push"

const SUBS = path.join(process.cwd(), "data", "subscriptions.json")
const VAPID = path.join(process.cwd(), "data", "vapid.json")

async function readJson(file: string, fallback: unknown) {
    try {
        return JSON.parse(await fs.readFile(file, "utf8"))
    } catch {
        return fallback
    }
}

export async function sendPushNotification(title: string, body: string) {
    const vapid = await readJson(VAPID, {}) as { publicKey?: string; privateKey?: string }
    if (!vapid.publicKey || !vapid.privateKey) return { sent: 0, configured: false }

    const subscriptions = await readJson(SUBS, []) as Record<string, unknown>[]
    webpush.setVapidDetails("mailto:admin@example.com", vapid.publicKey, vapid.privateKey)

    const payload = JSON.stringify({ title, body })
    const active: Record<string, unknown>[] = []
    let sent = 0
    for (const subscription of subscriptions) {
        try {
            await webpush.sendNotification(subscription, payload)
            active.push(subscription)
            sent++
        } catch (error: any) {
            if (error?.statusCode !== 404 && error?.statusCode !== 410) active.push(subscription)
        }
    }
    await fs.writeFile(SUBS, JSON.stringify(active, null, 2), "utf8")
    return { sent, configured: true }
}