# Dynamic AI-Based Human Evacuation System

An AI-powered emergency evacuation monitoring & guidance platform utilizing **real-time IoT sensor telemetry**, dynamic **A* pathfinding**, and **Multi-source BFS Shelter-in-Place fallback** algorithms.

---

## 🚀 Quick Start & How to Run (Fixing Command Issues)

### 1. Root Project — Admin Security Dashboard (Port 3000)
To run the main Admin Dashboard:
```bash
# Option A: Standard Next.js dev server (Port 3000)
npm run dev

# Option B: Run on custom port (e.g. 3000)
npx next dev -p 3000
```
> ⚠️ **Why commands fail:** Running `pnpm dev -- port 3001` or `npm run dev --port 3001` fails because the port flag `-p` or `--port` is missing or passed incorrectly. Use `-p 3001` (e.g., `npx next dev -p 3001` or `npm run dev -- -p 3001`).

### 2. User App — Mobile Evacuee Interface (Port 3001)
To run the user-facing mobile evacuation app:
```bash
cd user-app
npm run dev -- -p 3001
# OR
npx next dev -p 3001
```

---

## 🛠️ System Architecture & Key Features

### 1. Dynamic A* Pathfinding (`lib/astar.ts`)
- Mapped onto a discretized **50x50 grid** representing building layout zones.
- Continuously assigns hazard weights:
  - **Safe Zones:** Cost multiplier = `1`
  - **Warning Zones:** Cost multiplier = `5`
  - **Danger Zones:** Cost multiplier = `∞` (Impassable obstacles)
- Uses an **octile distance heuristic** to calculate the shortest and safest escape path to open exits in sub-10ms.

### 2. Multi-Source BFS Shelter-in-Place Fallback
- If all exits are compromised or inaccessible from a zone, the system transitions from "evacuation" mode to "shelter-in-place" mode.
- Uses a **multi-source Breadth-First Search (BFS)** originating from all active danger cells to compute the cell with maximum distance from hazards (**Farthest Safe Cell**).

### 3. IoT Perception & Telemetry Layer
- Microcontrollers (ESP32 / Arduino / Raspberry Pi) push live Smoke (ppm), Gas (ppm), Temperature (°C), and Flame detection telemetry via HTTP POST to `/api/sensors`.
- Firmware sketch available at [`hardware/esp32_sensor_node.ino`](file:///c:/Users/Pratik%20Bhurse/OneDrive/Attachments/hardware/esp32_sensor_node.ino).

### 4. Live Dashboard & User Tracking
- Central Monitoring Dashboard (`/`) with SVG floor map, live sensor history charts (Recharts), trapped user table, and 100-user demo seeder.
- Web Push Notifications (`/api/notify`) for instant emergency alerts.
- Admin Authentication (`/admin/login`) with session management.

---

## 📡 API Endpoints Summary

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| **GET** | `/api/sensors` | Returns current live building sensor states, danger zones, and computed evacuation paths. |
| **POST** | `/api/sensors` | Ingests hardware sensor data (`x-api-key` required). |
| **GET** | `/api/guidance?zoneName=Main%20Hall` | Returns the dynamic A* route for evacuees in a specific zone. |
| **GET/POST** | `/api/users/trapped` | Registers/fetches live trapped evacuees in the building. |
| **POST** | `/api/users/location` | Pings user's current zone location & returns emergency guidance state. |
| **POST/DELETE** | `/api/users/demo-seed` | Seeds or clears 100 demo evacuees for presentation demonstrations. |
| **POST** | `/api/admin/login` | Authenticates security officers for full dashboard access. |

---

## 🎓 Academic Submission Checklist

- [x] **Research Paper Documented:** `Evacuation_System_Research_Paper.md` complete with Abstract, Methodology, Octile A* formula, and Results.
- [x] **Full-Stack Next.js Application:** Zero compile errors across root and `user-app`.
- [x] **IoT Microcontroller Firmware:** `hardware/esp32_sensor_node.ino` included for physical board deployment.
- [x] **Dynamic Pathfinding Engine:** A* & BFS Shelter fallback implemented in TypeScript.
- [x] **Interactive Visualization:** Interactive SVG Map, Recharts telemetry, and active user tracking directory.

---

## 🔒 Security Credentials (Default)

- **Admin Login:** Username `admin` / Password `admin123`
- **Sensor API Key:** `sensor-secret-key` (Header: `x-api-key`)
