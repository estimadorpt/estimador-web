import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  countedText, firstSentence, nightFinding, nightProblems, nightTitle, onNight, parishAt, parishReadout, surpriseSentence, surpriseTally,
  type NightMoment, type NightParishes, type NightReplay,
} from './election-night';

const read = <T,>(name: string) => JSON.parse(fs.readFileSync(path.join(process.cwd(), 'public/data/elections/election-night', name), 'utf8')) as T;
const party = (share: number, first = 0, count?: number) => ({ share, low: share - 0.01, high: share + 0.01, seats: Math.round(share * 100), seatsLow: 0, seatsHigh: 100, first, ...(count == null ? {} : { count, expected: count }) });
const moment = (at: number, parties: NightMoment['parties']): NightMoment => ({ at, parishes: at * 100, parties, sizes: [] });
const night: NightReplay = {
  election: '2025-05-18', previous: '2024-03-10', parishes: 100, seats: 100,
  result: { AD: { share: 0.33, seats: 33 }, PS: { share: 0.24, seats: 24 }, CH: { share: 0.43, seats: 43 } },
  moments: [
    moment(0, { AD: party(0.31, 0.2), PS: party(0.26, 0.1), CH: party(0.43, 0.7) }),
    moment(0.01, { AD: party(0.34, 0, 0.43), PS: party(0.24, 0, 0.25), CH: party(0.42, 1, 0.32) }),
    moment(1, { AD: party(0.33, 0, 0.33), PS: party(0.24, 0, 0.24), CH: party(0.43, 1, 0.43) }),
  ],
};
/** Three parishes in a row: two counted, one still out. */
const parishes: NightParishes = {
  frame: [30, 10], unit: 0.1, parties: ['CH'], code: ['1', '2', '3'], name: ['Um', 'Dois', 'Três'], district: ['Évora'], in: [0, 0, 0],
  x: [5, 15, 25], y: [5, 5, 5], order: [0, 1, 2], votes: [100, 300, 10000], share: { CH: [200, 300, 250] }, surprise: { CH: [40, -20, 90] },
};

describe('the replayed night', () => {
  it('states the leading party the count misjudged most', () => {
    const finding = nightFinding(night, 0.01)!;
    expect(finding.party).toBe('CH');
    expect(nightTitle(finding, 'pt')).toBe('Com 1% dos votos contados, a contagem dava 32% ao Chega. A projeção dizia 42% e o resultado foi 43%');
    expect(nightTitle(finding, 'en')).toBe('With 1% of the votes counted, the count had Chega on 32%. The projection said 42% and the result was 43%');
    expect(nightFinding(night, 0)).toBeNull();
  });

  it('says who comes first and never claims certainty', () => {
    expect(firstSentence(night.moments[0], 'pt')).toBe('O Chega elege mais deputados em 70 de cada 100 resultados possíveis, a AD em 20.');
    expect(firstSentence(night.moments[0], 'en')).toBe('Chega wins the most seats in 70 of every 100 possible results, AD in 20.');
    expect(firstSentence(night.moments[1], 'pt')).toBe('O Chega elege mais deputados em mais de 99 de cada 100 resultados possíveis.');
    expect(firstSentence(night.moments[2], 'pt')).toBe('Com tudo contado, o Chega foi quem elegeu mais deputados: 43.');
  });

  it('prints the share counted and gives the start more room', () => {
    expect([0, 0.002, 0.01, 0.5, 1].map(at => countedText(at, 'pt'))).toEqual(['0%', '0,2%', '1%', '50%', '100%']);
    expect(onNight(0)).toBe(0);
    expect(onNight(1)).toBe(1);
    expect(onNight(0.01)).toBeGreaterThan(0.2);
  });

  it('reads surprises from the counted parishes only', () => {
    expect(surpriseTally(parishes, 'CH', 2)).toEqual({ above: 1, of: 2, points: (40 * 100 - 20 * 300) / 400 / 10 });
    expect(surpriseSentence(parishes, 'CH', 2, 'pt')).toBe('O Chega ficou acima do esperado em 1 das 2 freguesias contadas. Somadas, dão-lhe 0,5 pontos abaixo do que se esperava delas.');
    expect(surpriseSentence(parishes, 'CH', 0, 'pt')).toBe('Ainda não chegou nenhuma freguesia.');
    expect(parishReadout(parishes, 0, 'CH', 'pt')).toBe('20,0% do Chega, esperavam-se 16,0%');
  });

  it('finds the square under a tap', () => {
    expect(parishAt(parishes, 15.5, 5.5, 2)).toBe(1);
    expect(parishAt(parishes, 10, 5, 2)).toBe(-1);
    expect(parishAt(parishes, 19.5, 5, 2)).toBe(2);
  });

  it('refuses a night whose seats or order do not hold', () => {
    expect(nightProblems(night)).toEqual([]);
    expect(nightProblems({ ...night, moments: [night.moments[1], night.moments[0]] }).length).toBeGreaterThan(0);
    expect(nightProblems({ ...night, seats: 99 }).length).toBeGreaterThan(0);
  });
});

describe('the published files', () => {
  const replay = read<NightReplay>('replay-2025.json');
  const map = read<NightParishes>('replay-2025-parishes.json');

  it('pass the page’s own checks', () => {
    expect(nightProblems(replay)).toEqual([]);
    expect(nightFinding(replay, 0.01)).not.toBeNull();
  });

  it('keep every parish inside the drawing, in one order of publication', () => {
    expect(map.code).toHaveLength(replay.parishes);
    expect([...map.order].sort((a, b) => a - b)).toEqual(map.order.map((_, i) => i));
    const outside = map.x.filter((x, i) => {
      const half = (map.unit * Math.sqrt(map.votes[i])) / 2 - 0.1;
      return x - half < 0 || map.y[i] - half < 0 || x + half > map.frame[0] || map.y[i] + half > map.frame[1];
    });
    expect(outside).toEqual([]);
  });
});
