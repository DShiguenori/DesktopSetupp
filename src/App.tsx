import { useEffect, useState } from 'react';
import { useGraphStore } from './store/useGraphStore';
import { Canvas } from './canvas/Canvas';
import { Toolbar } from './panels/Toolbar';
import { DevicePanel } from './panels/DevicePanel';
import { ConnectionTypePanel } from './panels/ConnectionTypePanel';
import { PlannerPanel } from './panels/PlannerPanel';

export default function App() {
  const init = useGraphStore((s) => s.init);
  const loaded = useGraphStore((s) => s.loaded);
  const [panel, setPanel] = useState<'none' | 'device' | 'types' | 'planner'>('none');
  const [editingDeviceId, setEditingDeviceId] = useState<string | null>(null);
  const [highlightedDeviceIds, setHighlightedDeviceIds] = useState<string[]>([]);

  useEffect(() => { void init(); }, [init]);
  if (!loaded) return <div style={{ padding: 24 }}>Loading…</div>;

  return (
    <div style={{ position: 'fixed', inset: 0, display: 'flex', flexDirection: 'column' }}>
      <Toolbar
        onAddDevice={() => { setEditingDeviceId(null); setPanel('device'); }}
        onOpenTypes={() => setPanel('types')}
        onRunPlanner={() => setPanel('planner')}
      />
      <div style={{ flex: 1, position: 'relative' }}>
        <Canvas highlightedDeviceIds={highlightedDeviceIds} />
        {panel === 'device' && (
          <DevicePanel deviceId={editingDeviceId} onClose={() => setPanel('none')} />
        )}
        {panel === 'types' && <ConnectionTypePanel onClose={() => setPanel('none')} />}
        {panel === 'planner' && (
          <PlannerPanel
            onClose={() => { setPanel('none'); setHighlightedDeviceIds([]); }}
            onHighlight={setHighlightedDeviceIds}
          />
        )}
      </div>
    </div>
  );
}
