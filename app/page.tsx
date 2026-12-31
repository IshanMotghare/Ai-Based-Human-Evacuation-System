"use client"

import { useState, useCallback } from "react"
import { useLiveSensors } from "@/lib/use-live-sensors"
import { DashboardHeader } from "@/components/dashboard-header"
import { StatusOverview } from "@/components/status-overview"
import { FloorMap, SensorList } from "@/components/floor-map"
import { SensorChart } from "@/components/sensor-charts"
import { AlertFeed } from "@/components/alert-feed"
import { UserGuidance } from "@/components/user-guidance"
import { UserDetails } from "@/components/user-details"
import { useTrappedUsers } from "@/lib/use-trapped-users"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ScrollArea } from "@/components/ui/scroll-area"
import { LayoutDashboard, Map, Activity, Bell, Navigation, Radio, RefreshCw, Users, UserPlus, Trash2 } from "lucide-react"

export default function DashboardPage() {
  const [activeTab, setActiveTab] = useState("overview")
  const { state, loading, error, refresh: refreshSensors } = useLiveSensors()
  const { users, refreshUsers } = useTrappedUsers()
  const [seeding, setSeeding] = useState(false)
  const [clearing, setClearing] = useState(false)

  const refreshAction = () => { refreshSensors(); refreshUsers() }

  const seedDemoUsers = useCallback(async () => {
    setSeeding(true)
    await fetch("/api/users/demo-seed", { method: "POST" })
    refreshUsers()
    setTimeout(() => setSeeding(false), 1000)
  }, [refreshUsers])

  const clearDemoUsers = useCallback(async () => {
    setClearing(true)
    await fetch("/api/users/demo-seed", { method: "DELETE" })
    refreshUsers()
    setTimeout(() => setClearing(false), 1000)
  }, [refreshUsers])

  if (loading || !state) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <Radio className="h-8 w-8 animate-pulse text-safe" />
          <p className="text-sm text-muted-foreground">Connecting to live sensors...</p>
        </div>
      </div>
    )
  }

  const criticalAlerts = state.alerts.filter((a) => a.type === "critical").length
  const dangerZones = state.zones.filter((z) => z.status === "danger").length
  const isEmergency = state.zones.some((z) => z.status === "danger" || z.status === "warning")
  const allExitsBlocked = state.guidanceTarget?.exitLabel === "Shelter In Place"

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <DashboardHeader
        sensorCount={state.sensors.length}
        criticalAlerts={criticalAlerts}
        dangerZones={dangerZones}
      />

      <main className="flex-1">
        {/* Live status bar */}
        <div className="flex items-center gap-3 border-b border-border bg-card px-4 py-2">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-safe opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-safe" />
          </span>
          <span className="text-xs font-medium text-foreground">Live Sensor Feed</span>
          <span className="ml-2 text-xs text-muted-foreground">
            Last updated: <span className="font-mono text-foreground">{(state as any).lastUpdated ?? "--:--:--"}</span>
          </span>
          {error && (
            <span className="ml-auto text-xs text-danger">⚠ {error}</span>
          )}
          <button onClick={refreshAction} className="ml-auto flex items-center gap-1 rounded px-2 py-1 text-xs text-muted-foreground hover:bg-secondary">
            <RefreshCw className="h-3 w-3" /> Refresh
          </button>
          <button onClick={seedDemoUsers} disabled={seeding} className="flex items-center gap-1 rounded bg-blue-50 px-2 py-1 text-xs font-medium text-blue-600 hover:bg-blue-100 disabled:opacity-50">
            <UserPlus className="h-3 w-3" /> {seeding ? "Seeding..." : "Seed 100 Demo Users"}
          </button>
          <button onClick={clearDemoUsers} disabled={clearing} className="flex items-center gap-1 rounded bg-red-50 px-2 py-1 text-xs font-medium text-red-500 hover:bg-red-100 disabled:opacity-50">
            <Trash2 className="h-3 w-3" /> {clearing ? "Clearing..." : "Clear Demo"}
          </button>
        </div>

        {/* Mobile Tabs */}
        <div className="lg:hidden">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="flex flex-col">
            <TabsList className="flex w-full justify-start gap-1 rounded-none border-b border-border bg-card px-2">
              <TabsTrigger value="overview" className="flex items-center gap-1.5 rounded-none border-b-2 border-transparent px-3 py-2.5 text-xs data-[state=active]:border-safe data-[state=active]:bg-transparent data-[state=active]:text-safe">
                <LayoutDashboard className="h-3.5 w-3.5" /> Overview
              </TabsTrigger>
              <TabsTrigger value="map" className="flex items-center gap-1.5 rounded-none border-b-2 border-transparent px-3 py-2.5 text-xs data-[state=active]:border-safe data-[state=active]:bg-transparent data-[state=active]:text-safe">
                <Map className="h-3.5 w-3.5" /> Map
              </TabsTrigger>
              <TabsTrigger value="sensors" className="flex items-center gap-1.5 rounded-none border-b-2 border-transparent px-3 py-2.5 text-xs data-[state=active]:border-safe data-[state=active]:bg-transparent data-[state=active]:text-safe">
                <Activity className="h-3.5 w-3.5" /> Sensors
              </TabsTrigger>
              <TabsTrigger value="alerts" className="flex items-center gap-1.5 rounded-none border-b-2 border-transparent px-3 py-2.5 text-xs data-[state=active]:border-safe data-[state=active]:bg-transparent data-[state=active]:text-safe">
                <Bell className="h-3.5 w-3.5" /> Alerts
              </TabsTrigger>
              <TabsTrigger value="users" className="flex items-center gap-1.5 rounded-none border-b-2 border-transparent px-3 py-2.5 text-xs data-[state=active]:border-safe data-[state=active]:bg-transparent data-[state=active]:text-safe">
                <Users className="h-3.5 w-3.5" /> Users
              </TabsTrigger>
              <TabsTrigger value="guidance" className="flex items-center gap-1.5 rounded-none border-b-2 border-transparent px-3 py-2.5 text-xs data-[state=active]:border-safe data-[state=active]:bg-transparent data-[state=active]:text-safe">
                <Navigation className="h-3.5 w-3.5" /> Guide
              </TabsTrigger>
            </TabsList>
            <div className="p-4">
              <TabsContent value="overview" className="mt-0">
                <div className="flex flex-col gap-4">
                  <StatusOverview zones={state.zones} exits={state.exits} sensors={state.sensors} alerts={state.alerts} />
                  <FloorMap zones={state.zones} exits={state.exits} sensors={state.sensors} paths={state.paths} tick={0} users={users} />
                </div>
              </TabsContent>
              <TabsContent value="map" className="mt-0">
                <FloorMap zones={state.zones} exits={state.exits} sensors={state.sensors} paths={state.paths} tick={0} users={users} />
              </TabsContent>
              <TabsContent value="sensors" className="mt-0">
                <div className="flex flex-col gap-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <SensorChart data={state.sensorHistory.smoke} title="Peak Smoke Level" unit="ppm" threshold={500} color="hsl(0, 72%, 51%)" />
                    <SensorChart data={state.sensorHistory.temperature} title="Peak Temperature" unit="C" threshold={60} color="hsl(36, 90%, 55%)" />
                    <SensorChart data={state.sensorHistory.gas} title="Peak Gas Level" unit="ppm" threshold={200} color="hsl(199, 89%, 48%)" />
                  </div>
                  <SensorList sensors={state.sensors} />
                </div>
              </TabsContent>
              <TabsContent value="alerts" className="mt-0">
                <AlertFeed alerts={state.alerts} />
              </TabsContent>
              <TabsContent value="users" className="mt-0">
                <UserDetails users={users} zones={state.zones} isEmergency={isEmergency} allExitsBlocked={allExitsBlocked} />
              </TabsContent>
              <TabsContent value="guidance" className="mt-0">
                <UserGuidance zones={state.zones} guidanceTarget={state.guidanceTarget} lastSpreadTime={(state as any).lastUpdated ?? "--"} />
              </TabsContent>
            </div>
          </Tabs>
        </div>

        {/* Desktop Layout */}
        <div className="hidden lg:block">
          <div className="flex flex-col gap-4 p-6">
            <StatusOverview zones={state.zones} exits={state.exits} sensors={state.sensors} alerts={state.alerts} />
            <div className="grid grid-cols-12 gap-4">
              <div className="col-span-8 rounded-lg border border-border bg-card p-4">
                <FloorMap zones={state.zones} exits={state.exits} sensors={state.sensors} paths={state.paths} tick={0} users={users} />
              </div>
              <div className="col-span-4 flex flex-col gap-4">
                <UserGuidance zones={state.zones} guidanceTarget={state.guidanceTarget} lastSpreadTime={(state as any).lastUpdated ?? "--"} />
                <div className="flex flex-col gap-2 rounded-lg border border-border bg-card p-4">
                  <div className="flex items-center gap-2">
                    <Bell className="h-4 w-4 text-warning" />
                    <h3 className="text-sm font-semibold text-foreground">Live Alerts</h3>
                    <span className="ml-auto rounded-full bg-danger/20 px-2 py-0.5 text-[10px] font-bold text-danger">
                      {criticalAlerts} Critical
                    </span>
                  </div>
                  <ScrollArea className="h-64">
                    <AlertFeed alerts={state.alerts} />
                  </ScrollArea>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-4">
              <SensorChart data={state.sensorHistory.smoke} title="Peak Smoke Level" unit="ppm" threshold={500} color="hsl(0, 72%, 51%)" />
              <SensorChart data={state.sensorHistory.temperature} title="Peak Temperature" unit="C" threshold={60} color="hsl(36, 90%, 55%)" />
              <SensorChart data={state.sensorHistory.gas} title="Peak Gas Level" unit="ppm" threshold={200} color="hsl(199, 89%, 48%)" />
            </div>
            
            {/* Added details for trapped user analytics */}
            <UserDetails users={users} zones={state.zones} isEmergency={isEmergency} allExitsBlocked={allExitsBlocked} />

            <div className="rounded-lg border border-border bg-card p-4">
              <div className="mb-3 flex items-center gap-2">
                <Activity className="h-4 w-4 text-info" />
                <h3 className="text-sm font-semibold text-foreground">All Sensors</h3>
                <span className="ml-auto text-xs text-muted-foreground">
                  {state.sensors.length} sensors active | {state.sensors.filter((s) => s.status === "danger").length} in danger
                </span>
              </div>
              <SensorList sensors={state.sensors} />
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
