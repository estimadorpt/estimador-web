import { describe, expect, it } from 'vitest';
import { governSums, groupLabel, nowcastOverview, type AvailableNowcast } from './nowcast-overview';
import { seatScaleTop } from './nowcast-summary';

describe('groupLabel', () => {
  it('names a group of parties as a reader writes it', () => {
    expect(groupLabel(['PS', 'AD'], 'pt')).toBe('PS e AD');
    expect(groupLabel(['AD', 'CH', 'IL'], 'pt')).toBe('AD, Chega e IL');
    expect(groupLabel(['PS', 'L', 'CDU', 'BE', 'PAN'], 'pt')).toBe('PS, Livre, CDU, BE e PAN');
    expect(groupLabel(['PS', 'L', 'CDU', 'BE', 'PAN'], 'en')).toBe('PS, Livre, CDU, BE and PAN');
    expect(groupLabel(['CH'], 'en')).toBe('Chega');
  });
});

/** A made-up nowcast with only the fields the overview reads; no value from the live files. */
function fixture(polls: Array<{ fieldwork_end: string }>): AvailableNowcast {
  return {
    available: true,
    file: { previous: { date: '2025-05-18', shares: {} }, polls },
    seats: {
      seats: [{ party: 'AD', seats: 60 }, { party: 'PS', seats: 80 }, { party: 'CH', seats: 70 }, { party: 'IL', seats: 20 }],
      range: { AD: { lo: 50, hi: 70 }, PS: { lo: 70, hi: 90 }, CH: { lo: 60, hi: 80 }, IL: { lo: 15, hi: 25 } },
      first: { PS: 0.7, CH: 0.3 },
    },
    votes: { PS: 30, CH: 28, AD: 25, IL: 17 },
    singleMajority: { party: 'PS', reach: 0 },
    patternYears: ['2024', '2025'],
  } as unknown as AvailableNowcast;
}

describe('nowcastOverview', () => {
  it('orders the rows by seats and starts the source line at the earliest poll', () => {
    const o = nowcastOverview(fixture([{ fieldwork_end: '2025-09-01' }, { fieldwork_end: '2025-06-15' }, { fieldwork_end: '2026-11-23' }]), 'pt');
    expect(o.rows.map(r => r.party)).toEqual(['PS', 'CH', 'AD', 'IL']);
    expect(o.rows[0]).toMatchObject({ seats: 80, lo: 70, hi: 90, vote: 30 });
    expect(o.firstPoll).toBe('2025-06-15');
    expect(o.prevYear).toBe('2025');
    expect(o.prevMonth).toBe('maio de 2025');
    expect(o.emigrationNote).toContain('como em 2024 e 2025');
    expect(o.title.length).toBeGreaterThan(0);
    expect(o.lede).toContain('o PS elegeria cerca de 80 deputados');
  });

  it('falls back to the last election when there are no polls', () => {
    expect(nowcastOverview(fixture([]), 'en').firstPoll).toBe('2025-05-18');
  });
});

describe('governSums', () => {
  const groups = [{ parties: ['AD', 'IL'] }, { parties: ['PS', 'L'] }, { parties: ['PS', 'AD'] }];
  const seats = (ad: number, il: number) => [{ party: 'PS', seats: 70 }, { party: 'AD', seats: ad }, { party: 'IL', seats: il }, { party: 'L', seats: 5 }];

  it('adds each group from the printed seats', () => {
    expect(governSums(seats(60, 10), groups, 'pt').sums.map(s => s.total)).toEqual([70, 75, 130]);
  });

  it('names in the heading exactly the groups whose row reaches 116', () => {
    expect(governSums(seats(60, 10), groups, 'pt').title).toBe('Sem o Chega, só um acordo entre PS e AD teria maioria');
    // AD and IL at 116 on the printed seats: the row says "maioria", so the heading names them too.
    expect(governSums(seats(105, 11), groups, 'pt').title).toBe('Sem o Chega, haveria maioria com AD e IL ou com PS e AD');
    // One seat short: the row says "faltam 1", and the heading leaves them out.
    expect(governSums(seats(104, 11), groups, 'en').title).toBe('Without Chega, only a deal between PS and AD would have a majority');
    expect(governSums([{ party: 'PS', seats: 50 }, { party: 'AD', seats: 50 }], groups, 'pt').title).toBe('Sem o Chega, nenhuma combinação alcança os 116 deputados');
  });
});

describe('seatScaleTop', () => {
  it('keeps the middle gridline a whole number of seats', () => {
    for (const hi of [3, 49, 50, 51, 92, 100, 101, 116, 149, 151, 230]) {
      const top = seatScaleTop([{ hi, before: null }]);
      expect(top).toBeGreaterThanOrEqual(Math.max(50, hi));
      expect(Number.isInteger(top / 2)).toBe(true);
    }
    expect(seatScaleTop([{ hi: 92, before: 91 }])).toBe(100);
    expect(seatScaleTop([{ hi: 101, before: 60 }])).toBe(150);
    expect(seatScaleTop([{ hi: 40, before: 120 }])).toBe(150);
  });
});
