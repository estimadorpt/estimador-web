import { describe, expect, it } from 'vitest';
import { bySeats, citation, historyProblems, historyTitle, leaderOf, leansChanged, newestFirst, type PastEstimate } from './nowcast-history';

/** Made-up estimates: the live file grows with every poll. */
const estimate = (date: string, seats: Record<string, number>): PastEstimate => {
  const parties = Object.keys(seats);
  const votes = (i: number) => (i === 0 ? 100 - 20 * (parties.length - 1) : 20);
  return {
    date,
    last_poll: date,
    polls: 12,
    run: `run-${date}`,
    parties: Object.fromEntries(parties.map((p, i) => [p, {
      seats: [seats[p], seats[p] - 8, seats[p] + 9],
      votes: [votes(i), votes(i) - 5, votes(i) + 5],
      most_seats: i === 0 ? 0.6 : 0.2,
    }])),
  };
};
const PS = estimate('2030-01-02', { PS: 90, CH: 80, AD: 60 });
const CH = estimate('2030-01-05', { PS: 75, CH: 85, AD: 70 });
const TIE = estimate('2030-01-09', { PS: 80, CH: 80, AD: 70 });

describe('historyProblems', () => {
  it('takes a whole file, oldest first', () => expect(historyProblems({ schema: 1, estimates: [PS, CH, TIE] })).toEqual([]));
  it('refuses dates out of order or twice, seats that do not fill the house and figures outside their margin', () => {
    expect(historyProblems(null)).toHaveLength(1);
    expect(historyProblems({ schema: 1, estimates: [] })).toHaveLength(1);
    expect(historyProblems({ schema: 1, estimates: [CH, PS] })).toEqual(['2030-01-02: dates out of order']);
    expect(historyProblems({ schema: 1, estimates: [PS, PS] })).toHaveLength(1);
    expect(historyProblems({ schema: 1, estimates: [estimate('2030-01-02', { PS: 90, CH: 80, AD: 61 })] })).toEqual(['2030-01-02: 231 seats']);
    const outside = { ...PS, parties: { ...PS.parties, AD: { ...PS.parties.AD, seats: [60, 61, 69] as [number, number, number] } } };
    expect(historyProblems({ schema: 1, estimates: [outside] })).toEqual(['2030-01-02: a figure outside its own margin']);
  });
});

describe('newestFirst', () => {
  it("puts today's estimate in the place of its date's", () => {
    const today = estimate('2030-01-05', { PS: 76, CH: 84, AD: 70 });
    expect(newestFirst([PS, CH], today)).toEqual([today, PS]);
    expect(newestFirst([PS, CH], TIE).map(e => e.date)).toEqual(['2030-01-09', '2030-01-05', '2030-01-02']);
  });
});

describe('leansChanged', () => {
  it('dates the change of rule, and says nothing when every estimate follows the same one', () => {
    const now = (e: PastEstimate): PastEstimate => ({ ...e, house_reference: 'measured' });
    expect(leansChanged([now(TIE), now(CH), PS])).toBe('2030-01-05');
    expect(leansChanged([TIE, { ...PS, house_reference: 'all' }])).toBeNull();
    expect(leansChanged([now(TIE), now(PS)])).toBeNull();
  });
});

describe('historyTitle', () => {
  it('counts the estimates a party led', () => {
    expect(bySeats(CH).map(r => r.party)).toEqual(['CH', 'PS', 'AD']);
    expect([leaderOf(PS), leaderOf(CH), leaderOf(TIE)]).toEqual(['PS', 'CH', null]);
    const later = estimate('2030-01-12', { PS: 91, CH: 79, AD: 60 });
    expect(historyTitle([later, PS], 'pt')).toBe('O PS está à frente nas 2 estimativas que publicámos desde 2 de janeiro de 2030');
    expect(historyTitle([later, CH, PS], 'pt')).toBe('O PS está à frente em 2 das 3 estimativas que publicámos desde 2 de janeiro de 2030');
    expect(historyTitle([later, CH, PS], 'en')).toBe('PS leads in 2 of the 3 estimates we have published since 2 January 2030');
  });
  it('names no one when no party led more than half, and fits a single estimate', () => {
    expect(historyTitle([CH, PS], 'pt')).toBe('As 2 estimativas publicadas desde 2 de janeiro de 2030');
    expect(historyTitle([TIE], 'en')).toBe('The estimate of 9 January 2030');
    expect(historyTitle([PS], 'pt')).toBe('A estimativa de 2 de janeiro de 2030');
  });
});

describe('citation', () => {
  it('says whose estimate it is, on what day, from which polls and with what margin', () => {
    expect(citation(CH, 'pt')).toBe('Se as legislativas fossem a 5 de janeiro de 2030, o Chega elegeria 85 deputados (entre 77 e 94), o PS 75 (entre 67 e 84) e a AD 70 (entre 62 e 79). Estimativa do estimador.pt com 12 sondagens, a última de 5 de janeiro de 2030, e margens de 90%.');
    expect(citation(PS, 'en')).toBe('If Portugal had voted on 2 January 2030, PS would have won 90 seats (82 to 99), Chega 80 (72 to 89) and AD 60 (52 to 69). An estimador.pt estimate from 12 polls, the last of 2 January 2030, with 90% margins.');
  });
});
