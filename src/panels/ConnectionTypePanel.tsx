import { useGraphStore } from '../store/useGraphStore';
import type { ConnectionCategory, ConnectionType } from '../domain/types';

const CATEGORIES: ConnectionCategory[] = ['video', 'data', 'power', 'network', 'audio', 'other'];

export function ConnectionTypePanel({ onClose }: { onClose: () => void }) {
  const types = useGraphStore((s) => s.connectionTypes);
  const addType = useGraphStore((s) => s.addConnectionType);
  const updateType = useGraphStore((s) => s.updateConnectionType);
  const removeType = useGraphStore((s) => s.removeConnectionType);

  async function addNew() {
    await addType({ name: 'New type', category: 'other', color: '#888888', compatibleWith: [] });
  }

  function toggleCompat(t: ConnectionType, otherId: string, checked: boolean) {
    const set = new Set(t.compatibleWith);
    if (checked) set.add(otherId); else set.delete(otherId);
    void updateType({ ...t, compatibleWith: [...set] });
  }

  async function handleRemove(id: string) {
    const result = await removeType(id);
    if (!result.ok) {
      alert(result.reason ?? 'Cannot delete this connection type.');
    }
  }

  return (
    <div style={{ position: 'absolute', top: 0, right: 0, bottom: 0, width: 420, background: '#fff', borderLeft: '1px solid #ddd', padding: 16, overflowY: 'auto', zIndex: 5 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <h3>Connection Types</h3>
        <button onClick={onClose}>✕</button>
      </div>
      <button onClick={addNew}>+ Add type</button>
      <table style={{ width: '100%', marginTop: 12, fontSize: 13 }}>
        <thead>
          <tr><th>Name</th><th>Category</th><th>Color</th><th>Compatible</th><th /></tr>
        </thead>
        <tbody>
          {types.map((t) => (
            <tr key={t.id}>
              <td><input value={t.name} onChange={(e) => void updateType({ ...t, name: e.target.value })} style={{ width: 90 }} /></td>
              <td>
                <select value={t.category} onChange={(e) => void updateType({ ...t, category: e.target.value as ConnectionCategory })}>
                  {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </td>
              <td><input type="color" value={t.color} onChange={(e) => void updateType({ ...t, color: e.target.value })} /></td>
              <td>
                <details>
                  <summary>{t.compatibleWith.length} type(s)</summary>
                  {types.map((o) => (
                    <label key={o.id} style={{ display: 'block' }}>
                      <input
                        type="checkbox"
                        checked={t.compatibleWith.includes(o.id)}
                        onChange={(e) => toggleCompat(t, o.id, e.target.checked)}
                      /> {o.name}
                    </label>
                  ))}
                </details>
              </td>
              <td><button onClick={() => void handleRemove(t.id)}>✕</button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
