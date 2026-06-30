import type { ConnectionType } from './types';

export const SEED_CONNECTION_TYPES: ConnectionType[] = [
  { id: 'hdmi', name: 'HDMI', category: 'video', color: '#7c3aed', compatibleWith: ['hdmi'] },
  { id: 'usb-a', name: 'USB-A', category: 'data', color: '#2563eb', compatibleWith: ['usb-a'] },
  { id: 'usb-c', name: 'USB-C', category: 'data', color: '#0891b2', compatibleWith: ['usb-c'] },
  { id: 'displayport', name: 'DisplayPort', category: 'video', color: '#9333ea', compatibleWith: ['displayport'] },
  { id: 'rj45', name: 'RJ45', category: 'network', color: '#16a34a', compatibleWith: ['rj45'] },
  { id: 'ac-power', name: 'AC power', category: 'power', color: '#dc2626', compatibleWith: ['ac-power'] },
  { id: 'audio-35', name: '3.5mm audio', category: 'audio', color: '#ea580c', compatibleWith: ['audio-35'] },
];
