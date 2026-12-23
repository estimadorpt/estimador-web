/**
 * The live nowcast, district by district, from the two files the page already has:
 * `district_forecast.json` (each party's vote share) and `contested_summary.json` (the
 * district's most frequent allocation against the previous election, and each party's chance
 * of ending above or below its own most frequent count). Pure functions; the Círculos page prints them.
 */
import { Art, art, partyName, type NowcastLocale } from '@/lib/nowcast-copy';
import type { ContestedSummary, DistrictForecast } from '@/types';

/** A party is named under "em aberto" from one chance in five of a seat more, or a seat fewer. */
export const OPEN_FROM = 0.2;
/** At most this many parties on each of the cell's two lines: Lisboa has seven above one in five. */
export const OPEN_SHOWN = 2;

export interface DistrictRow {
  district: string;
  /** The two parties with the most votes, as fractions of the eight modelled parties' vote. */
  lead: Array<{ party: string; share: number }>;
  /** The most frequent allocation minus the previous election's seats: gains first, largest first. */
  change: Array<{ party: string; delta: number }>;
  /** The parties most likely to end one seat or more above their own most frequent count. */
  oneMore: Array<{ party: string; p: number }>;
  /** And those most likely to end one seat or more below it. */
  oneFewer: Array<{ party: string; p: number }>;
  /** A seat is open here: the row names at least one party under "em aberto", so the page's count and its table agree. */
  inPlay: boolean;
  /** The file's uncertainty score, used only to order the rows. */
  score: number;
}

/** Every district, the least settled first. */
export function districtRows(forecast: readonly DistrictForecast[], contested: ContestedSummary): DistrictRow[] {
  return forecast
    .map(d => {
      const summary = contested.districts[d.district_name];
      const lead = Object.entries(d.probs).sort(([, a], [, b]) => b - a).slice(0, 2).map(([party, share]) => ({ party, share }));
      const change = Object.entries(summary?.delta_previous ?? {})
        .filter(([, delta]) => delta !== 0)
        .map(([party, delta]) => ({ party, delta }))
        .sort((a, b) => b.delta - a.delta);
      const open = (side: 1 | -1) => Object.entries(summary?.parties ?? {})
        .map(([party, steps]) => ({ party, p: Object.entries(steps).reduce((sum, [step, p]) => (Math.sign(Number(step)) === side ? sum + p : sum), 0) }))
        .filter(x => x.p >= OPEN_FROM)
        .sort((a, b) => b.p - a.p)
        .slice(0, OPEN_SHOWN);
      const oneMore = open(1);
      const oneFewer = open(-1);
      return { district: d.district_name, lead, change, oneMore, oneFewer, inPlay: oneMore.length + oneFewer.length > 0, score: summary?.ENSC ?? 0 };
    })
    .sort((a, b) => b.score - a.score || a.district.localeCompare(b.district, 'pt'));
}

/** In how many districts each party gains or loses seats in the most frequent allocation. */
export function districtTally(rows: readonly DistrictRow[]): { gains: Array<[string, number]>; losses: Array<[string, number]> } {
  const count = (pick: (delta: number) => boolean) => {
    const tally = new Map<string, number>();
    for (const row of rows) for (const c of row.change) if (pick(c.delta)) tally.set(c.party, (tally.get(c.party) ?? 0) + 1);
    return [...tally.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  };
  return { gains: count(d => d > 0), losses: count(d => d < 0) };
}

/**
 * The page's h1: the party that loses seats in most districts and the one that gains in most,
 * when each does so in at least a quarter of them; else how many districts have a seat in play.
 */
export function districtsTitle(rows: readonly DistrictRow[], locale: NowcastLocale): string {
  const total = rows.length;
  const { gains, losses } = districtTally(rows);
  const floor = Math.max(2, total / 4);
  const lose = losses[0] && losses[0][1] >= floor ? losses[0] : null;
  const gain = gains[0] && gains[0][1] >= floor ? gains[0] : null;
  const pt = locale === 'pt';
  if (lose && gain) {
    return pt
      ? `${Art(lose[0])} perderia deputados em ${lose[1]} dos ${total} círculos e ${lose[0] === gain[0] ? 'ganharia' : `${art(gain[0])} ganharia`} em ${gain[1]}`
      : `${partyName(lose[0])} would lose seats in ${lose[1]} of the ${total} districts and ${lose[0] === gain[0] ? 'gain' : `${partyName(gain[0])} would gain`} in ${gain[1]}`;
  }
  if (lose) return pt ? `${Art(lose[0])} perderia deputados em ${lose[1]} dos ${total} círculos` : `${partyName(lose[0])} would lose seats in ${lose[1]} of the ${total} districts`;
  if (gain) return pt ? `${Art(gain[0])} ganharia deputados em ${gain[1]} dos ${total} círculos` : `${partyName(gain[0])} would gain seats in ${gain[1]} of the ${total} districts`;
  const inPlay = rows.filter(r => r.inPlay).length;
  if (inPlay === 0) return pt ? `Nenhum dos ${total} círculos tem deputados em aberto` : `None of the ${total} districts has an open seat`;
  if (inPlay === 1) return pt ? `Há deputados em aberto em 1 dos ${total} círculos` : `One of the ${total} districts has seats open`;
  return pt ? `Há deputados em aberto em ${inPlay} dos ${total} círculos` : `${inPlay} of the ${total} districts have seats open`;
}
