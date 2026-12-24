/**
 * Every estimate the live nowcast has published, one per date, to cite and to download
 * (`history.json` and `history.csv`, written by estimador-elections src/nowcast_history.py).
 * Pure functions; the headings and the sentence to copy follow the figures.
 */
import { formatElectionLongDate, formatElectionNumber } from '@/lib/election-display';
import { art, Art, partyName, type NowcastLocale } from '@/lib/nowcast-copy';

/** The figure the page printed and the ends of its 90% margin. */
export type Figure = [value: number, low: number, high: number];

export interface PastEstimate {
  /** The estimate's own date and its last poll's. */
  date: string;
  last_poll: string;
  polls: number;
  run: string;
  /** The firms its leans were measured against; absent from the estimates made before that was a choice. */
  house_reference?: 'all' | 'measured';
  /** Seats, votes in points among the eight modelled parties, and the chance of the most seats. */
  parties: Record<string, { seats: Figure; votes: Figure; most_seats: number }>;
}

export interface NowcastHistory { schema: 1; estimates: PastEstimate[] }

export const HISTORY_PATH = '/eleicoes/proximas-legislativas/historico';
export const HISTORY_CSV = '/data/elections/legislative-nowcast/history.csv';

const HOUSE = 230;

/** What stops the file from being shown (also checked by scripts/validate-data.mjs). */
export function historyProblems(value: unknown): string[] {
  const file = value as Partial<NowcastHistory> | null;
  if (file?.schema !== 1 || !Array.isArray(file.estimates) || file.estimates.length === 0) return ['not a schema 1 history'];
  return file.estimates.flatMap((e, i) => {
    const rows = Object.values(e.parties ?? {});
    const add = (which: 'seats' | 'votes') => rows.reduce((sum, r) => sum + r[which][0], 0);
    const problems: string[] = [];
    if (!/^\d{4}-\d\d-\d\d$/.test(e.date) || (i > 0 && e.date <= file.estimates![i - 1].date)) problems.push(`${e.date}: dates out of order`);
    if (add('seats') !== HOUSE) problems.push(`${e.date}: ${add('seats')} seats`);
    if (Math.abs(add('votes') - 100) > 0.05) problems.push(`${e.date}: votes add up to ${add('votes')}`);
    if (rows.some(r => [r.seats, r.votes].some(([v, low, high]) => !(low <= v && v <= high)))) problems.push(`${e.date}: a figure outside its own margin`);
    return problems;
  });
}

/** The published estimates with today's in the place of its date's, newest first: the page never says less than the overview. */
export const newestFirst = (past: readonly PastEstimate[], today: PastEstimate): PastEstimate[] =>
  [...past.filter(e => e.date !== today.date), today].sort((a, b) => b.date.localeCompare(a.date));

/** An estimate's parties, most seats first. */
export const bySeats = (e: PastEstimate) =>
  Object.entries(e.parties).map(([party, r]) => ({ party, ...r })).sort((a, b) => b.seats[0] - a.seats[0] || b.votes[0] - a.votes[0]);

/** The party with the most seats in the estimate as printed; null when two share them. */
export function leaderOf(e: PastEstimate): string | null {
  const [first, second] = bySeats(e);
  return first.seats[0] === second.seats[0] ? null : first.party;
}

/** Who led, over every estimate: in all of them, in most, or no one party in more than half. */
export function historyTitle(estimates: readonly PastEstimate[], locale: NowcastLocale): string {
  const pt = locale === 'pt';
  const n = estimates.length;
  const led = new Map<string, number>();
  for (const e of estimates) {
    const party = leaderOf(e);
    if (party) led.set(party, (led.get(party) ?? 0) + 1);
  }
  const [party, times] = [...led].sort((a, b) => b[1] - a[1])[0] ?? [null, 0];
  const since = formatElectionLongDate(estimates[n - 1].date, locale);
  if (n === 1) return pt ? `A estimativa de ${since}` : `The estimate of ${since}`;
  if (!party || 2 * times <= n) return pt ? `As ${n} estimativas publicadas desde ${since}` : `The ${n} estimates published since ${since}`;
  const count = formatElectionNumber(n, locale);
  if (times === n) return pt ? `${Art(party)} está à frente nas ${count} estimativas que publicámos desde ${since}` : `${partyName(party)} leads in all ${count} estimates we have published since ${since}`;
  return pt ? `${Art(party)} está à frente em ${times} das ${count} estimativas que publicámos desde ${since}` : `${partyName(party)} leads in ${times} of the ${count} estimates we have published since ${since}`;
}

/** The first estimate with a party's leans measured only against the firms that asked about it, when older ones were made the other way. */
export function leansChanged(estimates: readonly PastEstimate[]): string | null {
  const [before, after] = [false, true].map(now => estimates.filter(e => (e.house_reference === 'measured') === now).map(e => e.date).sort());
  return before.length > 0 && after.length > 0 ? after[0] : null;
}

/** The sentence to copy: the three largest with their margins, the polls behind it and whose it is. */
export function citation(e: PastEstimate, locale: NowcastLocale): string {
  const pt = locale === 'pt';
  const [a, b, c] = bySeats(e);
  const range = (r: { seats: Figure }) => (pt ? `entre ${r.seats[1]} e ${r.seats[2]}` : `${r.seats[1]} to ${r.seats[2]}`);
  const date = formatElectionLongDate(e.date, locale);
  const last = formatElectionLongDate(e.last_poll, locale);
  return pt
    ? `Se as legislativas fossem a ${date}, ${art(a.party)} elegeria ${a.seats[0]} deputados (${range(a)}), ${art(b.party)} ${b.seats[0]} (${range(b)}) e ${art(c.party)} ${c.seats[0]} (${range(c)}). Estimativa do estimador.pt com ${e.polls} sondagens, a última de ${last}, e margens de 90%.`
    : `If Portugal had voted on ${date}, ${partyName(a.party)} would have won ${a.seats[0]} seats (${range(a)}), ${partyName(b.party)} ${b.seats[0]} (${range(b)}) and ${partyName(c.party)} ${c.seats[0]} (${range(c)}). An estimador.pt estimate from ${e.polls} polls, the last of ${last}, with 90% margins.`;
}
