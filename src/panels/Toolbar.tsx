interface ToolbarProps {
  onAddDevice: () => void;
  onOpenTypes: () => void;
  onRunPlanner: () => void;
}

export function Toolbar({ onAddDevice, onOpenTypes, onRunPlanner }: ToolbarProps) {
  return (
    <div style={{ display: 'flex', gap: 8, padding: 8, borderBottom: '1px solid #ddd', background: '#fafafa' }}>
      <button onClick={onAddDevice}>+ Device</button>
      <button onClick={onOpenTypes}>Connection Types</button>
      <button onClick={onRunPlanner}>Run Planner</button>
    </div>
  );
}
