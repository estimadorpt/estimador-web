import { describe, expect, it } from 'vitest';
import { closestPlaces, lastPlace, openSeats, placedCircles, placeSeats, SAFE_FROM, seatCount, seatRange } from './nowcast-seats';
import type { CircleChances } from './nowcast-seats';
import type { DistrictForecast } from '@/types';

// Invented circles, never the live files: the page's figures move with every poll.
const two: Record<string, CircleChances> = {
  Norte: { seats: 2, atLeast: { PS: [1, 0.45], AD: [0.9, 0.05], CH: [0.6] } },
  Sul: { seats: 2, atLeast: { PS: [0.95, 0.1], AD: [0.4], CH: [0.99, 0.56] } },
};
const chances = (circles: Record<string, CircleChances>, won: Record<string, Record<string, number>>) =>
  Object.entries(won).reduce((sum, [c, have]) => sum + Object.entries(have).reduce((s, [p, k]) => s + (circles[c].atLeast[p] ?? []).slice(0, k).reduce((a, b) => a + b, 0), 0), 0);

/** Every way to fill the circles that gives each party its total, and the highest sum of chances among them. */
function bestByHand(circles: Record<string, CircleChances>, totals: Record<string, number>): number {
  const parties = Object.keys(totals);
  const fill = (seats: number, j: number): number[][] =>
    j === parties.length - 1 ? [[seats]] : Array.from({ length: seats + 1 }, (_, k) => fill(seats - k, j + 1).map(rest => [k, ...rest])).flat();
  let best = -Infinity;
  const walk = (names: string[], left: number[], sum: number) => {
    if (names.length === 0) { if (left.every(v => v === 0)) best = Math.max(best, sum); return; }
    const [name, ...rest] = names;
    for (const have of fill(circles[name].seats, 0)) {
      const after = left.map((v, j) => v - have[j]);
      if (after.some(v => v < 0)) continue;
      walk(rest, after, sum + have.reduce((s, k, j) => s + (circles[name].atLeast[parties[j]] ?? []).slice(0, k).reduce((a, b) => a + b, 0), 0));
    }
  };
  walk(Object.keys(circles), parties.map(p => totals[p]), 0);
  return best;
}

describe('placeSeats', () => {
  it('gives each circle its likeliest seats when they already add up', () => {
    expect(placeSeats(two, { PS: 2, AD: 1, CH: 1 })).toEqual({ Norte: { PS: 1, AD: 1 }, Sul: { PS: 1, CH: 1 } });
  });

  it('moves the seat that costs the least when a party must have one more', () => {
    // Chega's second in Sul (56%) for the PS's first there would cost 39 points; its first in Norte (60%) for the AD's costs 30.
    expect(placeSeats(two, { PS: 2, AD: 0, CH: 2 })).toEqual({ Norte: { PS: 1, CH: 1 }, Sul: { PS: 1, CH: 1 } });
  });

  it('finds the best of all the ways to fill the circles, through a third party if need be', () => {
    let seed = 7;
    const random = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
    for (let trial = 0; trial < 60; trial++) {
      const parties = ['PS', 'AD', 'CH', 'IL'];
      const circles = Object.fromEntries(['A', 'B', 'C'].map(name => [name, {
        seats: 1 + Math.floor(random() * 3),
        atLeast: Object.fromEntries(parties.map(p => [p, [random(), random(), random()].map(v => Math.round(v * 1e4) / 1e4).sort((a, b) => b - a)])),
      }]));
      const totals = Object.fromEntries(parties.map(p => [p, 0]));
      const size = Object.values(circles).reduce((s, c) => s + c.seats, 0);
      for (let i = 0; i < size; i++) totals[parties[Math.floor(random() * 4)]]++;
      const won = placeSeats(circles, totals)!;
      for (const [name, have] of Object.entries(won)) expect(Object.values(have).reduce((a, b) => a + b, 0)).toBe(circles[name].seats);
      for (const p of parties) expect(Object.values(won).reduce((s, have) => s + (have[p] ?? 0), 0)).toBe(totals[p]);
      expect(chances(circles, won)).toBeCloseTo(bestByHand(circles, totals), 6);
    }
  });

  it('refuses totals that do not fill the circles', () => {
    expect(placeSeats(two, { PS: 2, AD: 1, CH: 2 })).toBeNull();
    expect(placeSeats({}, {})).toBeNull();
  });
});

const forecast: DistrictForecast[] = [
  { district_name: 'Norte', winning_party: 'PS', probs: { PS: 0.5, AD: 0.3, CH: 0.2 }, seats: 3, at_least: { PS: [1, 0.93, 0.02], AD: [0.97, 0.03], CH: [0.05] } },
  { district_name: 'Sul', winning_party: 'CH', probs: { PS: 0.3, AD: 0.2, CH: 0.5 }, seats: 2, at_least: { PS: [0.52], AD: [0.03], CH: [1, 0.45] } },
];
const totals = { PS: 4, AD: 2, CH: 3 };

describe('placedCircles', () => {
  const circles = placedCircles(forecast, totals, ['S_2024', 'S_2025'])!;

  it('adds the two circles abroad as they voted, and every seat adds up to the estimate', () => {
    expect(circles.map(c => c.name)).toEqual(['Norte', 'Sul', 'Europa', 'Fora da Europa']);
    const count = circles.map(seatCount).reduce((sum, c) => { for (const p in c) sum[p] = (sum[p] ?? 0) + c[p]; return sum; }, {});
    expect(count).toEqual(totals);
    // The second seat in Europe went to the PS in 2024 and to the AD in 2025.
    expect(circles[2].seats.map(s => [s.party, s.p])).toEqual([['PS', 0.5], ['CH', 1]]);
  });

  it('lists the largest party first and its surest seats first', () => {
    expect(circles[0].seats).toEqual([{ party: 'PS', nth: 1, p: 1 }, { party: 'PS', nth: 2, p: 0.93 }, { party: 'AD', nth: 1, p: 0.97 }]);
    expect(circles[1].next[0]).toEqual({ party: 'CH', nth: 2, p: 0.45 });
  });

  it('is null for a file that does not carry the chances', () => {
    expect(placedCircles([{ district_name: 'Norte', winning_party: 'PS', probs: { PS: 1 } }], totals, ['S_2025'])).toBeNull();
    expect(placedCircles(forecast, { ...totals, PS: 9 }, ['S_2025'])).toBeNull();
  });

  it('calls a seat open below nine in ten, and names who disputes the last one', () => {
    expect(openSeats(circles[0])).toEqual([]);
    expect(openSeats(circles[1])).toEqual([{ party: 'PS', nth: 1, p: 0.52 }]);
    expect(circles[0].seats.every(s => s.p >= SAFE_FROM)).toBe(true);
    expect(lastPlace(circles[0])).toBeNull();
    expect(lastPlace(circles[1])).toEqual({ circle: 'Sul', holder: { party: 'PS', nth: 1, p: 0.52 }, rival: { party: 'CH', nth: 2, p: 0.45 } });
    // The seats abroad are not an estimate, so they are no contest.
    expect(closestPlaces(circles).map(x => x.circle)).toEqual(['Sul']);
  });
});

describe('seatRange', () => {
  it('spans nine in ten possible results', () => {
    expect(seatRange([1, 1, 0.96, 0.6, 0.06, 0.05])).toEqual({ lo: 3, hi: 5 });
    expect(seatRange([0.4])).toEqual({ lo: 0, hi: 1 });
    expect(seatRange(undefined)).toEqual({ lo: 0, hi: 0 });
  });
});
