/**
 * Vote transfers (`/eleicoes/proximas-legislativas/quem-mudou`): the files the daily job writes
 * beside the nowcast (estimador-elections `src/vote_transfers/`) and the figures the page draws.
 *
 * Every number is read from the files. Both are optional: while they are not published the page
 * says so, and stays out of the tab row, the sitemap and search engines.
 */

export const TRANSFERS_FILE = 'vote_transfers.json';
export const PLACES_FILE = 'vote_transfers_places.json';

/** Everyone who voted for nobody the model names: other lists, blank and null votes. */
export const OTHERS = 'OBN';
/** Those who did not vote in the earlier election (some could not yet). */
export const ABSTAINED = 'ABST';

/** The mean and the range that holds the value 9 times in 10. */
export type Range3 = [mean: number, lo: number, hi: number];
export type TransferRow = Record<string, Range3>;

export interface NetFlow { from: string; to: string; points: Range3 }
export interface VoteFlow { from: string; to: string; votes: Range3 }

/** One pair of past elections: of 100 who voted in both, and the balance between parties in votes. */
export interface PastPair { from: number; to: number; again: Record<string, TransferRow>; net: VoteFlow[] }

export interface VoteTransfers {
  schema: 1;
  kind: 'vote-transfers';
  run: {
    nowcast: string;
    as_of: string;
    last_poll: string;
    /** The election the voters are counted from. */
    previous: string;
    draws: number;
    /** Per pollster, the share of switchers who name today's party as last time's. */
    forget: Record<string, number>;
  };
  /** Today's parties, largest first. */
  parties: string[];
  surveys: Array<{ house: string; fieldwork_end: string }>;
  /** Of 100 people in each earlier group who would vote today: whom they choose. */
  to: Record<string, TransferRow>;
  /** Of 100 people who would choose each party today: what they did last time. */
  from: Record<string, TransferRow>;
  net: NetFlow[];
  if_nobody_forgot: Record<string, Record<string, number>>;
  history?: PastPair[];
}

export interface PlaceTransfers {
  schema: 1;
  kind: 'vote-transfers-places';
  from: number;
  to: number;
  /** By município (INE's four digits): the balance between the three largest parties and abstention. */
  places: Record<string, VoteFlow[]>;
}

const isRange = (v: unknown): v is Range3 =>
  Array.isArray(v) && v.length === 3 && v.every(x => typeof x === 'number' && Number.isFinite(x)) && v[1] <= v[0] && v[0] <= v[2];
const isDay = (v: unknown) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

function rowProblems(name: string, rows: Record<string, TransferRow> | undefined, groups: readonly string[], columns: readonly string[]): string[] {
  if (!rows) return [`${name}: missing`];
  return groups.flatMap(g => {
    const row = rows[g];
    if (!row) return [`${name}: no ${g}`];
    if (!columns.every(c => isRange(row[c]))) return [`${name}: ${g} has a figure missing or outside its range`];
    const total = columns.reduce((sum, c) => sum + row[c][0], 0);
    return Math.abs(total - 100) > 1 ? [`${name}: ${g} adds up to ${total.toFixed(1)}`] : [];
  });
}

/** What is wrong with the file; empty when the page can draw it (`scripts/validate-data.mjs` applies the same rules). */
export function transferProblems(file: VoteTransfers): string[] {
  if (file?.schema !== 1 || file.kind !== 'vote-transfers') return ['not a schema 1 vote-transfers file'];
  if (!isDay(file.run?.as_of) || !isDay(file.run?.last_poll) || !isDay(file.run?.previous)) return ['run dates missing'];
  if (!Array.isArray(file.parties) || file.parties.length < 3) return ['no parties'];
  if (!Array.isArray(file.surveys) || file.surveys.length === 0) return ['no surveys'];
  const now = [...file.parties, OTHERS];
  const before = [...now, ABSTAINED];
  const problems = [...rowProblems('to', file.to, before, now), ...rowProblems('from', file.from, file.parties, before)];
  if (!Array.isArray(file.net) || !file.net.every(n => isRange(n.points))) problems.push('net: a figure is missing or outside its range');
  for (const pair of file.history ?? []) problems.push(...rowProblems(`${pair.from} to ${pair.to}`, pair.again, file.parties, now));
  return problems;
}

export interface Part { party: string; n: number; range: Range3 }

/**
 * One hundred people drawn from a row: whole people by largest remainder, the group's own party
 * first, then the largest, with the others and abstention last. The words and the squares both
 * read these counts, so they always agree.
 */
export function hundred(row: TransferRow, own?: string): Part[] {
  const rank = (p: string) => (p === own ? 0 : p === ABSTAINED ? 2 : p === OTHERS ? 3 : 1);
  const parts = Object.entries(row).sort(([a, x], [b, y]) => rank(a) - rank(b) || y[0] - x[0]);
  const total = parts.reduce((sum, [, r]) => sum + r[0], 0);
  const raw = parts.map(([, r]) => (100 * r[0]) / total);
  const n = raw.map(Math.floor);
  const left = 100 - n.reduce((a, b) => a + b, 0);
  raw.map((v, i) => [v - n[i], i] as const).sort((a, b) => b[0] - a[0] || a[1] - b[1]).slice(0, left).forEach(([, i]) => { n[i] += 1; });
  return parts.map(([party, range], i) => ({ party, n: n[i], range }));
}

/** The parts drawn with a row of their own (three people or more), and how many the rest are. */
export function mainParts(parts: readonly Part[], least = 3): { main: Part[]; rest: number } {
  const main = parts.filter(p => p.n >= least && p.party !== OTHERS);
  return { main, rest: 100 - main.reduce((sum, p) => sum + p.n, 0) };
}

/** A balance written from the party that loses to the one that gains. */
const forward = (r: Range3): Range3 => (r[0] < 0 ? [-r[0], -r[2], -r[1]] : r);
export function facing(flow: VoteFlow): VoteFlow {
  return flow.votes[0] < 0 ? { from: flow.to, to: flow.from, votes: forward(flow.votes) } : flow;
}

/** The largest balances between two parties, abstention left out. */
export function partyNet(file: VoteTransfers, most = 6): NetFlow[] {
  return file.net
    .filter(n => n.from !== ABSTAINED && n.to !== ABSTAINED)
    .map(n => (n.points[0] < 0 ? { from: n.to, to: n.from, points: forward(n.points) } : n))
    .sort((a, b) => b.points[0] - a.points[0])
    .slice(0, most);
}

/** The balance from one party to another in a past pair, in votes, or null when the file does not list it. */
export function pastNet(pair: PastPair, from: string, to: string): Range3 | null {
  const same = pair.net.find(n => n.from === from && n.to === to);
  if (same) return same.votes;
  const other = pair.net.find(n => n.from === to && n.to === from);
  return other ? [-other.votes[0], -other.votes[2], -other.votes[1]] : null;
}

/** The three largest parties today, the one that keeps the fewest of its voters first: the order the page draws them in. */
export const drawnParties = (file: VoteTransfers) => file.parties.slice(0, 3).sort((a, b) => file.to[a][a][0] - file.to[b][b][0]);

/** Each part's count of a hundred by party: every figure of the page is one of these, so no two disagree by a rounding. */
export const counts = (row: TransferRow, own?: string): Record<string, Part> => Object.fromEntries(hundred(row, own).map(p => [p.party, p]));

export interface HistoryRow { from: string; to: string; values: Part[] }

/** Who stayed and who crossed between the three largest parties, in each pair of elections and since the last. */
export function historyRows(file: VoteTransfers): { periods: Array<[from: number, to: number | null]>; rows: HistoryRow[] } {
  const parties = drawnParties(file);
  const history = file.history ?? [];
  const tables = [...history.map(h => h.again), file.to];
  const pairs = [...parties.map(p => [p, p] as const), ...parties.flatMap(a => parties.filter(b => b !== a).map(b => [a, b] as const))];
  return {
    periods: [...history.map(h => [h.from, h.to] as [number, number]), [Number(file.run.previous.slice(0, 4)), null]],
    rows: pairs.map(([from, to]) => ({ from, to, values: tables.map(t => counts(t[from], from)[to]) })),
  };
}
