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
  removeConnectionType: (id: string) => Promise<{ ok: boolean; reason?: string }>;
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
    const inUse = get().ports.some((p) => p.connectionTypeId === id);
    if (inUse) {
      return { ok: false, reason: 'Cannot delete: this connection type is still used by one or more ports.' };
    }
    await db.deleteConnectionType(id);
    set((s) => ({ connectionTypes: s.connectionTypes.filter((t) => t.id !== id) }));
    return { ok: true };
  },
}));
