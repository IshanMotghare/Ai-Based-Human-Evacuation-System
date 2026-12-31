// Simulated IoT sensor data and building layout for Campus: Vikramsheela
// Synchronized with Campus/holographic_floor_map.py (100 x 60 architectural footprint, 3 floors)

export function clone<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj))
}

export type RoomKind = "VS" | "LAB" | "HOD" | "STAFF" | "CORRIDOR" | "OPEN"

export interface Sensor {
  id: string
  type: "smoke" | "flame" | "temperature" | "gas"
  label: string
  x: number // percentage position on floor map (0-100)
  y: number // percentage position on floor map (0-100)
  floor?: number // 0 = Ground, 1 = 1st, 2 = 2nd
  value: number
  unit: string
  status: "normal" | "warning" | "danger"
  zone: string
}

export interface Zone {
  id: string
  name: string
  x: number // 0-100%
  y: number // 0-100%
  width: number
  height: number
  floor?: number // 0 = Ground, 1 = 1st, 2 = 2nd
  kind?: RoomKind
  // Architectural coordinates (100 x 60) matching holographic_floor_map.py
  hx?: number
  hy?: number
  hw?: number
  hd?: number
  status: "safe" | "warning" | "danger" | "blocked"
}

export interface Exit {
  id: string
  label: string
  x: number // 0-100%
  y: number // 0-100%
  hx?: number
  hy?: number
  orientation?: "east" | "north"
  status: "open" | "blocked"
}

export interface PathNode {
  x: number
  y: number
  floor?: number
}

export interface EvacuationPath {
  id: string
  from: string
  to: string
  floor?: number
  nodes: PathNode[]
  status: "recommended" | "alternative" | "blocked"
}

export interface Alert {
  id: string
  type: "critical" | "warning" | "info"
  message: string
  timestamp: string
  sensorId: string
  zone: string
}

export const CAMPUS_NAME = "Vikramsheela"
export const FLOOR_LABELS: Record<number, string> = {
  0: "Ground Floor",
  1: "1st Floor",
  2: "2nd Floor",
}

// Architectural templates from Campus/holographic_floor_map.py (100 x 60)
export interface RoomTemplate {
  baseCode: string
  hx: number
  hy: number
  hw: number
  hd: number
  kind: RoomKind
  vsSuffix?: number
}

export const VIKRAMSHEELA_ROOM_TEMPLATES: RoomTemplate[] = [
  { baseCode: "VS", hx: 1, hy: 42, hw: 21, hd: 17, kind: "VS", vsSuffix: 8 },
  { baseCode: "VS", hx: 1, hy: 27, hw: 21, hd: 14, kind: "VS", vsSuffix: 7 },
  { baseCode: "VS", hx: 1, hy: 12, hw: 21, hd: 14, kind: "VS", vsSuffix: 6 },
  { baseCode: "VS", hx: 1, hy: 1, hw: 21, hd: 10, kind: "VS", vsSuffix: 5 },
  { baseCode: "VS", hx: 22, hy: 1, hw: 18, hd: 15, kind: "VS", vsSuffix: 4 },
  { baseCode: "LAB 1", hx: 54, hy: 45, hw: 19, hd: 14, kind: "LAB" },
  { baseCode: "LAB 2", hx: 78, hy: 45, hw: 20, hd: 14, kind: "LAB" },
  { baseCode: "LAB 3", hx: 78, hy: 30, hw: 20, hd: 14, kind: "LAB" },
  { baseCode: "HOD OFFICE", hx: 40, hy: 1, hw: 20, hd: 14, kind: "HOD" },
  { baseCode: "STAFFROOM", hx: 62, hy: 1, hw: 36, hd: 24, kind: "STAFF" },
]

export const VIKRAMSHEELA_VOIDS = [
  { name: "Open to Sky", hx: 28, hy: 30, hw: 26, hd: 29 },
  { name: "Open to Sky", hx: 28, hy: 16, hw: 20, hd: 10 },
  { name: "Open to Sky", hx: 54, hy: 16, hw: 9, hd: 10 },
]

export const VIKRAMSHEELA_CORRIDORS = [
  { hx: 22, hy: 0, hw: 6, hd: 60 },
  { hx: 28, hy: 26, hw: 26, hd: 4 },
  { hx: 48, hy: 15, hw: 6, hd: 15 },
  { hx: 54, hy: 25, hw: 44, hd: 5 },
  { hx: 73, hy: 30, hw: 5, hd: 30 },
]

export const VIKRAMSHEELA_STAIRS = {
  hx: 54,
  hy: 30,
  stepCount: 10,
  stepW: 1.9,
  stepD: 3.2,
  pctX: 54,
  pctY: 52,
}

const toPctY = (hy: number) => Math.round((hy / 60) * 1000) / 10
const toPctH = (hd: number) => Math.round((hd / 60) * 1000) / 10

function formatRoomName(tpl: RoomTemplate, floor: number): string {
  if (tpl.kind === "VS" && tpl.vsSuffix !== undefined) {
    return `VS${floor}${String(tpl.vsSuffix).padStart(2, "0")}`
  }
  return floor > 0 ? `${tpl.baseCode} (F${floor})` : tpl.baseCode
}

const INITIAL_DANGER_ROOMS = new Set(["LAB 1"])
const INITIAL_WARNING_ROOMS = new Set(["LAB 2", "STAFFROOM"])

export const BUILDING_ZONES: Zone[] = [0, 1, 2].flatMap((floor) => {
  const rooms: Zone[] = VIKRAMSHEELA_ROOM_TEMPLATES.map((tpl, idx) => {
    const name = formatRoomName(tpl, floor)
    const status: Zone["status"] = INITIAL_DANGER_ROOMS.has(name)
      ? "danger"
      : INITIAL_WARNING_ROOMS.has(name)
        ? "warning"
        : "safe"
    return {
      id: `f${floor}_r${idx}`,
      name,
      x: tpl.hx,
      y: toPctY(tpl.hy),
      width: tpl.hw,
      height: toPctH(tpl.hd),
      floor,
      kind: tpl.kind,
      hx: tpl.hx,
      hy: tpl.hy,
      hw: tpl.hw,
      hd: tpl.hd,
      status,
    }
  })

  // Walkable corridor spine for A* pathfinding on each floor
  const corridors: Zone[] = VIKRAMSHEELA_CORRIDORS.map((c, cIdx) => ({
    id: `f${floor}_corridor_${cIdx}`,
    name: floor === 0 ? "Corridor" : `Corridor (F${floor})`,
    x: c.hx,
    y: toPctY(c.hy),
    width: c.hw,
    height: toPctH(c.hd),
    floor,
    kind: "CORRIDOR" as const,
    hx: c.hx,
    hy: c.hy,
    hw: c.hw,
    hd: c.hd,
    status: "safe" as const,
  }))

  return [...rooms, ...corridors]
})

export const EXITS: Exit[] = [
  { id: "e1", label: "Exit 1", x: 98, y: toPctY(27.5), hx: 98, hy: 27.5, orientation: "east", status: "open" },
  { id: "e2", label: "Exit 2", x: 75.5, y: toPctY(59), hx: 75.5, hy: 59, orientation: "north", status: "open" },
  { id: "e3", label: "Exit 3", x: 25, y: toPctY(59.5), hx: 25, hy: 60, orientation: "north", status: "open" },
]

export const SENSORS: Sensor[] = [
  { id: "s1", type: "smoke", label: "Smoke-01", x: 63, y: toPctY(52), floor: 0, value: 850, unit: "ppm", status: "danger", zone: "LAB 1" },
  { id: "s2", type: "flame", label: "Flame-01", x: 60, y: toPctY(50), floor: 0, value: 1, unit: "", status: "danger", zone: "LAB 1" },
  { id: "s3", type: "temperature", label: "Temp-01", x: 67, y: toPctY(54), floor: 0, value: 78, unit: "C", status: "danger", zone: "LAB 1" },
  { id: "s4", type: "smoke", label: "Smoke-02", x: 88, y: toPctY(52), floor: 0, value: 320, unit: "ppm", status: "warning", zone: "LAB 2" },
  { id: "s5", type: "temperature", label: "Temp-02", x: 85, y: toPctY(50), floor: 0, value: 42, unit: "C", status: "warning", zone: "LAB 2" },
  { id: "s6", type: "smoke", label: "Smoke-03", x: 11, y: toPctY(50), floor: 0, value: 45, unit: "ppm", status: "normal", zone: "VS008" },
  { id: "s7", type: "temperature", label: "Temp-03", x: 11, y: toPctY(19), floor: 0, value: 24, unit: "C", status: "normal", zone: "VS006" },
  { id: "s8", type: "gas", label: "Gas-01", x: 80, y: toPctY(13), floor: 0, value: 180, unit: "ppm", status: "warning", zone: "STAFFROOM" },
  { id: "s9", type: "temperature", label: "Temp-04", x: 76, y: toPctY(10), floor: 0, value: 38, unit: "C", status: "warning", zone: "STAFFROOM" },
  { id: "s10", type: "smoke", label: "Smoke-04", x: 11, y: toPctY(50), floor: 1, value: 25, unit: "ppm", status: "normal", zone: "VS108" },
  { id: "s11", type: "temperature", label: "Temp-05", x: 50, y: toPctY(8), floor: 0, value: 23, unit: "C", status: "normal", zone: "HOD OFFICE" },
  { id: "s12", type: "smoke", label: "Smoke-05", x: 31, y: toPctY(8), floor: 2, value: 95, unit: "ppm", status: "normal", zone: "VS204" },
]

export const EVACUATION_PATHS: EvacuationPath[] = [
  {
    id: "p1",
    from: "LAB 1",
    to: "Exit 1",
    floor: 0,
    nodes: [
      { x: 58, y: toPctY(45), floor: 0 },
      { x: 58, y: toPctY(27.5), floor: 0 },
      { x: 98, y: toPctY(27.5), floor: 0 },
    ],
    status: "recommended",
  },
  {
    id: "p2",
    from: "VS008",
    to: "Exit 3",
    floor: 0,
    nodes: [
      { x: 11, y: toPctY(50), floor: 0 },
      { x: 25, y: toPctY(50), floor: 0 },
      { x: 25, y: toPctY(59.5), floor: 0 },
    ],
    status: "recommended",
  },
  {
    id: "p3",
    from: "HOD OFFICE",
    to: "Exit 1",
    floor: 0,
    nodes: [
      { x: 50, y: toPctY(15), floor: 0 },
      { x: 51, y: toPctY(28), floor: 0 },
      { x: 98, y: toPctY(27.5), floor: 0 },
    ],
    status: "recommended",
  },
]

export const ALERTS: Alert[] = [
  { id: "a1", type: "critical", message: "Fire detected in LAB 1 (Ground Floor) - Immediate evacuation required", timestamp: "14:32:05", sensorId: "s2", zone: "LAB 1" },
  { id: "a2", type: "critical", message: "Smoke level CRITICAL (850 ppm) in LAB 1", timestamp: "14:32:03", sensorId: "s1", zone: "LAB 1" },
  { id: "a3", type: "critical", message: "Temperature exceeds 75C in LAB 1", timestamp: "14:31:58", sensorId: "s3", zone: "LAB 1" },
  { id: "a4", type: "warning", message: "Elevated smoke detected in LAB 2 (320 ppm)", timestamp: "14:32:10", sensorId: "s4", zone: "LAB 2" },
  { id: "a5", type: "warning", message: "Temperature rising in STAFFROOM (38C)", timestamp: "14:31:45", sensorId: "s9", zone: "STAFFROOM" },
  { id: "a6", type: "warning", message: "Gas leak detected in STAFFROOM (180 ppm)", timestamp: "14:31:30", sensorId: "s8", zone: "STAFFROOM" },
  { id: "a7", type: "info", message: "Exit 1, Exit 2 & Exit 3 active on Ground Floor — Staircase clear for F1/F2", timestamp: "14:32:08", sensorId: "", zone: "Vikramsheela" },
  { id: "a8", type: "info", message: "Holographic A* evacuation paths calculated across 3 floors", timestamp: "14:32:06", sensorId: "", zone: "Vikramsheela" },
]

export const SENSOR_HISTORY = {
  smoke: [
    { time: "14:25", value: 30 },
    { time: "14:26", value: 35 },
    { time: "14:27", value: 55 },
    { time: "14:28", value: 120 },
    { time: "14:29", value: 280 },
    { time: "14:30", value: 450 },
    { time: "14:31", value: 650 },
    { time: "14:32", value: 850 },
  ],
  temperature: [
    { time: "14:25", value: 24 },
    { time: "14:26", value: 26 },
    { time: "14:27", value: 31 },
    { time: "14:28", value: 38 },
    { time: "14:29", value: 48 },
    { time: "14:30", value: 58 },
    { time: "14:31", value: 68 },
    { time: "14:32", value: 78 },
  ],
  gas: [
    { time: "14:25", value: 50 },
    { time: "14:26", value: 55 },
    { time: "14:27", value: 70 },
    { time: "14:28", value: 95 },
    { time: "14:29", value: 120 },
    { time: "14:30", value: 145 },
    { time: "14:31", value: 165 },
    { time: "14:32", value: 180 },
  ],
}
