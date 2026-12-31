"use client"

import { useState, useEffect } from "react"
import { Shield, Radio, Bell, LogOut } from "lucide-react"
import { useRouter } from "next/navigation"

interface DashboardHeaderProps {
  sensorCount: number
  criticalAlerts: number
  dangerZones: number
}

export function DashboardHeader({ sensorCount, criticalAlerts, dangerZones }: DashboardHeaderProps) {
  const [currentTime, setCurrentTime] = useState("--:--:--")
  const [currentDate, setCurrentDate] = useState("")
  const router = useRouter()

  async function handleLogout() {
    await fetch("/api/admin/login", { method: "DELETE" })
    router.push("/admin/login")
    router.refresh()
  }

  useEffect(() => {
    const update = () => {
      const now = new Date()
      setCurrentTime(
        now.toLocaleTimeString("en-US", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false,
        })
      )
      setCurrentDate(
        now.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
      )
    }
    update()
    const interval = setInterval(update, 1000)
    return () => clearInterval(interval)
  }, [])

  return (
    <header className="flex items-center justify-between border-b border-border bg-card px-4 py-3 lg:px-6">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-safe/20">
          <Shield className="h-5 w-5 text-safe" />
        </div>
        <div>
          <h1 className="text-base font-bold leading-tight text-foreground tracking-tight">
            EvacGuard
          </h1>
          <p className="text-[10px] text-muted-foreground">
            Campus: Vikramsheela • IoT Emergency Evacuation System
          </p>
        </div>
      </div>

      <div className="flex items-center gap-4">
        {/* Live status indicator */}
        <div className="hidden items-center gap-2 rounded-md border border-danger/30 bg-danger/10 px-3 py-1.5 sm:flex">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-danger opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-danger" />
          </span>
          <span className="text-xs font-semibold text-danger">
            {dangerZones > 0 ? `${dangerZones} ZONE${dangerZones > 1 ? "S" : ""} IN DANGER` : "MONITORING"}
          </span>
        </div>

        {/* Connection status */}
        <div className="hidden items-center gap-1.5 md:flex">
          <Radio className="h-3.5 w-3.5 text-safe" />
          <span className="text-xs text-safe">{sensorCount} Sensors Online</span>
        </div>

        {/* Alert bell */}
        <button className="relative rounded-md p-1.5 transition-colors hover:bg-secondary">
          <Bell className="h-4 w-4 text-muted-foreground" />
          {criticalAlerts > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-danger text-[8px] font-bold text-danger-foreground">
              {criticalAlerts}
            </span>
          )}
        </button>

        {/* Logout */}
        <button
          onClick={handleLogout}
          title="Logout"
          className="flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Logout</span>
        </button>

        {/* Time */}
        <div className="hidden flex-col items-end sm:flex">
          <span className="font-mono text-sm font-bold text-foreground">{currentTime}</span>
          <span className="text-[10px] text-muted-foreground">{currentDate}</span>
        </div>
      </div>
    </header>
  )
}
