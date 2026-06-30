import { useEffect, useState } from 'react';
import { useGraphStore } from './store/useGraphStore';
import { Canvas } from './canvas/Canvas';
import { Toolbar } from './panels/Toolbar';
import { DevicePanel } from './panels/DevicePanel';

export default function App() {
  const init = useGraphStore((s) => s.init);
  const loaded = useGraphStore((s) => s.loaded);
  const [panel, setPanel] = useState<'none' | 'device'>('none');
  const [editingDeviceId, setEditingDeviceId] = useState<string | null>(null);

  useEffect(() => { void init(); }, [init]);
  if (!loaded) return <div style={{ padding: 24 }}>Loading…</div>;

  return (
    <div style={{ position: 'fixed', inset: 0, display: 'flex', flexDirection: 'column' }}>
      <Toolbar
        onAddDevice={() => { setEditingDeviceId(null); setPanel('device'); }}
        onOpenTypes={() => { /* Task 11 */ }}
        onRunPlanner={() => { /* Task 12 */ }}
      />
      <div style={{ flex: 1, position: 'relative' }}>
        <Canvas />
        {panel === 'device' && (
          <DevicePanel deviceId={editingDeviceId} onClose={() => setPanel('none')} />
        )}
      </div>
    </div>
  );
}
