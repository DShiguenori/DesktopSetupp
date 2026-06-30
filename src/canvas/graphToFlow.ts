import type { Edge, Node } from '@xyflow/react';
import type { ConnectionType, Graph, Port } from '../domain/types';

export interface DeviceNodeData {
  [key: string]: unknown;
  name: string;
  imagePath: string | null;
  ports: Port[];
  connectionTypes: ConnectionType[];
  highlighted: boolean;
}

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
