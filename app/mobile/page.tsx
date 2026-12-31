"use client"

import { useEffect, useState } from "react"

function distance(a: { x: number; y: number }, b: { x: number; y: number }) {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

function toSteps(nodes: { x: number; y: number }[]) {
  const steps: { instruction: string; distance: number; to: { x: number; y: number } }[] = []
  for (let i = 1; i < nodes.length; i++) {
    const d = distance(nodes[i - 1], nodes[i])
    const instr = `Walk to (${Math.round(nodes[i].x)}, ${Math.round(nodes[i].y)})`
    steps.push({ instruction: instr, distance: Math.round(d * 100) / 100, to: nodes[i] })
  }
  return steps
}

const VIKRAMSHEELA_ROOMS = [
  "VS008", "VS007", "VS006", "VS005", "VS004",
  "LAB 1", "LAB 2", "LAB 3", "HOD OFFICE", "STAFFROOM",
  "VS108", "VS107", "VS106", "VS105", "VS104",
  "LAB 1 (F1)", "LAB 2 (F1)", "LAB 3 (F1)", "HOD OFFICE (F1)", "STAFFROOM (F1)",
  "VS208", "VS207", "VS206", "VS205", "VS204",
  "LAB 1 (F2)", "LAB 2 (F2)", "LAB 3 (F2)", "HOD OFFICE (F2)", "STAFFROOM (F2)",
]

export default function MobileGuide() {
  const [zone, setZone] = useState("VS008")
  const [path, setPath] = useState<any | null>(null)
  const [steps, setSteps] = useState<any[]>([])
  const [loading, setLoading] = useState(false)

  async function fetchGuidance() {
    setLoading(true)
    try {
      const res = await fetch(`/api/guidance?zoneName=${encodeURIComponent(zone)}`)
      const j = await res.json()
      if (res.ok && j.path) {
        setPath(j.path)
        setSteps(toSteps(j.path.nodes))
      } else {
        setPath(null)
        setSteps([])
      }
    } catch (e) {
      setPath(null)
      setSteps([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchGuidance()
    const id = setInterval(fetchGuidance, 5000)
    return () => clearInterval(id)
  }, [zone])

  return (
    <div className="min-h-screen flex items-start justify-center bg-background p-4">
      <div className="w-full max-w-lg rounded-lg border border-border bg-card p-4">
        <h2 className="text-lg font-semibold mb-1">EvacGuard — Mobile Guidance</h2>
        <p className="text-xs text-muted-foreground mb-3">Campus: Vikramsheela</p>
        <label className="text-sm block mb-1">Your room / zone</label>
        <select
          value={zone}
          onChange={(e) => setZone(e.target.value)}
          className="w-full rounded border border-border bg-background px-3 py-2 text-sm mb-3"
        >
          {VIKRAMSHEELA_ROOMS.map((r) => (
            <option key={r} value={r}>{r}</option>
          ))}
        </select>
        <button onClick={fetchGuidance} className="rounded bg-safe px-3 py-2 text-white mb-4">Refresh</button>

        {loading && <div>Loading guidance...</div>}

        {!loading && path && (
          <div>
            <h3 className="font-semibold">To: {path.to}</h3>
            <div className="text-sm text-muted-foreground mb-2">Status: {path.status}</div>
            <ol className="list-decimal list-inside">
              {steps.map((s, i) => (
                <li key={i} className="mb-2">
                  <div>{s.instruction}</div>
                  <div className="text-xs text-muted-foreground">Distance: {s.distance} units</div>
                </li>
              ))}
            </ol>
          </div>
        )}

        {!loading && !path && <div className="text-sm text-muted-foreground">No guidance available for this zone.</div>}
      </div>
    </div>
  )
}
