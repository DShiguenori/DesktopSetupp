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
