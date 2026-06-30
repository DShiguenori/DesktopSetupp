import { Handle, Position, type NodeProps } from '@xyflow/react';
import type { DeviceNodeData } from './graphToFlow';

export function DeviceNode({ data }: NodeProps) {
  const d = data as DeviceNodeData;
  const colorOf = (typeId: string) =>
    d.connectionTypes.find((t) => t.id === typeId)?.color ?? '#888';

  return (
    <div style={{ border: d.highlighted ? '2px solid #f59e0b' : '1px solid #ccc', borderRadius: 8, background: '#fff', minWidth: 160, padding: 8 }}>
      {d.imagePath && (
        <img src={d.imagePath} alt={d.name} style={{ width: '100%', height: 90, objectFit: 'cover', borderRadius: 4 }} />
      )}
      <div style={{ fontWeight: 600, marginTop: 6 }}>{d.name}</div>
      <div style={{ marginTop: 8 }}>
        {d.ports.map((p) => {
          // NOTE: bidirectional ports currently render only a single source handle
          // (see isSource below). As a result, an edge between two bidirectional
          // ports may not render correctly in React Flow, since both ends would
          // need a source+target handle pair. Known follow-up, not fixed here.
          const isSource = p.role === 'output' || p.role === 'bidirectional';
          return (
            <div
              key={p.id}
              style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, padding: '2px 0' }}
            >
              <span style={{ width: 10, height: 10, borderRadius: '50%', background: colorOf(p.connectionTypeId) }} />
              {p.label}
              <Handle
                id={p.id}
                type={isSource ? 'source' : 'target'}
                position={isSource ? Position.Right : Position.Left}
                style={{
                  position: 'absolute',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  ...(isSource ? { right: -8 } : { left: -8 }),
                  background: colorOf(p.connectionTypeId),
                }}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
