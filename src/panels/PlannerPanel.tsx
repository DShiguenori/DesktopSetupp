import { useMemo } from 'react';
import { useGraphStore } from '../store/useGraphStore';
import { runPlanner } from '../domain/planner';
import type { Severity } from '../domain/types';

const ORDER: Record<Severity, number> = { action: 0, warning: 1, info: 2 };
const COLOR: Record<Severity, string> = { action: '#dc2626', warning: '#d97706', info: '#2563eb' };

export function PlannerPanel({ onClose, onHighlight }: { onClose: () => void; onHighlight: (ids: string[]) => void }) {
  const connectionTypes = useGraphStore((s) => s.connectionTypes);
  const devices = useGraphStore((s) => s.devices);
  const ports = useGraphStore((s) => s.ports);
  const connections = useGraphStore((s) => s.connections);
  const graph = useMemo(
    () => ({ connectionTypes, devices, ports, connections }),
    [connectionTypes, devices, ports, connections],
  );
  const suggestions = useMemo(
    () => runPlanner(graph).sort((a, b) => ORDER[a.severity] - ORDER[b.severity]),
    [graph],
  );

  return (
    <div style={{ position: 'absolute', top: 0, right: 0, bottom: 0, width: 360, background: '#fff', borderLeft: '1px solid #ddd', padding: 16, overflowY: 'auto', zIndex: 5 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <h3>Planner</h3>
        <button onClick={onClose}>✕</button>
      </div>
      {suggestions.length === 0 && <p>No suggestions — your setup looks complete.</p>}
      {suggestions.map((s, i) => (
        <button
          key={`${s.severity}-${s.relatedDeviceIds.join(',')}-${i}`}
          onClick={() => onHighlight(s.relatedDeviceIds)}
          style={{ display: 'flex', gap: 8, alignItems: 'flex-start', textAlign: 'left', width: '100%', padding: 8, marginBottom: 6, border: '1px solid #eee', borderRadius: 6, background: '#fafafa', cursor: 'pointer' }}
        >
          <span style={{ width: 10, height: 10, borderRadius: '50%', background: COLOR[s.severity], marginTop: 4, flexShrink: 0 }} />
          <span style={{ fontSize: 13 }}>{s.message}</span>
        </button>
      ))}
    </div>
  );
}
