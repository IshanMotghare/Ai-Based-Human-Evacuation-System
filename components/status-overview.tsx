"use client"

import type { Sensor, Zone, Exit, Alert } from "@/lib/simulation-data"
import { Shield, Users, DoorOpen, AlertTriangle } from "lucide-react"

interface StatCardProps {
  icon: React.ElementType
  label: string
  value: string | number
  sublabel: string
  variant: "safe" | "danger" | "warning" | "info"
}

function StatCard({ icon: Icon, label, value, sublabel, variant }: StatCardProps) {
  const variantStyles = {
    safe: "border-safe/20 bg-safe/5",
    danger: "border-danger/20 bg-danger/5",
    warning: "border-warning/20 bg-warning/5",
    info: "border-info/20 bg-info/5",
  }

  const iconStyles = {
    safe: "text-safe bg-safe/20",
    danger: "text-danger bg-danger/20",
    warning: "text-warning bg-warning/20",
    info: "text-info bg-info/20",
  }

  const valueStyles = {
    safe: "text-safe",
    danger: "text-danger",
    warning: "text-warning",
    info: "text-info",
  }

  return (
    <div className={`flex items-center gap-3 rounded-lg border p-3 transition-all duration-500 ${variantStyles[variant]}`}>
      <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${iconStyles[variant]}`}>
        <Icon className="h-5 w-5" />
      </div>
      <div>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className={`font-mono text-lg font-bold leading-tight ${valueStyles[variant]}`}>
          {value}
        </p>
        <p className="text-[10px] text-muted-foreground">{sublabel}</p>
      </div>
    </div>
  )
}

interface StatusOverviewProps {
  zones: Zone[]
  exits: Exit[]
  sensors: Sensor[]
  alerts: Alert[]
}

export function StatusOverview({ zones, exits, sensors, alerts }: StatusOverviewProps) {
  const roomZones = zones.filter((z) => z.kind !== "CORRIDOR")
  const dangerZones = roomZones.filter((z) => z.status === "danger").length
  const warningZones = roomZones.filter((z) => z.status === "warning").length
  const safeZones = roomZones.filter((z) => z.status === "safe").length
  const openExits = exits.filter((e) => e.status === "open").length
  const criticalAlerts = alerts.filter((a) => a.type === "critical").length
  const activeSensors = sensors.length
  const dangerSensors = sensors.filter((s) => s.status === "danger").length

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <StatCard
        icon={AlertTriangle}
        label="Active Threats"
        value={dangerZones}
        sublabel={`${warningZones} warnings • Vikramsheela`}
        variant="danger"
      />
      <StatCard
        icon={Shield}
        label="Safe Rooms"
        value={`${safeZones}/${roomZones.length}`}
        sublabel="Across 3 floors (F0–F2)"
        variant="safe"
      />
      <StatCard
        icon={DoorOpen}
        label="Open Exits"
        value={`${openExits}/${exits.length}`}
        sublabel={exits.filter((e) => e.status === "open").map((e) => e.label).join(", ") || "All blocked"}
        variant={openExits >= 2 ? "info" : "warning"}
      />
      <StatCard
        icon={Users}
        label="Sensors Active"
        value={`${activeSensors}`}
        sublabel={`${dangerSensors} in danger zone`}
        variant={criticalAlerts > 0 ? "warning" : "safe"}
      />
    </div>
  )
}
