"use client"

import { useState, useMemo } from "react"
import type { Sensor, Zone, Exit, EvacuationPath, RoomKind } from "@/lib/simulation-data"
import {
  VIKRAMSHEELA_CORRIDORS,
  VIKRAMSHEELA_VOIDS,
  VIKRAMSHEELA_STAIRS,
  CAMPUS_NAME,
} from "@/lib/simulation-data"
import { Flame, Wind, Thermometer, AlertTriangle, RotateCcw, Layers, Box } from "lucide-react"

function getSensorIcon(type: Sensor["type"]) {
  switch (type) {
    case "flame":
      return Flame
    case "smoke":
      return Wind
    case "temperature":
      return Thermometer
    case "gas":
      return AlertTriangle
  }
}

function getSensorStatusColor(status: Sensor["status"]) {
  switch (status) {
    case "normal":
      return "text-safe"
    case "warning":
      return "text-warning"
    case "danger":
      return "text-danger"
  }
}

const CATEGORY_COLORS: Record<RoomKind, { floor: string; wall: string; edge: string; text: string }> = {
  VS: { floor: "rgba(0, 184, 255, 0.24)", wall: "rgba(0, 153, 255, 0.10)", edge: "#5CE6FF", text: "#BAE6FD" },
  LAB: { floor: "rgba(177, 78, 255, 0.26)", wall: "rgba(147, 51, 234, 0.11)", edge: "#E0A8FF", text: "#E9D5FF" },
  STAFF: { floor: "rgba(0, 214, 143, 0.24)", wall: "rgba(0, 179, 119, 0.10)", edge: "#66F7C5", text: "#A7F3D0" },
  HOD: { floor: "rgba(255, 170, 43, 0.26)", wall: "rgba(230, 138, 0, 0.11)", edge: "#FFD27D", text: "#FDE68A" },
  CORRIDOR: { floor: "rgba(124, 232, 255, 0.34)", wall: "rgba(124, 232, 255, 0.08)", edge: "#E0FAFF", text: "#E0FAFF" },
  OPEN: { floor: "rgba(0, 229, 255, 0.04)", wall: "rgba(0, 229, 255, 0.04)", edge: "#00E5FF", text: "#7CEEFF" },
}

const FLOOR_SPACING = 7.2
const WALL_HEIGHT = 3.0

// Corridor spine in 100x60 architectural coordinates
const CORRIDOR_SPINE: [number, number, number, number][] = [
  [25, 50, 25, 34],
  [25, 34, 25, 28],
  [25, 28, 25, 19],
  [25, 19, 25, 6],
  [25, 28, 51, 28],
  [51, 28, 51, 15],
  [51, 28, 58, 27.5],
  [58, 27.5, 75.5, 27.5],
  [75.5, 27.5, 98, 27.5],
  [75.5, 27.5, 75.5, 59],
]

interface FloorMapProps {
  zones: Zone[]
  exits: Exit[]
  sensors: Sensor[]
  paths: EvacuationPath[]
  tick: number
  users?: any[]
}

export function FloorMap({ zones, exits, sensors, paths, users = [] }: FloorMapProps) {
  const [selectedFloor, setSelectedFloor] = useState<"ALL" | 0 | 1 | 2>("ALL")
  const [viewMode, setViewMode] = useState<"3D" | "2D">("3D")
  const [yawDeg, setYawDeg] = useState(-26)
  const [hoveredSensor, setHoveredSensor] = useState<string | null>(null)
  const [showPaths, setShowPaths] = useState(true)
  const [showSensors, setShowSensors] = useState(true)
  const [showUsers, setShowUsers] = useState(true)

  const visibleFloors = useMemo(
    () => (selectedFloor === "ALL" ? [0, 1, 2] : [selectedFloor]),
    [selectedFloor]
  )

  // Isometric / 2D projection helper
  const project = useMemo(() => {
    const rad = ((viewMode === "2D" ? 0 : yawDeg) * Math.PI) / 180
    const cosA = Math.cos(rad)
    const sinA = Math.sin(rad)
    const tilt = viewMode === "2D" ? 1.0 : 0.56
    const scale = viewMode === "2D" ? 7.2 : 6.2
    const zScale = viewMode === "2D" ? 0 : 12.5
    const originX = 450
    const originY = viewMode === "2D" ? 265 : selectedFloor === "ALL" ? 360 : 275

    return (hx: number, hy: number, hz: number): [number, number] => {
      const cx = hx - 50
      const cy = 30 - hy
      const rx = cx * cosA - cy * sinA
      const ry = cx * sinA + cy * cosA
      return [
        Math.round((originX + rx * scale) * 10) / 10,
        Math.round((originY + ry * scale * tilt - hz * zScale) * 10) / 10,
      ]
    }
  }, [viewMode, yawDeg, selectedFloor])

  const ptsToStr = (pts: [number, number][]) => pts.map((p) => `${p[0]},${p[1]}`).join(" ")

  // Group user counts by zone name
  const usersByZone = useMemo(() => {
    const map: Record<string, { total: number; sos: number }> = {}
    for (const u of users) {
      if (u.status === "escaped" || u.status === "safe") continue
      const z = u.lastZone
      if (!z) continue
      if (!map[z]) map[z] = { total: 0, sos: 0 }
      map[z].total += 1
      if (u.status === "help_needed") map[z].sos += 1
    }
    return map
  }, [users])

  const roomZones = useMemo(
    () => zones.filter((z) => z.kind !== "CORRIDOR"),
    [zones]
  )

  return (
    <div className="flex flex-col gap-3">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold text-foreground">
            Holographic Floor Map — Campus: {CAMPUS_NAME}
          </h3>
          <span className="rounded bg-cyan-500/15 px-2 py-0.5 text-[10px] font-medium text-cyan-400 border border-cyan-500/30">
            3 Floors • Live A*
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Floor selector */}
          <div className="flex items-center rounded-md border border-border bg-secondary/40 p-0.5">
            {(
              [
                { label: "All 3D", val: "ALL" },
                { label: "Ground", val: 0 },
                { label: "1st", val: 1 },
                { label: "2nd", val: 2 },
              ] as const
            ).map((f) => (
              <button
                key={String(f.val)}
                onClick={() => setSelectedFloor(f.val)}
                className={`rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                  selectedFloor === f.val
                    ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* 3D / 2D View toggle */}
          <button
            onClick={() => setViewMode(viewMode === "3D" ? "2D" : "3D")}
            className="flex items-center gap-1 rounded border border-border bg-secondary/50 px-2 py-1 text-[11px] font-medium text-foreground hover:bg-secondary"
            title="Toggle 3D Isometric / 2D Top-Down"
          >
            {viewMode === "3D" ? <Box className="h-3 w-3 text-cyan-400" /> : <Layers className="h-3 w-3 text-cyan-400" />}
            {viewMode}
          </button>

          {viewMode === "3D" && (
            <div className="hidden items-center gap-1 sm:flex">
              <input
                type="range"
                min={-60}
                max={60}
                value={yawDeg}
                onChange={(e) => setYawDeg(Number(e.target.value))}
                className="h-1 w-16 accent-cyan-400 cursor-pointer"
                title="Rotate 3D Hologram"
              />
              <button
                onClick={() => setYawDeg(-26)}
                className="rounded p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"
                title="Reset 3D Angle"
              >
                <RotateCcw className="h-3 w-3" />
              </button>
            </div>
          )}

          {/* Layer toggles */}
          <button
            onClick={() => setShowPaths(!showPaths)}
            className={`rounded px-2 py-1 text-[11px] font-medium transition-colors ${
              showPaths ? "bg-safe/20 text-safe" : "bg-secondary text-muted-foreground"
            }`}
          >
            Paths
          </button>
          <button
            onClick={() => setShowSensors(!showSensors)}
            className={`rounded px-2 py-1 text-[11px] font-medium transition-colors ${
              showSensors ? "bg-info/20 text-info" : "bg-secondary text-muted-foreground"
            }`}
          >
            Sensors
          </button>
          <button
            onClick={() => setShowUsers(!showUsers)}
            className={`rounded px-2 py-1 text-[11px] font-medium transition-colors ${
              showUsers ? "bg-blue-500/20 text-blue-400" : "bg-secondary text-muted-foreground"
            }`}
          >
            Users
          </button>
        </div>
      </div>

      {/* Holographic 3D Viewport */}
      <div className="relative overflow-hidden rounded-lg border border-cyan-500/30 bg-[#02060D] shadow-inner">
        <svg viewBox="0 0 900 520" className="h-auto w-full select-none">
          <defs>
            <filter id="holo-glow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="2" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Subtle holographic ground reference grid */}
          {Array.from({ length: 11 }, (_, i) => i * 10).map((gx) => {
            const p1 = project(gx, 0, -0.4)
            const p2 = project(gx, 60, -0.4)
            return <line key={`gx_${gx}`} x1={p1[0]} y1={p1[1]} x2={p2[0]} y2={p2[1]} stroke="#0E3A63" strokeWidth="0.6" opacity="0.45" />
          })}
          {Array.from({ length: 7 }, (_, i) => i * 10).map((gy) => {
            const p1 = project(0, gy, -0.4)
            const p2 = project(100, gy, -0.4)
            return <line key={`gy_${gy}`} x1={p1[0]} y1={p1[1]} x2={p2[0]} y2={p2[1]} stroke="#0E3A63" strokeWidth="0.6" opacity="0.45" />
          })}

          {/* Render floors bottom-to-top */}
          {visibleFloors.map((floor) => {
            const z0 = floor * FLOOR_SPACING
            const z1 = z0 + WALL_HEIGHT
            const floorRooms = roomZones.filter((z) => (z.floor ?? 0) === floor)
            const floorPaths = paths.filter((p) => (p.floor ?? 0) === floor)
            const floorSensors = sensors.filter((s) => (s.floor ?? 0) === floor)

            // Outer building frame
            const bCorners: [number, number][] = [
              project(0, 0, z0),
              project(100, 0, z0),
              project(100, 60, z0),
              project(0, 60, z0),
            ]
            const floorTag = project(-3, 30, z0 + 0.3)

            return (
              <g key={`floor_${floor}`}>
                <polygon points={ptsToStr(bCorners)} fill="none" stroke="#00E5FF" strokeWidth="1.2" opacity="0.55" />
                <text
                  x={floorTag[0]}
                  y={floorTag[1]}
                  fill="#67E8F9"
                  fontSize="9"
                  fontWeight="600"
                  textAnchor="end"
                  opacity="0.9"
                >
                  {floor === 0 ? "GROUND" : floor === 1 ? "1ST FLR" : "2ND FLR"}
                </text>

                {/* Open to Sky Shafts */}
                {VIKRAMSHEELA_VOIDS.map((v, vi) => {
                  const vp: [number, number][] = [
                    project(v.hx, v.hy, z0 + 0.05),
                    project(v.hx + v.hw, v.hy, z0 + 0.05),
                    project(v.hx + v.hw, v.hy + v.hd, z0 + 0.05),
                    project(v.hx, v.hy + v.hd, z0 + 0.05),
                  ]
                  const vc = project(v.hx + v.hw / 2, v.hy + v.hd / 2, z0 + 0.2)
                  return (
                    <g key={`void_${floor}_${vi}`}>
                      <polygon
                        points={ptsToStr(vp)}
                        fill="rgba(0, 229, 255, 0.03)"
                        stroke="#00E5FF"
                        strokeWidth="1"
                        strokeDasharray="3 2"
                        opacity="0.65"
                      />
                      {floor === 0 && (
                        <text x={vc[0]} y={vc[1]} fill="#7CEEFF" fontSize="7" textAnchor="middle" opacity="0.75">
                          Open to Sky
                        </text>
                      )}
                    </g>
                  )
                })}

                {/* High-contrast Corridors + Walking Path Spine */}
                {VIKRAMSHEELA_CORRIDORS.map((c, ci) => {
                  const cp: [number, number][] = [
                    project(c.hx, c.hy, z0 + 0.02),
                    project(c.hx + c.hw, c.hy, z0 + 0.02),
                    project(c.hx + c.hw, c.hy + c.hd, z0 + 0.02),
                    project(c.hx, c.hy + c.hd, z0 + 0.02),
                  ]
                  return (
                    <polygon
                      key={`corr_${floor}_${ci}`}
                      points={ptsToStr(cp)}
                      fill="rgba(124, 232, 255, 0.34)"
                      stroke="#E0FAFF"
                      strokeWidth="0.9"
                      opacity="0.9"
                    />
                  )
                })}

                {CORRIDOR_SPINE.map(([x1, y1, x2, y2], si) => {
                  const p1 = project(x1, y1, z0 + 0.08)
                  const p2 = project(x2, y2, z0 + 0.08)
                  return (
                    <line
                      key={`spine_${floor}_${si}`}
                      x1={p1[0]}
                      y1={p1[1]}
                      x2={p2[0]}
                      y2={p2[1]}
                      stroke="#FFFFFF"
                      strokeWidth="1.2"
                      strokeDasharray="2 3"
                      opacity="0.75"
                    />
                  )
                })}

                {/* Rooms with faint 3D glass walls & live hazard tint */}
                {floorRooms.map((room) => {
                  const hx = room.hx ?? room.x
                  const hy = room.hy ?? (room.y / 100) * 60
                  const hw = room.hw ?? room.width
                  const hd = room.hd ?? (room.height / 100) * 60
                  const style = CATEGORY_COLORS[room.kind ?? "VS"]

                  const isDanger = room.status === "danger"
                  const isWarning = room.status === "warning"

                  const floorFill = isDanger
                    ? "rgba(239, 68, 68, 0.42)"
                    : isWarning
                      ? "rgba(245, 158, 11, 0.36)"
                      : style.floor
                  const wallFill = isDanger
                    ? "rgba(239, 68, 68, 0.18)"
                    : isWarning
                      ? "rgba(245, 158, 11, 0.15)"
                      : style.wall
                  const edgeColor = isDanger ? "#F87171" : isWarning ? "#FBBF24" : style.edge

                  const b0 = project(hx, hy, z0)
                  const b1 = project(hx + hw, hy, z0)
                  const b2 = project(hx + hw, hy + hd, z0)
                  const b3 = project(hx, hy + hd, z0)

                  const t0 = project(hx, hy, z1)
                  const t1 = project(hx + hw, hy, z1)
                  const t2 = project(hx + hw, hy + hd, z1)
                  const t3 = project(hx, hy + hd, z1)

                  const center = project(hx + hw / 2, hy + hd / 2, z0 + 0.35)
                  const shortName = room.name.replace(` (F${floor})`, "")
                  const userStats = usersByZone[room.name]

                  return (
                    <g key={room.id}>
                      {/* Floor slab */}
                      <polygon
                        points={ptsToStr([b0, b1, b2, b3])}
                        fill={floorFill}
                        stroke={edgeColor}
                        strokeWidth={isDanger ? "1.6" : "1.0"}
                        className={isDanger ? "animate-pulse" : ""}
                      />

                      {/* 3D Translucent Glass Walls */}
                      {viewMode === "3D" && (
                        <>
                          <polygon points={ptsToStr([b0, b1, t1, t0])} fill={wallFill} stroke={edgeColor} strokeWidth="0.5" opacity="0.7" />
                          <polygon points={ptsToStr([b1, b2, t2, t1])} fill={wallFill} stroke={edgeColor} strokeWidth="0.5" opacity="0.7" />
                          <polygon points={ptsToStr([b2, b3, t3, t2])} fill={wallFill} stroke={edgeColor} strokeWidth="0.5" opacity="0.7" />
                          <polygon points={ptsToStr([b3, b0, t0, t3])} fill={wallFill} stroke={edgeColor} strokeWidth="0.5" opacity="0.7" />
                          <polygon points={ptsToStr([t0, t1, t2, t3])} fill="none" stroke={edgeColor} strokeWidth="0.85" opacity="0.85" />
                        </>
                      )}

                      {/* Room Label */}
                      <text
                        x={center[0]}
                        y={center[1]}
                        fill={isDanger ? "#FECACA" : isWarning ? "#FDE68A" : style.text}
                        fontSize="8"
                        fontWeight="700"
                        textAnchor="middle"
                        dominantBaseline="middle"
                      >
                        {shortName}
                      </text>

                      {/* Live User Count Pill inside Room */}
                      {showUsers && userStats && userStats.total > 0 && (
                        <g transform={`translate(${center[0]}, ${center[1] + 10})`}>
                          <rect
                            x="-12"
                            y="-5"
                            width="24"
                            height="10"
                            rx="5"
                            fill={userStats.sos > 0 ? "#EA580C" : "#2563EB"}
                            opacity="0.92"
                          />
                          <text x="0" y="2.5" fill="#FFFFFF" fontSize="6.5" fontWeight="700" textAnchor="middle">
                            {userStats.sos > 0 ? `SOS ${userStats.sos}` : `${userStats.total}u`}
                          </text>
                        </g>
                      )}
                    </g>
                  )
                })}

                {/* Staircase flights connecting floor -> floor + 1 */}
                {floor < 2 && (
                  <g>
                    {Array.from({ length: VIKRAMSHEELA_STAIRS.stepCount }, (_, i) => {
                      const sx = VIKRAMSHEELA_STAIRS.hx + i * VIKRAMSHEELA_STAIRS.stepW
                      const sy = VIKRAMSHEELA_STAIRS.hy
                      const sz = z0 + ((i + 1) * FLOOR_SPACING) / VIKRAMSHEELA_STAIRS.stepCount
                      const sw = VIKRAMSHEELA_STAIRS.stepW * 0.9
                      const sd = VIKRAMSHEELA_STAIRS.stepD
                      const sp: [number, number][] = [
                        project(sx, sy, sz),
                        project(sx + sw, sy, sz),
                        project(sx + sw, sy + sd, sz),
                        project(sx, sy + sd, sz),
                      ]
                      return (
                        <polygon
                          key={`stair_${floor}_${i}`}
                          points={ptsToStr(sp)}
                          fill="rgba(255, 255, 255, 0.85)"
                          stroke="#A5F3FC"
                          strokeWidth="0.7"
                        />
                      )
                    })}
                  </g>
                )}

                {/* Ground-floor Exits */}
                {floor === 0 &&
                  exits.map((ex) => {
                    const exX = ex.hx ?? ex.x
                    const exY = ex.hy ?? (ex.y / 100) * 60
                    const isOpen = ex.status === "open"
                    const p = project(exX, exY, 0.25)
                    const color = isOpen ? "#22FF88" : "#EF4444"
                    return (
                      <g key={ex.id} filter="url(#holo-glow)">
                        <circle cx={p[0]} cy={p[1]} r="5" fill={color} opacity="0.9" />
                        <text
                          x={p[0]}
                          y={p[1] - 8}
                          fill={isOpen ? "#8CFFC0" : "#FCA5A5"}
                          fontSize="8.5"
                          fontWeight="700"
                          textAnchor="middle"
                        >
                          {ex.label}
                        </text>
                      </g>
                    )
                  })}

                {/* Live A* Evacuation Paths */}
                {showPaths &&
                  floorPaths.map((p) => {
                    if (p.nodes.length < 2) return null
                    const polyPts = p.nodes.map((n) => project(n.x, (n.y / 100) * 60, z0 + 0.45))
                    const stroke =
                      p.status === "recommended"
                        ? "#22C55E"
                        : p.status === "alternative"
                          ? "#38BDF8"
                          : "#EF4444"
                    return (
                      <polyline
                        key={p.id}
                        points={ptsToStr(polyPts)}
                        fill="none"
                        stroke={stroke}
                        strokeWidth={p.status === "recommended" ? "1.8" : "1.1"}
                        strokeDasharray="4 3"
                        opacity={p.status === "recommended" ? "0.9" : "0.55"}
                      />
                    )
                  })}

                {/* Live IoT Sensors */}
                {showSensors &&
                  floorSensors.map((s) => {
                    const sp = project(s.x, (s.y / 100) * 60, z0 + 0.7)
                    const color =
                      s.status === "danger"
                        ? "#EF4444"
                        : s.status === "warning"
                          ? "#F59E0B"
                          : "#10B981"
                    const isHovered = hoveredSensor === s.id
                    return (
                      <g
                        key={s.id}
                        className="cursor-pointer"
                        onMouseEnter={() => setHoveredSensor(s.id)}
                        onMouseLeave={() => setHoveredSensor(null)}
                      >
                        <circle cx={sp[0]} cy={sp[1]} r={isHovered ? 6 : 4} fill={color} stroke="#FFFFFF" strokeWidth="1" />
                        {isHovered && (
                          <g transform={`translate(${sp[0]}, ${sp[1] - 14})`}>
                            <rect x="-46" y="-12" width="92" height="18" rx="4" fill="#0F172A" stroke={color} strokeWidth="0.8" />
                            <text x="0" y="0" fill="#F8FAFC" fontSize="7.5" fontWeight="600" textAnchor="middle">
                              {s.label}: {s.type === "flame" ? (s.value ? "FIRE" : "OK") : `${s.value}${s.unit}`} ({s.zone})
                            </text>
                          </g>
                        )}
                      </g>
                    )
                  })}
              </g>
            )
          })}
        </svg>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
        <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-[#00B8FF]" />VS Classrooms</span>
        <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-[#B14EFF]" />Labs</span>
        <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-[#00D68F]" />Staffroom</span>
        <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-[#FFAA2B]" />HOD Office</span>
        <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-[#7CE8FF]" />Corridors &amp; Stairs</span>
        <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-danger" />Danger</span>
        <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-warning" />Warning</span>
        <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-[#22FF88]" />Exits</span>
      </div>
    </div>
  )
}

interface SensorListProps {
  sensors: Sensor[]
}

export function SensorList({ sensors }: SensorListProps) {
  return (
    <div className="flex flex-col gap-2">
      {sensors.map((sensor) => {
        const Icon = getSensorIcon(sensor.type)
        return (
          <div
            key={sensor.id}
            className={`flex items-center justify-between rounded-md border px-3 py-2 transition-colors ${
              sensor.status === "danger"
                ? "border-danger/30 bg-danger/5"
                : sensor.status === "warning"
                  ? "border-warning/30 bg-warning/5"
                  : "border-border bg-card"
            }`}
          >
            <div className="flex items-center gap-2.5">
              <Icon className={`h-4 w-4 ${getSensorStatusColor(sensor.status)}`} />
              <div>
                <p className="text-xs font-medium text-foreground">{sensor.label}</p>
                <p className="text-[10px] text-muted-foreground">
                  {sensor.zone} {sensor.floor !== undefined ? `• F${sensor.floor}` : ""}
                </p>
              </div>
            </div>
            <div className="text-right">
              <p className={`text-xs font-mono font-bold ${getSensorStatusColor(sensor.status)}`}>
                {sensor.type === "flame" ? (sensor.value ? "DETECTED" : "CLEAR") : `${sensor.value} ${sensor.unit}`}
              </p>
              <p className={`text-[10px] font-medium uppercase ${getSensorStatusColor(sensor.status)}`}>
                {sensor.status}
              </p>
            </div>
          </div>
        )
      })}
    </div>
  )
}
