import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PARLIAMENTARY_2025_SEATS, PRESIDENTIAL_2026_VOTES } from './config/elections';
import { PARLIAMENTARY_PARTY_ORDER } from './election-display';
import { isInside, recordCount, recordTitle, runoffLines, seatLines, trendLines, type PastForecast, type RecordLine } from './forecast-record';

const line = (forecast: number, low: number, high: number, result: number): RecordLine => ({ name: 'x', color: '#000', forecast, low, high, result });
const forecast = (rows: RecordLine[], independent = rows.length): PastForecast => ({ id: 'parliamentary-2025', date: '2030-02-03', cutoff: '2030-02-01', unit: 'votes', rows, independent });

describe('what we forecast and what happened', () => {
  it('reads seats from the draws, largest first, in whole seats', () => {
    const draws = Array.from({ length: 21 }, (_, i) => ({ A: 40 + (i % 3), B: 60 + i }));
    const rows = seatLines(draws, ['A', 'B'], { A: 41, B: 58 }, p => `#${p}`);
    expect(rows.map(r => r.name)).toEqual(['B', 'A']);
    expect(rows[0]).toEqual({ name: 'B', color: '#B', forecast: 70, low: 61, high: 79, result: 58 });
    expect(rows.map(isInside)).toEqual([false, true]);
  });

  it('reads the first round on its last day, in points, for candidates with a result', () => {
    const rows = trendLines({
      Ana: { color: '#a', mean: [0.1, 0.3], ci_05: [0.05, 0.25], ci_95: [0.2, 0.35] },
      Rui: { color: '#b', mean: [0.5, 0.4], ci_05: [0.4, 0.3], ci_95: [0.6, 0.5] },
      Outros: { color: '#c', mean: [0.4, 0.3], ci_05: [0.3, 0.2], ci_95: [0.5, 0.4] },
    }, { Ana: 25, Rui: 51 });
    expect(rows.map(r => [r.name, r.forecast, isInside(r)])).toEqual([['Rui', 40, false], ['Ana', 30, true]]);
  });

  it('counts the two shares of a runoff as one result', () => {
    const runoff = runoffLines([
      { name: 'Ana', color: '#a', summary: { mean: 0.4, p5: 0.35, p95: 0.45 } },
      { name: 'Rui', color: '#b', summary: { mean: 0.6, p5: 0.55, p95: 0.65 } },
    ], { Ana: 30, Rui: 70 });
    expect(runoff[0].name).toBe('Rui');
    const forecasts = [forecast([line(10, 8, 12, 12), line(7, 6, 8, 6), line(5, 4, 6, 7)]), forecast(runoff, 1)];
    expect(recordCount(forecasts)).toEqual({ inside: 2, total: 4, expected: 4 });
    expect(recordTitle(forecasts, 'pt')).toBe('2 dos 4 resultados ficaram dentro das nossas margens');
  });

  it('says so when every result was within its margin', () => {
    const forecasts = [forecast([line(10, 8, 12, 9), line(5, 4, 6, 6)])];
    expect(recordTitle(forecasts, 'pt')).toBe('Todos os 2 resultados ficaram dentro das nossas margens');
    expect(recordTitle(forecasts, 'en')).toBe('All 2 results fell within our margins');
  });

  it('has an official result for every archived candidate and party', () => {
    const trends = JSON.parse(readFileSync('public/data/elections/presidential-2026/presidential_trends.json', 'utf8'));
    expect(Object.keys(PRESIDENTIAL_2026_VOTES.first).sort()).toEqual(Object.keys(trends.candidates).filter(name => name !== 'Others').sort());
    const { first, second } = PRESIDENTIAL_2026_VOTES;
    expect(Object.values(first).reduce((a, b) => a + b, 0)).toBeLessThan(100);
    expect(Object.values(second).reduce((a, b) => a + b, 0)).toBeCloseTo(100, 6);
    expect(PARLIAMENTARY_PARTY_ORDER.every(p => p in PARLIAMENTARY_2025_SEATS)).toBe(true);
  });
});
