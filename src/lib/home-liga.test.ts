import { describe, expect, it } from 'vitest';
import type { UpcomingFixture } from '@/lib/utils/football-data-loader';
import type { LigaPrediction, NextMatchdayScenarioMatch } from '@/types/football';
import { clubRace, homeLiga, matchdayTicks, percentWords, spreadLabels } from './home-liga';

/** Made-up forecasts of four clubs; no value from the live files. */
function forecast(matchday: number, rows: Array<[team: string, champion: number, relegation: number, half: number]>): LigaPrediction {
  return {
    season: '2026-27', matchday, model: 'x', n_sims: 1000, timestamp: `2026-12-${10 + matchday}T23:00:00+00:00`,
    table: rows.map(([team, p_champion, p_relegation]) => ({ team, p_champion, p_relegation })),
    position_probs: Object.fromEntries(rows.map(([team, , , half]) => [team, [...Array(9).fill(half / 9), ...Array(9).fill((1 - half) / 9)]])),
    next_matchday: { matchday: matchday + 1 }, matches_remaining: [], matchday_results: [],
  } as unknown as LigaPrediction;
}

const history = [
  forecast(1, [['Porto', 0.5, 0, 1], ['Benfica', 0.4, 0, 1], ['Famalicao', 0, 0.001, 0.5], ['Tondela', 0, 0.5, 0.05], ['Estoril', 0, 0.3, 0.2]]),
  forecast(2, [['Porto', 0.664, 0, 1], ['Benfica', 0.334, 0, 1], ['Famalicao', 0, 0.001, 0.432], ['Tondela', 0, 0.5, 0.05], ['Estoril', 0.0004, 0.3, 0.2]]),
];

const outcome = (porto: number, estoril: number) => ({ n_sims: 100, teams: { Porto: { p_champion: porto, p_relegation: 0 }, Estoril: { p_champion: 0, p_relegation: estoril } } });
const scenario = { home_team: 'Estoril', away_team: 'Porto', matchday: 3, conditionals: { H: outcome(0.5, 0.2), D: outcome(0.6, 0.3), A: outcome(0.7, 0.33) } } as unknown as NextMatchdayScenarioMatch;
const fixture = (over: Partial<UpcomingFixture>): UpcomingFixture => ({ slug: 'estoril-porto', home: 'Estoril', away: 'Porto', matchday: 3, kickoff: '2026-12-20T20:30:00Z', kickoffConfirmed: true, inProgressMatchday: false, postponed: false, scenario, ...over }) as UpcomingFixture;

describe('clubRace', () => {
  it('reads each club on the race it is in', () => {
    expect(clubRace({ p_champion: 0.01, p_relegation: 0 })).toBe('title');
    expect(clubRace({ p_champion: 0.004, p_relegation: 0.05 })).toBe('relegation');
    expect(clubRace({ p_champion: 0, p_relegation: 0.02 })).toBe('half');
  });
});

describe('percentWords', () => {
  it('spells out the ends', () => {
    expect(percentWords(0.997, 'pt')).toBe('mais de 99%');
    expect(percentWords(0.0002, 'en')).toBe('under 0.1%');
    expect(percentWords(0.664, 'pt')).toBe('66%');
  });
});

describe('homeLiga', () => {
  const pt = homeLiga(history, [fixture({})], 'pt')!;
  const club = (name: string, from = pt) => from.clubs.find(c => c.name === name)!;

  it('writes each club’s own sentence', () => {
    expect(club('Porto').title).toBe('O Porto tem 66% de hipóteses de ser campeão');
    expect(club('Estoril').title).toBe('O Estoril tem 30% de hipóteses de descer');
    expect(club('Famalicão').title).toBe('O Famalicão tem 43% de hipóteses de acabar na primeira metade');
    expect(club('Porto', homeLiga(history, [], 'en')!).title).toBe('Porto’s chance of the title is 66%');
  });
  it('dates the forecast and says what the one before gave', () => {
    expect(club('Porto').note).toBe('Previsão de 12 dez., depois da jornada 2. Na anterior, o Porto tinha 50%.');
    expect(club('Estoril').note).toMatch(/O mesmo que na anterior\.$/);
  });
  it('draws the title contenders, the favourite first, and leaves the rest out', () => {
    expect(pt.leaders).toEqual(['porto', 'benfica']);
    expect(pt.matchdays).toEqual([1, 2]);
    expect(club('Porto').series).toEqual([0.5, 0.664]);
  });
  it('gives each club its own next game, from its own side', () => {
    expect(club('Porto').game?.stake).toBe('Título do Porto: 70% se ganhar, 60% se empatar, 50% se perder.');
    expect(club('Estoril').game?.stake).toBe('Despromoção do Estoril: 20% se ganhar, 30% se empatar, 33% se perder.');
    expect(club('Porto').game?.label).toBe('Estoril – Porto');
    expect(club('Porto').game?.when).toBe('dom. 20 dez., 20:30');
    expect(club('Benfica').game).toBeNull();
  });
  it('says when little is at stake, and skips a game with no date', () => {
    const calm = homeLiga(history, [fixture({ scenario: null })], 'pt')!;
    expect(club('Porto', calm).game?.stake).toBe('Pouco em jogo para o Porto, seja qual for o resultado.');
    expect(calm.game).toBeNull();
    expect(club('Porto', homeLiga(history, [fixture({ kickoff: null })], 'pt')!).game).toBeNull();
  });
  it('needs a forecast', () => {
    expect(homeLiga([], [], 'pt')).toBeNull();
  });
});

describe('the season chart', () => {
  it('keeps the labels at the ends apart, in the lines’ order and inside the plot', () => {
    expect(spreadLabels([20, 100, 60], 18, 160)).toEqual([20, 100, 60]);
    expect(spreadLabels([150, 152, 154], 18, 160)).toEqual([124, 142, 160]);
    const close = spreadLabels([80, 75, 78], 18, 160);
    expect(close[1]).toBeLessThan(close[2]);
    expect(close[2]).toBeLessThan(close[0]);
    expect(close[0] - close[2]).toBeGreaterThanOrEqual(18);
  });

  it('marks the first matchday and then every five, every ten once the season is long', () => {
    expect(matchdayTicks(1)).toEqual([1]);
    expect(matchdayTicks(15)).toEqual([1, 5, 10, 15]);
    expect(matchdayTicks(34)).toEqual([1, 10, 20, 30]);
  });
});
