/**
 * Where the estimate's 230 deputies are elected, and how sure each one is.
 *
 * `district_forecast.json` says how often each party elects at least one, two, three… deputies in
 * each circle (`at_least`). `placeSeats` gives every circle's seats to the parties most likely to win
 * them, so that the circles add up to the seats the Resumo page prints: of all the ways to do both,
 * the one with the highest sum of chances. On the last five elections it put as many seats in the
 * right circle as naming each circle's most frequent result, which does not add up to the country
 * (estimador-elections `docs/district_seats_2026-12-25.md`). Pure functions, no figure typed.
 */
import { seatRank } from '@/lib/simulator/hemicycle';
import type { DistrictForecast } from '@/types';

/**
 * A seat is safe when the same party wins it in at least this share of the possible results: the low end
 * of the 90% margin, so a party's safe seats in a circle are the fewest its margin gives it there.
 */
export const SAFE_FROM = 0.95;
/** A chance in hundredths, as the page prints it, so that no seat reads "95%" and is still called open. */
const hundredths = (p: number) => Math.round(100 * p) / 100;
const isSafe = (p: number) => hundredths(p) >= SAFE_FROM;
/** Reached in more than one possible result in twenty: the high end of the margin. */
const isReached = (p: number) => hundredths(p) > 1 - SAFE_FROM;

export interface PlacedSeat {
  party: string;
  /** The party's first, second… deputy in this circle. */
  nth: number;
  /** How often the party elects at least that many here. */
  p: number;
}

export interface PlacedCircle {
  name: string;
  /** One entry a seat: the party with most seats first, each party's surest first. */
  seats: PlacedSeat[];
  /** The next deputy of each party with any chance of one more, likeliest first. */
  next: PlacedSeat[];
}

export interface CircleChances { seats: number; atLeast: Record<string, readonly number[]> }

/**
 * Who won each of the two circles abroad (two seats each) in the elections whose pattern the page
 * uses (`NOWCAST_EMIGRATION_PATTERNS`), as SGMAI printed them. The model has no estimate there.
 */
const ABROAD: Record<string, Record<string, readonly string[]>> = {
  S_2024: { Europa: ['CH', 'PS'], 'Fora da Europa': ['AD', 'CH'] },
  S_2025: { Europa: ['CH', 'AD'], 'Fora da Europa': ['AD', 'CH'] },
};
export const ABROAD_CIRCLES: readonly string[] = ['Europa', 'Fora da Europa'];

/** The circles abroad, each party's seat counted in the share of the patterns that give it one. */
function abroad(patterns: readonly string[]): Record<string, CircleChances> {
  const known = patterns.filter(p => ABROAD[p]);
  return Object.fromEntries(ABROAD_CIRCLES.map(name => {
    const atLeast: Record<string, number[]> = {};
    for (const pattern of known) {
      const won: Record<string, number> = {};
      for (const party of ABROAD[pattern][name]) {
        const nth = won[party] ?? 0;
        won[party] = nth + 1;
        atLeast[party] ??= [];
        atLeast[party][nth] = (atLeast[party][nth] ?? 0) + 1 / known.length;
      }
    }
    return [name, { seats: known.length ? ABROAD[known[0]][name].length : 0, atLeast }];
  }));
}

const STEPS = 10_000;

/**
 * The seats each party gets in each circle: the sum of their chances is the highest possible with
 * every circle full and every party at its total. It starts from each circle's likeliest seats and
 * moves the cheapest ones from the parties with too many to those with too few (a minimum-cost flow
 * by shortest paths between parties). Null when the totals do not add up to the circles' seats.
 */
export function placeSeats(circles: Record<string, CircleChances>, totals: Record<string, number>): Record<string, Record<string, number>> | null {
  const names = Object.keys(circles);
  const parties = Object.keys(totals);
  const n = parties.length;
  const size = names.reduce((sum, c) => sum + circles[c].seats, 0);
  if (size === 0 || parties.reduce((sum, p) => sum + totals[p], 0) !== size) return null;
  // Whole numbers, so that equal chances are equal: the chance of party j's kth seat in circle d.
  const chance = (d: number, j: number, k: number) => Math.round(STEPS * (circles[names[d]].atLeast[parties[j]]?.[k - 1] ?? 0));
  const won = names.map((name, d) => {
    const have = parties.map(() => 0);
    for (let s = 0; s < circles[name].seats; s++) {
      let best = 0;
      for (let j = 1; j < n; j++) if (chance(d, j, have[j] + 1) > chance(d, best, have[best] + 1)) best = j;
      have[best]++;
    }
    return have;
  });
  const over = parties.map((p, j) => won.reduce((sum, have) => sum + have[j], 0) - totals[p]);
  while (over.some(v => v > 0)) {
    // What the cheapest move of one seat from party a to party b costs, and in which circle.
    const move = parties.map((_, a) => parties.map((__, b) => {
      let cost = Infinity;
      let at = -1;
      if (a !== b) for (let d = 0; d < names.length; d++) {
        if (won[d][a] === 0) continue;
        const c = chance(d, a, won[d][a]) - chance(d, b, won[d][b] + 1);
        if (c < cost) { cost = c; at = d; }
      }
      return { cost, at };
    }));
    // The cheapest chain of moves from a party with too many to one with too few.
    const cost = over.map(v => (v > 0 ? 0 : Infinity));
    const from = parties.map(() => -1);
    for (let round = 1; round < n; round++) {
      for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) {
        if (cost[a] + move[a][b].cost < cost[b]) { cost[b] = cost[a] + move[a][b].cost; from[b] = a; }
      }
    }
    let end = -1;
    for (let j = 0; j < n; j++) if (over[j] < 0 && cost[j] < Infinity && (end < 0 || cost[j] < cost[end])) end = j;
    if (end < 0) return null;
    let j = end;
    while (from[j] >= 0) {
      const a = from[j];
      const { at } = move[a][j];
      won[at][a]--;
      won[at][j]++;
      j = a;
    }
    over[end]++;
    over[j]--;
  }
  return Object.fromEntries(names.map((name, d) => [name, Object.fromEntries(parties.map((p, j) => [p, won[d][j]]).filter(([, k]) => k))]));
}

/**
 * Every possible result fills the circle, so the chances of all its deputies add up to its seats; and a
 * party reaches its second deputy only after its first, so its chances never grow from one to the next.
 */
const sound = ({ seats, atLeast }: CircleChances) =>
  Math.abs(Object.values(atLeast).flat().reduce((sum, p) => sum + p, 0) - seats) < 0.05
  && Object.values(atLeast).every(reached => reached.every((p, i) => i === 0 || p <= reached[i - 1]));

/**
 * Every circle with its seats placed, the 20 at home in the file's order and the two abroad last.
 * Null when the file does not say how often each party reaches each seat (an export from before
 * 25 December 2026, or one whose check failed) or when it does not add up.
 */
export function placedCircles(forecast: readonly DistrictForecast[], totals: Record<string, number>, patterns: readonly string[]): PlacedCircle[] | null {
  const home: Record<string, CircleChances> = {};
  for (const d of forecast) {
    if (!d.seats || !d.at_least) return null;
    home[d.district_name] = { seats: d.seats, atLeast: d.at_least };
    if (!sound(home[d.district_name])) return null;
  }
  const circles = { ...home, ...abroad(patterns) };
  const won = placeSeats(circles, totals);
  if (!won) return null;
  return Object.entries(circles).map(([name, { atLeast }]) => {
    const seat = (party: string, nth: number): PlacedSeat => ({ party, nth, p: atLeast[party]?.[nth - 1] ?? 0 });
    const have = won[name];
    const order = Object.keys(have).sort((a, b) => have[b] - have[a] || seatRank(a) - seatRank(b));
    return {
      name,
      seats: order.flatMap(party => Array.from({ length: have[party] }, (_, i) => seat(party, i + 1))),
      next: Object.keys(totals).map(party => seat(party, (have[party] ?? 0) + 1)).filter(s => s.p > 0).sort((a, b) => b.p - a.p || seatRank(a.party) - seatRank(b.party)),
    };
  });
}

/** The seats of a circle that no party is all but certain to win (`SAFE_FROM`), least sure first. */
export function openSeats(circle: PlacedCircle): PlacedSeat[] {
  return circle.seats.filter(s => !isSafe(s.p)).sort((a, b) => a.p - b.p || seatRank(a.party) - seatRank(b.party));
}

/** How many deputies of each party a circle elects in the estimate. */
export function seatCount(circle: PlacedCircle): Record<string, number> {
  const count: Record<string, number> = {};
  for (const s of circle.seats) count[s.party] = (count[s.party] ?? 0) + 1;
  return count;
}

/**
 * Between how many deputies each party stays in nine of ten possible results: its safe seats, and the
 * most it reaches more than 5% of the time.
 */
export function seatRange(atLeast: readonly number[] | undefined): { lo: number; hi: number } {
  const reached = atLeast ?? [];
  return { lo: reached.filter(isSafe).length, hi: reached.filter(isReached).length };
}

/** A circle's last place: the two parties that dispute it, the likelier first. */
export interface LastPlace { circle: string; between: [PlacedSeat, PlacedSeat] }

/** The least sure of a circle's seats and the party next in line for it; null when every seat is safe. */
export function lastPlace(circle: PlacedCircle): LastPlace | null {
  const holder = openSeats(circle)[0];
  const rival = circle.next.find(s => s.party !== holder?.party);
  return holder && rival ? { circle: circle.name, between: holder.p >= rival.p ? [holder, rival] : [rival, holder] } : null;
}

/** How many contests for a circle's open seats the page shows before the fold. */
export const DISPUTED_SHOWN = 8;

/** Who disputes a circle's open seats: the closest contests, and the others, which the page keeps folded. */
export interface DisputedSeats { closest: PlacedSeat[]; others: PlacedSeat[] }

/**
 * Who disputes a circle's open seats: every party's deputy inside the 90% margin, reached in more than one
 * possible result in twenty and in fewer than nineteen, likeliest first. In a large circle the ones nearest
 * to even come before the others.
 */
export function disputedSeats(atLeast: Record<string, readonly number[]>, most = DISPUTED_SHOWN): DisputedSeats {
  const likeliest = (seats: PlacedSeat[]) => seats.sort((a, b) => b.p - a.p || seatRank(a.party) - seatRank(b.party));
  const all = Object.entries(atLeast)
    .flatMap(([party, reached]) => reached.map((p, i): PlacedSeat => ({ party, nth: i + 1, p })))
    .filter(s => isReached(s.p) && !isSafe(s.p))
    .sort((a, b) => Math.abs(a.p - 0.5) - Math.abs(b.p - 0.5));
  return { closest: likeliest(all.slice(0, most)), others: likeliest(all.slice(most)) };
}

/** One party in one circle: its seats in the estimate, where they stay in nine of ten possible results, what it won last time and its share of the vote. */
export interface CircleParty { party: string; seats: number; lo: number; hi: number; before: number; share: number | null }

/** A circle as the page shows it: its seats, its parties and who disputes the open places. */
export interface CircleDetails extends PlacedCircle {
  parties: CircleParty[];
  disputed: DisputedSeats;
}

/**
 * The circles with what the page prints about each: the parties that have a seat, had one or reach
 * one in more than one possible result in twenty, in the order of their seats and then their votes.
 */
export function circleDetails(circles: readonly PlacedCircle[], forecast: readonly DistrictForecast[], before: Record<string, Record<string, number>>, patterns: readonly string[]): CircleDetails[] {
  const away = abroad(patterns);
  return circles.map(circle => {
    const row = forecast.find(d => d.district_name === circle.name);
    const atLeast: Record<string, readonly number[]> = row?.at_least ?? away[circle.name]?.atLeast ?? {};
    const won = seatCount(circle);
    const was = before[circle.name] ?? {};
    const shares = row?.probs as Record<string, number> | undefined;
    const parties = Object.keys(atLeast)
      .map(party => ({ party, seats: won[party] ?? 0, ...seatRange(atLeast[party]), before: was[party] ?? 0, share: shares?.[party] ?? null }))
      .filter(r => r.seats + r.hi + r.before > 0)
      .sort((a, b) => b.seats - a.seats || (b.share ?? 0) - (a.share ?? 0) || seatRank(a.party) - seatRank(b.party));
    return { ...circle, parties, disputed: disputedSeats(atLeast) };
  });
}
