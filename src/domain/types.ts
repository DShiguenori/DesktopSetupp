export type ConnectionCategory =
  | 'video'
  | 'data'
  | 'power'
  | 'network'
  | 'audio'
  | 'other';

export type PortRole = 'input' | 'output' | 'bidirectional';

export type Severity = 'info' | 'warning' | 'action';

export interface ConnectionType {
  id: string;
  name: string;
  category: ConnectionCategory;
  color: string;
  compatibleWith: string[]; // ConnectionType ids it can mate with
}

export interface Device {
  id: string;
  name: string;
  imagePath: string | null;
  x: number;
  y: number;
  notes: string;
}

export interface Port {
  id: string;
  deviceId: string;
  label: string;
  connectionTypeId: string;
  role: PortRole;
}

export interface Connection {
  id: string;
  fromPortId: string;
  toPortId: string;
}

export interface PlannerSuggestion {
  severity: Severity;
  message: string;
  relatedDeviceIds: string[];
}

export interface Graph {
  connectionTypes: ConnectionType[];
  devices: Device[];
  ports: Port[];
  connections: Connection[];
}
