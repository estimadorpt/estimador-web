import { describe, expect, it } from 'vitest';
import type { TrendSeries } from '@/lib/election-aggregates';
import { loadSimulatorData } from '@/lib/utils/data-loader';
import { clearMoves, recentLine, majorityGap, majorityGapLine, movesTitle } from './nowcast-moves';

/** An invented trend of `n` weeks: each party moves in a straight line from one share to the other, with a band of ± `half`. */
function trend(n: number, parties: Record<string, [number, number]>, half = 0.02): TrendSeries {
  const dates = Array.from({ length: n }, (_, i) => new Date(Date.UTC(2031, 0, 3) + i * 7 * 86_400_000).toISOString().slice(0, 10));
  const line = ([a, b]: [number, number]) => dates.map((_, i) => a + ((b - a) * i) / (n - 1));
  return { dates, parties: Object.fromEntries(Object.entries(parties).map(([p, ends]) => [p, { mean: line(ends), low: line(ends).map(v => v - half), high: line(ends).map(v => v + half) }])) };
}

describe('clearMoves', () => {
  it('names a change larger than its margin, the largest first', () => {
    const t = trend(27, { PS: [0.3, 0.3], CH: [0.2, 0.24], AD: [0.35, 0.29] });
    expect(clearMoves(t, 26)!.map(m => [m.party, Math.round(m.change)])).toEqual([['AD', -6], ['CH', 4]]);
  });
  it('leaves out a change inside the margin of the two weeks together', () => {
    // Each week is known to ± 2 points, so their difference to ± 2.8.
    expect(clearMoves(trend(27, { CH: [0.2, 0.227] }), 26)).toEqual([]);
    expect(clearMoves(trend(27, { CH: [0.2, 0.229] }), 26)).toHaveLength(1);
  });
  it('looks for the week that many weeks back, a few days either way', () => {
    // A year back the published trend keeps one week in four.
    const t = trend(27, { CH: [0.2, 0.3] });
    const from = (day: string) => ({ dates: [day, t.dates[26]], parties: { CH: { mean: [0.2, 0.3], low: [0.18, 0.28], high: [0.22, 0.32] } } });
    expect(t.dates[13]).toBe('2031-04-04');
    expect(clearMoves(t, 13)!.map(m => Math.round(m.change))).toEqual([5]);
    expect(clearMoves(from('2031-04-07'), 13)).toHaveLength(1);
    expect(clearMoves(from('2031-04-08'), 13)).toBeNull();
  });
  it('leaves out a sure change of less than a point', () => {
    expect(clearMoves(trend(27, { PAN: [0.01, 0.018] }, 0.001), 26)).toEqual([]);
  });
  it('says nothing before the trend is that long, or where it has a hole', () => {
    expect(clearMoves(trend(20, { CH: [0.1, 0.3] }), 26)).toBeNull();
    const t = trend(27, { CH: [0.1, 0.3] });
    t.parties.CH.mean[0] = null;
    expect(clearMoves(t, 26)).toEqual([]);
  });
});

describe('the sentences on what moved', () => {
  const up = { party: 'CH', change: 3.9 };
  const down = { party: 'AD', change: -2.2 };
  it('heads the chart with the change, or leaves the plain name', () => {
    expect(movesTitle([up], 'pt')).toBe('O Chega subiu quase 4 pontos nas sondagens dos últimos seis meses');
    expect(movesTitle([up, down], 'pt')).toBe('O Chega subiu quase 4 pontos e a AD caiu mais de 2 pontos nas sondagens dos últimos seis meses');
    expect(movesTitle([up, down], 'en')).toBe('Chega rose by almost 4 points and AD fell by more than 2 points in the polls over the last six months');
    expect(movesTitle([], 'pt')).toBe('');
  });
  it('says what the last three months changed, or that nothing did', () => {
    expect(recentLine([], [up], 'pt')).toBe('Nos últimos três meses, nenhum partido subiu ou caiu de forma clara.');
    expect(recentLine([], [], 'pt')).toBe('Nos últimos seis meses, nenhum partido subiu ou caiu de forma clara.');
    expect(recentLine([down], [], 'pt')).toBe('Nos últimos três meses, a AD caiu mais de 2 pontos.');
    expect(recentLine([up], [up], 'en')).toBe('Over the last three months, Chega rose by almost 4 points.');
    expect(recentLine([], [up], 'en')).toBe('Over the last three months, no party has clearly gained or lost ground.');
  });
});

describe('majorityGap', () => {
  const votes = { PS: 30, CH: 27, AD: 25, IL: 7, L: 4, CDU: 3, BE: 2, PAN: 2 };
  it('finds the share where the seats reach a majority, from the seats printed today', async () => {
    const data = (await loadSimulatorData())!;
    const gap = majorityGap(data, votes, 'PS', 76, 116)!;
    expect(gap.points).toBeGreaterThan(12);
    expect(gap.points).toBeLessThan(18);
    expect(gap.seatsPerPoint).toBeCloseTo(40 / gap.points, 6);
    // Fewer seats today leave further to go.
    expect(majorityGap(data, votes, 'PS', 70, 116)!.points).toBeGreaterThan(gap.points);
  });
  it('has nothing to say for a party with a majority, without votes, out of the simulator or never there', async () => {
    const data = (await loadSimulatorData())!;
    expect(majorityGap(data, votes, 'PS', 116, 116)).toBeNull();
    expect(majorityGap(data, { ...votes, PS: 0 }, 'PS', 0, 116)).toBeNull();
    expect(majorityGap(data, votes, 'JPP', 1, 116)).toBeNull();
    expect(majorityGap(data, votes, 'PS', 76, 231)).toBeNull();
  });
  it('puts the distance in words', () => {
    expect(majorityGapLine('PS', { points: 15.9, seatsPerPoint: 2.64 }, 'pt')).toBe('Nenhum partido está perto da maioria absoluta. Mesmo ao PS, que lidera, faltam cerca de 16 pontos. Cada ponto vale dois ou três deputados.');
    expect(majorityGapLine('AD', { points: 12.2, seatsPerPoint: 2.9 }, 'pt')).toContain('Mesmo à AD, que lidera, faltam cerca de 12 pontos. Cada ponto vale cerca de três deputados.');
    expect(majorityGapLine('PS', { points: 15.9, seatsPerPoint: 2.64 }, 'en')).toBe('No party is close to an outright majority. PS leads but is still about 16 points short. Each point is worth two or three seats.');
  });
});
