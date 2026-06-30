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
