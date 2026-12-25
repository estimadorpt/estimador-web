import { describe, expect, it } from 'vitest';
import { abroadLine, circleLines, districtRows, districtsTitle, districtTally, inCircle, OPEN_SHOWN, openTitle, safeLine, seatName } from './nowcast-districts';
import type { CircleDetails, PlacedCircle } from './nowcast-seats';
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

describe('the open seats', () => {
  /** A circle with this many safe seats and one open seat per chance, each disputed by the AD. */
  const circle = (name: string, safe: number, open: number[] = []): PlacedCircle => ({
    name,
    seats: [...Array.from({ length: safe }, (_, i) => ({ party: 'PS', nth: i + 1, p: 1 })), ...open.map((p, i) => ({ party: 'CH', nth: i + 1, p }))],
    next: [{ party: 'AD', nth: 1, p: 0.4 }],
  });
  const three = [0.8, 0.7, 0.6];

  it('counts them and names the two circles with most', () => {
    const circles = [circle('Porto', 6, three), circle('Lisboa', 5, [...three, 0.5]), circle('Beja', 2, [0.5]), circle('Europa', 2)];
    expect(openTitle(circles, 'pt')).toBe('8 dos 23 lugares estão em aberto, 4 em Lisboa e 3 no Porto');
    expect(openTitle(circles, 'en')).toBe('8 of 23 seats are open, 4 in Lisbon and 3 in Porto');
    expect(safeLine(circles, 'pt')).toBe('Cada um dos outros 15 vai para o mesmo partido em pelo menos 95 de cada 100 resultados possíveis.');
  });

  it('names no second circle that ties with a third, and none when they are spread thin', () => {
    expect(openTitle([circle('Lisboa', 5, [...three, 0.5]), circle('Porto', 6, three), circle('Braga', 6, three)], 'pt')).toBe('10 dos 27 lugares estão em aberto, 4 em Lisboa');
    expect(openTitle([circle('Beja', 2, [0.5]), circle('Guarda', 2, [0.5])], 'pt')).toBe('2 dos 6 lugares estão em aberto, em 2 círculos');
    expect(openTitle([circle('Beja', 2), circle('Guarda', 2, [0.5])], 'pt')).toBe('Só um dos 5 lugares está em aberto, na Guarda');
    expect(openTitle([circle('Beja', 2)], 'pt')).toBe('Nenhum dos 2 lugares está em aberto');
    expect(safeLine([circle('Beja', 2)], 'en')).toBe('Each of the 2 goes to the same party in at least 95 of every 100 possible results.');
  });

  it('adds the open seats abroad under the list of the circles at home', () => {
    const europe = circle('Europa', 1, [0.5]);
    expect(abroadLine([circle('Lisboa', 5, three), europe, circle('Fora da Europa', 2)], 'pt')).toBe('Na emigração há mais um lugar em aberto, na Europa.');
    expect(abroadLine([europe, circle('Fora da Europa', 1, [0.5])], 'pt')).toBe('Na emigração há mais lugares em aberto, 1 na Europa e 1 fora da Europa.');
    expect(abroadLine([europe], 'en')).toBe('Among emigrant voters, one more seat is open, in Europe.');
    expect(abroadLine([circle('Lisboa', 5, three), circle('Europa', 2)], 'pt')).toBeNull();
  });

  it('lists the circles at home, most open seats first and then the closest contest', () => {
    const details = (c: PlacedCircle, parties: CircleDetails['parties'] = []): CircleDetails => ({ ...c, parties, disputed: { closest: [], others: [] } });
    const lines = circleLines([
      details(circle('Beja', 2, [0.8])),
      details(circle('Guarda', 2, [0.45]), [{ party: 'AD', seats: 0, lo: 0, hi: 1, before: 1, share: 0.2 }, { party: 'CH', seats: 1, lo: 0, hi: 1, before: 0, share: 0.3 }, { party: 'PS', seats: 2, lo: 2, hi: 2, before: 2, share: 0.5 }]),
      details(circle('Portalegre', 2)),
      details(circle('Europa', 1, [0.5])),
      details(circle('Lisboa', 5, three)),
    ]);
    expect(lines.map(l => [l.name, l.open, l.seats])).toEqual([['Lisboa', 3, 8], ['Guarda', 1, 3], ['Beja', 1, 3], ['Portalegre', 0, 2]]);
    expect(lines[1].change).toEqual([{ party: 'CH', delta: 1 }, { party: 'AD', delta: -1 }]);
    expect(lines[1].last?.map(s => s.party)).toEqual(['CH', 'AD']);
    expect(lines[3].last).toBeNull();
  });

  it('names a deputy and a place with their articles', () => {
    expect(seatName({ party: 'CH', nth: 3 }, 'pt')).toBe('3.º do Chega');
    expect(seatName({ party: 'AD', nth: 1 }, 'en')).toBe('AD’s 1st');
    expect(['Açores', 'Viana do Castelo', 'Europa', 'Fora da Europa'].map(c => inCircle(c, 'pt'))).toEqual(['nos Açores', 'em Viana do Castelo', 'na Europa', 'fora da Europa']);
    expect(['Açores', 'Lisboa', 'Europa', 'Fora da Europa'].map(c => inCircle(c, 'en'))).toEqual(['in the Azores', 'in Lisbon', 'in Europe', 'outside Europe']);
  });
});
