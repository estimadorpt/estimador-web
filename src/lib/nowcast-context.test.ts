import { describe, expect, it } from 'vitest';
import {
  blockingLine, contextProblems, distanceLine, firmsTitle, governmentLines, governmentsTitle, listName, listRows, listsTitle,
  missesInWords, missTitle, mostOftenFirst, outsideLine, pollLogTitle, spread, whatFollowed, wholeSeats, type ContextGovernment, type NowcastContext,
} from './nowcast-context';

/** Made-up figures throughout: the live file changes with every poll. */
const seats = { PS: 80, CH: 70, AD: 60, IL: 20 };
const government = (name: string, start: string, end: string | null, months: number, gaps: number[], next: number | null = null, first: boolean | null = null): ContextGovernment => ({
  name, party: 'PS', start, end, months, result: 40, next, next_first: first,
  quarters: gaps.map((gap, i) => ({ month: 1.5 + 3 * i, gap, polls: 5, firms: 3 })),
});
const GOVERNMENTS = [
  government('Alves I', '2010-01-01', '2012-01-01', 24, [0, -2, -4, -6, -8, -9, -9, -8], -7, false),
  government('Alves II', '2012-01-01', '2013-01-01', 12, [1, 2, 3, 4], 5, true),
  government('Brito', '2013-01-01', '2017-01-01', 48, Array.from({ length: 16 }, (_, i) => 1 + i / 4), 3, true),
  government('Costa', '2017-01-01', '2019-07-01', 30, [0, -1, -2, -3, -12, -13, -14, -14, -14, -14], -15, true),
  { ...government('Dias', '2019-07-01', null, 13, [0, -2, -5, -7, -8]), party: 'AD' },
];
const file = (): NowcastContext => ({
  schema: 1,
  run: { id: 'run', as_of: '2030-01-02', last_poll: '2030-01-01' },
  misses: [{ year: 2022, miss: { PS: 5, CH: 1, AD: -4, IL: -2 }, seats }],
  lists: [{ parties: ['AD', 'IL'], apart: 80, together: 86.4, first_apart: 0.1, first_together: 0.7, majority_together: 0, seats: { PS: 76.1, CH: 67.5, 'IL+AD': 86.4 } }],
  polls: [{ pollster: 'A', date: '2030-01-01', change: { PS: 0.4 }, estimate: { PS: 30 } }],
  firms: { all: { shares: { PS: 30 }, first: { PS: 0.6, CH: 0.3, tie: 0.1 } }, without: [{ pollster: 'A', polls: 3, last: '2030-01-01', shares: { PS: 29 }, first: { PS: 0.4, CH: 0.5, tie: 0.1 } }] },
  governments: GOVERNMENTS,
  distance: [{ days: [0, 14], error: 2.4, elections: 6, cases: 16 }, { days: [365, 730], error: 4.8, elections: 6, cases: 16 }],
});

describe('contextProblems', () => {
  it('takes a whole file of the run on show', () => expect(contextProblems(file(), 'run')).toEqual([]));
  it('refuses the file of another run, or with a hole in it', () => {
    expect(contextProblems(file(), 'later')).toHaveLength(1);
    expect(contextProblems(null, 'run')).toHaveLength(1);
    expect(contextProblems({ ...file(), misses: [{ year: 2022, miss: { PS: 1 }, seats: { PS: 100 } }] }, 'run')).toEqual(['misses']);
    expect(contextProblems({ ...file(), governments: GOVERNMENTS.slice(0, 3) }, 'run')).toEqual(['governments']);
    expect(contextProblems({ ...file(), firms: undefined }, 'run')).toEqual(['firms']);
  });
});

describe('if the polls miss as before', () => {
  it('names who comes first with each miss, the same leader once', () => {
    const misses = [{ year: 2022, seats }, { year: 2024, seats: { ...seats, PS: 65, CH: 85 } }, { year: 2025, seats: { ...seats, PS: 60, CH: 90 } }];
    expect(missTitle(misses, 'pt')).toBe('Se as sondagens errassem como em 2022, o PS ficaria em primeiro; se errassem como em 2024 ou 2025, seria o Chega');
    expect(missTitle(misses, 'en')).toBe('With the 2022 polling error, PS would come first; with the 2024 or 2025 error, Chega would');
    expect(missTitle(misses.slice(1), 'pt')).toBe('Se as sondagens errassem como em 2024 ou 2025, o Chega ficaria em primeiro');
    expect(missTitle([{ year: 2022, seats: { PS: 75, CH: 75, AD: 80 - 5 + 5 } }], 'pt')).toBe('Se as sondagens errassem como em 2022, a AD ficaria em primeiro');
    expect(missTitle([misses[0], { year: 2024, seats: { PS: 75, CH: 75, AD: 60, IL: 20 } }], 'pt')).toContain('; se errassem como em 2024, haveria um empate');
  });
  it('says the largest miss of each year', () => {
    const misses = [{ year: 2022, miss: { PS: 5.8, AD: -3 } }, { year: 2024, miss: { PS: 1, AD: -2.1 } }];
    expect(missesInWords(misses, 'pt')).toBe('Em 2022 o PS teve mais 6 pontos do que o modelo estimava e em 2024 a AD menos 2 pontos.');
    expect(missesInWords(misses, 'en')).toBe('In 2022 PS got 6 points more than the model estimated and in 2024 AD got 2 points less.');
  });
  it('rounds seats to a whole house', () => {
    const whole = wholeSeats({ PS: 73.4, CH: 73.4, AD: 63.4, IL: 19.8 });
    expect(Object.values(whole).reduce((a, b) => a + b, 0)).toBe(230);
    expect(whole.IL).toBe(20);
  });
  it('keeps labels apart, in their order and inside the band', () => {
    expect(spread([20, 60, 80], 10)).toEqual([20, 60, 80]);
    const [a, b, c] = spread([50, 52, 51], 10);
    expect(b - c).toBeCloseTo(10);
    expect(c - a).toBeCloseTo(10);
    expect((a + b + c) / 3).toBeCloseTo(51);
    expect(Math.max(...spread([99, 100], 10))).toBeLessThanOrEqual(100);
    expect(Math.min(...spread([0, 1, 2], 10))).toBeGreaterThanOrEqual(0);
  });
});

describe('joint lists', () => {
  const rows = listRows(file(), [{ party: 'PS', seats: 80 }, { party: 'AD', seats: 60 }, { party: 'IL', seats: 20 }]);
  it('adds up the page’s own seats and rounds the list’s', () => expect(rows).toEqual([{ parties: ['AD', 'IL'], apart: 80, together: 86, firstApart: 0.1, firstTogether: 0.7 }]));
  it('leads with the list that gains most', () => {
    expect(listsTitle(rows, 'pt')).toBe('AD e IL elegeriam mais 6 deputados numa só lista com os mesmos votos');
    const left = { ...rows[0], parties: ['PS', 'L', 'CDU', 'BE', 'PAN'], together: 95 };
    expect(listsTitle([...rows, left], 'pt')).toBe('A esquerda elegeria mais 15 deputados numa só lista com os mesmos votos');
    expect(listsTitle([...rows, left], 'en')).toBe('The left would win 15 more seats on a single list with the same votes');
    expect(listsTitle([{ ...rows[0], together: 81 }], 'pt')).toBe('Listas conjuntas quase não mudariam o número de deputados');
    expect(listName(['L', 'CDU'], 'en')).toBe('Livre and CDU');
  });
});

describe('poll by poll', () => {
  const polls = [{ name: 'Aximage', day: '3 de maio', change: { PS: 0.1, CH: -0.2 } }, { name: 'CESOP–Católica', day: '1 de maio', change: { PS: 1.04, CH: -0.9 } }];
  it('names the poll that moved the estimate most', () => {
    expect(pollLogTitle(polls, ['PS', 'CH'], 'pt')).toBe('Das últimas 2 sondagens, a do CESOP–Católica de 1 de maio foi a que mais mexeu na estimativa e acrescentou 1,0 ponto ao PS');
    expect(pollLogTitle([{ ...polls[1], change: { AD: -1.8 } }], ['AD'], 'pt')).toContain('tirou 1,8 pontos à AD');
    expect(pollLogTitle(polls, ['PS', 'CH'], 'en')).toBe('Of the last 2 polls, the CESOP–Católica poll of 1 de maio moved the estimate most, lifting PS by 1.0 point');
    expect(pollLogTitle(polls.slice(0, 1), ['PS', 'CH'], 'pt')).toBe('As últimas sondagens quase não mexeram na estimativa');
  });
});

describe('a seat the polls do not see', () => {
  const party = { party: 'XYZ', circle: 'Madeira', year: 2025, had: 1, keeps: [{ part: 1, wins: 0.854, from: { PS: 0.1, CH: 0.2, AD: 0.56 } }, { part: 0.75, wins: 0.004, from: { AD: 0.004 } }] };
  it('says how often it would be won again, and at whose expense', () => {
    expect(outsideLine(party, 'pt')).toBe('O XYZ elegeu 1 deputado em 2025 (Madeira), mas não aparece nas sondagens e não entra nesta estimativa. Com a mesma percentagem de votos, voltaria a elegê-lo em 85 de cada 100 resultados possíveis, a maior parte das vezes à custa da AD. Com três quartos dessa percentagem, em menos de 1.');
    expect(outsideLine(party, 'en')).toBe('XYZ won 1 seat in 2025 (Madeira), but does not appear in the polls and is excluded from this estimate. With the same vote share, it would win it again in 85 out of 100 possible results, most often at AD’s expense. With three quarters of that share, in under 1.');
  });
  it('names nobody when no party is the usual loser', () => {
    expect(outsideLine({ ...party, keeps: [{ part: 1, wins: 0.5, from: { PS: 0.2, CH: 0.2, AD: 0.1 } }] }, 'pt')).toMatch(/em 50 de cada 100 resultados possíveis\.$/);
  });
  it('is optional in the file, and checked when it is there', () => {
    expect(contextProblems({ ...file(), outside: [party] }, 'run')).toEqual([]);
    expect(contextProblems({ ...file(), outside: [{ ...party, keeps: [] }] }, 'run')).toEqual(['outside']);
  });
});

describe('without each firm', () => {
  const all = { first: { PS: 0.45, CH: 0.4, tie: 0.15 } };
  it('says when leaving one out changes who is ahead', () => {
    expect(mostOftenFirst({ tie: 0.6, CH: 0.1, PS: 0.3 })).toBe('PS');
    expect(firmsTitle({ all, without: [{ name: 'A', first: { PS: 0.5, CH: 0.3 } }] }, 'pt')).toBe('Retirando qualquer uma das empresas, o PS continuaria à frente');
    const two = [{ name: 'Aximage', first: { PS: 0.3, CH: 0.5 } }, { name: 'ICS/ISCTE', first: { PS: 0.3, CH: 0.5 } }];
    expect(firmsTitle({ all, without: two.slice(0, 1) }, 'en')).toBe('Without Aximage, Chega would be ahead');
    expect(firmsTitle({ all, without: two }, 'pt')).toBe('Sem a Aximage ou sem o ICS/ISCTE, o Chega passaria para a frente');
    expect(firmsTitle({ all, without: [two[0], { name: 'B', first: { AD: 1 } }] }, 'pt')).toBe('Quem está à frente depende das empresas incluídas');
  });
});

describe('the last governments', () => {
  const lines = governmentLines(GOVERNMENTS, -7.6);
  const now = lines.at(-1)!;
  it('ends the government in office on the page’s own estimate, and the others on their next vote', () => {
    expect(now).toMatchObject({ now: true, end: -7.6, same: -7.6, label: 'Dias, 2019' });
    expect(now.path.at(-1)).toEqual([13, -7.6]);
    expect(now.path.filter(([month]) => month > 13)).toEqual([]);
    expect(lines[0].path.at(-1)).toEqual([24, -7]);
    expect(lines[0].label).toBe('Alves, 2010');
  });
  it('compares it with the governments that lasted as long', () => {
    expect(lines.map(l => l.same)).toEqual([-8, null, 2, -12, -7.6]); // the second Alves government was over by then
    expect(governmentsTitle(lines, 'pt')).toBe('Desde 2010, só os governos de Costa e de Alves em 2010 tinham caído mais nas sondagens ao fim de 13 meses');
    expect(governmentsTitle(lines, 'en')).toBe('Since 2010, only the governments of Costa and Alves in 2010 had fallen further in the polls after 13 months');
    expect(whatFollowed(lines, 'pt')).toBe('O partido de Alves perdeu em 2012 e o de Costa voltou a ficar em primeiro em 2019.');
  });
  it('has a heading for a government that lost most, gained, or has just begun', () => {
    expect(governmentsTitle(governmentLines(GOVERNMENTS, -20), 'pt')).toBe('Nenhum governo desde 2010 tinha caído tanto nas sondagens ao fim de 13 meses');
    expect(governmentsTitle(governmentLines(GOVERNMENTS, 1.5), 'pt')).toBe('Desde 2010, só o governo de Brito tinha subido mais nas sondagens ao fim de 13 meses');
    expect(governmentsTitle(governmentLines(GOVERNMENTS, 0.4), 'pt')).toBe('Ao fim de 13 meses, a AD está perto do resultado com que chegou ao governo');
    expect(whatFollowed(governmentLines(GOVERNMENTS, 3), 'pt')).toBe('');
    const young = [...GOVERNMENTS.slice(0, 4), { ...GOVERNMENTS[4], months: 1, quarters: [] }];
    expect(governmentsTitle(governmentLines(young, -3), 'pt')).toBe('O partido do governo nas sondagens');
  });
});

describe('the sentences beside the estimate', () => {
  it('dates the margin', () => {
    expect(distanceLine(file().distance, 'pt')).toBe('A margem é para uma eleição hoje. Nas últimas seis legislativas, as sondagens das duas últimas semanas falharam os grandes partidos por 2,4 pontos em média, contra 4,8 nas de um a dois anos antes.');
    expect(distanceLine([], 'en')).toBe('The margin is for a vote today.');
  });
  it('says who can bring a government down', () => {
    expect(blockingLine(0.964, 'pt')).toContain('em 96% dos casos');
    expect(blockingLine(1, 'en')).toContain('every time');
  });
});
