import { NextResponse } from "next/server"
import { getLiveState, updateSensorReading } from "@/lib/live-state"
import { getSensorApiKey } from "@/lib/security-config"

/**
 * GET /api/sensors
 * Returns the full current live sensor state.
 * Used by the dashboard to poll for real-time updates.
 */
export async function GET() {
  const state = getLiveState()
  return NextResponse.json(state)
}

/**
 * POST /api/sensors
 * Called by physical hardware sensors (ESP32, Arduino, Raspberry Pi etc.)
 * 
 * Required header: x-api-key: <SENSOR_API_KEY env var>
 * 
 * Body (JSON):
 * {
 *   "sensorId": "s1",          // must match a sensor id in your building layout
 *   "type": "smoke",           // smoke | temperature | gas | flame
 *   "value": 450,              // numeric reading
 *   "zone": "Conference Room A"
 * }
 */
export async function POST(req: Request) {
  // Authenticate the hardware sensor using an API key
  const apiKey = req.headers.get("x-api-key")
  const expectedKey = getSensorApiKey()

  if (!expectedKey || !apiKey || apiKey !== expectedKey) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const body = await req.json()
    const { sensorId, type, value, zone } = body

    if (
      typeof sensorId !== "string" ||
      !sensorId.trim() ||
      !["smoke", "temperature", "gas", "flame"].includes(type) ||
      typeof value !== "number" ||
      !Number.isFinite(value) ||
      (zone !== undefined && typeof zone !== "string")
    ) {
      return NextResponse.json(
        { error: "sensorId, type, and finite numeric value are required" },
        { status: 400 }
      )
    }

    const updated = updateSensorReading({ sensorId, type, value, zone })
    if (!updated) {
      return NextResponse.json({ error: "Unknown sensorId" }, { status: 404 })
    }
    return NextResponse.json({ success: true, sensor: updated })
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 })
  }
}
