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
