/**
 * What the nowcast's method page draws, worked out on the server from the
 * published files: each firm's latest poll, a district's D'Hondt quotients and
 * a sample of whole parliaments. Pure functions; no figure is typed.
 */
import type { SeatDraw } from '@/lib/election-aggregates';
import { onModelBase, type NowcastPoll } from '@/lib/legislative-nowcast';

const DAY = 86_400_000;

/** Each firm's latest poll, newest first, none older than `days` before the newest one. */
export function latestByFirm(polls: readonly NowcastPoll[], parties: readonly string[], days = 183): Array<{ pollster: string; end: string; shares: Record<string, number> }> {
  const newest = [...polls].sort((a, b) => b.fieldwork_end.localeCompare(a.fieldwork_end));
  if (newest.length === 0) return [];
  const from = Date.parse(newest[0].fieldwork_end) - days * DAY;
  const seen = new Set<string>();
  return newest
    .filter(p => Date.parse(p.fieldwork_end) >= from && !seen.has(p.pollster) && seen.add(p.pollster))
    .map(p => ({ pollster: p.pollster, end: p.fieldwork_end, shares: onModelBase(p.shares, parties) }));
}

export interface QuotientRow {
  party: string;
  /** Votes in every hundred, divided by 1, 2, 3… */
  quotients: number[];
  /** For each quotient, the seat it takes (1 = the first given), or null. */
  seat: Array<number | null>;
}

/** The D'Hondt table of one district: `columns` divisors for every party whose vote reaches the last seat's quotient or comes near it. */
export function quotientTable(shares: Record<string, number>, seats: number, minRows = 4): { rows: QuotientRow[]; columns: number } {
  const all = Object.entries(shares).flatMap(([party, share]) => Array.from({ length: seats }, (_, i) => ({ party, k: i, q: (share * 100) / (i + 1) })));
  all.sort((a, b) => b.q - a.q);
  const order = new Map(all.slice(0, seats).map((x, i) => [`${x.party}|${x.k}`, i + 1]));
  const won = (party: string) => all.slice(0, seats).filter(x => x.party === party).length;
  // One column past the most seats a party takes, so the first quotient left out shows too.
  const columns = Math.min(seats, Math.max(...Object.keys(shares).map(won)) + 1);
  const rows = Object.entries(shares)
    .sort((a, b) => b[1] - a[1])
    .filter(([party], i) => won(party) > 0 || i < minRows)
    .map(([party, share]) => {
      const quotients = Array.from({ length: columns }, (_, i) => (share * 100) / (i + 1));
      return { party, quotients, seat: quotients.map((_, i) => order.get(`${party}|${i}`) ?? null) };
    });
  return { rows, columns };
}

/** `n` draws spread evenly over all of them, in a fixed shuffled order. */
export function sampleDraws<T>(draws: readonly T[], n: number): T[] {
  const size = Math.min(n, draws.length);
  const picked = Array.from({ length: size }, (_, i) => draws[Math.floor((i * draws.length) / size)]);
  // mulberry32 with a fixed seed: the same build gives the same order.
  let s = 20250518;
  const random = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = size - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [picked[i], picked[j]] = [picked[j], picked[i]];
  }
  return picked;
}

/** Each draw's whole parliament, as seats per party in `parties`' order. */
export function parliamentsOf(draws: readonly SeatDraw[], parties: readonly string[]): number[][] {
  return draws.map(d => parties.map(p => (typeof d[p] === 'number' ? (d[p] as number) : 0)));
}

/** The index of the party with most seats, or -1 when first place is tied. */
export function firstPlace(seats: readonly number[]): number {
  const top = Math.max(...seats);
  return seats.filter(s => s === top).length === 1 ? seats.indexOf(top) : -1;
}
