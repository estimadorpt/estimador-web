/**
 * What the Liga method page draws, worked out from the published files on the
 * server: the club and the game it follows, the strengths as multiples of the
 * average club, and the sampled seasons packed small enough to send.
 */

/** A share of 100 for each probability, adding up to exactly 100 (largest remainder). */
export function hundredths(probabilities: readonly number[]): number[] {
  const sum = probabilities.reduce((a, b) => a + b, 0);
  if (!(sum > 0)) return probabilities.map(() => 0);
  const exact = probabilities.map(p => (p / sum) * 100);
  const out = exact.map(Math.floor);
  const order = exact.map((e, i) => ({ i, r: e - Math.floor(e) })).sort((a, b) => b.r - a.r);
  for (let k = 0, left = 100 - out.reduce((a, b) => a + b, 0); k < left; k++) out[order[k].i]++;
  return out;
}

export interface StrengthRow {
  team: string;
  /** Goals scored, as a multiple of the average club's (1 = average). */
  scored: number;
  /** Goals conceded, as a multiple of the average club's. */
  conceded: number;
}

/** The model's log strengths as multiples of the league's (geometric) average, best goal balance first. */
export function strengthRows(strengths: Record<string, { attack: number; defense: number }>): StrengthRow[] {
  const entries = Object.entries(strengths);
  if (entries.length === 0) return [];
  const mean = (key: 'attack' | 'defense') => entries.reduce((s, [, v]) => s + v[key], 0) / entries.length;
  const attack = mean('attack');
  const defense = mean('defense');
  return entries
    .map(([team, v]) => ({ team, scored: Math.exp(v.attack - attack), conceded: Math.exp(v.defense - defense) }))
    .sort((a, b) => b.scored / b.conceded - a.scored / a.conceded);
}

/** exp(-DECAY_PER_DAY × days): the production model's decay (estimador-football config PRODUCTION_FIT.time_decay_xi). */
export const DECAY_PER_DAY = 0.001;

/** The weight of each month of the model's four seasons (August to May), up to the forecast's own month. */
export function monthWeights(season: string, asOf: string): Array<{ season: string; month: number; weight: number }> {
  const end = Date.parse(asOf);
  const last = Number(season.slice(0, 4));
  if (!Number.isFinite(end) || !Number.isFinite(last)) return [];
  const out: Array<{ season: string; month: number; weight: number }> = [];
  for (let year = last - 3; year <= last; year++) {
    for (let k = 0; k < 10; k++) {
      const month = (7 + k) % 12;
      const mid = Date.UTC(k < 5 ? year : year + 1, month, 15);
      if (mid - 15 * 86_400_000 > end) break;
      const days = Math.max(0, (end - mid) / 86_400_000);
      out.push({ season: `${year}-${String((year + 1) % 100).padStart(2, '0')}`, month, weight: Math.exp(-DECAY_PER_DAY * days) });
    }
  }
  return out;
}

/** One sampled season as text: for each place, the club's index and its points (two characters), both in base 36, so 100 points fit too. */
export function packSeason(sample: { pos: number[]; pts: number[] }): string {
  const byPlace = sample.pos.map((place, team) => ({ place, team })).sort((a, b) => a.place - b.place);
  return byPlace.map(({ team }) => team.toString(36) + sample.pts[team].toString(36).padStart(2, '0')).join('');
}

export function unpackSeason(packed: string): Array<{ team: number; points: number }> {
  return (packed.match(/.{3}/g) ?? []).map(cell => ({ team: parseInt(cell[0], 36), points: parseInt(cell.slice(1), 36) }));
}

/** How many of the sampled seasons end on each points total, from the lowest to the highest (gaps included). */
export function pointsHistogram(points: readonly number[]): Array<{ points: number; seasons: number }> {
  if (points.length === 0) return [];
  const lo = Math.min(...points);
  const hi = Math.max(...points);
  return Array.from({ length: hi - lo + 1 }, (_, i) => ({ points: lo + i, seasons: points.filter(p => p === lo + i).length }));
}

/** Games a Primeira Liga season has: 18 clubs, everyone home and away. */
export const SEASON_GAMES = 306;

/**
 * The Primeira Liga games behind the forecast, oldest first, each with what it
 * still counts for: three whole seasons and this one's `played`. Dates are
 * spread evenly from mid-August to mid-May (to the forecast, this season): the
 * drawing shows how many and how old, not which.
 */
export function gameWeights(season: string, asOf: string, played: number): Array<{ season: string; weights: number[] }> {
  const end = Date.parse(asOf);
  const last = Number(season.slice(0, 4));
  if (!Number.isFinite(end) || !Number.isFinite(last)) return [];
  return Array.from({ length: 4 }, (_, k) => {
    const year = last - 3 + k;
    const from = Date.UTC(year, 7, 10);
    const to = k === 3 ? end : Date.UTC(year + 1, 4, 17);
    const n = k === 3 ? played : SEASON_GAMES;
    return {
      season: `${year}-${String((year + 1) % 100).padStart(2, '0')}`,
      weights: Array.from({ length: n }, (_, i) => Math.exp((-DECAY_PER_DAY * (end - lerpDate(from, to, (i + 0.5) / n))) / 86_400_000)),
    };
  });
}

const lerpDate = (a: number, b: number, t: number) => a + (b - a) * t;
