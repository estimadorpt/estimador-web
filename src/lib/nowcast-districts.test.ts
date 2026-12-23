import { describe, expect, it } from 'vitest';
import { districtRows, districtsTitle, districtTally, OPEN_SHOWN } from './nowcast-districts';
import type { ContestedSummary, DistrictForecast } from '@/types';

const steps = (minus: number, zero: number, plus: number, plus2 = 0) => ({ '-2': 0, '-1': minus, '0': zero, '1': plus, '2': plus2 });

// Invented districts, never the live files: the page's figures move with every poll.
const forecast: DistrictForecast[] = [
  { district_name: 'Norte', winning_party: 'PS', probs: { PS: 0.31, CH: 0.3, AD: 0.25, IL: 0.14 } },
  { district_name: 'Sul', winning_party: 'CH', probs: { PS: 0.3, CH: 0.35, AD: 0.2, IL: 0.15 } },
  { district_name: 'Ilha', winning_party: 'AD', probs: { PS: 0.2, CH: 0.1, AD: 0.6, IL: 0.1 } },
  { district_name: 'Centro', winning_party: 'PS', probs: { PS: 0.4, CH: 0.2, AD: 0.3, IL: 0.1 } },
];
const contested: ContestedSummary = {
  districts: {
    Norte: { ENSC: 2.1, delta_previous: { PS: 2, CH: 1, AD: -3, IL: 0 }, parties: { PS: steps(0.2, 0.4, 0.3, 0.1), CH: steps(0.1, 0.6, 0.3), AD: steps(0.3, 0.45, 0.25), IL: steps(0.1, 0.7, 0.2) } },
    Sul: { ENSC: 1.0, delta_previous: { PS: 0, CH: 1, AD: -1, IL: 0 }, parties: { PS: steps(0, 0.6, 0.4), CH: steps(0, 0.58, 0.42), AD: steps(0, 0.84, 0.16), IL: steps(0, 1, 0) } },
    Ilha: { ENSC: 0.1, delta_previous: { PS: 0, CH: 0, AD: 0, IL: 0 }, parties: { PS: steps(0, 0.95, 0.05), AD: steps(0.05, 0.95, 0) } },
    Centro: { ENSC: 0.5, delta_previous: { PS: 1, CH: 0, AD: -1, IL: 0 }, parties: { PS: steps(0.1, 0.8, 0.1), AD: steps(0.1, 0.7, 0.2) } },
  },
};

describe('districtRows', () => {
  const rows = districtRows(forecast, contested);

  it('lists every district, the least settled first', () => {
    expect(rows.map(r => r.district)).toEqual(['Norte', 'Sul', 'Centro', 'Ilha']);
    // Centro's score is low, but one party there has one chance in five of a seat more: the count follows the table.
    expect(rows.map(r => r.inPlay)).toEqual([true, true, true, false]);
  });

  it('names the two parties ahead in votes', () => {
    expect(rows[0].lead).toEqual([{ party: 'PS', share: 0.31 }, { party: 'CH', share: 0.3 }]);
  });

  it('keeps only the parties whose seats change since the last election, gains first', () => {
    expect(rows[0].change).toEqual([{ party: 'PS', delta: 2 }, { party: 'CH', delta: 1 }, { party: 'AD', delta: -3 }]);
    expect(rows[3].change).toEqual([]);
  });

  it('adds every step above the most frequent count, and every step below, from one chance in five', () => {
    expect(rows[0].oneMore.map(x => x.party)).toEqual(['PS', 'CH']);
    expect(rows[0].oneMore[0].p).toBeCloseTo(0.4);
    expect(rows[0].oneMore.length).toBeLessThanOrEqual(OPEN_SHOWN);
    expect(rows[0].oneFewer.map(x => x.party)).toEqual(['AD', 'PS']);
    expect(rows[1].oneMore.map(x => x.party)).toEqual(['CH', 'PS']);
    expect(rows[1].oneFewer).toEqual([]);
    expect(rows[3].oneMore).toEqual([]);
  });

  it('reads a district the summary does not carry as settled', () => {
    const [row] = districtRows([{ district_name: 'Fora', winning_party: 'PS', probs: { PS: 0.5, AD: 0.5 } }], { districts: {} });
    expect(row).toMatchObject({ change: [], oneMore: [], oneFewer: [], inPlay: false });
  });
});

describe('districtsTitle', () => {
  const rows = districtRows(forecast, contested);

  it('counts the districts where a party gains and where one loses', () => {
    expect(districtTally(rows)).toEqual({ gains: [['CH', 2], ['PS', 2]], losses: [['AD', 3]] });
  });

  it('names the party that loses in most districts and the one that gains in most', () => {
    expect(districtsTitle(rows, 'pt')).toBe('A AD perderia deputados em 3 dos 4 círculos e o Chega ganharia em 2');
    expect(districtsTitle(rows, 'en')).toBe('AD would lose seats in 3 of the 4 districts and Chega would gain in 2');
  });

  it('falls back to the districts with a seat open when nothing moves', () => {
    const still = rows.map(r => ({ ...r, change: [] }));
    expect(districtsTitle(still, 'pt')).toBe('Há deputados em aberto em 3 dos 4 círculos');
    expect(districtsTitle(still, 'en')).toBe('3 of the 4 districts have seats open');
  });
});
