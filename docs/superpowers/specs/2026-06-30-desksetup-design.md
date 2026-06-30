# DeskSetup — Local Desk & Cable Planner

**Date:** 2026-06-30
**Status:** Approved design, pre-implementation
**Author:** Danilo (with Claude)

## 1. Purpose

A single-user, local-only macOS desktop app to model a personal desk/tech setup
as a graph of devices and cables. The user mirrors their real setup 1:1 on a
figma-like canvas, then plans ahead: when adding a hypothetical new device, the
app reports whether there is a free, compatible port for it, and if not, what to
buy (e.g. "a USB-A hub with ≥1 spare downstream port").

The core of the app is a **graph model** (devices = nodes, ports = typed sockets,
cables = edges) with a **capacity-checking planner** on top.

### Success criteria

- User can recreate their current setup on a canvas: devices with photos, ports,
  and cables between ports.
- The system enforces that a cable only connects compatible ports.
- Connection types are fully extensible at runtime (add a brand-new type without
  code changes).
- The planner answers "will this new device fit, and if not, what do I buy?".
- Runs as a real `.app` on macOS, fully offline, no backend server.

### Non-goals (v1)

- No multi-user, no sync, no cloud, no network API.
- No constraint solver / global optimizer (capacity checker only).
- No type-converting adapters as first-class entities (USB-C→HDMI dongles).
  Note: USB **hubs** ARE supported — a hub is just a device with one upstream
  and N downstream ports, which the typed-port model already covers.
- No image cropping/resizing — store uploaded photos as-is.

## 2. Stack & architecture

- **Shell:** Tauri (Rust core + web frontend) → produces `DeskSetup.app`, tiny
  binary, fully offline.
- **Frontend:** React + TypeScript + Vite.
- **Canvas:** React Flow — draggable nodes, typed connection handles, edges.
- **State:** Zustand.
- **Persistence:** local SQLite file in the Tauri app data dir, via the Tauri SQL
  plugin. Uploaded device photos copied into an `images/` folder beside the DB.
- **No API / backend server.** Single-user and local: the "backend" is just Rust
  functions Tauri exposes (file I/O, DB access). All graph and planner logic runs
  in TypeScript on the frontend.
- **Planner logic:** TypeScript on the frontend (chosen over Rust — it is plain
  counting over an in-memory graph; Rust would be overkill).

### Module boundaries

- `db` (Rust/Tauri commands) — load/save entities, copy image files. Pure I/O.
- `graph store` (Zustand) — in-memory devices/ports/connections/types; the single
  source of truth for the UI; persisted via `db`.
- `compatibility` (TS, pure) — `canConnect(portA, portB, types)` → boolean +
  reason. No UI or store dependency.
- `planner` (TS, pure) — takes the graph, returns `PlannerSuggestion[]`. No UI or
  store dependency.
- `canvas` (React + React Flow) — renders devices/ports/cables, handles drag-to-
  connect, delegates validity to `compatibility`.
- `panels` (React) — device/port editor, connection-type manager, planner output.

Each pure module is independently unit-testable with plain fixtures.

## 3. Data model

Five entities. Four are persisted; `PlannerSuggestion` is computed on the fly.

### ConnectionType — the extensible registry

Adding a new connection type tomorrow = inserting one row. No code change.

| Field | Type | Notes |
|---|---|---|
| `id` | string | |
| `name` | string | "HDMI", "USB-A", "USB-C", "RJ45", "AC power", "DisplayPort" |
| `category` | enum | `video \| data \| power \| network \| audio \| other` — drives grouping/colors |
| `color` | string | display color for handles/edges |
| `compatibleWith` | string[] | ConnectionType ids it can mate with (usually just itself) |

Ships pre-seeded with common types: HDMI, USB-A, USB-C, DisplayPort, RJ45,
AC power, 3.5mm audio. User can add/edit more via the connection-type manager.

### Device — a node on the canvas

| Field | Type | Notes |
|---|---|---|
| `id` | string | |
| `name` | string | |
| `imagePath` | string | path into the local `images/` dir; optional |
| `x`, `y` | number | canvas position |
| `notes` | string | optional |

### Port — belongs to a device

| Field | Type | Notes |
|---|---|---|
| `id` | string | |
| `deviceId` | string | |
| `label` | string | "HDMI 1", "USB rear top" |
| `connectionTypeId` | string | → ConnectionType |
| `role` | enum | `input \| output \| bidirectional` |

A USB hub is modeled as a Device with one upstream Port and N downstream Ports.

### Connection — a cable (edge between two ports)

| Field | Type | Notes |
|---|---|---|
| `id` | string | |
| `fromPortId` | string | |
| `toPortId` | string | |

### PlannerSuggestion — computed, not stored

| Field | Type | Notes |
|---|---|---|
| `severity` | enum | `info \| warning \| action` |
| `message` | string | human-readable advice |
| `relatedDeviceIds` | string[] | for highlight-on-click |

## 4. Connection rules

Enforced whenever the user draws a cable (`compatibility.canConnect`):

1. **Type compatibility:** the two ports' connection types must be compatible —
   `typeB.id ∈ typeA.compatibleWith` (and symmetric). HDMI↔HDMI ✓, HDMI↔USB ✗.
2. **Role sanity:** an `output` must mate with an `input` (or either side
   `bidirectional`). output↔output and input↔input are rejected.
3. **Occupancy:** a port already part of a Connection cannot take a second cable.

A rejected drop shows a tooltip explaining why (e.g. "USB-A can't connect to
HDMI").

## 5. UX & canvas behavior

- **Canvas (React Flow):** infinite pan/zoom. Each Device is a node card showing
  photo + name, with labeled handles (dots) around the edge — one per Port,
  colored by the type's category. Drag handle→handle to create a Connection;
  invalid drops are rejected with a tooltip.
- **Add device:** "+ Device" button / side palette → dialog: name, upload photo,
  add ports (label + connection type + role). Photo copied into the data dir.
- **Edit ports:** select a device → side panel lists ports; add/remove/edit.
  Occupied ports show what they connect to.
- **Connection-type manager:** separate settings screen — a table of all
  ConnectionTypes; add/edit (name, category, color, compatibleWith). This is the
  "new connection invented tomorrow" feature, made prominent.
- **Visual cues:** free ports glow/outline (capacity at a glance); occupied ports
  are filled.

## 6. The planner (v1 = capacity checker)

On-demand ("Run Planner" button). Pure TypeScript over the in-memory graph.
Produces `PlannerSuggestion[]`. Three checks:

1. **Capacity report** — per device and globally, count free vs used ports grouped
   by connection type. ("Mac mini: 0 of 2 USB-A free, 1 of 1 HDMI free.")
2. **Shortage on add** — when a device has no compatible free port to plug into,
   flag it: *"Webcam needs 1 USB-A (output→input). Your PC has 0 free USB-A. Buy
   a USB-A hub with ≥1 spare downstream port."* The "≥N" is computed from how many
   unpluggable ports exist.
3. **Dangling / unplugged ports** — list devices with ports that probably should
   be connected but aren't (e.g. a monitor with an unconnected power port), as
   gentle info.

Output is a panel listing suggestions; clicking one highlights the related
device(s) on the canvas. Nothing is auto-changed — advice only.

Room to grow later into rule-based advice (consolidate half-used hubs, wasted
ports), but that is out of scope for v1.

## 7. Testing

- **Planner** (pure functions over the graph) — unit tested with fixtures of
  known shortages. Primary coverage target.
- **Compatibility/role rules** (`canConnect`) — unit tested across type/role/
  occupancy cases.
- **Canvas/React UI** — light smoke testing only (manual + a couple of component
  tests); no heavy E2E for a personal tool.
