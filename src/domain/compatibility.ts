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

export function typesCompatible(a: ConnectionType, b: ConnectionType): boolean {
  return a.id === b.id || a.compatibleWith.includes(b.id) || b.compatibleWith.includes(a.id);
}

export function rolesCompatible(a: PortRole, b: PortRole): boolean {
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
