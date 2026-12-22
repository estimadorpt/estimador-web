import { describe, expect, it } from 'vitest';
import { firstPlace, latestByFirm, parliamentsOf, quotientTable, sampleDraws } from './method-nowcast';

const poll = (pollster: string, fieldwork_end: string, AD: number) => ({ pollster, fieldwork_start: null, fieldwork_end, sample_size: 800, shares: { AD, PS: 0.5 - AD, Others: 0.5 }, source_url: null });

describe('latestByFirm', () => {
  it('keeps the newest poll of each firm, rescaled to the modelled parties, and drops old firms', () => {
    const rows = latestByFirm([poll('A', '2026-10-01', 0.2), poll('B', '2026-11-01', 0.25), poll('A', '2026-12-01', 0.3), poll('C', '2026-01-01', 0.1)], ['AD', 'PS']);
    expect(rows.map(r => r.pollster)).toEqual(['A', 'B']);
    expect(rows[0].shares.AD).toBeCloseTo(0.6);
  });
});

describe('quotientTable', () => {
  it('gives the seats to the largest quotients, in order, and keeps the first ones left out', () => {
    // 40, 20, 13.3 / 30, 15 / 20, 10 / 10: five seats go to 40, 30, 20, 20, 15.
    const { rows, columns } = quotientTable({ A: 0.4, B: 0.3, C: 0.2, D: 0.1, E: 0.0 }, 5);
    expect(columns).toBe(3);
    expect(rows.map(r => r.party)).toEqual(['A', 'B', 'C', 'D']);
    expect(rows.map(r => r.seat.filter(Boolean).length)).toEqual([2, 2, 1, 0]);
    expect(rows.flatMap(r => r.seat).filter(Boolean).sort()).toEqual([1, 2, 3, 4, 5]);
  });
});

describe('sampleDraws', () => {
  const draws = Array.from({ length: 1000 }, (_, i) => ({ A: i, B: 230 - i })) as never[];
  it('is deterministic, spreads over all the draws and repeats none', () => {
    const a = parliamentsOf(sampleDraws(draws, 100), ['A', 'B']);
    expect(a).toEqual(parliamentsOf(sampleDraws(draws, 100), ['A', 'B']));
    expect(new Set(a.map(s => s[0])).size).toBe(100);
    expect(Math.max(...a.map(s => s[0]))).toBeGreaterThan(980);
  });
});

describe('firstPlace', () => {
  it('counts a shared first place for no one', () => {
    expect(firstPlace([60, 80, 20])).toBe(1);
    expect(firstPlace([80, 80, 20])).toBe(-1);
  });
});
