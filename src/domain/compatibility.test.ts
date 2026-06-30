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
