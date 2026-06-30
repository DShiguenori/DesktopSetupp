import { describe, it, expect } from 'vitest';
import {
  rowToConnectionType,
  connectionTypeToRow,
  rowToPort,
  portToRow,
} from './serialize';

describe('connection type serialization', () => {
  it('round-trips compatibleWith through a JSON column', () => {
    const t = { id: 'usb-c', name: 'USB-C', category: 'data' as const, color: '#000', compatibleWith: ['usb-c'] };
    const row = connectionTypeToRow(t);
    expect(row.compatible_with).toBe('["usb-c"]');
    expect(rowToConnectionType(row)).toEqual(t);
  });
});

describe('port serialization', () => {
  it('maps snake_case columns to camelCase fields', () => {
    const p = { id: 'p1', deviceId: 'd1', label: 'HDMI 1', connectionTypeId: 'hdmi', role: 'output' as const };
    const row = portToRow(p);
    expect(row).toMatchObject({ device_id: 'd1', connection_type_id: 'hdmi', role: 'output' });
    expect(rowToPort(row)).toEqual(p);
  });
});
