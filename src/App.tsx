import { useEffect } from 'react';
import { useGraphStore } from './store/useGraphStore';
import { Canvas } from './canvas/Canvas';

export default function App() {
  const init = useGraphStore((s) => s.init);
  const loaded = useGraphStore((s) => s.loaded);

  useEffect(() => {
    void init();
  }, [init]);

  if (!loaded) return <div style={{ padding: 24 }}>Loading…</div>;

  return (
    <div style={{ position: 'fixed', inset: 0 }}>
      <Canvas />
    </div>
  );
}
