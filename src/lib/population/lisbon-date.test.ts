import { describe, expect, it } from 'vitest';
import { lisbonDate } from './lisbon-date';

describe('lisbonDate', () => {
  it('reads the calendar in Lisbon, not in UTC', () => {
    expect(lisbonDate(new Date('2026-07-01T22:30:00Z'))).toBe('2026-07-01');
    expect(lisbonDate(new Date('2026-07-01T23:30:00Z'))).toBe('2026-07-02');
    expect(lisbonDate(new Date('2026-12-31T23:30:00Z'))).toBe('2026-12-31');
  });
});
