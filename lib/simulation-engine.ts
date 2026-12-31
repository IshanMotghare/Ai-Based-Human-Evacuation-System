"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import {
  BUILDING_ZONES,
  EXITS,
  SENSORS,
  ALERTS,
  SENSOR_HISTORY,
  type Zone,
  type Exit,
  type Sensor,
  type Alert,
  type EvacuationPath,
} from "./simulation-data"
import { calculateEvacuationPaths } from "./astar"

// ---- Public types ---------------------------------------------------------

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

export interface SimulationState {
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
  tick: number
  lastSpreadTime: string
  guidanceTarget: GuidanceTarget
}

// ---- Zone adjacency -------------------------------------------------------
// Each zone lists the IDs it directly borders. Symmetry is enforced here so
// that fire can spread in both directions.

const ZONE_ADJACENCY: Record<string, string[]> = {
  f0_r0: ["f0_r1", "f0_corridor_0"], // VS008
  f0_r1: ["f0_r0", "f0_r2", "f0_corridor_0"], // VS007
  f0_r2: ["f0_r1", "f0_r3", "f0_corridor_0"], // VS006
  f0_r3: ["f0_r2", "f0_r4", "f0_corridor_0"], // VS005
  f0_r4: ["f0_r3", "f0_corridor_0"], // VS004
  f0_r5: ["f0_r6", "f0_corridor_3", "f0_corridor_4"], // LAB 1
  f0_r6: ["f0_r5", "f0_r7", "f0_corridor_4"], // LAB 2
  f0_r7: ["f0_r6", "f0_corridor_3", "f0_corridor_4"], // LAB 3
  f0_r8: ["f0_corridor_2"], // HOD OFFICE
  f0_r9: ["f0_corridor_3"], // STAFFROOM
}

// ---- Sensor thresholds ----------------------------------------------------

const THRESHOLDS = {
  smoke: { warning: 200, danger: 600 },
  temperature: { warning: 35, danger: 60 },
  gas: { warning: 150, danger: 300 },
} as const

// ---- Pure helpers (no Date in render) ------------------------------------

function clone<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj))
}

/** Only called inside useEffect / useCallback -- never during render. */
function timestamp(): string {
  return new Date().toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  })
}

/** Short HH:MM label for chart x-axis. */
function timeLabel(): string {
  const d = new Date()
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`
}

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

// ---- Guidance generation --------------------------------------------------

function generateGuidance(zones: Zone[], paths: EvacuationPath[]): GuidanceTarget {
  // Prefer "recommended", fall back to any "alternative"
  const rec = paths.find((p) => p.status === "recommended") ?? paths.find((p) => p.status === "alternative")

  if (!rec || rec.nodes.length < 2) {
    // No viable path at all -- shelter-in-place
    const safeZones = zones.filter((z) => z.status === "safe")
    const shelterName = safeZones.length > 0 ? safeZones[0].name : "nearest interior room"
    return {
      exitLabel: "Shelter In Place",
      distance: "N/A",
      steps: [
        {
          id: 1,
          instruction: `All exits blocked. Proceed to ${shelterName} and await rescue.`,
          distance: "N/A",
          direction: "straight",
        },
        {
          id: 2,
          instruction: "Close all doors, seal gaps, and stay low to the ground.",
          distance: "--",
          direction: "straight",
        },
        {
          id: 3,
          instruction: "Signal for help at the nearest window if safe to do so.",
          distance: "--",
          direction: "destination",
        },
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
    if (i === nodes.length - 1) {
      direction = "destination"
    } else if (Math.abs(dx) > Math.abs(dy)) {
      direction = dx > 0 ? "right" : "left"
    }

    // Find which zone this segment passes through
    const mx = (nodes[i].x + nodes[i - 1].x) / 2
    const my = (nodes[i].y + nodes[i - 1].y) / 2
    const through = zones.find(
      (z) => mx >= z.x && mx <= z.x + z.width && my >= z.y && my <= z.y + z.height
    )

    const zoneName = through ? ` through ${through.name}` : ""
    let instruction: string
    if (direction === "destination") {
      instruction = `Arrive at ${rec.to} -- proceed through the exit`
    } else if (direction === "left") {
      instruction = `Turn left${zoneName}`
    } else if (direction === "right") {
      instruction = `Turn right${zoneName}`
    } else {
      instruction = `Continue straight${zoneName}`
    }

    steps.push({ id: stepId++, instruction, distance: `${Math.round(dist)}m`, direction })
  }

  return { exitLabel: rec.to, distance: `${Math.round(totalDist)}m`, steps }
}

// ---- Hazard spread logic --------------------------------------------------

interface SpreadResult {
  zones: Zone[]
  exits: Exit[]
  sensors: Sensor[]
  alerts: Alert[]
}

function spreadHazards(
  prevZones: Zone[],
  prevExits: Exit[],
  prevSensors: Sensor[],
  prevAlerts: Alert[]
): SpreadResult {
  const zones = clone(prevZones)
  const sensors = clone(prevSensors)
  const exits = clone(prevExits) // persists exit blocking across ticks
  const alerts = clone(prevAlerts)
  const ts = timestamp()

  // Snapshot danger zone IDs BEFORE this tick so we only spread from them
  const dangerIds = new Set(zones.filter((z) => z.status === "danger").map((z) => z.id))

  // 1. Spread fire from each danger zone to its neighbours
  for (const dzId of dangerIds) {
    const neighbours = ZONE_ADJACENCY[dzId] ?? []
    for (const nId of neighbours) {
      const zone = zones.find((z) => z.id === nId)
      if (!zone || zone.status === "danger" || zone.status === "blocked") continue

      const zoneSensors = sensors.filter((s) => s.zone === zone.name)

      if (zone.status === "warning") {
        // Escalate warning -> danger: large bumps
        for (const s of zoneSensors) {
          if (s.type === "smoke") s.value = Math.min(999, s.value + 100 + Math.floor(Math.random() * 200))
          else if (s.type === "temperature") s.value = Math.min(120, s.value + 8 + Math.floor(Math.random() * 15))
          else if (s.type === "gas") s.value = Math.min(500, s.value + 50 + Math.floor(Math.random() * 80))
          else if (s.type === "flame") s.value = 1
          s.status = sensorStatus(s)
        }
      } else {
        // Safe -> warning: moderate bumps
        for (const s of zoneSensors) {
          if (s.type === "smoke") s.value = Math.min(999, s.value + 60 + Math.floor(Math.random() * 100))
          else if (s.type === "temperature") s.value = Math.min(120, s.value + 4 + Math.floor(Math.random() * 8))
          else if (s.type === "gas") s.value = Math.min(500, s.value + 20 + Math.floor(Math.random() * 50))
          s.status = sensorStatus(s)
        }
      }

      const oldStatus = zone.status
      zone.status = zoneStatusFromSensors(sensors, zone.name)

      if (zone.status !== oldStatus) {
        alerts.unshift({
          id: `a-${Date.now()}-${nId}-${Math.random().toString(36).slice(2, 6)}`,
          type: zone.status === "danger" ? "critical" : "warning",
          message:
            zone.status === "danger"
              ? `FIRE SPREAD: ${zone.name} now in DANGER`
              : `Elevated readings in ${zone.name} -- Hazard approaching`,
          timestamp: ts,
          sensorId: "",
          zone: zone.name,
        })
      }
    }
  }

  // 2. Self-escalation for existing warning zones (heat build-up)
  for (const zone of zones) {
    if (zone.status !== "warning") continue
    if (dangerIds.has(zone.id)) continue
    const zoneSensors = sensors.filter((s) => s.zone === zone.name)
    for (const s of zoneSensors) {
      if (s.type === "smoke") s.value = Math.min(999, s.value + 5 + Math.floor(Math.random() * 20))
      else if (s.type === "temperature") s.value = Math.min(120, s.value + 1 + Math.floor(Math.random() * 3))
      else if (s.type === "gas") s.value = Math.min(500, s.value + 3 + Math.floor(Math.random() * 10))
      s.status = sensorStatus(s)
    }
    zone.status = zoneStatusFromSensors(sensors, zone.name)
  }

  // 3. Block exits that sit adjacent to danger zones
  for (const exit of exits) {
    const adjacent = zones.some(
      (z) =>
        z.status === "danger" &&
        exit.x >= z.x - 5 &&
        exit.x <= z.x + z.width + 5 &&
        exit.y >= z.y - 5 &&
        exit.y <= z.y + z.height + 5
    )
    if (adjacent && exit.status !== "blocked") {
      exit.status = "blocked"
      alerts.unshift({
        id: `a-exit-${exit.id}-${Date.now()}`,
        type: "critical",
        message: `${exit.label} BLOCKED due to adjacent fire`,
        timestamp: ts,
        sensorId: "",
        zone: "System",
      })
    }
  }

  // Exit D always blocked (structural damage from initial scenario)
  const exitD = exits.find((e) => e.id === "e4")
  if (exitD) exitD.status = "blocked"

  // 4. System recalculation info
  const dangerCount = zones.filter((z) => z.status === "danger").length
  const openExitCount = exits.filter((e) => e.status === "open").length
  alerts.unshift({
    id: `a-recalc-${Date.now()}`,
    type: "info",
    message: `A* recalculation complete: ${dangerCount} danger zone${dangerCount !== 1 ? "s" : ""}, ${openExitCount} exit${openExitCount !== 1 ? "s" : ""} open`,
    timestamp: ts,
    sensorId: "",
    zone: "System",
  })

  // Cap alerts
  alerts.length = Math.min(alerts.length, 30)

  return { zones, exits, sensors, alerts }
}

// ---- SSR-safe placeholder -------------------------------------------------
const SSR_TIME_PLACEHOLDER = "--:--:--"

// ---- React hook -----------------------------------------------------------

export function useSimulation() {
  const [state, setState] = useState<SimulationState>(() => {
    const zones = clone(BUILDING_ZONES)
    const exits = clone(EXITS)
    const sensors = clone(SENSORS)
    const alerts = clone(ALERTS)
    const history = clone(SENSOR_HISTORY)
    const paths = calculateEvacuationPaths(zones, exits)
    const guidance = generateGuidance(zones, paths)

    return {
      zones,
      exits,
      sensors,
      alerts,
      paths,
      sensorHistory: history,
      tick: 0,
      lastSpreadTime: SSR_TIME_PLACEHOLDER,
      guidanceTarget: guidance,
    }
  })

  const tickRef = useRef(0)

  const advanceSimulation = useCallback(() => {
    setState((prev) => {
      const nextTick = prev.tick + 1
      tickRef.current = nextTick

      // 1. Spread hazards
      const { zones, exits, sensors, alerts } = spreadHazards(
        prev.zones,
        prev.exits,
        prev.sensors,
        prev.alerts
      )

      // 2. Update sensor history
      const tl = timeLabel()
      const peakSmoke = Math.max(0, ...sensors.filter((s) => s.type === "smoke").map((s) => s.value))
      const peakTemp = Math.max(0, ...sensors.filter((s) => s.type === "temperature").map((s) => s.value))
      const peakGas = Math.max(0, ...sensors.filter((s) => s.type === "gas").map((s) => s.value))

      const sensorHistory = {
        smoke: [...prev.sensorHistory.smoke.slice(-7), { time: tl, value: peakSmoke }],
        temperature: [...prev.sensorHistory.temperature.slice(-7), { time: tl, value: peakTemp }],
        gas: [...prev.sensorHistory.gas.slice(-7), { time: tl, value: peakGas }],
      }

      // 3. Recalculate evacuation paths using A*
      const paths = calculateEvacuationPaths(zones, exits)

      // 4. Regenerate user guidance from new paths
      const guidanceTarget = generateGuidance(zones, paths)

      return {
        zones,
        exits,
        sensors,
        alerts,
        paths,
        sensorHistory,
        tick: nextTick,
        lastSpreadTime: timestamp(),
        guidanceTarget,
      }
    })
  }, [])

  const resetSimulation = useCallback(() => {
    const zones = clone(BUILDING_ZONES)
    const exits = clone(EXITS)
    const sensors = clone(SENSORS)
    const alerts = clone(ALERTS)
    const history = clone(SENSOR_HISTORY)
    const paths = calculateEvacuationPaths(zones, exits)
    const guidance = generateGuidance(zones, paths)
    tickRef.current = 0

    setState({
      zones,
      exits,
      sensors,
      alerts,
      paths,
      sensorHistory: history,
      tick: 0,
      lastSpreadTime: timestamp(),
      guidanceTarget: guidance,
    })
  }, [])

  // Hydration-safe: set real timestamp on mount, then auto-advance every 10s
  useEffect(() => {
    setState((prev) => ({ ...prev, lastSpreadTime: timestamp() }))
    const id = setInterval(advanceSimulation, 10_000)
    return () => clearInterval(id)
  }, [advanceSimulation])

  return { state, advanceSimulation, resetSimulation }
}
