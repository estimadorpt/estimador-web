import { describe, expect, it } from 'vitest';
import type { SeatDraw } from '@/lib/election-aggregates';
import { firstPlaceCounts, forecastRecord, hundredOutcomes, hundredTitle, leadersOf, otherSeats, outcomeWords, recordWords } from './nowcast-outcomes';

/** Made-up draws: PS first in 60%, CH in 30%, a tie in 10%. Nothing here comes from the live files. */
const PARTIES = ['BE', 'PS', 'AD', 'CH'];
const draws: SeatDraw[] = Array.from({ length: 400 }, (_, i) => {
  const wobble = (i * 7) % 11;
  const kind = i % 10;
  const [ps, ch] = kind < 6 ? [90 + wobble, 70 - wobble] : kind < 9 ? [66 - wobble, 85 + wobble] : [80, 80];
  return { PS: ps, CH: ch, AD: 60 + (i % 5), BE: 230 - ps - ch - 60 - (i % 5) };
});
const first = { PS: 0.6, CH: 0.3 };

describe('firstPlaceCounts', () => {
  it('rounds each chance as the site prints it and gives the rest to the ties', () => {
    expect(firstPlaceCounts({ PS: 0.461, CH: 0.389, AD: 0.131 }, 40)).toEqual({ first: [{ party: 'PS', count: 46 }, { party: 'CH', count: 39 }, { party: 'AD', count: 13 }], tie: 2 });
  });
  it('gives the rest to the leader when no draw is a tie, and never goes past a hundred', () => {
    expect(firstPlaceCounts({ PS: 0.334, CH: 0.333, AD: 0.333 }, 0)).toEqual({ first: [{ party: 'PS', count: 34 }, { party: 'CH', count: 33 }, { party: 'AD', count: 33 }], tie: 0 });
    const over = firstPlaceCounts({ PS: 0.605, CH: 0.395 }, 9);
    expect(over.first.reduce((sum, f) => sum + f.count, 0) + over.tie).toBe(100);
  });
  it('leaves out a party that never comes first', () => {
    expect(firstPlaceCounts({ PS: 0.997, IL: 0.003 }, 0).first).toEqual([{ party: 'PS', count: 100 }]);
  });
});

describe('hundredOutcomes', () => {
  const hundred = hundredOutcomes(draws, PARTIES, first)!;

  it('draws one hundred whole parliaments in the right proportions', () => {
    expect(hundred.outcomes).toHaveLength(100);
    expect(hundred.first).toEqual([{ party: 'PS', count: 60 }, { party: 'CH', count: 30 }]);
    expect(hundred.tie).toBe(10);
    for (const seats of hundred.outcomes) expect(seats.reduce((a, b) => a + b, 0)).toBe(230);
  });
  it('groups them by who comes first, ties last, the widest leads first', () => {
    const names = hundred.outcomes.map(s => leadersOf(s).map(i => PARTIES[i]).join('='));
    expect(names).toEqual([...Array(60).fill('PS'), ...Array(30).fill('CH'), ...Array(10).fill('PS=CH')]);
    const leads = hundred.outcomes.slice(0, 60).map(s => s[1] - Math.max(s[0], s[2], s[3]));
    expect(leads).toEqual([...leads].sort((a, b) => b - a));
  });
  it('spreads like the whole set and is the same on every build', () => {
    const mean = (rows: number[][], k: number) => rows.reduce((sum, r) => sum + r[k], 0) / rows.length;
    const all = draws.map(d => PARTIES.map(p => d[p] as number));
    for (const k of [1, 2, 3]) expect(Math.abs(mean(hundred.outcomes, k) - mean(all, k))).toBeLessThan(1);
    expect(hundredOutcomes(draws, PARTIES, first)).toEqual(hundred);
  });
  it('refuses fewer than a hundred draws', () => {
    expect(hundredOutcomes(draws.slice(0, 99), PARTIES, first)).toBeNull();
  });
});

describe('hundredTitle', () => {
  const title = (counts: Array<[string, number]>, locale: 'pt' | 'en') => hundredTitle({ first: counts.map(([party, count]) => ({ party, count })) }, locale);

  it('names the leader and the runner-up', () => {
    expect(title([['PS', 46], ['CH', 39], ['AD', 13]], 'pt')).toBe('O PS fica em primeiro em 46 de 100 resultados possíveis, o Chega em 39');
    expect(title([['PS', 46], ['CH', 39], ['AD', 13]], 'en')).toBe('PS comes first in 46 of 100 possible results, Chega in 39');
    expect(title([['AD', 55], ['PS', 40]], 'pt')).toBe('A AD fica em primeiro em 55 de 100 resultados possíveis, o PS em 40');
  });
  it('drops a runner-up with next to nothing', () => {
    expect(title([['CH', 96], ['PS', 3]], 'pt')).toBe('O Chega fica em primeiro em 96 de 100 resultados possíveis');
  });
  it('says so when nobody else ever comes first', () => {
    expect(title([['PS', 100]], 'pt')).toBe('O PS fica em primeiro nos 100 resultados possíveis');
    expect(title([['PS', 100]], 'en')).toBe('PS comes first in all 100 possible results');
  });
  it('names every party that shares the lead', () => {
    expect(title([['PS', 43], ['CH', 43], ['AD', 12]], 'pt')).toBe('PS e Chega ficam em primeiro o mesmo número de vezes: 43 em 100 resultados possíveis');
    expect(title([['PS', 33], ['CH', 33], ['AD', 33]], 'en')).toBe('PS, Chega and AD come first equally often: in 33 of 100 possible results each');
  });
});

describe('outcomeWords', () => {
  const parties = ['BE', 'CDU', 'L', 'PAN', 'PS', 'AD', 'IL', 'CH'];
  const groups = [['AD', 'IL'], ['PS', 'L', 'CDU', 'BE', 'PAN'], ['PS', 'AD']];
  const say = (seats: number[], locale: 'pt' | 'en' = 'pt') => outcomeWords(seats, parties, groups, locale);

  it('says who leads and the one majority without Chega', () => {
    expect(say([1, 3, 5, 0, 79, 61, 10, 71])).toEqual({ first: 'O PS fica em primeiro com 79', majority: 'Maioria sem o Chega: só PS e AD (140).' });
    expect(say([1, 3, 5, 0, 79, 61, 10, 71], 'en')).toEqual({ first: 'PS comes first with 79', majority: 'Majority without Chega: only PS and AD (140).' });
  });
  it('lists every group that gets there, the largest first', () => {
    expect(say([3, 5, 9, 1, 100, 52, 8, 52]).majority).toBe('Maioria sem o Chega: PS e AD (152) ou a esquerda (118).');
  });
  it('says when nobody gets there without Chega, and when one party does alone', () => {
    expect(say([0, 2, 4, 0, 60, 50, 8, 106]).majority).toBe('Sem o Chega, ninguém tem maioria.');
    expect(say([0, 2, 4, 0, 40, 50, 8, 126])).toEqual({ first: 'O Chega fica em primeiro com 126', majority: 'Tem maioria absoluta.' });
  });
  it('states a tie as a tie', () => {
    expect(say([0, 2, 6, 0, 74, 66, 8, 74]).first).toBe('O PS e o Chega empatam com 74');
    expect(say([0, 2, 6, 0, 74, 66, 8, 74], 'en').first).toBe('PS and Chega tie on 74');
  });
});

describe('the last forecast', () => {
  const rows = forecastRecord([{ PS: 69, AD: 90, CH: 49, IL: 22 }, { PS: 71, AD: 89, CH: 48, IL: 22 }], { AD: 91, CH: 60, PS: 58, IL: 9 });

  it('sets the mean seats of the three largest beside the result', () => {
    expect(rows).toEqual([{ party: 'AD', forecast: 90, result: 91 }, { party: 'PS', forecast: 70, result: 58 }, { party: 'CH', forecast: 49, result: 60 }]);
  });
  it('says it in two sentences, in both languages', () => {
    const join = (w: ReturnType<typeof recordWords>) => w && w.before + w.linked + w.after;
    expect(join(recordWords(rows, '2025', 'pt'))).toBe('Em 2025 prevíamos 90 deputados para a AD (elegeu 91), 70 para o PS (elegeu 58) e 49 para o Chega (elegeu 60).');
    expect(join(recordWords(rows, '2025', 'en'))).toBe('In 2025 we forecast 90 seats for AD (it won 91), 70 for PS (it won 58) and 49 for Chega (it won 60).');
    expect(recordWords([], '2025', 'pt')).toBeNull();
  });
});

it('lists the smaller parties in one line', () => {
  expect(otherSeats([{ party: 'IL', seats: 10 }, { party: 'L', seats: 5 }, { party: 'PAN', seats: 0 }], 'pt')).toBe('IL 10, Livre 5 e PAN 0');
});
