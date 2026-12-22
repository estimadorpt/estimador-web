import { describe, expect, it } from 'vitest';
import { hundredths, monthWeights, packSeason, pointsHistogram, strengthRows, unpackSeason } from './method-liga';

describe('the Liga method page’s figures', () => {
  it('shares out 100 squares exactly', () => {
    expect(hundredths([0.5263, 0.2536, 0.2201])).toEqual([53, 25, 22]);
    expect(hundredths([1 / 3, 1 / 3, 1 / 3]).reduce((a, b) => a + b)).toBe(100);
  });

  it('reads strengths as multiples of the average club', () => {
    const rows = strengthRows({ A: { attack: 0.7, defense: -0.6 }, B: { attack: -0.1, defense: 0.2 } });
    expect(rows[0].team).toBe('A');
    expect(rows[0].scored * rows[1].scored).toBeCloseTo(1);
    expect(rows[0].conceded).toBeLessThan(1);
  });

  it('halves a game’s weight in about 23 months and stops at the forecast', () => {
    const weights = monthWeights('2026-27', '2026-12-21T23:00:00Z');
    expect(new Set(weights.map(w => w.season)).size).toBe(4);
    expect(weights.at(-1)).toMatchObject({ season: '2026-27', month: 11 });
    const january2025 = weights.find(w => w.season === '2024-25' && w.month === 0)!;
    expect(january2025.weight).toBeGreaterThan(0.48);
    expect(january2025.weight).toBeLessThan(0.52);
  });

  it('packs a season and reads it back in table order', () => {
    const packed = packSeason({ pos: [2, 1, 3], pts: [70, 102, 9] });
    expect(unpackSeason(packed)).toEqual([{ team: 1, points: 102 }, { team: 0, points: 70 }, { team: 2, points: 9 }]);
  });

  it('counts every season once in the histogram', () => {
    const h = pointsHistogram([80, 82, 82, 85]);
    expect(h.length).toBe(6);
    expect(h.reduce((s, b) => s + b.seasons, 0)).toBe(4);
  });
});
