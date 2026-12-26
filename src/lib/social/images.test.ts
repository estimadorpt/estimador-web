import { describe, expect, it } from 'vitest';
import type { PastEstimate } from '@/lib/nowcast-history';
import type { UpcomingFixture } from '@/lib/utils/football-data-loader';
import { chanceChange, change, featuredGame, fixturesTitle, lastEstimate, roundTitle, seatChanges, seatsImage, seatsTitle, secondImage, titleRaceTitle, votesTitle, type ClubRow } from './images';
import { drawPostImage } from '../../../scripts/lib/images/posts.mts';

/** An invented estimate: seats and votes by party, each with a margin of five. */
const estimate = (date: string, seats: Record<string, number>, votes: Record<string, number> = {}, last_poll = date) => ({
  date, last_poll, polls: 10, run_id: date,
  parties: Object.fromEntries(Object.entries(seats).map(([p, s]) => [p, { seats: [s, Math.max(0, s - 5), s + 5], votes: [votes[p] ?? s / 3, 0, 40] }])),
}) as unknown as PastEstimate;
const then = { PS: 58, CH: 60, AD: 91, IL: 9 };

describe('changes since the last update', () => {
  it('are taken from the figures as printed', () => {
    expect(change(74, 75)).toBe('−1');
    expect(change(73, 73)).toBe('=');
    expect(change(29.44, 29.36, 1)).toBe('=');
    expect(change(28.4, 28, 1)).toBe('+0,4');
    expect(chanceChange(0.664, 0.631)).toBe('+3');
    expect(chanceChange(0.046, 0.059)).toBe('−1,3');
    expect(chanceChange(0.6641, 0.6639)).toBe('=');
  });
  it('compare with the last estimate made before the newest poll came in', () => {
    const history = [
      estimate('2026-12-22', { PS: 74 }, {}, '2026-12-18'),
      estimate('2026-12-20', { PS: 73 }, {}, '2026-12-18'),
      estimate('2026-12-17', { PS: 75 }, {}, '2026-12-11'),
    ];
    expect(lastEstimate(history, history[0])?.date).toBe('2026-12-17');
    expect(lastEstimate(history.slice(0, 2), history[0])?.date).toBe('2026-12-20');
    expect(lastEstimate([history[0]], history[0])).toBeNull();
  });
  it('are told for the three largest parties', () => {
    expect(seatChanges(estimate('b', { PS: 74, CH: 73, AD: 64 }), estimate('a', { PS: 75, CH: 72, AD: 64 })))
      .toBe('o PS passou de 75 para 74 deputados, o Chega passou de 72 para 73 e a AD mantém 64');
  });
});

describe('the seats’ headline', () => {
  const quiet = estimate('a', { PS: 75, CH: 72, AD: 64, IL: 10 });
  const say = (seats: Record<string, number>, before: PastEstimate | null = quiet, turn = 0) => seatsTitle(estimate('b', seats), before, then, '2025', 'pt', turn);
  it('says how close the first two are', () => {
    expect(say({ PS: 74, CH: 73, AD: 64, IL: 10 })).toBe('O Chega fica a um deputado do PS');
    expect(say({ PS: 74, CH: 74, AD: 64, IL: 10 })).toBe('PS e Chega empatam com 74 deputados');
    expect(say({ PS: 77, CH: 70, AD: 64, IL: 10 })).toBe('O PS lidera com mais 7 deputados do que o Chega');
  });
  it('leads with a new party in front, or one that moved', () => {
    expect(say({ PS: 73, CH: 75, AD: 64, IL: 10 })).toBe('O Chega passa para a frente, com 75 deputados');
    expect(say({ PS: 75, CH: 72, AD: 59, IL: 10 })).toBe('A AD desce para 59 deputados');
  });
  it('turns to the change since the election every other time', () => {
    expect(say({ PS: 74, CH: 73, AD: 64, IL: 10 }, quiet, 1)).toBe('A AD teria menos 27 deputados do que em 2025');
  });
});

it('the votes’ headline rounds the distance as a newspaper does', () => {
  const say = (PS: number, CH: number) => votesTitle(estimate('b', { PS: 1, CH: 1 }, { PS, CH }));
  expect(say(29.4, 28.4)).toBe('Um ponto separa o PS do Chega');
  expect(say(29.4, 26.2)).toBe('Mais de 3 pontos separam o PS do Chega');
  expect(say(28.4, 29.0)).toBe('Um ponto separa o Chega do PS');
  expect(say(29, 29)).toBe('PS e Chega estão empatados em votos');
});

it('percentages are the second image every other time, and the drawings between take turns', () => {
  const all = { votes: 'votes', trend: 'trend', map: 'map', hundred: 'hundred' };
  expect([0, 1, 2, 3, 4, 5, 6, 7].map(t => secondImage(all, t))).toEqual(['votes', 'trend', 'votes', 'map', 'votes', 'hundred', 'votes', 'trend']);
  expect([1, 3, 5].map(t => secondImage({ ...all, map: null, hundred: null }, t))).toEqual(['trend', 'trend', 'trend']);
});

describe('the Liga headlines', () => {
  const game = (home: string, home_goals: number, away_goals: number, away: string) => ({ home, away, home_goals, away_goals });
  const three = ['Porto', 'Benfica', 'Sporting CP'];
  it('say what the contenders did', () => {
    expect(roundTitle(three, [game('Famalicao', 3, 4, 'Porto'), game('Rio Ave', 2, 5, 'Benfica'), game('Sporting CP', 3, 1, 'Estoril')], 15)).toBe('Porto, Benfica e Sporting ganharam na jornada 15');
    expect(roundTitle(three, [game('Famalicao', 3, 4, 'Porto'), game('Rio Ave', 2, 2, 'Benfica'), game('Sporting CP', 0, 1, 'Estoril')], 15)).toBe('O Porto ganhou, o Benfica empatou e o Sporting perdeu');
    expect(roundTitle(three, [game('Famalicao', 3, 4, 'Porto'), game('Benfica', 0, 1, 'Sporting CP')], 16)).toBe('O Sporting ganhou ao Benfica e o Porto também ganhou');
    expect(roundTitle(three, [], 16)).toBe('Os resultados da jornada 16');
  });
  const club = (team: string, p: number, before: number): ClubRow => ({ team, name: team, color: '#000', p, before, now: `${Math.round(100 * p)}%`, change: chanceChange(p, before) });
  it('say who moved in the title race', () => {
    expect(titleRaceTitle([club('Porto', 0.66, 0.63), club('Benfica', 0.29, 0.31)])).toBe('O Porto sobe para 66% de hipóteses de título e o Benfica desce para 29%');
    expect(titleRaceTitle([club('Porto', 0.66, 0.66), club('Benfica', 0.29, 0.29)])).toBe('O Porto continua com 66% de hipóteses de título');
    expect(titleRaceTitle([club('Benfica', 0.5, 0.4), club('Porto', 0.45, 0.55)])).toBe('O Benfica passa a favorito ao título, com 50%');
  });
  it('put a derby before any other game, and name a round without one plainly', () => {
    const fixture = (home: string, away: string) => ({ home, away, scenario: null }) as unknown as UpcomingFixture;
    const derby = fixture('Benfica', 'Sporting CP');
    expect(featuredGame([fixture('Arouca', 'Nacional'), derby])).toBe(derby);
    expect(fixturesTitle(derby, 16)).toBe('O dérbi é o jogo da jornada 16');
    expect(fixturesTitle(fixture('Sporting CP', 'Porto'), 17)).toBe('O clássico é o jogo da jornada 17');
    expect(featuredGame([fixture('Arouca', 'Nacional')])).toBeNull();
    expect(fixturesTitle(null, 18)).toBe('Os jogos da jornada 18');
  });
});

it('an image is drawn whole, words as outlines and nothing outside its frame', () => {
  const today = estimate('2026-12-22', { PS: 74, CH: 73, AD: 64, IL: 10 });
  const image = drawPostImage(seatsImage({ today, before: null, year: '2025', seats2025: then, votes2025: {} }));
  expect(image).toMatchObject({ width: 1080, height: 1350 });
  expect(image.svg).not.toMatch(/<text|NaN|undefined/);
  for (const [, x, width] of image.svg.matchAll(/<rect x="([\d.-]+)" y="[\d.-]+" width="([\d.-]+)"/g)) {
    expect(Number(x)).toBeGreaterThanOrEqual(0);
    expect(Number(x) + Number(width)).toBeLessThanOrEqual(1080);
  }
});
