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
