"use client"

import type { Alert } from "@/lib/simulation-data"
import { AlertTriangle, AlertCircle, Info } from "lucide-react"

function getAlertIcon(type: Alert["type"]) {
  switch (type) {
    case "critical":
      return AlertTriangle
    case "warning":
      return AlertCircle
    case "info":
      return Info
  }
}

function getAlertStyles(type: Alert["type"]) {
  switch (type) {
    case "critical":
      return "border-danger/30 bg-danger/5 text-danger"
    case "warning":
      return "border-warning/30 bg-warning/5 text-warning"
    case "info":
      return "border-info/30 bg-info/5 text-info"
  }
}

function getAlertIconColor(type: Alert["type"]) {
  switch (type) {
    case "critical":
      return "text-danger"
    case "warning":
      return "text-warning"
    case "info":
      return "text-info"
  }
}

interface AlertFeedProps {
  alerts: Alert[]
}

export function AlertFeed({ alerts }: AlertFeedProps) {
  return (
    <div className="flex flex-col gap-2">
      {alerts.map((alert, index) => {
        const Icon = getAlertIcon(alert.type)
        return (
          <div
            key={alert.id}
            className={`flex items-start gap-2.5 rounded-md border px-3 py-2.5 transition-all duration-500 ${getAlertStyles(alert.type)} ${
              alert.type === "critical" && index < 3 ? "animate-pulse-danger" : ""
            }`}
          >
            <Icon className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${getAlertIconColor(alert.type)}`} />
            <div className="flex-1">
              <p className="text-xs font-medium text-foreground">{alert.message}</p>
              <div className="mt-1 flex items-center gap-2 text-[10px] text-muted-foreground">
                <span className="font-mono">{alert.timestamp}</span>
                <span>|</span>
                <span>{alert.zone}</span>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
