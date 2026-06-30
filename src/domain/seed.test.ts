import { describe, it, expect } from 'vitest';
import { SEED_CONNECTION_TYPES } from './seed';

describe('SEED_CONNECTION_TYPES', () => {
  it('includes the seven default connection types', () => {
    const names = SEED_CONNECTION_TYPES.map((t) => t.name).sort();
    expect(names).toEqual(
      ['3.5mm audio', 'AC power', 'DisplayPort', 'HDMI', 'RJ45', 'USB-A', 'USB-C'].sort(),
    );
  });

  it('every seed type is self-compatible by id', () => {
    for (const t of SEED_CONNECTION_TYPES) {
      expect(t.compatibleWith).toContain(t.id);
    }
  });

  it('has unique ids', () => {
    const ids = SEED_CONNECTION_TYPES.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
