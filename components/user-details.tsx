"use client"

import { Users, UserX, UserCheck, ShieldAlert } from "lucide-react"
import type { Zone } from "@/lib/simulation-data"

export interface UserDetailsProps {
  users: any[]
  zones?: Zone[]
  isEmergency: boolean
  allExitsBlocked: boolean
}

// Priority: danger first → warning → safe → unknown
const ZONE_SORT_PRIORITY: Record<string, number> = { danger: 0, warning: 1, safe: 2, blocked: 3 }

const ZONE_BADGE: Record<string, string> = {
  danger:  "bg-danger/20 text-danger border border-danger/30 font-bold",
  warning: "bg-warning/20 text-warning border border-warning/30 font-semibold",
  safe:    "bg-safe/10 text-safe border border-safe/20",
  blocked: "bg-muted text-muted-foreground border border-border",
}

export function UserDetails({ users, zones = [], isEmergency, allExitsBlocked }: UserDetailsProps) {
  // Build a quick lookup: zoneName → zone status & floor
  const zoneStatusMap: Record<string, Zone["status"]> = {}
  const zoneFloorMap: Record<string, number> = {}
  for (const z of zones) {
    zoneStatusMap[z.name] = z.status
    if (z.floor !== undefined) zoneFloorMap[z.name] = z.floor
  }

  // Sort: escaped sinks to bottom, else sort by zone danger priority then alphabetically
  const sortedUsers = [...users].sort((a, b) => {
    const aEscaped = a.status === "escaped" || a.status === "safe"
    const bEscaped = b.status === "escaped" || b.status === "safe"
    if (aEscaped !== bEscaped) return aEscaped ? 1 : -1
    const aPrio = ZONE_SORT_PRIORITY[zoneStatusMap[a.lastZone] ?? ""] ?? 4
    const bPrio = ZONE_SORT_PRIORITY[zoneStatusMap[b.lastZone] ?? ""] ?? 4
    if (aPrio !== bPrio) return aPrio - bPrio
    return a.name.localeCompare(b.name)
  })

  // Metrics
  const totalUsers = users.length
  const trappedUsers = users.filter((u) => u.status === "inside").length
  const actualTrappedCount = isEmergency ? trappedUsers : 0
  const escapedUsers = users.filter((u) => u.status === "safe" || u.status === "escaped").length
  const blockedUsers = isEmergency && allExitsBlocked ? actualTrappedCount : 0
  const usersInDanger = users.filter((u) => zoneStatusMap[u.lastZone] === "danger" && u.status === "inside").length
  const usersInWarning = users.filter((u) => zoneStatusMap[u.lastZone] === "warning" && u.status === "inside").length

  return (
    <div className="flex flex-col gap-4">
      {/* Metric Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="flex items-center gap-3 rounded-lg border border-border bg-card p-3 shadow-sm">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Total Users</p>
            <p className="font-mono text-lg font-bold leading-tight">{totalUsers}</p>
            <p className="text-[10px] text-muted-foreground">{usersInDanger} in 🔴 danger · {usersInWarning} in 🟡 warning</p>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-lg border border-danger/20 ring-1 ring-danger bg-danger/5 p-3 shadow-sm">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-danger/20 text-danger">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs text-danger uppercase font-bold tracking-wider">Trapped</p>
            <p className="font-mono text-lg font-bold leading-tight text-danger animate-pulse">{actualTrappedCount}</p>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-lg border border-border bg-card p-3 shadow-sm">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-safe/10 text-safe">
            <UserCheck className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Escaped</p>
            <p className="font-mono text-lg font-bold leading-tight text-safe">{escapedUsers}</p>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-lg border border-border bg-card p-3 shadow-sm">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-orange-100 text-orange-600">
            <UserX className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Routes Blocked</p>
            <p className="font-mono text-lg font-bold leading-tight text-orange-600">{blockedUsers}</p>
          </div>
        </div>
      </div>

      {/* Sort legend */}
      <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground px-1">
        <span className="font-semibold text-foreground">Sorted by zone risk ↓</span>
        <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-danger inline-block" />Danger first</span>
        <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-warning inline-block" />Warning</span>
        <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-safe inline-block" />Safe</span>
        <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-muted-foreground inline-block" />Escaped (bottom)</span>
      </div>

      {/* User Table */}
      <div className="rounded-lg border border-border bg-card shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-border bg-muted/30 flex items-center justify-between">
          <h3 className="text-sm font-semibold">Active User Directory</h3>
          <span className="text-xs text-muted-foreground">{sortedUsers.length} users</span>
        </div>
        <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-muted/50 text-xs uppercase text-muted-foreground sticky top-0 z-10">
              <tr>
                <th className="px-4 py-3 font-semibold">Name</th>
                <th className="px-4 py-3 font-semibold">Mobile</th>
                <th className="px-4 py-3 font-semibold">Zone (Risk)</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Last Ping</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {sortedUsers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">No users registered in the building.</td>
                </tr>
              ) : (
                sortedUsers.map((u) => {
                  const zoneStatus = zoneStatusMap[u.lastZone]
                  const zoneBadgeClass = ZONE_BADGE[zoneStatus ?? ""] ?? "bg-secondary text-muted-foreground border border-border"

                  // Status badge
                  let statusBadge = <span className="rounded bg-gray-100 px-2 py-1 text-xs font-medium text-gray-700">Inside</span>
                  if (u.status === "help_needed") {
                    statusBadge = <span className="rounded bg-orange-100 px-2 py-1 text-xs font-black text-orange-600 animate-pulse">🆘 SOS</span>
                  } else if (u.status === "safe" || u.status === "escaped") {
                    statusBadge = <span className="rounded bg-safe/20 px-2 py-1 text-xs font-medium text-safe">✓ Escaped</span>
                  } else if (isEmergency) {
                    if (allExitsBlocked) {
                      statusBadge = <span className="rounded bg-orange-100 px-2 py-1 text-xs font-medium text-orange-700 animate-pulse">Blocked</span>
                    } else if (zoneStatus === "danger") {
                      statusBadge = <span className="rounded bg-danger/20 px-2 py-1 text-xs font-black text-danger animate-pulse">⚠ Danger</span>
                    } else if (zoneStatus === "warning") {
                      statusBadge = <span className="rounded bg-warning/20 px-2 py-1 text-xs font-bold text-warning">⚡ Warning</span>
                    } else {
                      statusBadge = <span className="rounded bg-danger/20 px-2 py-1 text-xs font-black text-danger animate-pulse">Trapped</span>
                    }
                  }

                  // Row background tint by zone danger
                  const rowClass =
                    zoneStatus === "danger" && u.status === "inside"
                      ? "bg-danger/5 hover:bg-danger/10 transition-colors"
                      : zoneStatus === "warning" && u.status === "inside"
                        ? "bg-warning/5 hover:bg-warning/10 transition-colors"
                        : "hover:bg-muted/20 transition-colors"

                  let pingStr = "Unknown"
                  if (u.lastPing) {
                    const d = new Date(u.lastPing)
                    pingStr = `${d.getHours().toString().padStart(2, "0")}:${d.getMinutes().toString().padStart(2, "0")}:${d.getSeconds().toString().padStart(2, "0")}`
                  }

                  return (
                    <tr key={u.id} className={rowClass}>
                      <td className="px-4 py-2.5 font-medium">{u.name}</td>
                      <td className="px-4 py-2.5 font-mono text-xs">{u.mobile}</td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-1.5">
                          <span className={`rounded px-2 py-1 text-xs ${zoneBadgeClass}`}>
                            {u.lastZone || "Unknown"}
                          </span>
                          {zoneFloorMap[u.lastZone] !== undefined && (
                            <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-mono text-muted-foreground">
                              F{zoneFloorMap[u.lastZone]}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-2.5">{statusBadge}</td>
                      <td className="px-4 py-2.5 text-right font-mono text-xs text-muted-foreground">{pingStr}</td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
