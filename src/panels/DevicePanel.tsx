import { useState } from 'react';
import { open } from '@tauri-apps/plugin-dialog';
import { useGraphStore } from '../store/useGraphStore';
import { importImage } from '../data/images';
import type { ConnectionType, Device, Port, PortRole } from '../domain/types';

const ROLES: PortRole[] = ['input', 'output', 'bidirectional'];

function PortRow({
  port,
  connectionTypes,
  onUpdate,
  onRemove,
}: {
  port: Port;
  connectionTypes: ConnectionType[];
  onUpdate: (p: Port) => void;
  onRemove: (id: string) => void;
}) {
  return (
    <div style={{ display: 'flex', gap: 4, marginBottom: 6 }}>
      <input value={port.label} onChange={(e) => onUpdate({ ...port, label: e.target.value })} style={{ width: 90 }} />
      <select value={port.connectionTypeId} onChange={(e) => onUpdate({ ...port, connectionTypeId: e.target.value })}>
        {connectionTypes.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
      </select>
      <select value={port.role} onChange={(e) => onUpdate({ ...port, role: e.target.value as PortRole })}>
        {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
      </select>
      <button onClick={() => onRemove(port.id)}>✕</button>
    </div>
  );
}

export function DevicePanel({ deviceId, onClose }: { deviceId: string | null; onClose: () => void }) {
  const devices = useGraphStore((s) => s.devices);
  const ports = useGraphStore((s) => s.ports);
  const connectionTypes = useGraphStore((s) => s.connectionTypes);
  const addDevice = useGraphStore((s) => s.addDevice);
  const updateDevice = useGraphStore((s) => s.updateDevice);
  const removeDevice = useGraphStore((s) => s.removeDevice);
  const addPort = useGraphStore((s) => s.addPort);
  const updatePort = useGraphStore((s) => s.updatePort);
  const removePort = useGraphStore((s) => s.removePort);

  const existing = devices.find((d) => d.id === deviceId) ?? null;
  const [name, setName] = useState(existing?.name ?? '');
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [imagePath, setImagePath] = useState<string | null>(existing?.imagePath ?? null);
  const [id, setId] = useState<string | null>(existing?.id ?? null);

  const devicePorts = id ? ports.filter((p) => p.deviceId === id) : [];

  async function pickImage() {
    const selected = await open({ multiple: false, filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif'] }] });
    if (typeof selected === 'string') setImagePath(await importImage(selected));
  }

  async function save() {
    if (id) {
      const device: Device = { id, name, notes, imagePath, x: existing?.x ?? 0, y: existing?.y ?? 0 };
      await updateDevice(device);
    } else {
      const newId = await addDevice({ name, notes, imagePath, x: 80, y: 80 });
      setId(newId);
    }
  }

  async function addNewPort() {
    if (!id) { await save(); return; }
    const firstType = connectionTypes[0];
    if (!firstType) return;
    await addPort(id, { label: 'New port', connectionTypeId: firstType.id, role: 'input' });
  }

  return (
    <div style={{ position: 'absolute', top: 0, right: 0, bottom: 0, width: 320, background: '#fff', borderLeft: '1px solid #ddd', padding: 16, overflowY: 'auto', zIndex: 5 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <h3>{id ? 'Edit device' : 'New device'}</h3>
        <button onClick={onClose}>✕</button>
      </div>

      <label>Name<br /><input value={name} onChange={(e) => setName(e.target.value)} style={{ width: '100%' }} /></label>
      <br /><br />
      <label>Notes<br /><textarea value={notes} onChange={(e) => setNotes(e.target.value)} style={{ width: '100%' }} /></label>
      <br /><br />
      <button onClick={pickImage}>Choose photo…</button>
      {imagePath && <img src={imagePath} alt="" style={{ width: '100%', marginTop: 8, borderRadius: 4 }} />}
      <br /><br />
      <button onClick={save}>{id ? 'Save' : 'Create'}</button>
      {id && <button onClick={async () => { await removeDevice(id); onClose(); }} style={{ marginLeft: 8, color: '#dc2626' }}>Delete device</button>}

      {id && (
        <>
          <h4 style={{ marginTop: 20 }}>Ports</h4>
          {devicePorts.map((p) => (
            <PortRow
              key={p.id}
              port={p}
              connectionTypes={connectionTypes}
              onUpdate={(updated) => void updatePort(updated)}
              onRemove={(portId) => void removePort(portId)}
            />
          ))}
          <button onClick={addNewPort} style={{ marginTop: 8 }}>+ Port</button>
        </>
      )}
    </div>
  );
}
