import { useMemo, useCallback } from 'react';
import {
  ReactFlow, Background, Controls, MiniMap,
  type Node, type NodeChange, applyNodeChanges,
} from '@xyflow/react';
import { useGraphStore } from '../store/useGraphStore';
import { graphToFlow } from './graphToFlow';
import { DeviceNode } from './DeviceNode';

const nodeTypes = { device: DeviceNode };

export function Canvas() {
  const graph = useGraphStore((s) => s.getGraph());
  const updateDevice = useGraphStore((s) => s.updateDevice);
  const devices = useGraphStore((s) => s.devices);

  const { nodes, edges } = useMemo(() => graphToFlow(graph), [graph]);

  const onNodesChange = useCallback(
    (changes: NodeChange[]) => {
      const next = applyNodeChanges(changes, nodes) as Node[];
      for (const change of changes) {
        if (change.type === 'position' && change.dragging === false) {
          const moved = next.find((n) => n.id === change.id);
          const device = devices.find((d) => d.id === change.id);
          if (moved && device) {
            void updateDevice({ ...device, x: moved.position.x, y: moved.position.y });
          }
        }
      }
    },
    [nodes, devices, updateDevice],
  );

  return (
    <div style={{ width: '100%', height: '100%' }}>
      <ReactFlow nodes={nodes} edges={edges} nodeTypes={nodeTypes} onNodesChange={onNodesChange} fitView>
        <Background />
        <Controls />
        <MiniMap />
      </ReactFlow>
    </div>
  );
}
