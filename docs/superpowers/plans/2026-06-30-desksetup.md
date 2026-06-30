# DeskSetup Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a local-only macOS desktop app that models a desk/tech setup as a graph of devices and typed-port cables, with a capacity-checking planner.

**Architecture:** Tauri shell (Rust core + React/TS/Vite frontend). The frontend holds the whole graph in a Zustand store and renders it on a React Flow canvas. All graph rules and the planner are pure TypeScript. Persistence is a local SQLite file accessed via the Tauri SQL plugin; uploaded device photos are copied into an app-data `images/` folder via Tauri FS commands. No network/API server.

**Tech Stack:** Tauri 2, Rust, React 19, TypeScript, Vite, React Flow (`@xyflow/react`), Zustand, `@tauri-apps/plugin-sql`, `@tauri-apps/plugin-fs`, Vitest.

## Global Constraints

- Platform: macOS desktop `.app`, fully offline. No backend server, no network calls.
- Single user, single local SQLite DB file in the Tauri app-data dir (`sqlite:desksetup.db`).
- All graph rules (`compatibility`) and planner logic are pure TypeScript with no React/store/DB imports — independently unit-testable.
- Domain entities exactly as in the spec: `ConnectionType`, `Device`, `Port`, `Connection`, `PlannerSuggestion`.
- A USB hub is a normal Device (one upstream + N downstream ports) — no special adapter entity.
- No image cropping/resizing — store uploaded photos as-is.
- Pre-seeded connection types ship on first run: HDMI, USB-A, USB-C, DisplayPort, RJ45, AC power, 3.5mm audio.
- Connection rules: type compatibility + role sanity (output↔input or any bidirectional) + occupancy (a port takes at most one cable).

---

### Task 1: Scaffold the Tauri + React + TS app

**Files:**
- Create: project scaffold (`package.json`, `vite.config.ts`, `index.html`, `src/main.tsx`, `src/App.tsx`, `src-tauri/` Rust project)
- Create: `.gitignore`

**Interfaces:**
- Consumes: nothing.
- Produces: a runnable Tauri dev app showing a blank window; `npm run tauri dev` works.

- [ ] **Step 1: Scaffold with the Tauri CLI**

Run from the repo root (the `docs/` folder already exists and must be preserved):

```bash
npm create tauri-app@latest -- --manifest-path . --template react-ts --identifier com.danilo.desksetup --name desksetup --package-manager npm --yes 2>/dev/null || npm create tauri-app@latest
```

If the non-interactive flags are unavailable, run `npm create tauri-app@latest`, and answer: project name `desksetup` (use `.`/current dir), frontend `React`, language `TypeScript`, package manager `npm`. Ensure the generated files land in the repo root, NOT a nested folder.

- [ ] **Step 2: Install frontend dependencies**

```bash
npm install
npm install @xyflow/react zustand @tauri-apps/plugin-sql @tauri-apps/plugin-fs
npm install -D vitest
```

- [ ] **Step 3: Add Tauri Rust plugins**

```bash
cd src-tauri
cargo add tauri-plugin-sql --features sqlite
cargo add tauri-plugin-fs
cd ..
```

- [ ] **Step 4: Add the test script**

Edit `package.json` — add to `"scripts"`:

```json
"test": "vitest run"
```

- [ ] **Step 5: Verify dev build runs**

Run: `npm run tauri dev`
Expected: a native macOS window opens with the default Tauri template page. Close it (Ctrl+C).

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "chore: scaffold Tauri React TS app"
```

---

### Task 2: Domain types and seed connection types

**Files:**
- Create: `src/domain/types.ts`
- Create: `src/domain/seed.ts`
- Test: `src/domain/seed.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces:
  - Types: `ConnectionCategory`, `PortRole`, `Severity`, `ConnectionType`, `Device`, `Port`, `Connection`, `PlannerSuggestion`, `Graph`.
  - `SEED_CONNECTION_TYPES: ConnectionType[]` — the 7 default types, each `compatibleWith` containing its own id.

- [ ] **Step 1: Write the failing test**

`src/domain/seed.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { SEED_CONNECTION_TYPES } from './seed';

describe('SEED_CONNECTION_TYPES', () => {
  it('includes the seven default connection types', () => {
    const names = SEED_CONNECTION_TYPES.map((t) => t.name).sort();
    expect(names).toEqual(
      ['3.5mm audio', 'AC power', 'DisplayPort', 'HDMI', 'RJ45', 'USB-A', 'USB-C'].sort(),
    );
  });

  it('every seed type is self-compatible by id', () => {
    for (const t of SEED_CONNECTION_TYPES) {
      expect(t.compatibleWith).toContain(t.id);
    }
  });

  it('has unique ids', () => {
    const ids = SEED_CONNECTION_TYPES.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/domain/seed.test.ts`
Expected: FAIL — cannot find module `./seed`.

- [ ] **Step 3: Write the types**

`src/domain/types.ts`:

```ts
export type ConnectionCategory =
  | 'video'
  | 'data'
  | 'power'
  | 'network'
  | 'audio'
  | 'other';

export type PortRole = 'input' | 'output' | 'bidirectional';

export type Severity = 'info' | 'warning' | 'action';

export interface ConnectionType {
  id: string;
  name: string;
  category: ConnectionCategory;
  color: string;
  compatibleWith: string[]; // ConnectionType ids it can mate with
}

export interface Device {
  id: string;
  name: string;
  imagePath: string | null;
  x: number;
  y: number;
  notes: string;
}

export interface Port {
  id: string;
  deviceId: string;
  label: string;
  connectionTypeId: string;
  role: PortRole;
}

export interface Connection {
  id: string;
  fromPortId: string;
  toPortId: string;
}

export interface PlannerSuggestion {
  severity: Severity;
  message: string;
  relatedDeviceIds: string[];
}

export interface Graph {
  connectionTypes: ConnectionType[];
  devices: Device[];
  ports: Port[];
  connections: Connection[];
}
```

- [ ] **Step 4: Write the seed**

`src/domain/seed.ts`:

```ts
import type { ConnectionType } from './types';

export const SEED_CONNECTION_TYPES: ConnectionType[] = [
  { id: 'hdmi', name: 'HDMI', category: 'video', color: '#7c3aed', compatibleWith: ['hdmi'] },
  { id: 'usb-a', name: 'USB-A', category: 'data', color: '#2563eb', compatibleWith: ['usb-a'] },
  { id: 'usb-c', name: 'USB-C', category: 'data', color: '#0891b2', compatibleWith: ['usb-c'] },
  { id: 'displayport', name: 'DisplayPort', category: 'video', color: '#9333ea', compatibleWith: ['displayport'] },
  { id: 'rj45', name: 'RJ45', category: 'network', color: '#16a34a', compatibleWith: ['rj45'] },
  { id: 'ac-power', name: 'AC power', category: 'power', color: '#dc2626', compatibleWith: ['ac-power'] },
  { id: 'audio-35', name: '3.5mm audio', category: 'audio', color: '#ea580c', compatibleWith: ['audio-35'] },
];
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npm test -- src/domain/seed.test.ts`
Expected: PASS (3 tests).

- [ ] **Step 6: Commit**

```bash
git add src/domain/types.ts src/domain/seed.ts src/domain/seed.test.ts
git commit -m "feat: domain types and seed connection types"
```

---

### Task 3: Compatibility rules (pure)

**Files:**
- Create: `src/domain/compatibility.ts`
- Test: `src/domain/compatibility.test.ts`

**Interfaces:**
- Consumes: types from `src/domain/types.ts`.
- Produces:
  - `interface CompatResult { ok: boolean; reason?: string }`
  - `isPortOccupied(portId: string, connections: Connection[]): boolean`
  - `canConnect(fromPort: Port, toPort: Port, graph: Graph): CompatResult`

- [ ] **Step 1: Write the failing test**

`src/domain/compatibility.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { canConnect, isPortOccupied } from './compatibility';
import type { Graph, Port } from './types';

const types = [
  { id: 'hdmi', name: 'HDMI', category: 'video' as const, color: '#000', compatibleWith: ['hdmi'] },
  { id: 'usb-a', name: 'USB-A', category: 'data' as const, color: '#000', compatibleWith: ['usb-a'] },
];

function port(id: string, deviceId: string, typeId: string, role: Port['role']): Port {
  return { id, deviceId, label: id, connectionTypeId: typeId, role };
}

function graph(ports: Port[], connections: Graph['connections'] = []): Graph {
  return { connectionTypes: types, devices: [], ports, connections };
}

describe('canConnect', () => {
  it('allows HDMI output to HDMI input', () => {
    const a = port('a', 'd1', 'hdmi', 'output');
    const b = port('b', 'd2', 'hdmi', 'input');
    expect(canConnect(a, b, graph([a, b])).ok).toBe(true);
  });

  it('rejects mismatched types', () => {
    const a = port('a', 'd1', 'hdmi', 'output');
    const b = port('b', 'd2', 'usb-a', 'input');
    const r = canConnect(a, b, graph([a, b]));
    expect(r.ok).toBe(false);
    expect(r.reason).toMatch(/can't connect/i);
  });

  it('rejects output to output', () => {
    const a = port('a', 'd1', 'hdmi', 'output');
    const b = port('b', 'd2', 'hdmi', 'output');
    expect(canConnect(a, b, graph([a, b])).ok).toBe(false);
  });

  it('allows bidirectional on either side', () => {
    const a = port('a', 'd1', 'usb-a', 'bidirectional');
    const b = port('b', 'd2', 'usb-a', 'input');
    expect(canConnect(a, b, graph([a, b])).ok).toBe(true);
  });

  it('rejects connecting a port to itself', () => {
    const a = port('a', 'd1', 'hdmi', 'output');
    expect(canConnect(a, a, graph([a])).ok).toBe(false);
  });

  it('rejects when a port is already occupied', () => {
    const a = port('a', 'd1', 'hdmi', 'output');
    const b = port('b', 'd2', 'hdmi', 'input');
    const c = port('c', 'd3', 'hdmi', 'input');
    const g = graph([a, b, c], [{ id: 'x', fromPortId: 'a', toPortId: 'b' }]);
    expect(canConnect(a, c, g).ok).toBe(false);
  });
});

describe('isPortOccupied', () => {
  it('detects occupancy from either end', () => {
    const conns = [{ id: 'x', fromPortId: 'a', toPortId: 'b' }];
    expect(isPortOccupied('a', conns)).toBe(true);
    expect(isPortOccupied('b', conns)).toBe(true);
    expect(isPortOccupied('c', conns)).toBe(false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/domain/compatibility.test.ts`
Expected: FAIL — cannot find module `./compatibility`.

- [ ] **Step 3: Write the implementation**

`src/domain/compatibility.ts`:

```ts
import type { Connection, ConnectionType, Graph, Port, PortRole } from './types';

export interface CompatResult {
  ok: boolean;
  reason?: string;
}

export function isPortOccupied(portId: string, connections: Connection[]): boolean {
  return connections.some((c) => c.fromPortId === portId || c.toPortId === portId);
}

function findType(id: string, types: ConnectionType[]): ConnectionType | undefined {
  return types.find((t) => t.id === id);
}

function typesCompatible(a: ConnectionType, b: ConnectionType): boolean {
  return a.id === b.id || a.compatibleWith.includes(b.id) || b.compatibleWith.includes(a.id);
}

function rolesCompatible(a: PortRole, b: PortRole): boolean {
  if (a === 'bidirectional' || b === 'bidirectional') return true;
  return (a === 'output' && b === 'input') || (a === 'input' && b === 'output');
}

export function canConnect(fromPort: Port, toPort: Port, graph: Graph): CompatResult {
  if (fromPort.id === toPort.id) {
    return { ok: false, reason: 'A port cannot connect to itself.' };
  }

  const fromType = findType(fromPort.connectionTypeId, graph.connectionTypes);
  const toType = findType(toPort.connectionTypeId, graph.connectionTypes);
  if (!fromType || !toType) {
    return { ok: false, reason: 'Unknown connection type.' };
  }

  if (!typesCompatible(fromType, toType)) {
    return { ok: false, reason: `${fromType.name} can't connect to ${toType.name}.` };
  }

  if (!rolesCompatible(fromPort.role, toPort.role)) {
    return { ok: false, reason: `Incompatible roles (${fromPort.role} → ${toPort.role}).` };
  }

  if (isPortOccupied(fromPort.id, graph.connections)) {
    return { ok: false, reason: `${fromPort.label} is already connected.` };
  }
  if (isPortOccupied(toPort.id, graph.connections)) {
    return { ok: false, reason: `${toPort.label} is already connected.` };
  }

  return { ok: true };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- src/domain/compatibility.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/domain/compatibility.ts src/domain/compatibility.test.ts
git commit -m "feat: connection compatibility rules"
```

---

### Task 4: Planner (pure capacity checker)

**Files:**
- Create: `src/domain/planner.ts`
- Test: `src/domain/planner.test.ts`

**Interfaces:**
- Consumes: types from `src/domain/types.ts`; `isPortOccupied` from `src/domain/compatibility.ts`.
- Produces:
  - `interface PortCapacity { deviceId: string; connectionTypeId: string; total: number; used: number; free: number }`
  - `computeCapacity(graph: Graph): PortCapacity[]`
  - `runPlanner(graph: Graph): PlannerSuggestion[]`

Planner v1 checks (in this order in the returned array):
1. **Shortage** (`severity: 'action'`): for each unconnected, non-power port, if there is NO unconnected, compatible (by type + role) port on a *different* device to plug into, emit an action suggesting a hub. Group by `(deviceId, connectionTypeId)` so one device that needs 3 USB-A ports yields one suggestion saying "≥3".
2. **Dangling power** (`severity: 'info'`): each unconnected port whose type category is `power`.
3. **Capacity report** (`severity: 'info'`): one line per `(device, connectionType)` with free/total counts.

- [ ] **Step 1: Write the failing test**

`src/domain/planner.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { computeCapacity, runPlanner } from './planner';
import type { Graph } from './types';

const types = [
  { id: 'usb-a', name: 'USB-A', category: 'data' as const, color: '#000', compatibleWith: ['usb-a'] },
  { id: 'ac', name: 'AC power', category: 'power' as const, color: '#000', compatibleWith: ['ac'] },
];

// PC with 1 USB-A output port (free), webcam with 1 USB-A input port (free, on another device).
const pcWebcam: Graph = {
  connectionTypes: types,
  devices: [
    { id: 'pc', name: 'PC', imagePath: null, x: 0, y: 0, notes: '' },
    { id: 'cam', name: 'Webcam', imagePath: null, x: 0, y: 0, notes: '' },
  ],
  ports: [
    { id: 'pc-usb', deviceId: 'pc', label: 'USB 1', connectionTypeId: 'usb-a', role: 'output' },
    { id: 'cam-usb', deviceId: 'cam', label: 'USB', connectionTypeId: 'usb-a', role: 'input' },
  ],
  connections: [],
};

describe('computeCapacity', () => {
  it('reports free and used counts per device and type', () => {
    const occupied: Graph = { ...pcWebcam, connections: [{ id: 'c', fromPortId: 'pc-usb', toPortId: 'cam-usb' }] };
    const cap = computeCapacity(occupied);
    const pc = cap.find((c) => c.deviceId === 'pc' && c.connectionTypeId === 'usb-a')!;
    expect(pc).toMatchObject({ total: 1, used: 1, free: 0 });
  });
});

describe('runPlanner', () => {
  it('emits no shortage when a compatible free port exists on another device', () => {
    const s = runPlanner(pcWebcam);
    expect(s.some((x) => x.severity === 'action')).toBe(false);
  });

  it('emits a shortage action when an input port has nowhere to plug in', () => {
    const onlyCam: Graph = {
      ...pcWebcam,
      devices: [pcWebcam.devices[1]],
      ports: [pcWebcam.ports[1]], // just the webcam input
    };
    const s = runPlanner(onlyCam);
    const action = s.find((x) => x.severity === 'action');
    expect(action).toBeDefined();
    expect(action!.message).toMatch(/USB-A/);
    expect(action!.relatedDeviceIds).toContain('cam');
  });

  it('groups multiple needy ports of the same device+type into one >=N suggestion', () => {
    const threeCams: Graph = {
      connectionTypes: types,
      devices: [{ id: 'cam', name: 'Webcam', imagePath: null, x: 0, y: 0, notes: '' }],
      ports: [
        { id: 'p1', deviceId: 'cam', label: 'U1', connectionTypeId: 'usb-a', role: 'input' },
        { id: 'p2', deviceId: 'cam', label: 'U2', connectionTypeId: 'usb-a', role: 'input' },
        { id: 'p3', deviceId: 'cam', label: 'U3', connectionTypeId: 'usb-a', role: 'input' },
      ],
      connections: [],
    };
    const actions = runPlanner(threeCams).filter((x) => x.severity === 'action');
    expect(actions).toHaveLength(1);
    expect(actions[0].message).toMatch(/≥\s*3|>=\s*3|at least 3/);
  });

  it('flags unconnected power ports as info', () => {
    const g: Graph = {
      connectionTypes: types,
      devices: [{ id: 'mon', name: 'Monitor', imagePath: null, x: 0, y: 0, notes: '' }],
      ports: [{ id: 'mon-ac', deviceId: 'mon', label: 'Power', connectionTypeId: 'ac', role: 'input' }],
      connections: [],
    };
    const info = runPlanner(g).find((x) => x.severity === 'info' && /power/i.test(x.message));
    expect(info).toBeDefined();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/domain/planner.test.ts`
Expected: FAIL — cannot find module `./planner`.

- [ ] **Step 3: Write the implementation**

`src/domain/planner.ts`:

```ts
import { isPortOccupied } from './compatibility';
import type { ConnectionType, Graph, PlannerSuggestion, Port } from './types';

export interface PortCapacity {
  deviceId: string;
  connectionTypeId: string;
  total: number;
  used: number;
  free: number;
}

function typeOf(port: Port, types: ConnectionType[]): ConnectionType | undefined {
  return types.find((t) => t.id === port.connectionTypeId);
}

function typesCompatible(a: ConnectionType, b: ConnectionType): boolean {
  return a.id === b.id || a.compatibleWith.includes(b.id) || b.compatibleWith.includes(a.id);
}

function rolesCompatible(a: Port['role'], b: Port['role']): boolean {
  if (a === 'bidirectional' || b === 'bidirectional') return true;
  return (a === 'output' && b === 'input') || (a === 'input' && b === 'output');
}

export function computeCapacity(graph: Graph): PortCapacity[] {
  const buckets = new Map<string, PortCapacity>();
  for (const port of graph.ports) {
    const key = `${port.deviceId}::${port.connectionTypeId}`;
    const used = isPortOccupied(port.id, graph.connections) ? 1 : 0;
    const cur =
      buckets.get(key) ??
      { deviceId: port.deviceId, connectionTypeId: port.connectionTypeId, total: 0, used: 0, free: 0 };
    cur.total += 1;
    cur.used += used;
    cur.free = cur.total - cur.used;
    buckets.set(key, cur);
  }
  return [...buckets.values()];
}

function hasCompatibleFreePort(port: Port, graph: Graph): boolean {
  const portType = typeOf(port, graph.connectionTypes);
  if (!portType) return false;
  return graph.ports.some((other) => {
    if (other.deviceId === port.deviceId) return false;
    if (isPortOccupied(other.id, graph.connections)) return false;
    const otherType = typeOf(other, graph.connectionTypes);
    if (!otherType) return false;
    return typesCompatible(portType, otherType) && rolesCompatible(port.role, other.role);
  });
}

export function runPlanner(graph: Graph): PlannerSuggestion[] {
  const suggestions: PlannerSuggestion[] = [];
  const typeName = (id: string) =>
    graph.connectionTypes.find((t) => t.id === id)?.name ?? id;
  const deviceName = (id: string) => graph.devices.find((d) => d.id === id)?.name ?? id;

  // 1. Shortages — unconnected non-power ports with no compatible free port elsewhere.
  const shortageCounts = new Map<string, { count: number; deviceId: string; typeId: string }>();
  for (const port of graph.ports) {
    if (isPortOccupied(port.id, graph.connections)) continue;
    const portType = typeOf(port, graph.connectionTypes);
    if (!portType || portType.category === 'power') continue;
    if (hasCompatibleFreePort(port, graph)) continue;
    const key = `${port.deviceId}::${port.connectionTypeId}`;
    const cur = shortageCounts.get(key) ?? { count: 0, deviceId: port.deviceId, typeId: port.connectionTypeId };
    cur.count += 1;
    shortageCounts.set(key, cur);
  }
  for (const { count, deviceId, typeId } of shortageCounts.values()) {
    suggestions.push({
      severity: 'action',
      message: `${deviceName(deviceId)} needs ${count} ${typeName(typeId)} port(s) with no free match. Buy a ${typeName(typeId)} hub with ≥${count} spare downstream port(s).`,
      relatedDeviceIds: [deviceId],
    });
  }

  // 2. Dangling power ports — info.
  for (const port of graph.ports) {
    if (isPortOccupied(port.id, graph.connections)) continue;
    const portType = typeOf(port, graph.connectionTypes);
    if (portType?.category !== 'power') continue;
    suggestions.push({
      severity: 'info',
      message: `${deviceName(port.deviceId)}: ${port.label} (power) is not connected.`,
      relatedDeviceIds: [port.deviceId],
    });
  }

  // 3. Capacity report — info, one line per device + type.
  for (const cap of computeCapacity(graph)) {
    suggestions.push({
      severity: 'info',
      message: `${deviceName(cap.deviceId)}: ${cap.free} of ${cap.total} ${typeName(cap.connectionTypeId)} free.`,
      relatedDeviceIds: [cap.deviceId],
    });
  }

  return suggestions;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- src/domain/planner.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/domain/planner.ts src/domain/planner.test.ts
git commit -m "feat: capacity-checking planner"
```

---

### Task 5: SQLite schema, migrations, and plugin registration

**Files:**
- Modify: `src-tauri/src/lib.rs` (or `main.rs` — whichever holds the Tauri builder)
- Modify: `src-tauri/capabilities/default.json`

**Interfaces:**
- Consumes: nothing from TS.
- Produces: a registered `sqlite:desksetup.db` connection with tables `connection_types`, `devices`, `ports`, `connections` created via migration version 1. FS and SQL permissions granted to the frontend.

Schema (migration SQL, embedded in Rust):

```sql
CREATE TABLE connection_types (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  color TEXT NOT NULL,
  compatible_with TEXT NOT NULL   -- JSON array of ids
);
CREATE TABLE devices (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  image_path TEXT,
  x REAL NOT NULL,
  y REAL NOT NULL,
  notes TEXT NOT NULL DEFAULT ''
);
CREATE TABLE ports (
  id TEXT PRIMARY KEY,
  device_id TEXT NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  connection_type_id TEXT NOT NULL,
  role TEXT NOT NULL
);
CREATE TABLE connections (
  id TEXT PRIMARY KEY,
  from_port_id TEXT NOT NULL REFERENCES ports(id) ON DELETE CASCADE,
  to_port_id TEXT NOT NULL REFERENCES ports(id) ON DELETE CASCADE
);
```

- [ ] **Step 1: Register the SQL plugin with a migration**

In `src-tauri/src/lib.rs`, inside the `run()` builder chain, before `.run(...)`. First add the migration vector:

```rust
use tauri_plugin_sql::{Migration, MigrationKind};

pub fn run() {
    let migrations = vec![Migration {
        version: 1,
        description: "create_initial_schema",
        sql: "CREATE TABLE connection_types (id TEXT PRIMARY KEY, name TEXT NOT NULL, category TEXT NOT NULL, color TEXT NOT NULL, compatible_with TEXT NOT NULL);\
               CREATE TABLE devices (id TEXT PRIMARY KEY, name TEXT NOT NULL, image_path TEXT, x REAL NOT NULL, y REAL NOT NULL, notes TEXT NOT NULL DEFAULT '');\
               CREATE TABLE ports (id TEXT PRIMARY KEY, device_id TEXT NOT NULL, label TEXT NOT NULL, connection_type_id TEXT NOT NULL, role TEXT NOT NULL);\
               CREATE TABLE connections (id TEXT PRIMARY KEY, from_port_id TEXT NOT NULL, to_port_id TEXT NOT NULL);",
        kind: MigrationKind::Up,
    }];

    tauri::Builder::default()
        .plugin(
            tauri_plugin_sql::Builder::default()
                .add_migrations("sqlite:desksetup.db", migrations)
                .build(),
        )
        .plugin(tauri_plugin_fs::init())
        // ... keep any existing plugins/handlers already generated by the scaffold ...
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
```

Keep whatever `.plugin(...)`/`.invoke_handler(...)` lines the scaffold already generated; only add the two `.plugin(...)` lines and the migrations.

- [ ] **Step 2: Grant SQL + FS permissions to the frontend**

Edit `src-tauri/capabilities/default.json` — add to the `"permissions"` array:

```json
"sql:default",
"sql:allow-load",
"sql:allow-execute",
"sql:allow-select",
"fs:default",
{
  "identifier": "fs:scope",
  "allow": [{ "path": "$APPDATA/**" }, { "path": "$APPLOCALDATA/**" }]
}
```

- [ ] **Step 3: Verify it compiles and migrates**

Run: `npm run tauri dev`
Expected: app launches with no Rust panic. The DB file is created in the app-data dir. Close the app.

- [ ] **Step 4: Commit**

```bash
git add src-tauri/src/lib.rs src-tauri/capabilities/default.json
git commit -m "feat: sqlite schema, migrations, sql+fs permissions"
```

---

### Task 6: DB access layer (load / save the whole graph)

**Files:**
- Create: `src/data/db.ts`
- Create: `src/data/serialize.ts`
- Test: `src/data/serialize.test.ts`

**Interfaces:**
- Consumes: types from `src/domain/types.ts`, `SEED_CONNECTION_TYPES` from `src/domain/seed.ts`.
- Produces:
  - Pure row mappers in `serialize.ts`:
    - `rowToConnectionType(r)` / `connectionTypeToRow(t)` (maps `compatibleWith` ↔ JSON string `compatible_with`).
    - `rowToDevice(r)` / `deviceToRow(d)` (maps `imagePath` ↔ `image_path`).
    - `rowToPort(r)` / `portToRow(p)` (maps `deviceId`↔`device_id`, `connectionTypeId`↔`connection_type_id`).
    - `rowToConnection(r)` / `connectionToRow(c)` (maps `fromPortId`↔`from_port_id`, `toPortId`↔`to_port_id`).
  - `db.ts`:
    - `loadGraph(): Promise<Graph>` — loads all rows; if `connection_types` is empty, seeds `SEED_CONNECTION_TYPES` first.
    - `upsertConnectionType(t)`, `deleteConnectionType(id)`
    - `upsertDevice(d)`, `deleteDevice(id)` (cascades ports + connections in app code)
    - `upsertPort(p)`, `deletePort(id)`
    - `addConnection(c)`, `deleteConnection(id)`

Row mappers are pure and the only unit-tested part; `db.ts` is thin I/O verified manually in later tasks.

- [ ] **Step 1: Write the failing test**

`src/data/serialize.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import {
  rowToConnectionType,
  connectionTypeToRow,
  rowToPort,
  portToRow,
} from './serialize';

describe('connection type serialization', () => {
  it('round-trips compatibleWith through a JSON column', () => {
    const t = { id: 'usb-c', name: 'USB-C', category: 'data' as const, color: '#000', compatibleWith: ['usb-c'] };
    const row = connectionTypeToRow(t);
    expect(row.compatible_with).toBe('["usb-c"]');
    expect(rowToConnectionType(row)).toEqual(t);
  });
});

describe('port serialization', () => {
  it('maps snake_case columns to camelCase fields', () => {
    const p = { id: 'p1', deviceId: 'd1', label: 'HDMI 1', connectionTypeId: 'hdmi', role: 'output' as const };
    const row = portToRow(p);
    expect(row).toMatchObject({ device_id: 'd1', connection_type_id: 'hdmi', role: 'output' });
    expect(rowToPort(row)).toEqual(p);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/data/serialize.test.ts`
Expected: FAIL — cannot find module `./serialize`.

- [ ] **Step 3: Write the serializers**

`src/data/serialize.ts`:

```ts
import type { Connection, ConnectionType, Device, Port } from '../domain/types';

export interface ConnectionTypeRow {
  id: string; name: string; category: string; color: string; compatible_with: string;
}
export interface DeviceRow {
  id: string; name: string; image_path: string | null; x: number; y: number; notes: string;
}
export interface PortRow {
  id: string; device_id: string; label: string; connection_type_id: string; role: string;
}
export interface ConnectionRow {
  id: string; from_port_id: string; to_port_id: string;
}

export function connectionTypeToRow(t: ConnectionType): ConnectionTypeRow {
  return { id: t.id, name: t.name, category: t.category, color: t.color, compatible_with: JSON.stringify(t.compatibleWith) };
}
export function rowToConnectionType(r: ConnectionTypeRow): ConnectionType {
  return { id: r.id, name: r.name, category: r.category as ConnectionType['category'], color: r.color, compatibleWith: JSON.parse(r.compatible_with) };
}

export function deviceToRow(d: Device): DeviceRow {
  return { id: d.id, name: d.name, image_path: d.imagePath, x: d.x, y: d.y, notes: d.notes };
}
export function rowToDevice(r: DeviceRow): Device {
  return { id: r.id, name: r.name, imagePath: r.image_path, x: r.x, y: r.y, notes: r.notes };
}

export function portToRow(p: Port): PortRow {
  return { id: p.id, device_id: p.deviceId, label: p.label, connection_type_id: p.connectionTypeId, role: p.role };
}
export function rowToPort(r: PortRow): Port {
  return { id: r.id, deviceId: r.device_id, label: r.label, connectionTypeId: r.connection_type_id, role: r.role as Port['role'] };
}

export function connectionToRow(c: Connection): ConnectionRow {
  return { id: c.id, from_port_id: c.fromPortId, to_port_id: c.toPortId };
}
export function rowToConnection(r: ConnectionRow): Connection {
  return { id: r.id, fromPortId: r.from_port_id, toPortId: r.to_port_id };
}
```

- [ ] **Step 4: Write the db layer**

`src/data/db.ts`:

```ts
import Database from '@tauri-apps/plugin-sql';
import type { Connection, ConnectionType, Device, Graph, Port } from '../domain/types';
import { SEED_CONNECTION_TYPES } from '../domain/seed';
import {
  ConnectionRow, ConnectionTypeRow, DeviceRow, PortRow,
  connectionToRow, connectionTypeToRow, deviceToRow, portToRow,
  rowToConnection, rowToConnectionType, rowToDevice, rowToPort,
} from './serialize';

let dbPromise: Promise<Database> | null = null;
function getDb(): Promise<Database> {
  if (!dbPromise) dbPromise = Database.load('sqlite:desksetup.db');
  return dbPromise;
}

export async function loadGraph(): Promise<Graph> {
  const db = await getDb();

  let typeRows = await db.select<ConnectionTypeRow[]>('SELECT * FROM connection_types');
  if (typeRows.length === 0) {
    for (const t of SEED_CONNECTION_TYPES) await upsertConnectionType(t);
    typeRows = await db.select<ConnectionTypeRow[]>('SELECT * FROM connection_types');
  }
  const deviceRows = await db.select<DeviceRow[]>('SELECT * FROM devices');
  const portRows = await db.select<PortRow[]>('SELECT * FROM ports');
  const connRows = await db.select<ConnectionRow[]>('SELECT * FROM connections');

  return {
    connectionTypes: typeRows.map(rowToConnectionType),
    devices: deviceRows.map(rowToDevice),
    ports: portRows.map(rowToPort),
    connections: connRows.map(rowToConnection),
  };
}

export async function upsertConnectionType(t: ConnectionType): Promise<void> {
  const db = await getDb();
  const r = connectionTypeToRow(t);
  await db.execute(
    `INSERT INTO connection_types (id, name, category, color, compatible_with)
     VALUES ($1,$2,$3,$4,$5)
     ON CONFLICT(id) DO UPDATE SET name=$2, category=$3, color=$4, compatible_with=$5`,
    [r.id, r.name, r.category, r.color, r.compatible_with],
  );
}
export async function deleteConnectionType(id: string): Promise<void> {
  const db = await getDb();
  await db.execute('DELETE FROM connection_types WHERE id=$1', [id]);
}

export async function upsertDevice(d: Device): Promise<void> {
  const db = await getDb();
  const r = deviceToRow(d);
  await db.execute(
    `INSERT INTO devices (id, name, image_path, x, y, notes)
     VALUES ($1,$2,$3,$4,$5,$6)
     ON CONFLICT(id) DO UPDATE SET name=$2, image_path=$3, x=$4, y=$5, notes=$6`,
    [r.id, r.name, r.image_path, r.x, r.y, r.notes],
  );
}
export async function deleteDevice(id: string): Promise<void> {
  const db = await getDb();
  await db.execute(
    `DELETE FROM connections WHERE from_port_id IN (SELECT id FROM ports WHERE device_id=$1)
        OR to_port_id IN (SELECT id FROM ports WHERE device_id=$1)`,
    [id],
  );
  await db.execute('DELETE FROM ports WHERE device_id=$1', [id]);
  await db.execute('DELETE FROM devices WHERE id=$1', [id]);
}

export async function upsertPort(p: Port): Promise<void> {
  const db = await getDb();
  const r = portToRow(p);
  await db.execute(
    `INSERT INTO ports (id, device_id, label, connection_type_id, role)
     VALUES ($1,$2,$3,$4,$5)
     ON CONFLICT(id) DO UPDATE SET device_id=$2, label=$3, connection_type_id=$4, role=$5`,
    [r.id, r.device_id, r.label, r.connection_type_id, r.role],
  );
}
export async function deletePort(id: string): Promise<void> {
  const db = await getDb();
  await db.execute('DELETE FROM connections WHERE from_port_id=$1 OR to_port_id=$1', [id]);
  await db.execute('DELETE FROM ports WHERE id=$1', [id]);
}

export async function addConnection(c: Connection): Promise<void> {
  const db = await getDb();
  const r = connectionToRow(c);
  await db.execute('INSERT INTO connections (id, from_port_id, to_port_id) VALUES ($1,$2,$3)', [r.id, r.from_port_id, r.to_port_id]);
}
export async function deleteConnection(id: string): Promise<void> {
  const db = await getDb();
  await db.execute('DELETE FROM connections WHERE id=$1', [id]);
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npm test -- src/data/serialize.test.ts`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/data/db.ts src/data/serialize.ts src/data/serialize.test.ts
git commit -m "feat: sqlite data access layer and row serialization"
```

---

### Task 7: Zustand store wiring graph state to persistence

**Files:**
- Create: `src/store/useGraphStore.ts`
- Create: `src/store/ids.ts`

**Interfaces:**
- Consumes: `db.ts` functions; domain types; `canConnect` from `src/domain/compatibility.ts`.
- Produces a Zustand hook `useGraphStore` with:
  - state: `connectionTypes`, `devices`, `ports`, `connections`, `loaded: boolean`
  - `getGraph(): Graph`
  - `init(): Promise<void>` — loads from db once
  - `addDevice(input)`, `updateDevice(d)`, `removeDevice(id)`
  - `addPort(deviceId, input)`, `updatePort(p)`, `removePort(id)`
  - `connect(fromPortId, toPortId): { ok: boolean; reason?: string }` — validates via `canConnect`, persists, updates state
  - `disconnect(connectionId)`
  - `addConnectionType(t)`, `updateConnectionType(t)`, `removeConnectionType(id)`
  - `newId(prefix): string` from `ids.ts`

- [ ] **Step 1: Write the id helper**

`src/store/ids.ts`:

```ts
let counter = 0;
export function newId(prefix: string): string {
  counter += 1;
  return `${prefix}_${Date.now().toString(36)}_${counter}`;
}
```

- [ ] **Step 2: Write the store**

`src/store/useGraphStore.ts`:

```ts
import { create } from 'zustand';
import type { Connection, ConnectionType, Device, Graph, Port } from '../domain/types';
import { canConnect } from '../domain/compatibility';
import * as db from '../data/db';
import { newId } from './ids';

interface GraphState {
  connectionTypes: ConnectionType[];
  devices: Device[];
  ports: Port[];
  connections: Connection[];
  loaded: boolean;

  getGraph: () => Graph;
  init: () => Promise<void>;

  addDevice: (input: { name: string; imagePath: string | null; x: number; y: number; notes?: string }) => Promise<string>;
  updateDevice: (d: Device) => Promise<void>;
  removeDevice: (id: string) => Promise<void>;

  addPort: (deviceId: string, input: { label: string; connectionTypeId: string; role: Port['role'] }) => Promise<void>;
  updatePort: (p: Port) => Promise<void>;
  removePort: (id: string) => Promise<void>;

  connect: (fromPortId: string, toPortId: string) => Promise<{ ok: boolean; reason?: string }>;
  disconnect: (connectionId: string) => Promise<void>;

  addConnectionType: (input: Omit<ConnectionType, 'id'> & { id?: string }) => Promise<void>;
  updateConnectionType: (t: ConnectionType) => Promise<void>;
  removeConnectionType: (id: string) => Promise<void>;
}

export const useGraphStore = create<GraphState>((set, get) => ({
  connectionTypes: [],
  devices: [],
  ports: [],
  connections: [],
  loaded: false,

  getGraph: () => {
    const { connectionTypes, devices, ports, connections } = get();
    return { connectionTypes, devices, ports, connections };
  },

  init: async () => {
    if (get().loaded) return;
    const g = await db.loadGraph();
    set({ ...g, loaded: true });
  },

  addDevice: async (input) => {
    const device: Device = { id: newId('dev'), notes: '', ...input };
    await db.upsertDevice(device);
    set((s) => ({ devices: [...s.devices, device] }));
    return device.id;
  },
  updateDevice: async (d) => {
    await db.upsertDevice(d);
    set((s) => ({ devices: s.devices.map((x) => (x.id === d.id ? d : x)) }));
  },
  removeDevice: async (id) => {
    await db.deleteDevice(id);
    set((s) => {
      const portIds = new Set(s.ports.filter((p) => p.deviceId === id).map((p) => p.id));
      return {
        devices: s.devices.filter((d) => d.id !== id),
        ports: s.ports.filter((p) => p.deviceId !== id),
        connections: s.connections.filter((c) => !portIds.has(c.fromPortId) && !portIds.has(c.toPortId)),
      };
    });
  },

  addPort: async (deviceId, input) => {
    const port: Port = { id: newId('port'), deviceId, ...input };
    await db.upsertPort(port);
    set((s) => ({ ports: [...s.ports, port] }));
  },
  updatePort: async (p) => {
    await db.upsertPort(p);
    set((s) => ({ ports: s.ports.map((x) => (x.id === p.id ? p : x)) }));
  },
  removePort: async (id) => {
    await db.deletePort(id);
    set((s) => ({
      ports: s.ports.filter((p) => p.id !== id),
      connections: s.connections.filter((c) => c.fromPortId !== id && c.toPortId !== id),
    }));
  },

  connect: async (fromPortId, toPortId) => {
    const graph = get().getGraph();
    const from = graph.ports.find((p) => p.id === fromPortId);
    const to = graph.ports.find((p) => p.id === toPortId);
    if (!from || !to) return { ok: false, reason: 'Port not found.' };
    const result = canConnect(from, to, graph);
    if (!result.ok) return result;
    const conn: Connection = { id: newId('conn'), fromPortId, toPortId };
    await db.addConnection(conn);
    set((s) => ({ connections: [...s.connections, conn] }));
    return { ok: true };
  },
  disconnect: async (connectionId) => {
    await db.deleteConnection(connectionId);
    set((s) => ({ connections: s.connections.filter((c) => c.id !== connectionId) }));
  },

  addConnectionType: async (input) => {
    const type: ConnectionType = { ...input, id: input.id ?? newId('ct') };
    await db.upsertConnectionType(type);
    set((s) => ({ connectionTypes: [...s.connectionTypes, type] }));
  },
  updateConnectionType: async (t) => {
    await db.upsertConnectionType(t);
    set((s) => ({ connectionTypes: s.connectionTypes.map((x) => (x.id === t.id ? t : x)) }));
  },
  removeConnectionType: async (id) => {
    await db.deleteConnectionType(id);
    set((s) => ({ connectionTypes: s.connectionTypes.filter((t) => t.id !== id) }));
  },
}));
```

- [ ] **Step 3: Verify the project still type-checks**

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add src/store/useGraphStore.ts src/store/ids.ts
git commit -m "feat: zustand graph store with persistence"
```

---

### Task 8: Canvas with React Flow and device nodes (read-only render)

**Files:**
- Create: `src/canvas/DeviceNode.tsx`
- Create: `src/canvas/Canvas.tsx`
- Create: `src/canvas/graphToFlow.ts`
- Test: `src/canvas/graphToFlow.test.ts`
- Modify: `src/App.tsx`
- Modify: `src/main.tsx` (import React Flow CSS)

**Interfaces:**
- Consumes: `useGraphStore`, domain types.
- Produces:
  - `graphToFlow(graph): { nodes: Node[]; edges: Edge[] }` — maps devices→nodes (type `'device'`, `data` carrying the device + its ports + connectionTypes), connections→edges (`source`/`target` = device ids, `sourceHandle`/`targetHandle` = port ids).
  - `DeviceNode` custom node rendering photo + name + one `Handle` per port (handle `id` = port id; `type` = `'source'` if role is output/bidirectional else `'target'`; color from the port's connection type).
  - `Canvas` rendering `<ReactFlow>` with the registered node type, wired to store state, persisting node drags via `updateDevice`.

- [ ] **Step 1: Write the failing test for the mapper**

`src/canvas/graphToFlow.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { graphToFlow } from './graphToFlow';
import type { Graph } from '../domain/types';

const g: Graph = {
  connectionTypes: [{ id: 'hdmi', name: 'HDMI', category: 'video', color: '#abc', compatibleWith: ['hdmi'] }],
  devices: [
    { id: 'pc', name: 'PC', imagePath: null, x: 10, y: 20, notes: '' },
    { id: 'mon', name: 'Monitor', imagePath: null, x: 300, y: 20, notes: '' },
  ],
  ports: [
    { id: 'pc-h', deviceId: 'pc', label: 'HDMI', connectionTypeId: 'hdmi', role: 'output' },
    { id: 'mon-h', deviceId: 'mon', label: 'HDMI', connectionTypeId: 'hdmi', role: 'input' },
  ],
  connections: [{ id: 'c1', fromPortId: 'pc-h', toPortId: 'mon-h' }],
};

describe('graphToFlow', () => {
  it('maps devices to positioned nodes of type device', () => {
    const { nodes } = graphToFlow(g);
    expect(nodes).toHaveLength(2);
    const pc = nodes.find((n) => n.id === 'pc')!;
    expect(pc.type).toBe('device');
    expect(pc.position).toEqual({ x: 10, y: 20 });
    expect(pc.data.ports).toHaveLength(1);
  });

  it('maps connections to edges using device ids and port handles', () => {
    const { edges } = graphToFlow(g);
    expect(edges).toHaveLength(1);
    expect(edges[0]).toMatchObject({
      id: 'c1', source: 'pc', target: 'mon', sourceHandle: 'pc-h', targetHandle: 'mon-h',
    });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/canvas/graphToFlow.test.ts`
Expected: FAIL — cannot find module `./graphToFlow`.

- [ ] **Step 3: Write the mapper**

`src/canvas/graphToFlow.ts`:

```ts
import type { Edge, Node } from '@xyflow/react';
import type { ConnectionType, Graph, Port } from '../domain/types';

export interface DeviceNodeData {
  [key: string]: unknown;
  name: string;
  imagePath: string | null;
  ports: Port[];
  connectionTypes: ConnectionType[];
}

export function graphToFlow(graph: Graph): { nodes: Node[]; edges: Edge[] } {
  const nodes: Node[] = graph.devices.map((d) => ({
    id: d.id,
    type: 'device',
    position: { x: d.x, y: d.y },
    data: {
      name: d.name,
      imagePath: d.imagePath,
      ports: graph.ports.filter((p) => p.deviceId === d.id),
      connectionTypes: graph.connectionTypes,
    } satisfies DeviceNodeData,
  }));

  const portDevice = new Map(graph.ports.map((p) => [p.id, p.deviceId]));
  const edges: Edge[] = graph.connections.map((c) => ({
    id: c.id,
    source: portDevice.get(c.fromPortId) ?? '',
    target: portDevice.get(c.toPortId) ?? '',
    sourceHandle: c.fromPortId,
    targetHandle: c.toPortId,
  }));

  return { nodes, edges };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- src/canvas/graphToFlow.test.ts`
Expected: PASS.

- [ ] **Step 5: Write the DeviceNode component**

`src/canvas/DeviceNode.tsx`:

```tsx
import { Handle, Position, type NodeProps } from '@xyflow/react';
import type { DeviceNodeData } from './graphToFlow';

export function DeviceNode({ data }: NodeProps) {
  const d = data as DeviceNodeData;
  const colorOf = (typeId: string) =>
    d.connectionTypes.find((t) => t.id === typeId)?.color ?? '#888';

  return (
    <div style={{ border: '1px solid #ccc', borderRadius: 8, background: '#fff', minWidth: 160, padding: 8 }}>
      {d.imagePath && (
        <img src={d.imagePath} alt={d.name} style={{ width: '100%', height: 90, objectFit: 'cover', borderRadius: 4 }} />
      )}
      <div style={{ fontWeight: 600, marginTop: 6 }}>{d.name}</div>
      <div style={{ marginTop: 8 }}>
        {d.ports.map((p, i) => {
          const isSource = p.role === 'output' || p.role === 'bidirectional';
          return (
            <div key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, padding: '2px 0' }}>
              <span style={{ width: 10, height: 10, borderRadius: '50%', background: colorOf(p.connectionTypeId) }} />
              {p.label}
              <Handle
                id={p.id}
                type={isSource ? 'source' : 'target'}
                position={isSource ? Position.Right : Position.Left}
                style={{ top: 110 + i * 22, background: colorOf(p.connectionTypeId) }}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
```

- [ ] **Step 6: Write the Canvas component**

`src/canvas/Canvas.tsx`:

```tsx
import { useMemo, useCallback } from 'react';
import {
  ReactFlow, Background, Controls, MiniMap,
  type Node, type NodeChange, applyNodeChanges,
} from '@xyflow/react';
import { useGraphStore } from '../store/useGraphStore';
import { graphToFlow } from './graphToFlow';
import { DeviceNode } from './DeviceNode';

const nodeTypes = { device: DeviceNode };

export function Canvas() {
  const graph = useGraphStore((s) => s.getGraph());
  const updateDevice = useGraphStore((s) => s.updateDevice);
  const devices = useGraphStore((s) => s.devices);

  const { nodes, edges } = useMemo(() => graphToFlow(graph), [graph]);

  const onNodesChange = useCallback(
    (changes: NodeChange[]) => {
      const next = applyNodeChanges(changes, nodes) as Node[];
      for (const change of changes) {
        if (change.type === 'position' && change.dragging === false) {
          const moved = next.find((n) => n.id === change.id);
          const device = devices.find((d) => d.id === change.id);
          if (moved && device) {
            void updateDevice({ ...device, x: moved.position.x, y: moved.position.y });
          }
        }
      }
    },
    [nodes, devices, updateDevice],
  );

  return (
    <div style={{ width: '100%', height: '100%' }}>
      <ReactFlow nodes={nodes} edges={edges} nodeTypes={nodeTypes} onNodesChange={onNodesChange} fitView>
        <Background />
        <Controls />
        <MiniMap />
      </ReactFlow>
    </div>
  );
}
```

- [ ] **Step 7: Wire App and import CSS**

Replace `src/App.tsx` with:

```tsx
import { useEffect } from 'react';
import { useGraphStore } from './store/useGraphStore';
import { Canvas } from './canvas/Canvas';

export default function App() {
  const init = useGraphStore((s) => s.init);
  const loaded = useGraphStore((s) => s.loaded);

  useEffect(() => {
    void init();
  }, [init]);

  if (!loaded) return <div style={{ padding: 24 }}>Loading…</div>;

  return (
    <div style={{ position: 'fixed', inset: 0 }}>
      <Canvas />
    </div>
  );
}
```

In `src/main.tsx`, add at the top with the other imports:

```tsx
import '@xyflow/react/dist/style.css';
```

- [ ] **Step 8: Verify it type-checks and runs**

Run: `npx tsc --noEmit && npm test`
Expected: type-check clean, all tests pass.

Run: `npm run tauri dev`
Expected: app opens to an empty canvas with background grid, controls, and minimap (no devices yet). Close it.

- [ ] **Step 9: Commit**

```bash
git add src/canvas src/App.tsx src/main.tsx
git commit -m "feat: react flow canvas with device nodes"
```

---

### Task 9: Drag-to-connect with validation and edge deletion

**Files:**
- Modify: `src/canvas/Canvas.tsx`

**Interfaces:**
- Consumes: `useGraphStore.connect`, `useGraphStore.disconnect`; React Flow `onConnect`, `isValidConnection`, `onEdgesChange`.
- Produces: dragging between handles creates a Connection if valid (else a transient error message); selecting an edge and pressing delete removes the Connection.

- [ ] **Step 1: Add connect/validate/delete handlers to Canvas**

Update `src/canvas/Canvas.tsx` to its full form below (adds state for an error toast, `onConnect`, `isValidConnection`, and `onEdgesChange`):

```tsx
import { useMemo, useCallback, useState } from 'react';
import {
  ReactFlow, Background, Controls, MiniMap,
  type Node, type NodeChange, type EdgeChange, type Connection as FlowConnection,
  applyNodeChanges,
} from '@xyflow/react';
import { useGraphStore } from '../store/useGraphStore';
import { canConnect } from '../domain/compatibility';
import { graphToFlow } from './graphToFlow';
import { DeviceNode } from './DeviceNode';

const nodeTypes = { device: DeviceNode };

export function Canvas() {
  const graph = useGraphStore((s) => s.getGraph());
  const updateDevice = useGraphStore((s) => s.updateDevice);
  const connect = useGraphStore((s) => s.connect);
  const disconnect = useGraphStore((s) => s.disconnect);
  const devices = useGraphStore((s) => s.devices);

  const [error, setError] = useState<string | null>(null);
  const { nodes, edges } = useMemo(() => graphToFlow(graph), [graph]);

  const onNodesChange = useCallback(
    (changes: NodeChange[]) => {
      const next = applyNodeChanges(changes, nodes) as Node[];
      for (const change of changes) {
        if (change.type === 'position' && change.dragging === false) {
          const moved = next.find((n) => n.id === change.id);
          const device = devices.find((d) => d.id === change.id);
          if (moved && device) void updateDevice({ ...device, x: moved.position.x, y: moved.position.y });
        }
      }
    },
    [nodes, devices, updateDevice],
  );

  const isValidConnection = useCallback(
    (c: FlowConnection | { sourceHandle?: string | null; targetHandle?: string | null }) => {
      const from = graph.ports.find((p) => p.id === c.sourceHandle);
      const to = graph.ports.find((p) => p.id === c.targetHandle);
      if (!from || !to) return false;
      return canConnect(from, to, graph).ok;
    },
    [graph],
  );

  const onConnect = useCallback(
    async (c: FlowConnection) => {
      if (!c.sourceHandle || !c.targetHandle) return;
      const result = await connect(c.sourceHandle, c.targetHandle);
      if (!result.ok) {
        setError(result.reason ?? 'Invalid connection.');
        setTimeout(() => setError(null), 3000);
      }
    },
    [connect],
  );

  const onEdgesChange = useCallback(
    (changes: EdgeChange[]) => {
      for (const change of changes) {
        if (change.type === 'remove') void disconnect(change.id);
      }
    },
    [disconnect],
  );

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      {error && (
        <div style={{ position: 'absolute', top: 12, left: '50%', transform: 'translateX(-50%)', zIndex: 10, background: '#dc2626', color: '#fff', padding: '8px 14px', borderRadius: 6 }}>
          {error}
        </div>
      )}
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        isValidConnection={isValidConnection}
        fitView
      >
        <Background />
        <Controls />
        <MiniMap />
      </ReactFlow>
    </div>
  );
}
```

- [ ] **Step 2: Verify type-check and tests**

Run: `npx tsc --noEmit && npm test`
Expected: clean and green.

- [ ] **Step 3: Manual verification**

Run: `npm run tauri dev`. With at least two devices present (you can add them after Task 10), drag from an output handle to a compatible input handle → an edge appears and survives an app restart. Dragging to an incompatible handle is refused (React Flow blocks the drop) or, if dropped, shows the red error toast. Selecting an edge + Backspace deletes it. Close the app.

> Note: this manual check fully exercises only after Task 10 provides device creation; the connect/validate logic itself is covered by the `canConnect` unit tests from Task 3.

- [ ] **Step 4: Commit**

```bash
git add src/canvas/Canvas.tsx
git commit -m "feat: drag-to-connect with validation and edge deletion"
```

---

### Task 10: Device add/edit panel with photo upload

**Files:**
- Create: `src/data/images.ts`
- Create: `src/panels/DevicePanel.tsx`
- Create: `src/panels/Toolbar.tsx`
- Modify: `src/App.tsx`

**Interfaces:**
- Consumes: `useGraphStore`, `@tauri-apps/plugin-fs`, `@tauri-apps/plugin-dialog` (file picker), domain types.
- Produces:
  - `images.ts`: `importImage(sourcePath: string): Promise<string>` — copies a chosen file into `$APPDATA/images/<id>.<ext>` and returns a `convertFileSrc` URL usable as an `<img src>`.
  - `Toolbar`: a top bar with "+ Device" and "Connection Types" and "Run Planner" buttons (the latter two wired in Tasks 11–12).
  - `DevicePanel`: a side panel to create/edit a device — name, notes, photo upload, and a port list (add/edit/remove port: label + connection type select + role select).

- [ ] **Step 1: Add the dialog plugin**

```bash
cd src-tauri && cargo add tauri-plugin-dialog && cd ..
npm install @tauri-apps/plugin-dialog
```

In `src-tauri/src/lib.rs` add `.plugin(tauri_plugin_dialog::init())` alongside the other plugins. In `src-tauri/capabilities/default.json` add `"dialog:default"` to permissions.

- [ ] **Step 2: Write the image importer**

`src/data/images.ts`:

```ts
import { copyFile, mkdir, BaseDirectory, exists } from '@tauri-apps/plugin-fs';
import { appDataDir, join } from '@tauri-apps/api/path';
import { convertFileSrc } from '@tauri-apps/api/core';
import { newId } from '../store/ids';

export async function importImage(sourcePath: string): Promise<string> {
  if (!(await exists('images', { baseDir: BaseDirectory.AppData }))) {
    await mkdir('images', { baseDir: BaseDirectory.AppData, recursive: true });
  }
  const ext = sourcePath.split('.').pop() ?? 'png';
  const rel = `images/${newId('img')}.${ext}`;
  await copyFile(sourcePath, rel, { toPathBaseDir: BaseDirectory.AppData });
  const abs = await join(await appDataDir(), rel);
  return convertFileSrc(abs);
}
```

- [ ] **Step 3: Write the Toolbar**

`src/panels/Toolbar.tsx`:

```tsx
interface ToolbarProps {
  onAddDevice: () => void;
  onOpenTypes: () => void;
  onRunPlanner: () => void;
}

export function Toolbar({ onAddDevice, onOpenTypes, onRunPlanner }: ToolbarProps) {
  return (
    <div style={{ display: 'flex', gap: 8, padding: 8, borderBottom: '1px solid #ddd', background: '#fafafa' }}>
      <button onClick={onAddDevice}>+ Device</button>
      <button onClick={onOpenTypes}>Connection Types</button>
      <button onClick={onRunPlanner}>Run Planner</button>
    </div>
  );
}
```

- [ ] **Step 4: Write the DevicePanel**

`src/panels/DevicePanel.tsx`:

```tsx
import { useState } from 'react';
import { open } from '@tauri-apps/plugin-dialog';
import { useGraphStore } from '../store/useGraphStore';
import { importImage } from '../data/images';
import type { Device, Port, PortRole } from '../domain/types';

const ROLES: PortRole[] = ['input', 'output', 'bidirectional'];

export function DevicePanel({ deviceId, onClose }: { deviceId: string | null; onClose: () => void }) {
  const devices = useGraphStore((s) => s.devices);
  const ports = useGraphStore((s) => s.ports);
  const connectionTypes = useGraphStore((s) => s.connectionTypes);
  const addDevice = useGraphStore((s) => s.addDevice);
  const updateDevice = useGraphStore((s) => s.updateDevice);
  const removeDevice = useGraphStore((s) => s.removeDevice);
  const addPort = useGraphStore((s) => s.addPort);
  const updatePort = useGraphStore((s) => s.updatePort);
  const removePort = useGraphStore((s) => s.removePort);

  const existing = devices.find((d) => d.id === deviceId) ?? null;
  const [name, setName] = useState(existing?.name ?? '');
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [imagePath, setImagePath] = useState<string | null>(existing?.imagePath ?? null);
  const [id, setId] = useState<string | null>(existing?.id ?? null);

  const devicePorts = id ? ports.filter((p) => p.deviceId === id) : [];

  async function pickImage() {
    const selected = await open({ multiple: false, filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif'] }] });
    if (typeof selected === 'string') setImagePath(await importImage(selected));
  }

  async function save() {
    if (id) {
      const device: Device = { id, name, notes, imagePath, x: existing?.x ?? 0, y: existing?.y ?? 0 };
      await updateDevice(device);
    } else {
      const newId = await addDevice({ name, notes, imagePath, x: 80, y: 80 });
      setId(newId);
    }
  }

  async function addNewPort() {
    if (!id) { await save(); return; }
    const firstType = connectionTypes[0];
    if (!firstType) return;
    await addPort(id, { label: 'New port', connectionTypeId: firstType.id, role: 'input' });
  }

  return (
    <div style={{ position: 'absolute', top: 0, right: 0, bottom: 0, width: 320, background: '#fff', borderLeft: '1px solid #ddd', padding: 16, overflowY: 'auto', zIndex: 5 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <h3>{id ? 'Edit device' : 'New device'}</h3>
        <button onClick={onClose}>✕</button>
      </div>

      <label>Name<br /><input value={name} onChange={(e) => setName(e.target.value)} style={{ width: '100%' }} /></label>
      <br /><br />
      <label>Notes<br /><textarea value={notes} onChange={(e) => setNotes(e.target.value)} style={{ width: '100%' }} /></label>
      <br /><br />
      <button onClick={pickImage}>Choose photo…</button>
      {imagePath && <img src={imagePath} alt="" style={{ width: '100%', marginTop: 8, borderRadius: 4 }} />}
      <br /><br />
      <button onClick={save}>{id ? 'Save' : 'Create'}</button>
      {id && <button onClick={async () => { await removeDevice(id); onClose(); }} style={{ marginLeft: 8, color: '#dc2626' }}>Delete device</button>}

      {id && (
        <>
          <h4 style={{ marginTop: 20 }}>Ports</h4>
          {devicePorts.map((p) => (
            <PortRow key={p.id} port={p} />
          ))}
          <button onClick={addNewPort} style={{ marginTop: 8 }}>+ Port</button>
        </>
      )}
    </div>
  );

  function PortRow({ port }: { port: Port }) {
    return (
      <div style={{ display: 'flex', gap: 4, marginBottom: 6 }}>
        <input value={port.label} onChange={(e) => void updatePort({ ...port, label: e.target.value })} style={{ width: 90 }} />
        <select value={port.connectionTypeId} onChange={(e) => void updatePort({ ...port, connectionTypeId: e.target.value })}>
          {connectionTypes.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
        <select value={port.role} onChange={(e) => void updatePort({ ...port, role: e.target.value as PortRole })}>
          {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
        </select>
        <button onClick={() => void removePort(port.id)}>✕</button>
      </div>
    );
  }
}
```

- [ ] **Step 5: Wire Toolbar + DevicePanel into App**

Replace `src/App.tsx` with:

```tsx
import { useEffect, useState } from 'react';
import { useGraphStore } from './store/useGraphStore';
import { Canvas } from './canvas/Canvas';
import { Toolbar } from './panels/Toolbar';
import { DevicePanel } from './panels/DevicePanel';

export default function App() {
  const init = useGraphStore((s) => s.init);
  const loaded = useGraphStore((s) => s.loaded);
  const [panel, setPanel] = useState<'none' | 'device'>('none');
  const [editingDeviceId, setEditingDeviceId] = useState<string | null>(null);

  useEffect(() => { void init(); }, [init]);
  if (!loaded) return <div style={{ padding: 24 }}>Loading…</div>;

  return (
    <div style={{ position: 'fixed', inset: 0, display: 'flex', flexDirection: 'column' }}>
      <Toolbar
        onAddDevice={() => { setEditingDeviceId(null); setPanel('device'); }}
        onOpenTypes={() => { /* Task 11 */ }}
        onRunPlanner={() => { /* Task 12 */ }}
      />
      <div style={{ flex: 1, position: 'relative' }}>
        <Canvas />
        {panel === 'device' && (
          <DevicePanel deviceId={editingDeviceId} onClose={() => setPanel('none')} />
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 6: Verify type-check and tests**

Run: `npx tsc --noEmit && npm test`
Expected: clean and green.

- [ ] **Step 7: Manual verification**

Run: `npm run tauri dev`. Click "+ Device", enter a name, choose a photo, Create, add a couple of ports with types/roles, close. The device node appears on the canvas with its photo and port handles. Add a second device and verify drag-to-connect from Task 9 works between compatible ports. Restart the app — everything persists. Close.

- [ ] **Step 8: Commit**

```bash
git add src/data/images.ts src/panels/DevicePanel.tsx src/panels/Toolbar.tsx src/App.tsx src-tauri/src/lib.rs src-tauri/capabilities/default.json
git commit -m "feat: device add/edit panel with photo upload and ports"
```

---

### Task 11: Connection-type manager

**Files:**
- Create: `src/panels/ConnectionTypePanel.tsx`
- Modify: `src/App.tsx`

**Interfaces:**
- Consumes: `useGraphStore` connection-type actions; domain types.
- Produces: a panel listing all `ConnectionType`s in an editable table (name, category, color, compatibleWith multi-select), plus an "Add type" button and per-row delete. This satisfies the "add a brand-new connection type at runtime" requirement.

- [ ] **Step 1: Write the ConnectionTypePanel**

`src/panels/ConnectionTypePanel.tsx`:

```tsx
import { useGraphStore } from '../store/useGraphStore';
import type { ConnectionCategory, ConnectionType } from '../domain/types';

const CATEGORIES: ConnectionCategory[] = ['video', 'data', 'power', 'network', 'audio', 'other'];

export function ConnectionTypePanel({ onClose }: { onClose: () => void }) {
  const types = useGraphStore((s) => s.connectionTypes);
  const addType = useGraphStore((s) => s.addConnectionType);
  const updateType = useGraphStore((s) => s.updateConnectionType);
  const removeType = useGraphStore((s) => s.removeConnectionType);

  async function addNew() {
    await addType({ name: 'New type', category: 'other', color: '#888888', compatibleWith: [] });
  }

  function toggleCompat(t: ConnectionType, otherId: string, checked: boolean) {
    const set = new Set(t.compatibleWith);
    if (checked) set.add(otherId); else set.delete(otherId);
    void updateType({ ...t, compatibleWith: [...set] });
  }

  return (
    <div style={{ position: 'absolute', top: 0, right: 0, bottom: 0, width: 420, background: '#fff', borderLeft: '1px solid #ddd', padding: 16, overflowY: 'auto', zIndex: 5 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <h3>Connection Types</h3>
        <button onClick={onClose}>✕</button>
      </div>
      <button onClick={addNew}>+ Add type</button>
      <table style={{ width: '100%', marginTop: 12, fontSize: 13 }}>
        <thead>
          <tr><th>Name</th><th>Category</th><th>Color</th><th>Compatible</th><th /></tr>
        </thead>
        <tbody>
          {types.map((t) => (
            <tr key={t.id}>
              <td><input value={t.name} onChange={(e) => void updateType({ ...t, name: e.target.value })} style={{ width: 90 }} /></td>
              <td>
                <select value={t.category} onChange={(e) => void updateType({ ...t, category: e.target.value as ConnectionCategory })}>
                  {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </td>
              <td><input type="color" value={t.color} onChange={(e) => void updateType({ ...t, color: e.target.value })} /></td>
              <td>
                <details>
                  <summary>{t.compatibleWith.length} type(s)</summary>
                  {types.map((o) => (
                    <label key={o.id} style={{ display: 'block' }}>
                      <input
                        type="checkbox"
                        checked={t.compatibleWith.includes(o.id)}
                        onChange={(e) => toggleCompat(t, o.id, e.target.checked)}
                      /> {o.name}
                    </label>
                  ))}
                </details>
              </td>
              <td><button onClick={() => void removeType(t.id)}>✕</button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
```

- [ ] **Step 2: Wire it into App**

In `src/App.tsx`, extend the panel state type and render. Change the panel state line to:

```tsx
const [panel, setPanel] = useState<'none' | 'device' | 'types'>('none');
```

Set the toolbar handler:

```tsx
onOpenTypes={() => setPanel('types')}
```

And add inside the canvas wrapper div, after the `DevicePanel` block:

```tsx
{panel === 'types' && <ConnectionTypePanel onClose={() => setPanel('none')} />}
```

Add the import at the top:

```tsx
import { ConnectionTypePanel } from './panels/ConnectionTypePanel';
```

- [ ] **Step 3: Verify type-check and tests**

Run: `npx tsc --noEmit && npm test`
Expected: clean and green.

- [ ] **Step 4: Manual verification**

Run: `npm run tauri dev`. Open "Connection Types" — the 7 seeded types are listed. Add a new type (e.g. "Thunderbolt"), set its color/category, mark it compatible with USB-C. Create a device with a Thunderbolt port and confirm it appears as a selectable type in the DevicePanel. Restart — the new type persists. Close.

- [ ] **Step 5: Commit**

```bash
git add src/panels/ConnectionTypePanel.tsx src/App.tsx
git commit -m "feat: runtime connection-type manager"
```

---

### Task 12: Planner panel with highlight-on-click

**Files:**
- Create: `src/panels/PlannerPanel.tsx`
- Modify: `src/App.tsx`
- Modify: `src/canvas/Canvas.tsx`
- Modify: `src/canvas/DeviceNode.tsx`

**Interfaces:**
- Consumes: `runPlanner` from `src/domain/planner.ts`; `useGraphStore`.
- Produces:
  - A `highlightedDeviceIds` state lifted to `App` and passed to `Canvas`→`graphToFlow`→`DeviceNode` (adds `highlighted: boolean` to node data; node draws a colored outline when set).
  - `PlannerPanel`: runs `runPlanner(graph)` on open, lists suggestions grouped/sorted by severity (action → warning → info) with a colored severity dot; clicking a suggestion sets `highlightedDeviceIds` to its `relatedDeviceIds`.

- [ ] **Step 1: Thread a highlight flag through the node mapper**

In `src/canvas/graphToFlow.ts`, add a `highlighted` field. Change the `DeviceNodeData` interface to add:

```ts
  highlighted: boolean;
```

Change `graphToFlow` to accept highlights and set the flag:

```ts
export function graphToFlow(graph: Graph, highlighted: Set<string> = new Set()): { nodes: Node[]; edges: Edge[] } {
  const nodes: Node[] = graph.devices.map((d) => ({
    id: d.id,
    type: 'device',
    position: { x: d.x, y: d.y },
    data: {
      name: d.name,
      imagePath: d.imagePath,
      ports: graph.ports.filter((p) => p.deviceId === d.id),
      connectionTypes: graph.connectionTypes,
      highlighted: highlighted.has(d.id),
    } satisfies DeviceNodeData,
  }));
  // ...edges unchanged...
```

(Keep the existing edges code below it.) The Task 8 test still passes because `data.highlighted` is additive; update the Task 8 test's node `data` expectation only if it does a strict `toEqual` on `data` — it uses `toHaveLength`, so no change needed.

- [ ] **Step 2: Render the highlight in DeviceNode**

In `src/canvas/DeviceNode.tsx`, change the outer `div`'s border to react to `d.highlighted`:

```tsx
<div style={{ border: d.highlighted ? '2px solid #f59e0b' : '1px solid #ccc', borderRadius: 8, background: '#fff', minWidth: 160, padding: 8 }}>
```

- [ ] **Step 3: Accept highlights in Canvas**

In `src/canvas/Canvas.tsx`, change the component signature and the `graphToFlow` call:

```tsx
export function Canvas({ highlightedDeviceIds }: { highlightedDeviceIds: string[] }) {
  // ...
  const { nodes, edges } = useMemo(
    () => graphToFlow(graph, new Set(highlightedDeviceIds)),
    [graph, highlightedDeviceIds],
  );
```

- [ ] **Step 4: Write the PlannerPanel**

`src/panels/PlannerPanel.tsx`:

```tsx
import { useMemo } from 'react';
import { useGraphStore } from '../store/useGraphStore';
import { runPlanner } from '../domain/planner';
import type { Severity } from '../domain/types';

const ORDER: Record<Severity, number> = { action: 0, warning: 1, info: 2 };
const COLOR: Record<Severity, string> = { action: '#dc2626', warning: '#d97706', info: '#2563eb' };

export function PlannerPanel({ onClose, onHighlight }: { onClose: () => void; onHighlight: (ids: string[]) => void }) {
  const graph = useGraphStore((s) => s.getGraph());
  const suggestions = useMemo(
    () => runPlanner(graph).sort((a, b) => ORDER[a.severity] - ORDER[b.severity]),
    [graph],
  );

  return (
    <div style={{ position: 'absolute', top: 0, right: 0, bottom: 0, width: 360, background: '#fff', borderLeft: '1px solid #ddd', padding: 16, overflowY: 'auto', zIndex: 5 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <h3>Planner</h3>
        <button onClick={onClose}>✕</button>
      </div>
      {suggestions.length === 0 && <p>No suggestions — your setup looks complete.</p>}
      {suggestions.map((s, i) => (
        <button
          key={i}
          onClick={() => onHighlight(s.relatedDeviceIds)}
          style={{ display: 'flex', gap: 8, alignItems: 'flex-start', textAlign: 'left', width: '100%', padding: 8, marginBottom: 6, border: '1px solid #eee', borderRadius: 6, background: '#fafafa', cursor: 'pointer' }}
        >
          <span style={{ width: 10, height: 10, borderRadius: '50%', background: COLOR[s.severity], marginTop: 4, flexShrink: 0 }} />
          <span style={{ fontSize: 13 }}>{s.message}</span>
        </button>
      ))}
    </div>
  );
}
```

- [ ] **Step 5: Wire PlannerPanel + highlight state into App**

Update `src/App.tsx`:
- Extend panel state: `useState<'none' | 'device' | 'types' | 'planner'>('none')`.
- Add highlight state: `const [highlightedDeviceIds, setHighlightedDeviceIds] = useState<string[]>([]);`
- Pass to Canvas: `<Canvas highlightedDeviceIds={highlightedDeviceIds} />`
- Toolbar handler: `onRunPlanner={() => setPanel('planner')}`
- Render after the types panel:

```tsx
{panel === 'planner' && (
  <PlannerPanel
    onClose={() => { setPanel('none'); setHighlightedDeviceIds([]); }}
    onHighlight={setHighlightedDeviceIds}
  />
)}
```

- Add import: `import { PlannerPanel } from './panels/PlannerPanel';`

- [ ] **Step 6: Verify type-check and tests**

Run: `npx tsc --noEmit && npm test`
Expected: clean and green (all domain tests still pass).

- [ ] **Step 7: Manual verification**

Run: `npm run tauri dev`. Build a small setup (PC + monitor connected via HDMI; add a webcam with a USB-A input but no free USB-A on the PC). Click "Run Planner": you should see an `action` suggestion to buy a USB-A hub, `info` lines for capacity, and power-port hints. Click a suggestion → the related device(s) get an amber outline on the canvas. Close.

- [ ] **Step 8: Commit**

```bash
git add src/panels/PlannerPanel.tsx src/App.tsx src/canvas/Canvas.tsx src/canvas/DeviceNode.tsx src/canvas/graphToFlow.ts
git commit -m "feat: planner panel with highlight-on-click"
```

---

### Task 13: Build the distributable macOS app

**Files:**
- Modify: `README.md` (create if absent)

**Interfaces:**
- Consumes: the whole app.
- Produces: a `.app`/`.dmg` bundle and a short README with build/run instructions.

- [ ] **Step 1: Write the README**

Create `README.md`:

```markdown
# DeskSetup

Local-only macOS app to model your desk/tech setup as a graph of devices and
typed-port cables, and plan ahead (capacity checker).

## Develop

    npm install
    npm run tauri dev

## Test

    npm test

## Build the macOS app

    npm run tauri build

The bundle is written to `src-tauri/target/release/bundle/`.
```

- [ ] **Step 2: Run the full test suite**

Run: `npm test`
Expected: all suites pass (seed, compatibility, planner, serialize, graphToFlow).

- [ ] **Step 3: Build the bundle**

Run: `npm run tauri build`
Expected: completes; a `DeskSetup.app` (and `.dmg`) appears under `src-tauri/target/release/bundle/macos/`. Open the `.app` and confirm it launches and your data is intact.

- [ ] **Step 4: Commit**

```bash
git add README.md
git commit -m "docs: build instructions and macOS bundle verification"
```

---

## Self-Review

**Spec coverage:**
- Native macOS `.app` → Tasks 1, 13.
- Tauri + React + TS + React Flow + Zustand + SQLite, no API → Tasks 1, 5, 6, 7, 8.
- Five-entity data model → Task 2 (types), Task 5 (schema), Task 6 (persistence).
- Extensible ConnectionType registry → Task 2 (seed), Task 11 (runtime manager).
- Typed ports with role; USB hub as a plain device → Tasks 2, 10.
- Connection rules (type + role + occupancy) → Task 3, enforced in store (Task 7) and canvas (Task 9).
- Figma-like canvas, drag-to-connect, photo upload, free/occupied cues → Tasks 8, 9, 10.
- Connection-type manager (new type tomorrow) → Task 11.
- Planner = capacity checker (capacity report, shortage-on-add with ≥N hub advice, dangling power ports) + highlight-on-click → Tasks 4, 12.
- Testing: planner + compatibility unit-tested, UI light/manual → Tasks 3, 4, 6, 8 (unit) and manual steps in 9–12.

**Placeholder scan:** No TBD/TODO left in shipped code; the `/* Task 11 */` and `/* Task 12 */` comments in Task 10's App.tsx are intentional temporary stubs replaced in those tasks.

**Type consistency:** `Graph`, `Port.role`, `canConnect(from,to,graph)`, `runPlanner(graph)`, `graphToFlow(graph, highlighted?)`, store action names (`connect`, `disconnect`, `addPort`, `upsert*`/`delete*` in db) are used consistently across tasks.
