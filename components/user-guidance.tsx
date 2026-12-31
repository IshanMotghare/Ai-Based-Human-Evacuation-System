"use client"

import { useState } from "react"
import type { Zone } from "@/lib/simulation-data"
import type { GuidanceStep } from "@/lib/simulation-engine"
import {
  Navigation,
  Shield,
  ArrowRight,
  MapPin,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  RotateCcw,
} from "lucide-react"

interface UserGuidanceProps {
  zones: Zone[]
  guidanceTarget: {
    exitLabel: string
    distance: string
    steps: GuidanceStep[]
  }
  lastSpreadTime: string
}

export function UserGuidance({ zones, guidanceTarget, lastSpreadTime }: UserGuidanceProps) {
  const [expanded, setExpanded] = useState(true)
  const [currentStep, setCurrentStep] = useState(0)
  const [selectedRoom, setSelectedRoom] = useState<string>("")
  const [roomGuidance, setRoomGuidance] = useState<UserGuidanceProps["guidanceTarget"] | null>(null)

  const roomOptions = zones.filter((z) => z.kind !== "CORRIDOR" && z.status !== "danger")
  const activeGuidance = roomGuidance ?? guidanceTarget

  async function handleRoomChange(roomName: string) {
    setSelectedRoom(roomName)
    setCurrentStep(0)
    if (!roomName) {
      setRoomGuidance(null)
      return
    }
    try {
      const res = await fetch(`/api/guidance?zoneName=${encodeURIComponent(roomName)}`)
      const data = await res.json()
      if (res.ok && data.guidance) {
        setRoomGuidance(data.guidance)
      }
    } catch {
      setRoomGuidance(null)
    }
  }

  const dangerZones = zones.filter((z) => z.status === "danger" && z.kind !== "CORRIDOR")
  const nearestDanger = dangerZones.length > 0 ? dangerZones[0] : null

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Navigation className="h-4 w-4 text-safe" />
          <h3 className="text-sm font-semibold text-foreground">Evacuation Guidance</h3>
        </div>
        <button
          onClick={() => setExpanded(!expanded)}
          className="rounded-md p-1 transition-colors hover:bg-secondary"
        >
          {expanded ? (
            <ChevronUp className="h-4 w-4 text-muted-foreground" />
          ) : (
            <ChevronDown className="h-4 w-4 text-muted-foreground" />
          )}
        </button>
      </div>

      {expanded && (
        <>
          {/* Room / Floor selector for Campus: Vikramsheela */}
          <div className="flex items-center gap-2">
            <select
              value={selectedRoom}
              onChange={(e) => handleRoomChange(e.target.value)}
              className="w-full rounded-md border border-border bg-secondary/50 px-2.5 py-1.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-safe"
            >
              <option value="">Auto (Recommended Vikramsheela Route)</option>
              {roomOptions.map((r) => (
                <option key={r.id} value={r.name}>
                  {r.name} {r.floor !== undefined ? `(F${r.floor})` : ""}
                </option>
              ))}
            </select>
          </div>

          {/* Last recalculation time */}
          <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
            <RotateCcw className="h-3 w-3" />
            <span>Path recalculated at {lastSpreadTime} via A* algorithm</span>
          </div>

          {/* Current danger info */}
          {nearestDanger && (
            <div className="flex items-center gap-2 rounded-md border border-danger/30 bg-danger/10 px-3 py-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-danger" />
              <div>
                <p className="text-xs font-semibold text-danger">Hazard in {nearestDanger.name}</p>
                <p className="text-[10px] text-muted-foreground">
                  {dangerZones.length} danger zone{dangerZones.length !== 1 ? "s" : ""} active - Avoid affected areas
                </p>
              </div>
            </div>
          )}

          {/* Destination */}
          <div className="flex items-center gap-2 rounded-md border border-safe/30 bg-safe/10 px-3 py-2">
            <Shield className="h-4 w-4 shrink-0 text-safe" />
            <div>
              <p className="text-xs font-semibold text-safe">
                Heading to {activeGuidance.exitLabel}
              </p>
              <p className="text-[10px] text-muted-foreground">
                Estimated distance: {activeGuidance.distance}
              </p>
            </div>
          </div>

          {/* Steps */}
          <div className="flex flex-col gap-1">
            {activeGuidance.steps.map((step, i) => (
              <button
                key={step.id}
                onClick={() => setCurrentStep(i)}
                className={`flex items-center gap-3 rounded-md px-3 py-2 text-left transition-all duration-300 ${
                  i === currentStep
                    ? "border border-safe/30 bg-safe/10"
                    : i < currentStep
                      ? "opacity-50"
                      : "hover:bg-secondary"
                }`}
              >
                <div
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                    i === currentStep
                      ? "bg-safe text-safe-foreground"
                      : i < currentStep
                        ? "bg-muted text-muted-foreground"
                        : "border border-border text-muted-foreground"
                  }`}
                >
                  {step.id}
                </div>
                <div className="flex-1">
                  <p
                    className={`text-xs ${
                      i === currentStep
                        ? "font-semibold text-foreground"
                        : "text-muted-foreground"
                    }`}
                  >
                    {step.instruction}
                  </p>
                  <p className="mt-0.5 text-[10px] text-muted-foreground">{step.distance}</p>
                </div>
                {i === currentStep && step.direction !== "destination" && (
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-safe" />
                )}
                {step.direction === "destination" && i === currentStep && (
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-safe" />
                )}
              </button>
            ))}
          </div>

          {/* Safe distance fallback */}
          <div className="rounded-md border border-border bg-secondary/50 px-3 py-2">
            <p className="text-[10px] text-muted-foreground">
              Routes auto-update every 10 seconds as hazards spread. If no clear exit is available,
              proceed to the nearest Safe Zone (marked in green on the floor map).
            </p>
          </div>
        </>
      )}
    </div>
  )
}
