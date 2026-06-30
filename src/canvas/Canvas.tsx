import { useMemo, useCallback, useState, useRef, useEffect } from 'react';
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

export function Canvas({ highlightedDeviceIds }: { highlightedDeviceIds: string[] }) {
  const connectionTypes = useGraphStore((s) => s.connectionTypes);
  const devices = useGraphStore((s) => s.devices);
  const ports = useGraphStore((s) => s.ports);
  const connections = useGraphStore((s) => s.connections);
  const graph = useMemo(
    () => ({ connectionTypes, devices, ports, connections }),
    [connectionTypes, devices, ports, connections],
  );
  const updateDevice = useGraphStore((s) => s.updateDevice);
  const connect = useGraphStore((s) => s.connect);
  const disconnect = useGraphStore((s) => s.disconnect);

  const [error, setError] = useState<string | null>(null);
  const errorTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (errorTimeoutRef.current) clearTimeout(errorTimeoutRef.current);
    };
  }, []);
  const { nodes, edges } = useMemo(
    () => graphToFlow(graph, new Set(highlightedDeviceIds)),
    [graph, highlightedDeviceIds],
  );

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
        if (errorTimeoutRef.current) clearTimeout(errorTimeoutRef.current);
        setError(result.reason ?? 'Invalid connection.');
        errorTimeoutRef.current = setTimeout(() => setError(null), 3000);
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
        <div role="alert" style={{ position: 'absolute', top: 12, left: '50%', transform: 'translateX(-50%)', zIndex: 10, background: '#dc2626', color: '#fff', padding: '8px 14px', borderRadius: 6 }}>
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
