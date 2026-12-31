"""
3D HOLOGRAPHIC MULTI-FLOOR FLOOR PLAN
=====================================

3 identical stacked floors:
  - Ground Floor (index 0): VS004–VS008 + Exit 1, Exit 2, Exit 3
  - 1st Floor    (index 1): VS104–VS108
  - 2nd Floor    (index 2): VS204–VS208

Open to Sky shafts (no upper floor slabs, no roofs):
  - Open to Sky (former Open Roof: 28, 30, 26 x 29)
  - Open to Sky (former Open Space 1: 28, 16, 20 x 10)
  - Open to Sky (former Open Space 2: 54, 16, 9 x 10)

Ground-floor exits:
  - Exit 1: Opening between Staffroom and LAB 3
  - Exit 2: Opening between LAB 1 and LAB 2
  - Exit 3: Near VS008

Requirements:
    pip install dash plotly networkx

Run:
    python holographic_floor_map.py

Open:
    http://127.0.0.1:8050
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Dict, List, Tuple

import networkx as nx
import plotly.graph_objects as go
from dash import Dash, dcc, html


# ============================================================
# 1. CONFIGURATION & LUMINOUS HOLOGRAPHIC PALETTE
# ============================================================

APP_HOST = "127.0.0.1"
APP_PORT = 8050

BG = "#02060D"
CYAN = "#00F0FF"
ELECTRIC_BLUE = "#0A84FF"
WIRE_SUBTLE = "#114678"

# Distinct luminous holographic hues per room category
# so every room type reads clearly like a 3D floor plan
CATEGORY_STYLE = {
    "VS": {
        "floor": "#00B8FF",
        "wall": "#0099FF",
        "edge": "#5CE6FF",
        "floor_opacity": 0.48,
        "wall_opacity": 0.18,
    },
    "LAB": {
        "floor": "#B14EFF",
        "wall": "#9333EA",
        "edge": "#E0A8FF",
        "floor_opacity": 0.50,
        "wall_opacity": 0.20,
    },
    "STAFF": {
        "floor": "#00D68F",
        "wall": "#00B377",
        "edge": "#66F7C5",
        "floor_opacity": 0.48,
        "wall_opacity": 0.18,
    },
    "HOD": {
        "floor": "#FFAA2B",
        "wall": "#E68A00",
        "edge": "#FFD27D",
        "floor_opacity": 0.52,
        "wall_opacity": 0.20,
    },
}

CORRIDOR_FLOOR = "#7CE8FF"
CORRIDOR_EDGE = "#E0FAFF"
CORRIDOR_GUIDE = "#FFFFFF"
STAIR_COLOR = "#FFFFFF"
STAIR_EDGE = "#A5F3FC"
EXIT_COLOR = "#22FF88"
EXIT_EDGE = "#8CFFC0"
SKY_EDGE = "#00E5FF"

FLOORS = [0, 1, 2]           # 0 = Ground, 1 = 1st, 2 = 2nd
FLOOR_SPACING = 7.2          # Clear separation so every floor plan is readable
WALL_HEIGHT = 3.0            # Crisp 3D floor-plan wall height
BUILDING_W = 100.0
BUILDING_D = 60.0
TOP_Z = (len(FLOORS) - 1) * FLOOR_SPACING + WALL_HEIGHT


# ============================================================
# 2. FLOOR-PLAN GEOMETRY TEMPLATE
#    Exact same structure copied and stacked on all 3 floors.
# ============================================================

@dataclass(frozen=True)
class RoomTemplate:
    base_code: str
    x: float
    y: float
    w: float
    d: float
    kind: str
    vs_suffix: int | None = None


@dataclass(frozen=True)
class Room:
    name: str
    floor: int
    x: float
    y: float
    z: float
    w: float
    d: float
    kind: str


ROOM_TEMPLATES: List[RoomTemplate] = [
    RoomTemplate("VS", 1, 42, 21, 17, "VS", vs_suffix=8),
    RoomTemplate("VS", 1, 27, 21, 14, "VS", vs_suffix=7),
    RoomTemplate("VS", 1, 12, 21, 14, "VS", vs_suffix=6),
    RoomTemplate("VS", 1, 1, 21, 10, "VS", vs_suffix=5),

    RoomTemplate("VS", 22, 1, 18, 15, "VS", vs_suffix=4),

    # All three open areas relabeled to "Open to Sky" (open voids, no upper slabs/roof)
    RoomTemplate("Open to Sky", 28, 30, 26, 29, "OPEN"),
    RoomTemplate("Open to Sky", 28, 16, 20, 10, "OPEN"),
    RoomTemplate("Open to Sky", 54, 16, 9, 10, "OPEN"),

    RoomTemplate("LAB 1", 54, 45, 19, 14, "LAB"),
    RoomTemplate("LAB 2", 78, 45, 20, 14, "LAB"),
    RoomTemplate("LAB 3", 78, 30, 20, 14, "LAB"),

    RoomTemplate("HOD OFFICE", 40, 1, 20, 14, "HOD"),
    RoomTemplate("STAFFROOM", 62, 1, 36, 24, "STAFF"),
]


def format_room_name(tpl: RoomTemplate, floor: int) -> str:
    """Ground: VS004–VS008 | 1st: VS104–VS108 | 2nd: VS204–VS208 | Open: Open to Sky."""
    if tpl.kind == "OPEN":
        return "Open to Sky"
    if tpl.kind == "VS" and tpl.vs_suffix is not None:
        return f"VS{floor}{tpl.vs_suffix:02d}"
    return f"{tpl.base_code} (F{floor})" if floor > 0 else tpl.base_code


ROOMS: List[Room] = []
for floor in FLOORS:
    z0 = floor * FLOOR_SPACING
    for tpl in ROOM_TEMPLATES:
        ROOMS.append(
            Room(
                name=format_room_name(tpl, floor),
                floor=floor,
                x=tpl.x,
                y=tpl.y,
                z=z0,
                w=tpl.w,
                d=tpl.d,
                kind=tpl.kind,
            )
        )

OPEN_VOIDS: List[RoomTemplate] = [t for t in ROOM_TEMPLATES if t.kind == "OPEN"]

CORRIDORS: List[Tuple[float, float, float, float]] = [
    (22, 0, 6, 60),      # left vertical corridor serving all VS rooms & Exit 3
    (28, 26, 26, 4),     # horizontal corridor from stairs to VS corridor (between Open to Sky)
    (48, 15, 6, 15),     # corridor to HOD office (Open to Sky on both sides)
    (54, 25, 44, 5),     # east-west corridor from stairs to LABs, Staffroom & Exit 1
    (73, 30, 5, 30),     # north corridor between LAB 1 and LAB 2/3 to Exit 2
]


# ============================================================
# 3. GROUND-FLOOR EXITS (3 Exits)
# ============================================================

@dataclass(frozen=True)
class ExitPoint:
    id: str
    x: float
    y: float
    z: float
    width: float
    orientation: str      # "east" (+x), "north" (+y)
    corridor_node: str


EXITS: List[ExitPoint] = [
    # Exit 1: right-side opening between Staffroom (y=1..25) and LAB 3 (y=30..44)
    ExitPoint("Exit 1", x=98.0, y=27.5, z=0.0, width=4.6, orientation="east", corridor_node="F0_C10"),
    # Exit 2: north opening between LAB 1 (x=54..73) and LAB 2 (x=78..98)
    ExitPoint("Exit 2", x=75.5, y=59.0, z=0.0, width=4.6, orientation="north", corridor_node="F0_C11"),
    # Exit 3: north opening near VS008 (x=1..22, y=42..59)
    ExitPoint("Exit 3", x=25.0, y=60.0, z=0.0, width=4.6, orientation="north", corridor_node="F0_C1"),
]


# ============================================================
# 4. STAIRCASE (Connects Ground → 1st → 2nd)
# ============================================================

STAIR_X = 54.0
STAIR_Y = 30.0
STAIR_COUNT = 10
STAIR_W = 1.9
STAIR_D = 3.2


# ============================================================
# 5. DOORS & MULTI-FLOOR ROUTING GRAPH
# ============================================================

@dataclass(frozen=True)
class Door:
    id: str
    room: str
    floor: int
    x: float
    y: float
    z: float
    angle: float = 0.0


DOOR_TEMPLATES = [
    ("D_VS8", "VS", 8, 22, 50, 90),
    ("D_VS7", "VS", 7, 22, 34, 90),
    ("D_VS6", "VS", 6, 22, 19, 90),
    ("D_VS5", "VS", 5, 22, 6, 90),
    ("D_VS4", "VS", 4, 31, 16, 0),
    ("D_LAB1", "LAB 1", None, 58, 45, 0),
    ("D_LAB2", "LAB 2", None, 78, 49, 90),
    ("D_LAB3", "LAB 3", None, 78, 36, 90),
    ("D_HOD", "HOD OFFICE", None, 50, 15, 0),
    ("D_STAFF", "STAFFROOM", None, 62, 18, 90),
]

CORRIDOR_NODES_2D = {
    "C1": (25, 50),
    "C2": (25, 34),
    "C_VS_JUNC": (25, 28),
    "C3": (25, 19),
    "C4": (25, 6),
    "C5": (31, 16),
    "C7": (51, 28),
    "C8": (58, 27.5),
    "C9": (75.5, 27.5),
    "C10": (78, 27.5),
    "C11": (75.5, 49),
    "C12": (58, 45),
    "C13": (62, 18),
    "C14": (51, 15),
    "STAIR": (STAIR_X, STAIR_Y + STAIR_D / 2),
}

CORRIDOR_EDGES = [
    ("C1", "C2"), ("C2", "C_VS_JUNC"), ("C_VS_JUNC", "C3"), ("C3", "C4"),
    ("C3", "C5"), ("C_VS_JUNC", "C7"), ("C7", "C14"), ("C7", "C8"),
    ("C8", "C9"), ("C9", "C10"), ("C9", "C11"),
    ("C8", "C12"), ("C8", "C13"), ("C8", "STAIR"),
]

DOOR_TO_CORRIDOR = {
    "D_VS8": "C1", "D_VS7": "C2", "D_VS6": "C3", "D_VS5": "C4",
    "D_VS4": "C5", "D_LAB1": "C12", "D_LAB2": "C11", "D_LAB3": "C10",
    "D_HOD": "C14", "D_STAFF": "C13",
}

GRAPH = nx.Graph()
DOORS: List[Door] = []
ROOM_CENTERS: Dict[str, Tuple[float, float, float]] = {}

for floor in FLOORS:
    z0 = floor * FLOOR_SPACING
    for nid, (nx_x, nx_y) in CORRIDOR_NODES_2D.items():
        GRAPH.add_node(f"F{floor}_{nid}", pos=(nx_x, nx_y, z0), kind="corridor", floor=floor)

    for a, b in CORRIDOR_EDGES:
        p1, p2 = CORRIDOR_NODES_2D[a], CORRIDOR_NODES_2D[b]
        GRAPH.add_edge(f"F{floor}_{a}", f"F{floor}_{b}", weight=math.dist(p1, p2))

    if floor > 0:
        GRAPH.add_edge(f"F{floor - 1}_STAIR", f"F{floor}_STAIR", weight=FLOOR_SPACING * 2.0)

    for d_key, base_name, vs_suffix, dx, dy, angle in DOOR_TEMPLATES:
        room_name = f"VS{floor}{vs_suffix:02d}" if vs_suffix is not None else (
            f"{base_name} (F{floor})" if floor > 0 else base_name
        )
        door = Door(
            id=f"F{floor}_{d_key}",
            room=room_name,
            floor=floor,
            x=dx,
            y=dy,
            z=z0,
            angle=angle,
        )
        DOORS.append(door)
        GRAPH.add_node(door.id, pos=(dx, dy, z0), kind="door", floor=floor)
        c_node = f"F{floor}_{DOOR_TO_CORRIDOR[d_key]}"
        GRAPH.add_edge(door.id, c_node, weight=math.dist((dx, dy), CORRIDOR_NODES_2D[DOOR_TO_CORRIDOR[d_key]]))

for room in ROOMS:
    if room.kind == "OPEN":
        continue
    center = (room.x + room.w / 2, room.y + room.d / 2, room.z)
    ROOM_CENTERS[room.name] = center
    matching_door = next((d for d in DOORS if d.room == room.name), None)
    if matching_door:
        GRAPH.add_node(room.name, pos=center, kind="room", floor=room.floor)
        GRAPH.add_edge(
            room.name,
            matching_door.id,
            weight=math.dist((center[0], center[1]), (matching_door.x, matching_door.y)),
        )

for ex in EXITS:
    GRAPH.add_node(ex.id, pos=(ex.x, ex.y, ex.z), kind="exit", floor=0)
    cx, cy, _ = GRAPH.nodes[ex.corridor_node]["pos"]
    GRAPH.add_edge(ex.id, ex.corridor_node, weight=math.dist((ex.x, ex.y), (cx, cy)))


def shortest_route(start: str, destination: str) -> List[Tuple[float, float, float]]:
    """Return 3D route coordinates across floors or to any Ground-floor exit."""
    if start == destination:
        return [GRAPH.nodes[start]["pos"]]
    path = nx.shortest_path(GRAPH, source=start, target=destination, weight="weight")
    return [GRAPH.nodes[n]["pos"] for n in path]


# ============================================================
# 6. 3D FLOOR-PLAN HOLOGRAPHIC RENDERER
# ============================================================

def build_holographic_figure() -> go.Figure:
    fig = go.Figure()

    def make_mesh_buf():
        return {"x": [], "y": [], "z": [], "i": [], "j": [], "k": []}

    def make_line_buf():
        return {"x": [], "y": [], "z": []}

    def add_quad(buf, p0, p1, p2, p3):
        idx = len(buf["x"])
        for p in (p0, p1, p2, p3):
            buf["x"].append(p[0])
            buf["y"].append(p[1])
            buf["z"].append(p[2])
        buf["i"].extend([idx, idx])
        buf["j"].extend([idx + 1, idx + 2])
        buf["k"].extend([idx + 2, idx + 3])

    def add_line(buf, p0, p1):
        buf["x"].extend([p0[0], p1[0], None])
        buf["y"].extend([p0[1], p1[1], None])
        buf["z"].extend([p0[2], p1[2], None])

    def add_rect_outline(buf, x, y, w, d, z):
        pts = [(x, y, z), (x + w, y, z), (x + w, y + d, z), (x, y + d, z)]
        for i in range(4):
            add_line(buf, pts[i], pts[(i + 1) % 4])

    # Per-category mesh & edge buffers so room types stand out vividly
    cat_floors = {k: make_mesh_buf() for k in CATEGORY_STYLE}
    cat_walls = {k: make_mesh_buf() for k in CATEGORY_STYLE}
    cat_edges = {k: make_line_buf() for k in CATEGORY_STYLE}
    cat_corners = {k: make_line_buf() for k in CATEGORY_STYLE}

    corridor_slabs = make_mesh_buf()
    corridor_edges = make_line_buf()
    corridor_guide = make_line_buf()
    stair_mesh = make_mesh_buf()
    stair_edges = make_line_buf()
    exit_mesh = make_mesh_buf()
    exit_edges = make_line_buf()
    door_edges = make_line_buf()

    # Label buffers (small, crisp, readable 3D labels)
    cat_labels = {k: {"x": [], "y": [], "z": [], "text": []} for k in CATEGORY_STYLE}
    sky_labels = {"x": [], "y": [], "z": [], "text": []}
    exit_labels = {"x": [], "y": [], "z": [], "text": []}
    stair_labels = {"x": [], "y": [], "z": [], "text": []}
    floor_labels = {"x": [], "y": [], "z": [], "text": []}

    FLOOR_NAMES = {0: "Ground", 1: "1st Floor", 2: "2nd Floor"}

    lines_grid = make_line_buf()
    lines_sky_rim = make_line_buf()
    lines_sky_shaft = make_line_buf()
    lines_outer_glow = make_line_buf()
    lines_outer = make_line_buf()

    # Subtle ground architectural grid beneath building
    base_z = -0.35
    add_rect_outline(lines_outer, -2, -2, BUILDING_W + 4, BUILDING_D + 4, base_z)
    for gx in range(0, int(BUILDING_W) + 1, 10):
        add_line(lines_grid, (gx, 0, base_z), (gx, BUILDING_D, base_z))
    for gy in range(0, int(BUILDING_D) + 1, 10):
        add_line(lines_grid, (0, gy, base_z), (BUILDING_W, gy, base_z))

    # --- Build 3 Stacked Floors ---
    for floor in FLOORS:
        z0 = floor * FLOOR_SPACING
        z1 = z0 + WALL_HEIGHT

        # Outer structural frame per floor
        add_rect_outline(lines_outer_glow, 0, 0, BUILDING_W, BUILDING_D, z0)
        add_rect_outline(lines_outer, 0, 0, BUILDING_W, BUILDING_D, z0)
        if floor == FLOORS[-1]:
            add_rect_outline(lines_outer_glow, 0, 0, BUILDING_W, BUILDING_D, z1)
            add_rect_outline(lines_outer, 0, 0, BUILDING_W, BUILDING_D, z1)

        # Floor label on left edge
        floor_labels["x"].append(-2.5)
        floor_labels["y"].append(BUILDING_D / 2)
        floor_labels["z"].append(z0 + 0.35)
        floor_labels["text"].append(FLOOR_NAMES.get(floor, f"Floor {floor}"))

        # Corridors / pathways
        for cx, cy, cw, cd in CORRIDORS:
            add_quad(
                corridor_slabs,
                (cx, cy, z0 + 0.02),
                (cx + cw, cy, z0 + 0.02),
                (cx + cw, cy + cd, z0 + 0.02),
                (cx, cy + cd, z0 + 0.02),
            )
            add_rect_outline(corridor_edges, cx, cy, cw, cd, z0 + 0.04)

        # High-contrast walking path centerline along corridor spine
        for a, b in CORRIDOR_EDGES:
            p1 = CORRIDOR_NODES_2D[a]
            p2 = CORRIDOR_NODES_2D[b]
            add_line(corridor_guide, (p1[0], p1[1], z0 + 0.09), (p2[0], p2[1], z0 + 0.09))

        # Rooms & Open to Sky voids
        for tpl in ROOM_TEMPLATES:
            x, y, w, d = tpl.x, tpl.y, tpl.w, tpl.d

            if tpl.kind == "OPEN":
                # Truly Open to Sky: zero floor slab on upper floors, zero top lid on any floor
                add_rect_outline(lines_sky_rim, x, y, w, d, z0 + 0.05)
                if floor == 0:
                    sky_labels["x"].append(x + w / 2)
                    sky_labels["y"].append(y + d / 2)
                    sky_labels["z"].append(z0 + 0.35)
                    sky_labels["text"].append("Open to Sky")
                continue

            # Luminous room floor plate
            add_quad(
                cat_floors[tpl.kind],
                (x, y, z0 + 0.03),
                (x + w, y, z0 + 0.03),
                (x + w, y + d, z0 + 0.03),
                (x, y + d, z0 + 0.03),
            )

            # Small, crisp room label centered inside the room
            short_label = (
                f"VS{floor}{tpl.vs_suffix:02d}"
                if tpl.kind == "VS" and tpl.vs_suffix is not None
                else tpl.base_code
            )
            cat_labels[tpl.kind]["x"].append(x + w / 2)
            cat_labels[tpl.kind]["y"].append(y + d / 2)
            cat_labels[tpl.kind]["z"].append(z0 + 0.35)
            cat_labels[tpl.kind]["text"].append(short_label)

            # Clean translucent room walls + thin corner edges
            corners = [(x, y), (x + w, y), (x + w, y + d), (x, y + d)]
            for i in range(4):
                p_a = corners[i]
                p_b = corners[(i + 1) % 4]
                add_quad(
                    cat_walls[tpl.kind],
                    (p_a[0], p_a[1], z0),
                    (p_b[0], p_b[1], z0),
                    (p_b[0], p_b[1], z1),
                    (p_a[0], p_a[1], z1),
                )
                add_line(cat_corners[tpl.kind], (p_a[0], p_a[1], z0), (p_a[0], p_a[1], z1))

            # Crisp glowing bottom and top room outlines
            add_rect_outline(cat_edges[tpl.kind], x, y, w, d, z0 + 0.04)
            add_rect_outline(cat_edges[tpl.kind], x, y, w, d, z1)

        # Doorway threshold markers for floor-plan readability
        for _, _, _, dx, dy, angle in DOOR_TEMPLATES:
            rad = math.radians(angle)
            half = 1.4
            ox, oy = math.cos(rad) * half, math.sin(rad) * half
            add_line(door_edges, (dx - ox, dy - oy, z0 + 0.10), (dx + ox, dy + oy, z0 + 0.10))

        # Staircase connecting floor → floor + 1
        if floor < len(FLOORS) - 1:
            step_rise = FLOOR_SPACING / STAIR_COUNT
            for i in range(STAIR_COUNT):
                sx = STAIR_X + i * STAIR_W
                sy = STAIR_Y
                sz = z0 + (i + 1) * step_rise
                add_quad(
                    stair_mesh,
                    (sx, sy, sz),
                    (sx + STAIR_W * 0.9, sy, sz),
                    (sx + STAIR_W * 0.9, sy + STAIR_D, sz),
                    (sx, sy + STAIR_D, sz),
                )
                add_rect_outline(stair_edges, sx, sy, STAIR_W * 0.9, STAIR_D, sz)

            stair_labels["x"].append(STAIR_X + (STAIR_COUNT * STAIR_W) / 2)
            stair_labels["y"].append(STAIR_Y + STAIR_D / 2)
            stair_labels["z"].append(z0 + FLOOR_SPACING * 0.55)
            stair_labels["text"].append("Stairs")

    # --- Ground-floor Exit 1, Exit 2, Exit 3 (glowing green thresholds & portals) ---
    portal_h = WALL_HEIGHT * 0.82
    apron_len = 3.2
    for ex in EXITS:
        hw = ex.width / 2.0
        z0 = ex.z + 0.08
        if ex.orientation == "east":
            # Outward glowing apron
            add_quad(
                exit_mesh,
                (ex.x, ex.y - hw, z0),
                (ex.x + apron_len, ex.y - hw, z0),
                (ex.x + apron_len, ex.y + hw, z0),
                (ex.x, ex.y + hw, z0),
            )
            add_rect_outline(exit_edges, ex.x, ex.y - hw, apron_len, ex.width, z0 + 0.02)
            # Portal frame at exit opening
            add_line(exit_edges, (ex.x, ex.y - hw, z0), (ex.x, ex.y - hw, z0 + portal_h))
            add_line(exit_edges, (ex.x, ex.y + hw, z0), (ex.x, ex.y + hw, z0 + portal_h))
            add_line(exit_edges, (ex.x, ex.y - hw, z0 + portal_h), (ex.x, ex.y + hw, z0 + portal_h))
            exit_labels["x"].append(ex.x + apron_len + 1.8)
            exit_labels["y"].append(ex.y)
            exit_labels["z"].append(z0 + 0.4)
            exit_labels["text"].append(ex.id)
        else:
            # Northward outward glowing apron
            add_quad(
                exit_mesh,
                (ex.x - hw, ex.y, z0),
                (ex.x + hw, ex.y, z0),
                (ex.x + hw, ex.y + apron_len, z0),
                (ex.x - hw, ex.y + apron_len, z0),
            )
            add_rect_outline(exit_edges, ex.x - hw, ex.y, ex.width, apron_len, z0 + 0.02)
            # Portal frame at exit opening
            add_line(exit_edges, (ex.x - hw, ex.y, z0), (ex.x - hw, ex.y, z0 + portal_h))
            add_line(exit_edges, (ex.x + hw, ex.y, z0), (ex.x + hw, ex.y, z0 + portal_h))
            add_line(exit_edges, (ex.x - hw, ex.y, z0 + portal_h), (ex.x + hw, ex.y, z0 + portal_h))
            exit_labels["x"].append(ex.x)
            exit_labels["y"].append(ex.y + apron_len + 1.8)
            exit_labels["z"].append(z0 + 0.4)
            exit_labels["text"].append(ex.id)

    # --- Vertical Open to Sky shaft guide edges (Ground → Top, open top) ---
    for void in OPEN_VOIDS:
        vx, vy, vw, vd = void.x, void.y, void.w, void.d
        for cx, cy in [(vx, vy), (vx + vw, vy), (vx + vw, vy + vd), (vx, vy + vd)]:
            add_line(lines_sky_shaft, (cx, cy, 0.0), (cx, cy, TOP_Z))

    # --- Outer building structural vertical columns ---
    for cx, cy in [(0, 0), (BUILDING_W, 0), (BUILDING_W, BUILDING_D), (0, BUILDING_D)]:
        add_line(lines_outer_glow, (cx, cy, 0.0), (cx, cy, TOP_Z))
        add_line(lines_outer, (cx, cy, 0.0), (cx, cy, TOP_Z))

    # --- Add traces back-to-front ---
    def add_mesh(buf, color, opacity):
        if not buf["x"]:
            return
        fig.add_trace(
            go.Mesh3d(
                x=buf["x"],
                y=buf["y"],
                z=buf["z"],
                i=buf["i"],
                j=buf["j"],
                k=buf["k"],
                color=color,
                opacity=opacity,
                flatshading=True,
                lighting=dict(ambient=0.88, diffuse=0.52, specular=0.35, roughness=0.4),
                lightposition=dict(x=120, y=-110, z=200),
                hoverinfo="skip",
                showlegend=False,
            )
        )

    def add_lines(buf, color, width, opacity=1.0, dash="solid"):
        if not buf["x"]:
            return
        fig.add_trace(
            go.Scatter3d(
                x=buf["x"],
                y=buf["y"],
                z=buf["z"],
                mode="lines",
                line=dict(color=color, width=width, dash=dash),
                opacity=opacity,
                hoverinfo="skip",
                showlegend=False,
            )
        )

    # Corridors & stairs (high-contrast walking spaces)
    add_mesh(corridor_slabs, CORRIDOR_FLOOR, 0.56)
    add_mesh(stair_mesh, STAIR_COLOR, 0.82)

    # Distinct color-coded room floor plates & translucent walls
    for kind, style in CATEGORY_STYLE.items():
        add_mesh(cat_floors[kind], style["floor"], style["floor_opacity"])
        add_mesh(cat_walls[kind], style["wall"], style["wall_opacity"])

    # Ground-floor exit aprons
    add_mesh(exit_mesh, EXIT_COLOR, 0.72)

    # Crisp wireframe & glowing outlines
    add_lines(lines_grid, WIRE_SUBTLE, 1.0, opacity=0.30)
    add_lines(corridor_edges, CORRIDOR_EDGE, 2.2, opacity=0.95)
    add_lines(corridor_guide, CORRIDOR_GUIDE, 2.2, opacity=0.78, dash="dot")
    add_lines(lines_sky_shaft, SKY_EDGE, 1.4, opacity=0.50)
    add_lines(lines_sky_rim, SKY_EDGE, 2.6, opacity=0.88)

    for kind, style in CATEGORY_STYLE.items():
        add_lines(cat_corners[kind], style["edge"], 1.3, opacity=0.55)
        add_lines(cat_edges[kind], style["edge"], 2.3, opacity=0.95)

    add_lines(door_edges, "#FFFFFF", 3.4, opacity=0.90)
    add_lines(stair_edges, STAIR_EDGE, 2.5, opacity=1.0)
    add_lines(exit_edges, EXIT_EDGE, 3.6, opacity=1.0)
    add_lines(lines_outer_glow, CYAN, 5.5, opacity=0.14)
    add_lines(lines_outer, CYAN, 1.9, opacity=0.90)

    # Small, visible 3D labels
    def add_labels(buf, color, size=9, pos="middle center"):
        if not buf["x"]:
            return
        fig.add_trace(
            go.Scatter3d(
                x=buf["x"],
                y=buf["y"],
                z=buf["z"],
                mode="text",
                text=buf["text"],
                textposition=pos,
                textfont=dict(
                    family="Inter, Segoe UI, sans-serif",
                    size=size,
                    color=color,
                ),
                hoverinfo="skip",
                showlegend=False,
            )
        )

    for kind, style in CATEGORY_STYLE.items():
        add_labels(cat_labels[kind], style["edge"], size=9)

    add_labels(sky_labels, "#7CEEFF", size=8)
    add_labels(stair_labels, STAIR_COLOR, size=8)
    add_labels(exit_labels, EXIT_EDGE, size=9)
    add_labels(floor_labels, "#8CEBFF", size=9, pos="middle left")

    # Layout: dark plain background, orthographic isometric aerial view
    fig.update_layout(
        paper_bgcolor=BG,
        plot_bgcolor=BG,
        margin=dict(l=0, r=0, t=0, b=0),
        autosize=True,
        showlegend=False,
        hovermode=False,
        scene=dict(
            bgcolor=BG,
            xaxis=dict(visible=False, range=[-14, BUILDING_W + 10]),
            yaxis=dict(visible=False, range=[-8, BUILDING_D + 10]),
            zaxis=dict(visible=False, range=[-2, TOP_Z + 5]),
            aspectmode="manual",
            aspectratio=dict(x=2.05, y=1.24, z=0.82),
            camera=dict(
                eye=dict(x=1.55, y=-1.60, z=1.18),
                center=dict(x=0.0, y=0.0, z=-0.04),
                up=dict(x=0, y=0, z=1),
                projection=dict(type="orthographic"),
            ),
        ),
    )

    return fig


# ============================================================
# 7. MINIMAL FULL-VIEWPORT DASH APP (3D MAP ONLY)
# ============================================================

fig = build_holographic_figure()

app = Dash(__name__)
app.title = "3D Holographic Floor Plan"

app.layout = html.Div(
    style={
        "backgroundColor": BG,
        "height": "100vh",
        "width": "100vw",
        "margin": "0",
        "padding": "0",
        "overflow": "hidden",
    },
    children=[
        dcc.Graph(
            id="floor-map",
            figure=fig,
            config={
                "displayModeBar": False,
                "scrollZoom": True,
                "responsive": True,
                "displaylogo": False,
            },
            style={
                "height": "100vh",
                "width": "100vw",
            },
        ),
    ],
)


if __name__ == "__main__":
    app.run(
        host=APP_HOST,
        port=APP_PORT,
        debug=True,
    )