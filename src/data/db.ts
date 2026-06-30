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
