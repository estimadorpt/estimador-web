import { describe, expect, it } from 'vitest';
import { clubDuels } from './football-scenarios';

/** Three invented clubs over four drawn seasons: points of A, B and C. */
const seasons = [[80, 78, 30], [75, 75, 31], [70, 79, 28], [82, 60, 35]];
const samples = {
  teams: ['A', 'B', 'C'],
  n_sims: 1000,
  p_champion: [0.6, 0.4, 0],
  position_probs: [[], [], [...Array<number>(16).fill(0), 0.25, 0.5]],
  points_q50: [78, 74, 30],
  samples: seasons.map(pts => ({ pos: [], gd: [], pts })),
};

describe('clubDuels', () => {
  it('counts the seasons the club finishes ahead, behind and level, rival by rival', () => {
    const duels = clubDuels(samples, 'A', 'title')!;
    expect(duels).toMatchObject({ club: { team: 'A', chance: 0.6, medianPoints: 78 }, seasons: 4, simulations: 1000 });
    expect(duels.rivals.map(r => r.team)).toEqual(['B', 'C']);
    expect(duels.rivals[0]).toMatchObject({ chance: 0.4, medianPoints: 74, ahead: 2, behind: 1, level: 1 });
    expect(duels.rivals[1]).toMatchObject({ ahead: 4, behind: 0, level: 0 });
  });

  it('puts every season in one bar, with a bar of its own for a tie', () => {
    for (const { ahead, behind, level, bins } of clubDuels(samples, 'A', 'title')!.rivals) {
      const total = (side: string) => bins.filter(b => b.side === side).reduce((sum, b) => sum + b.count, 0);
      expect([total('a'), total('b'), total('tie')]).toEqual([ahead, behind, level]);
      expect(bins.filter(b => b.side === 'tie')).toEqual([{ lo: 0, hi: 0, count: level, side: 'tie' }]);
    }
  });

  it('gives relegation as the 17th and 18th places, and nothing for a club it does not have', () => {
    expect(clubDuels(samples, 'C', 'relegation')!.club.chance).toBe(0.75);
    expect(clubDuels(samples, 'A', 'relegation')!.club.chance).toBe(0);
    expect(clubDuels(samples, 'D', 'title')).toBeNull();
  });
});
