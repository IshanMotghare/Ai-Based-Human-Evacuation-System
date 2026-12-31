/**
 * A* Pathfinding for a 2D grid building map.
 *
 * The building SVG coordinate space is 100x100. We discretise it into a
 * CELL_SIZE-based grid (default 2 -> 50x50 cells). Each cell is either
 * walkable (with a traversal cost) or blocked.
 *
 * Fire/danger zones -> BLOCKED nodes (impassable).
 * Warning zones     -> high-cost nodes (passable but penalised x5).
 * Safe zones        -> normal-cost nodes (cost 1).
 *
 * When no exit is reachable for a zone, the algorithm falls back to finding
 * the farthest walkable cell from any danger cell -- a "safe shelter" point.
 */

import type { Zone, Exit, PathNode, EvacuationPath } from "./simulation-data"

// ---------------------------------------------------------------------------
// Grid constants
// ---------------------------------------------------------------------------
const MAP_SIZE = 100
const CELL_SIZE = 2
const COLS = MAP_SIZE / CELL_SIZE // 50
const ROWS = MAP_SIZE / CELL_SIZE // 50
const TOTAL = ROWS * COLS

const WARNING_COST = 5
const SAFE_COST = 1

// 8-directional movement: [dr, dc, cost multiplier]
const DIRS: [number, number, number][] = [
  [-1, 0, 1],
  [1, 0, 1],
  [0, -1, 1],
  [0, 1, 1],
  [-1, -1, 1.414],
  [-1, 1, 1.414],
  [1, -1, 1.414],
  [1, 1, 1.414],
]

// ---------------------------------------------------------------------------
// Coordinate conversion
// ---------------------------------------------------------------------------
export function toGrid(v: number): number {
  return Math.max(0, Math.min(Math.floor(v / CELL_SIZE), COLS - 1))
}

export function toWorld(g: number): number {
  return g * CELL_SIZE + CELL_SIZE / 2
}

// ---------------------------------------------------------------------------
// Grid builder -- zone order: safe -> warning -> danger  (danger always wins)
// ---------------------------------------------------------------------------
interface Grid {
  walkable: Uint8Array // 0 = blocked, 1 = walkable
  cost: Float32Array   // traversal cost per cell
}

export function buildGrid(zones: Zone[]): Grid {
  const walkable = new Uint8Array(TOTAL)       // all 0 = blocked (walls by default)
  const cost = new Float32Array(TOTAL).fill(1)

  // Sort: safe first, warning second, danger last, blocked last
  const priority: Record<string, number> = { safe: 0, warning: 1, danger: 2, blocked: 3 }
  const sorted = [...zones].sort((a, b) => (priority[a.status] ?? 0) - (priority[b.status] ?? 0))

  for (const zone of sorted) {
    const gx1 = toGrid(zone.x)
    const gy1 = toGrid(zone.y)
    const gx2 = toGrid(zone.x + zone.width - 0.01)
    const gy2 = toGrid(zone.y + zone.height - 0.01)

    for (let r = gy1; r <= gy2; r++) {
      for (let c = gx1; c <= gx2; c++) {
        const idx = r * COLS + c
        if (zone.status === "danger" || zone.status === "blocked") {
          walkable[idx] = 0
          cost[idx] = Infinity
        } else if (zone.status === "warning") {
          // Warning only opens cells not already blocked by danger
          if (cost[idx] !== Infinity) {
            walkable[idx] = 1
            cost[idx] = WARNING_COST
          }
        } else {
          // Safe -- open if not blocked by danger
          if (cost[idx] !== Infinity) {
            walkable[idx] = 1
            cost[idx] = SAFE_COST
          }
        }
      }
    }
  }

  return { walkable, cost }
}

// ---------------------------------------------------------------------------
// Binary min-heap by f-score
// ---------------------------------------------------------------------------
interface HeapNode {
  idx: number   // flat grid index (r * COLS + c)
  g: number     // cost from start
  f: number     // g + h
  parent: number // parent flat index (-1 for start)
}

const heap: HeapNode[] = []
let heapSize = 0

function heapClear() {
  heapSize = 0
}

function heapPush(node: HeapNode) {
  if (heapSize >= heap.length) {
    heap.push(node)
  } else {
    heap[heapSize] = node
  }
  let i = heapSize++
  while (i > 0) {
    const p = (i - 1) >> 1
    if (heap[p].f <= heap[i].f) break
    const tmp = heap[p]; heap[p] = heap[i]; heap[i] = tmp
    i = p
  }
}

function heapPop(): HeapNode {
  const top = heap[0]
  heapSize--
  if (heapSize > 0) {
    heap[0] = heap[heapSize]
    let i = 0
    for (; ;) {
      let s = i
      const l = 2 * i + 1
      const r = 2 * i + 2
      if (l < heapSize && heap[l].f < heap[s].f) s = l
      if (r < heapSize && heap[r].f < heap[s].f) s = r
      if (s === i) break
      const tmp = heap[s]; heap[s] = heap[i]; heap[i] = tmp
      i = s
    }
  }
  return top
}

// ---------------------------------------------------------------------------
// Heuristic (octile distance -- tighter than manhattan for 8-dir)
// ---------------------------------------------------------------------------
function heuristic(r1: number, c1: number, r2: number, c2: number): number {
  const dr = Math.abs(r1 - r2)
  const dc = Math.abs(c1 - c2)
  return Math.max(dr, dc) + 0.414 * Math.min(dr, dc)
}

// ---------------------------------------------------------------------------
// Core A* search
// ---------------------------------------------------------------------------
// Reusable typed arrays to avoid per-call allocation
const gScore = new Float32Array(TOTAL)
const parentMap = new Int32Array(TOTAL)
const closed = new Uint8Array(TOTAL)

export function astarSearch(
  grid: Grid,
  sr: number,
  sc: number,
  er: number,
  ec: number
): PathNode[] | null {
  const startIdx = sr * COLS + sc
  const endIdx = er * COLS + ec

  // Reset arrays
  gScore.fill(Infinity)
  parentMap.fill(-1)
  closed.fill(0)
  heapClear()

  gScore[startIdx] = 0
  heapPush({ idx: startIdx, g: 0, f: heuristic(sr, sc, er, ec), parent: -1 })

  while (heapSize > 0) {
    const cur = heapPop()
    if (closed[cur.idx]) continue
    closed[cur.idx] = 1
    parentMap[cur.idx] = cur.parent

    // Reached goal?
    if (cur.idx === endIdx) {
      return reconstructPath(cur.idx)
    }

    const cr = (cur.idx / COLS) | 0
    const cc = cur.idx % COLS

    for (const [dr, dc, baseCost] of DIRS) {
      const nr = cr + dr
      const nc = cc + dc
      if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) continue
      const ni = nr * COLS + nc
      if (closed[ni] || !grid.walkable[ni]) continue

      const ng = cur.g + baseCost * grid.cost[ni]
      if (ng < gScore[ni]) {
        gScore[ni] = ng
        heapPush({ idx: ni, g: ng, f: ng + heuristic(nr, nc, er, ec), parent: cur.idx })
      }
    }
  }

  return null // unreachable
}

export function reconstructPath(endIdx: number): PathNode[] {
  const raw: PathNode[] = []
  let ci = endIdx
  while (ci >= 0 && ci < TOTAL) {
    raw.push({ x: toWorld(ci % COLS), y: toWorld((ci / COLS) | 0) })
    const pi = parentMap[ci]
    if (pi === ci || pi < 0) break
    ci = pi
  }
  raw.reverse()
  return simplifyPath(raw)
}

/**
 * Remove collinear interior points, keeping only turns + endpoints.
 * This makes the SVG path cleaner and guidance more meaningful.
 */
export function simplifyPath(path: PathNode[]): PathNode[] {
  if (path.length <= 2) return path
  const out: PathNode[] = [path[0]]
  for (let i = 1; i < path.length - 1; i++) {
    const prev = out[out.length - 1]
    const next = path[i + 1]
    const dx1 = Math.sign(path[i].x - prev.x)
    const dy1 = Math.sign(path[i].y - prev.y)
    const dx2 = Math.sign(next.x - path[i].x)
    const dy2 = Math.sign(next.y - path[i].y)
    if (dx1 !== dx2 || dy1 !== dy2) {
      out.push(path[i])
    }
  }
  out.push(path[path.length - 1])
  return out
}

// ---------------------------------------------------------------------------
// Euclidean path length
// ---------------------------------------------------------------------------
export function pathLength(nodes: PathNode[]): number {
  let d = 0
  for (let i = 1; i < nodes.length; i++) {
    d += Math.hypot(nodes[i].x - nodes[i - 1].x, nodes[i].y - nodes[i - 1].y)
  }
  return d
}

// ---------------------------------------------------------------------------
// Farthest-safe-zone fallback (BFS from all danger cells, pick farthest
// walkable cell as "shelter" destination)
// ---------------------------------------------------------------------------
export function findFarthestSafeCell(grid: Grid, zones: Zone[]): PathNode | null {
  // Multi-source BFS from all danger cells
  const dist = new Float32Array(TOTAL).fill(-1)
  const queue: number[] = []

  for (const z of zones) {
    if (z.status !== "danger") continue
    const gx1 = toGrid(z.x)
    const gy1 = toGrid(z.y)
    const gx2 = toGrid(z.x + z.width - 0.01)
    const gy2 = toGrid(z.y + z.height - 0.01)
    for (let r = gy1; r <= gy2; r++) {
      for (let c = gx1; c <= gx2; c++) {
        const idx = r * COLS + c
        if (dist[idx] < 0) {
          dist[idx] = 0
          queue.push(idx)
        }
      }
    }
  }

  let head = 0
  let farthestIdx = -1
  let farthestDist = -1

  while (head < queue.length) {
    const idx = queue[head++]
    const cr = (idx / COLS) | 0
    const cc = idx % COLS

    if (grid.walkable[idx] && dist[idx] > farthestDist) {
      farthestDist = dist[idx]
      farthestIdx = idx
    }

    for (const [dr, dc] of DIRS) {
      const nr = cr + dr
      const nc = cc + dc
      if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) continue
      const ni = nr * COLS + nc
      if (dist[ni] >= 0) continue
      dist[ni] = dist[idx] + 1
      queue.push(ni)
    }
  }

  if (farthestIdx < 0) return null
  return { x: toWorld(farthestIdx % COLS), y: toWorld((farthestIdx / COLS) | 0) }
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * For every non-danger/blocked zone, calculate evacuation paths to each open
 * exit using A*. Picks the shortest as "recommended" and the second-shortest
 * (to a different exit) as "alternative".
 *
 * If NO exit is reachable from a zone, computes a fallback path to the
 * farthest safe cell from all danger nodes (shelter-in-place).
 */
export function calculateEvacuationPaths(
  zones: Zone[],
  exits: Exit[]
): EvacuationPath[] {
  const openExits = exits.filter((e) => e.status === "open")
  const floors = Array.from(new Set(zones.map((z) => z.floor ?? 0))).sort((a, b) => a - b)
  const paths: EvacuationPath[] = []
  let id = 0

  for (const floor of floors) {
    const floorZones = zones.filter((z) => (z.floor ?? 0) === floor)
    const grid = buildGrid(floorZones)

    // Targets for this floor: Ground uses open exits; upper floors route to Staircase (54, 52)
    const targets: Exit[] =
      floor === 0
        ? openExits
        : [
            {
              id: `f${floor}_stairs`,
              label: "Stairs → Ground Exits",
              x: 54,
              y: 52,
              status: "open",
            },
          ]

    // Force-open target cells and their immediate neighbours so A* can reach them
    for (const target of targets) {
      const ec = toGrid(target.x)
      const er = toGrid(target.y)
      const eidx = er * COLS + ec
      grid.walkable[eidx] = 1
      grid.cost[eidx] = SAFE_COST
      for (const [dr, dc] of DIRS) {
        const nr = er + dr
        const nc = ec + dc
        if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS) {
          const ni = nr * COLS + nc
          if (grid.cost[ni] !== Infinity) {
            grid.walkable[ni] = 1
          }
        }
      }
    }

    let shelterCell: PathNode | null = null

    for (const zone of floorZones) {
      if (zone.kind === "CORRIDOR") continue
      if (zone.status === "danger" || zone.status === "blocked") continue

      const sr = toGrid(zone.y + zone.height / 2)
      const sc = toGrid(zone.x + zone.width / 2)

      const candidates: { exit: Exit; nodes: PathNode[]; len: number }[] = []

      for (const target of targets) {
        const er = toGrid(target.y)
        const ec = toGrid(target.x)
        const result = astarSearch(grid, sr, sc, er, ec)
        if (result && result.length >= 2) {
          candidates.push({ exit: target, nodes: result, len: pathLength(result) })
        }
      }

      candidates.sort((a, b) => a.len - b.len)

      if (candidates.length > 0) {
        paths.push({
          id: `p${id++}`,
          from: zone.name,
          to: candidates[0].exit.label,
          floor,
          nodes: candidates[0].nodes.map((n) => ({ ...n, floor })),
          status: "recommended",
        })

        if (candidates.length > 1) {
          const alt = candidates.find((c) => c.exit.id !== candidates[0].exit.id)
          if (alt) {
            paths.push({
              id: `p${id++}`,
              from: zone.name,
              to: alt.exit.label,
              floor,
              nodes: alt.nodes.map((n) => ({ ...n, floor })),
              status: "alternative",
            })
          }
        }
      } else {
        if (!shelterCell) {
          shelterCell = findFarthestSafeCell(grid, floorZones)
        }
        if (shelterCell) {
          const shelterR = toGrid(shelterCell.y)
          const shelterC = toGrid(shelterCell.x)
          const fallback = astarSearch(grid, sr, sc, shelterR, shelterC)
          if (fallback && fallback.length >= 2) {
            paths.push({
              id: `p${id++}`,
              from: zone.name,
              to: "Safe Shelter",
              floor,
              nodes: fallback.map((n) => ({ ...n, floor })),
              status: "alternative",
            })
          }
        }
      }
    }
  }

  return paths
}

// -- quick sanity check -----------------------------------------------------
// When executed via ts-node/node this will log a sample evacuation path list.
// Guarding carefully prevents the client bundle from touching `module` or
// `require`, which are not defined in the browser and were causing a runtime
// "module is not defined" ReferenceError.
// only execute when running under Node.js (never in browser bundles)
if (
  typeof window === "undefined" &&
  typeof require === "function" &&
  typeof module !== "undefined" &&
  require.main === module
) {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { BUILDING_ZONES, EXITS } = require("./simulation-data")
  const sample = calculateEvacuationPaths(BUILDING_ZONES, EXITS)
  console.log("[astar] sample evacuation paths:", sample)
}
