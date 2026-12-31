/**
 * lib/live-state.ts
 * 
 * Server-side singleton that stores real sensor readings from physical hardware.
 * 
 * - Physical sensors POST to /api/sensors with their reading.
 * - The dashboard GETs /api/sensors to see the live state.
 * - The A* pathfinding & guidance are recalculated automatically when sensor values change.
 * - No random simulation — only real hardware data is processed.
 */

import { clone, BUILDING_ZONES, EXITS, SENSORS, ALERTS, SENSOR_HISTORY } from "./simulation-data"
import type { Zone, Exit, Sensor, Alert, EvacuationPath } from "./simulation-data"
import { calculateEvacuationPaths } from "./astar"
import { sendPushNotification } from "./push-server"

export interface SensorReading {
  sensorId: string
  type: string
  value: number
  zone?: string
}

export interface GuidanceStep {
  id: number
  instruction: string
  distance: string
  direction: "straight" | "left" | "right" | "destination"
}

export interface GuidanceTarget {
  exitLabel: string
  distance: string
  steps: GuidanceStep[]
}

export interface LiveState {
  zones: Zone[]
  exits: Exit[]
  sensors: Sensor[]
  alerts: Alert[]
  paths: EvacuationPath[]
  sensorHistory: {
    smoke: { time: string; value: number }[]
    temperature: { time: string; value: number }[]
    gas: { time: string; value: number }[]
  }
  lastUpdated: string
  guidanceTarget: GuidanceTarget
}

// --------------------------------------------------------------------------
// Thresholds (same as before — based on real-world sensor standards)
// --------------------------------------------------------------------------

const THRESHOLDS = {
  smoke: { warning: 200, danger: 600 },         // ppm
  temperature: { warning: 35, danger: 60 },      // Celsius
  gas: { warning: 150, danger: 300 },            // ppm
} as const

function sensorStatus(s: Sensor): Sensor["status"] {
  if (s.type === "flame") return s.value > 0 ? "danger" : "normal"
  const t = THRESHOLDS[s.type as keyof typeof THRESHOLDS]
  if (!t) return "normal"
  if (s.value >= t.danger) return "danger"
  if (s.value >= t.warning) return "warning"
  return "normal"
}

function zoneStatusFromSensors(sensors: Sensor[], zoneName: string): Zone["status"] {
  const zs = sensors.filter((s) => s.zone === zoneName)
  if (zs.some((s) => s.status === "danger")) return "danger"
  if (zs.some((s) => s.status === "warning")) return "warning"
  return "safe"
}

function timeLabel(): string {
  const d = new Date()
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`
}

function timestamp(): string {
  return new Date().toLocaleTimeString("en-US", {
    hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
  })
}

function generateGuidance(zones: Zone[], paths: EvacuationPath[], fromZone?: string): GuidanceTarget {
  const rec =
    paths.find((p) => p.from === fromZone && p.status === "recommended") ??
    paths.find((p) => p.from === fromZone && p.status === "alternative") ??
    paths.find((p) => p.status === "recommended") ??
    paths.find((p) => p.status === "alternative")

  if (!rec || rec.nodes.length < 2) {
    const safeZones = zones.filter((z) => z.status === "safe")
    const shelterName = safeZones.length > 0 ? safeZones[0].name : "nearest interior room"
    return {
      exitLabel: "Shelter In Place",
      distance: "N/A",
      steps: [
        { id: 1, instruction: `All exits blocked. Move to ${shelterName} and await rescue.`, distance: "N/A", direction: "straight" },
        { id: 2, instruction: "Close all doors, seal gaps, stay low to the floor.", distance: "--", direction: "straight" },
        { id: 3, instruction: "Signal for help at the nearest window if safe to do so.", distance: "--", direction: "destination" },
      ],
    }
  }

  const nodes = rec.nodes
  let totalDist = 0
  for (let i = 1; i < nodes.length; i++) {
    totalDist += Math.hypot(nodes[i].x - nodes[i - 1].x, nodes[i].y - nodes[i - 1].y)
  }

  const steps: GuidanceStep[] = []
  let stepId = 1
  for (let i = 1; i < nodes.length; i++) {
    const dx = nodes[i].x - nodes[i - 1].x
    const dy = nodes[i].y - nodes[i - 1].y
    const dist = Math.hypot(dx, dy)
    let direction: GuidanceStep["direction"] = "straight"
    if (i === nodes.length - 1) direction = "destination"
    else if (Math.abs(dx) > Math.abs(dy)) direction = dx > 0 ? "right" : "left"
    const mx = (nodes[i].x + nodes[i - 1].x) / 2
    const my = (nodes[i].y + nodes[i - 1].y) / 2
    const through = zones.find((z) => mx >= z.x && mx <= z.x + z.width && my >= z.y && my <= z.y + z.height)
    const zoneName = through ? ` through ${through.name}` : ""
    let instruction: string
    if (direction === "destination") instruction = `Arrive at ${rec.to} — proceed through the exit`
    else if (direction === "left") instruction = `Turn left${zoneName}`
    else if (direction === "right") instruction = `Turn right${zoneName}`
    else instruction = `Continue straight${zoneName}`
    steps.push({ id: stepId++, instruction, distance: `${Math.round(dist)}m`, direction })
  }
  return { exitLabel: rec.to, distance: `${Math.round(totalDist)}m`, steps }
}

export function getGuidanceForZone(zoneName: string): GuidanceTarget {
  const state = getLiveState()
  return generateGuidance(state.zones, state.paths, zoneName)
}

export function getActiveHazards(): { type: string; value: number; unit: string; zone: string; status: "warning" | "danger" }[] {
  const state = getLiveState()
  return state.sensors
    .filter((sensor) => sensor.status === "warning" || sensor.status === "danger")
    .map((sensor) => ({
      type: sensor.type,
      value: sensor.value,
      unit: sensor.unit,
      zone: sensor.zone,
      status: sensor.status,
    }))
}

// --------------------------------------------------------------------------
// Global singleton state (server-side in-memory store)
// --------------------------------------------------------------------------

let _state: LiveState | null = null

function initState(): LiveState {
  const zones = clone(BUILDING_ZONES)
  const exits = clone(EXITS)
  // Reset all sensors to default safe values — real hardware will push real readings
  const sensors: Sensor[] = clone(SENSORS).map((s: Sensor) => ({
    ...s,
    value: s.type === "flame" ? 0 : 0,
    status: "normal" as Sensor["status"],
  }))
  const alerts = clone(ALERTS).filter((a: Alert) => a.type === "info") // keep only info, drop sim alerts
  const history = clone(SENSOR_HISTORY)
  const paths = calculateEvacuationPaths(zones, exits)
  const guidance = generateGuidance(zones, paths)
  return {
    zones, exits, sensors, alerts, paths,
    sensorHistory: history,
    lastUpdated: timestamp(),
    guidanceTarget: guidance,
  }
}

export function getLiveState(): LiveState {
  if (!_state) {
    _state = initState()
  }
  return _state
}

// --------------------------------------------------------------------------
// Called by /api/sensors (POST) when a hardware sensor pushes a new reading
// --------------------------------------------------------------------------

export function updateSensorReading(reading: SensorReading): Sensor | null {
  const state = getLiveState()

  // Find the matching sensor by sensorId
  const sensor = state.sensors.find((s) => s.id === reading.sensorId)
  if (!sensor) return null

  // Update value and status
  sensor.value = reading.value
  if (reading.zone) sensor.zone = reading.zone
  sensor.status = sensorStatus(sensor)

  const ts = timestamp()
  const tl = timeLabel()

  // Recalculate zone status based on all sensors in that zone
  for (const zone of state.zones) {
    const oldStatus = zone.status
    zone.status = zoneStatusFromSensors(state.sensors, zone.name)
    if (zone.status !== oldStatus && zone.status !== "safe") {
      state.alerts.unshift({
        id: `a-live-${Date.now()}-${zone.id}`,
        type: zone.status === "danger" ? "critical" : "warning",
        message: zone.status === "danger"
          ? `⚠ DANGER: ${zone.name} has triggered critical sensor thresholds`
          : `WARNING: Elevated readings detected in ${zone.name}`,
        timestamp: ts,
        sensorId: reading.sensorId,
        zone: zone.name,
      })
      void sendPushNotification(
        zone.status === "danger" ? "Critical evacuation alert" : "Hazard warning",
        `${zone.name} reports a ${zone.status} hazard. Follow the evacuation guidance now.`,
      )
    }
  }

  // Block exits adjacent to danger zones
  for (const exit of state.exits) {
    const adjacent = state.zones.some(
      (z) => z.status === "danger" &&
        exit.x >= z.x - 5 && exit.x <= z.x + z.width + 5 &&
        exit.y >= z.y - 5 && exit.y <= z.y + z.height + 5
    )
    if (adjacent && exit.status !== "blocked") {
      exit.status = "blocked"
      state.alerts.unshift({
        id: `a-exit-${exit.id}-${Date.now()}`,
        type: "critical",
        message: `${exit.label} BLOCKED due to adjacent hazard`,
        timestamp: ts,
        sensorId: "",
        zone: "System",
      })
    }
  }

  // Update sensor history (peak values)
  const peakSmoke = Math.max(0, ...state.sensors.filter((s) => s.type === "smoke").map((s) => s.value))
  const peakTemp = Math.max(0, ...state.sensors.filter((s) => s.type === "temperature").map((s) => s.value))
  const peakGas = Math.max(0, ...state.sensors.filter((s) => s.type === "gas").map((s) => s.value))
  state.sensorHistory.smoke = [...state.sensorHistory.smoke.slice(-7), { time: tl, value: peakSmoke }]
  state.sensorHistory.temperature = [...state.sensorHistory.temperature.slice(-7), { time: tl, value: peakTemp }]
  state.sensorHistory.gas = [...state.sensorHistory.gas.slice(-7), { time: tl, value: peakGas }]

  // Recalculate evacuation paths and guidance
  state.paths = calculateEvacuationPaths(state.zones, state.exits)
  state.guidanceTarget = generateGuidance(state.zones, state.paths)

  // Keep only latest 30 alerts
  state.alerts.length = Math.min(state.alerts.length, 30)
  state.lastUpdated = ts

  return sensor
}
