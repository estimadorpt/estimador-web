/**
 * "Mudar as regras": the same votes counted under other rules. Parties can run as one list, and
 * a national circle can make up for the votes the other circles leave without a deputy.
 *
 * A scenario (by party in engine.ts, by group in groups.ts) gives the votes circle by circle;
 * this module only counts them again, so both modes share it. With no rule changed it returns
 * the seats the scenario had.
 *
 * - Joint lists. The parties' votes are added in every circle and the list competes as one. Its
 *   key is its parties joined by "+", in the order they are given ("AD+IL"), which the names,
 *   colours and order of the drawings understand (copy.ts, hemicycle.ts). Nobody changes their
 *   vote: a real joint list could win or lose voters on the way.
 * - The national circle. Its deputies come out of the 226 elected in Portugal. The law shares
 *   those among the circles by registered voters, by D'Hondt (Lei n.º 14/79, art. 13.º); the
 *   same rule shares what is left. The national circle then adds up the votes of the 20 circles,
 *   strikes out of each list as many quotients as it has deputies there, and gives its own to the
 *   highest that are left: the rule of the Azores' compensation circle and of the bills put to
 *   the Assembleia since 2023, with ties to the list with fewer votes. The small lists compete
 *   one by one here, because the largest of them would elect. The emigration's votes and four
 *   deputies stay out of it, as they stay out of every scenario.
 *
 * Pure functions, no DOM.
 */

import { competingLists, dhondt, type CircleResult, type LastSeat, type ScenarioResult, type SimulatorData } from './engine';
import { jointKey } from './lists';

export interface Rules {
  /** Deputies elected by a national circle, taken from the others; 0 for none, as today. */
  national: number;
  /** Parties that run as one list, each group in the order its name is written. */
  joint: string[][];
}

export const TODAY: Rules = { national: 0, joint: [] };

/** The sizes the Assembleia debated on 3 May 2024: BE 10, IL 30, Livre 37. */
export const NATIONAL_SIZES: readonly number[] = [10, 30, 37];

/** The joint lists on offer, one side of the house at a time. */
export const JOINT_LISTS: Record<'right' | 'left', string[][]> = {
  right: [['AD', 'IL']],
  left: [['PS', 'L'], ['L', 'CDU', 'BE', 'PAN'], ['PS', 'L', 'CDU', 'BE', 'PAN']],
};

export interface RuledResult extends ScenarioResult {
  /** The national circle: its size and the deputies it gives each list. Null when there is none. */
  compensation: { seats: number; won: Record<string, number> } | null;
  /** Votes in Portugal for lists that elect nobody in the voter's own circle, nor in the national one. */
  unrepresented: { votes: number; share: number };
}

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

/** Each party's list: its joint list's key, or its own. */
function keys(joint: string[][]): (party: string) => string {
  const of = new Map(joint.flatMap(group => group.map(p => [p, jointKey(group)] as const)));
  return p => of.get(p) ?? p;
}

/** A record of parties added up by list. */
function byList(record: Record<string, number>, key: (party: string) => string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [p, v] of Object.entries(record)) out[key(p)] = (out[key(p)] ?? 0) + v;
  return out;
}

/** The law's seat map with `national` of the 226 domestic deputies taken away: D'Hondt on the registered voters. */
export function deputiesByCircle(data: SimulatorData, national: number): Record<string, number> {
  const domestic = data.circles.filter(c => !c.fixed);
  const left = Math.max(0, sum(domestic.map(c => c.seats)) - national);
  const { won } = dhondt(Object.fromEntries(domestic.map(c => [c.name, c.registered ?? 0])), left, domestic.map(c => c.name));
  return Object.fromEntries(domestic.map(c => [c.name, won[c.name] ?? 0]));
}

/** The national circle's deputies: each goes to the highest next quotient, counting those already won. */
export function compensate(votes: Record<string, number>, won: Record<string, number>, seats: number): Record<string, number> {
  const got: Record<string, number> = {};
  for (let s = 0; s < seats; s++) {
    let best: { list: string; q: number; v: number } | null = null;
    for (const [list, v] of Object.entries(votes)) {
      if (!(v > 0)) continue;
      const q = v / ((won[list] ?? 0) + (got[list] ?? 0) + 1);
      if (!best || q > best.q || (q === best.q && v < best.v)) best = { list, q, v };
    }
    if (!best) break;
    got[best.list] = (got[best.list] ?? 0) + 1;
  }
  return got;
}

/** A result with its parties added up into joint lists: what a scenario with them is compared with. */
export function joinLists<T extends ScenarioResult>(result: T, joint: string[][]): T {
  if (joint.length === 0) return result;
  const key = keys(joint);
  return { ...result, circles: result.circles.map(c => joinCircle(c, key)), totals: byList(result.totals, key) };
}

function joinCircle(c: CircleResult, key: (party: string) => string): CircleResult {
  const last: LastSeat = {
    list: key(c.lastSeat.list),
    runnerUp: c.lastSeat.runnerUp && { ...c.lastSeat.runnerUp, list: key(c.lastSeat.runnerUp.list) },
  };
  return { ...c, votes: byList(c.votes, key), won: byList(c.won, key), lastSeat: last };
}

/**
 * The scenario's votes counted under `rules`. The other lists stand as one ("OUT") in every
 * circle, where they never elect; in the national circle each stands on its own, with its 2025
 * part of what the scenario gives them together. The largest keeps its name in the totals and
 * the rest are added up as the other lists.
 */
export function applyRules(data: SimulatorData, scenario: ScenarioResult, rules: Rules): RuledResult {
  const key = keys(rules.joint);
  const lists = Array.from(new Set(competingLists(data).map(key)));
  const deputies = rules.national > 0 ? deputiesByCircle(data, rules.national) : null;
  const circles = scenario.circles.map((c): CircleResult => {
    if (c.fixed) return joinCircle(c, key);
    if (!deputies && rules.joint.length === 0) return c;
    const votes = byList(c.votes, key);
    const seats = deputies?.[c.name] ?? c.seats;
    return { ...c, seats, votes, ...dhondt(votes, seats, lists) };
  });

  const domestic = circles.filter(c => !c.fixed);
  const votes = Object.fromEntries(lists.map(p => [p, sum(domestic.map(c => c.votes[p] ?? 0))]));
  const others = sum(domestic.map(c => c.votes[data.others] ?? 0));
  const small = Object.entries(data.small ?? {});
  const small2025 = sum(small.map(([, v]) => v)) || 1;
  const smallVotes = Object.fromEntries(small.map(([p, v]) => [p, (v / small2025) * others]));

  const won: Record<string, number> = {};
  for (const c of domestic) for (const [p, n] of Object.entries(c.won)) won[p] = (won[p] ?? 0) + n;
  const got = compensate({ ...votes, ...smallVotes }, won, rules.national);

  const largest = small[0]?.[0];
  const compensation = rules.national > 0
    ? { seats: rules.national, won: byList(got, p => (p in smallVotes && p !== largest ? data.others : p)) }
    : null;
  const totals: Record<string, number> = {};
  for (const w of [...circles.map(c => c.won), compensation?.won ?? {}]) {
    for (const [p, n] of Object.entries(w)) totals[p] = (totals[p] ?? 0) + n;
  }

  const lost = sum(domestic.map(c => sum(lists.map(p => (c.won[p] || got[p] ? 0 : c.votes[p] ?? 0)))))
    + (small.length ? sum(small.map(([p]) => (got[p] ? 0 : smallVotes[p]))) : others);
  const cast = sum(Object.values(votes)) + others;
  return { ...scenario, circles, totals, compensation, unrepresented: { votes: lost, share: cast > 0 ? lost / cast : 0 } };
}

/** The rules as address parameters, `c=30&l=AD.IL~PS.L`, or '' when they are today's. */
export function encodeRules(rules: Rules): string {
  return [
    rules.national > 0 ? `c=${rules.national}` : '',
    rules.joint.length ? `l=${rules.joint.map(g => g.join('.')).join('~')}` : '',
  ].filter(Boolean).join('&');
}

/** A scenario's fragment (`#s=…`, `#g=…` or '') with the rules it is counted under. */
export function withRules(hash: string, rules: Rules): string {
  const own = encodeRules(rules);
  if (!own) return hash;
  return hash ? `${hash}&${own}` : `#${own}`;
}

/** The rules in a fragment. Only what the page offers is read: one of the sizes, one joint list a side. */
export function decodeRules(hash: string): Rules {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const size = Number(params.get('c'));
  const wanted = (params.get('l') ?? '').split('~');
  const joint = (['right', 'left'] as const).flatMap(side => JOINT_LISTS[side].filter(g => wanted.includes(g.join('.'))).slice(0, 1));
  return { national: NATIONAL_SIZES.includes(size) ? size : 0, joint };
}

export function sameRules(a: Rules, b: Rules): boolean {
  return encodeRules(a) === encodeRules(b);
}
