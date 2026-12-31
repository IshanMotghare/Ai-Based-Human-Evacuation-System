"use client"

import { useState, useEffect, useCallback } from "react"
import type { SimulationState } from "./simulation-engine"

/**
 * useLiveSensors
 *
 * Polls /api/sensors every 5 seconds to get real-time sensor data
 * from the server-side live-state store (fed by physical hardware).
 *
 * Replaces useSimulation() for the admin dashboard.
 */
export function useLiveSensors() {
  const [state, setState] = useState<SimulationState | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchState = useCallback(async () => {
    try {
      const res = await fetch("/api/sensors", { cache: "no-store" })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      setState(data)
      setError(null)
    } catch (e: any) {
      setError(e.message || "Failed to fetch sensor data")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchState() // Immediate first fetch
    const id = setInterval(fetchState, 5000) // Then every 5 seconds
    return () => clearInterval(id)
  }, [fetchState])

  return { state, loading, error, refresh: fetchState }
}
