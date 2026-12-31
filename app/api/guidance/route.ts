import { NextResponse } from "next/server"
import { BUILDING_ZONES, EXITS } from "../../../lib/simulation-data"
import { calculateEvacuationPaths } from "../../../lib/astar"

export async function GET(req: Request) {
  try {
    const url = new URL(req.url)
    const zoneName = url.searchParams.get('zoneName') || ''

    // Compute paths for all zones using the current (simulated) building data
    const paths = calculateEvacuationPaths(BUILDING_ZONES, EXITS)

    if (!zoneName) {
      return NextResponse.json({ paths })
    }

    // Find recommended path originating from the requested zone
    const p = paths.find((x) => x.from === zoneName && x.status === 'recommended') || paths.find((x) => x.from === zoneName)
    if (!p) return NextResponse.json({ error: 'no path for zone' }, { status: 404 })
    return NextResponse.json({ path: p })
  } catch (e) {
    return NextResponse.json({ error: 'failed' }, { status: 500 })
  }
}
