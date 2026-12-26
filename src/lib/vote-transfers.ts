/**
 * Vote transfers (`/eleicoes/proximas-legislativas/quem-mudou`): the files the daily job writes
 * beside the nowcast (estimador-elections `src/vote_transfers/`) and the figures the page draws.
 *
 * Every number is read from the files. Both are optional: while they are not published the page
 * says so, and stays out of the tab row, the sitemap and search engines.
 */

export { placeProblems, transferProblems } from './vote-transfers-rules.mjs';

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

/**
 * One pair of past elections: of 100 who voted in both, the balance between parties in votes, and of 100
 * voters of each party at the second, what they had done at the first.
 */
export interface PastPair { from: number; to: number; again: Record<string, TransferRow>; net: VoteFlow[]; came?: Record<string, TransferRow> }

/** The voters of the three largest parties on each date since the first survey (the last is today) and the change over it all. */
export interface Months { dates: string[]; to: Record<string, Record<string, Range3[]>>; change: Record<string, TransferRow> }

/** The fewest of 100 people on the mainland's roll who can have done something else at the second election. */
export interface LeastChanged { from: number; to: number; people: number }

export interface VoteTransfers {
  schema: 2;
  kind: 'vote-transfers';
  run: {
    nowcast: string;
    as_of: string;
    last_poll: string;
    /** The election the voters are counted from. */
    previous: string;
    draws: number;
    /** The share of today's voters taken not to have voted last time: an assumption, no poll fixes it. */
    new_voters: number;
    /** Of 100 who switched, how many are taken to tell the polls that they did not. */
    memory?: Range3;
  };
  /** Today's parties, largest first. */
  parties: string[];
  surveys: Array<{ house: string; fieldwork_start: string; fieldwork_end: string }>;
  /** People the polls interviewed in each earlier group; one with fewer than 100 is left out of the file. */
  people: Record<string, number>;
  /** Of 100 people in each of those groups who would vote today: whom they choose. */
  to: Record<string, TransferRow>;
  /** Of 100 people who would choose each party today: what they did last time. */
  from: Record<string, TransferRow>;
  net: NetFlow[];
  if_nobody_forgot: Record<string, Record<string, number>>;
  history?: PastPair[];
  months?: Months;
  least_changed?: LeastChanged[];
}

export interface PlaceTransfers {
  schema: 1;
  kind: 'vote-transfers-places';
  from: number;
  to: number;
  /** By município (INE's four digits): the balance between the three largest parties and abstention. */
  places: Record<string, VoteFlow[]>;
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

/** The earlier groups too small in the polls to say where their voters went. */
export const unaskedGroups = (file: VoteTransfers) => [...file.parties, OTHERS, ABSTAINED].filter(g => !file.to[g]);

/** The largest balance and the others that the same party loses, each with a margin that is clear of zero as the page prints it. */
export function clearLosses(file: VoteTransfers): NetFlow[] {
  const net = partyNet(file);
  return net.filter(n => n.from === net[0].from && n.points[1] >= 0.05);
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

export interface MonthSeries { party: string; dates: string[]; lines: Array<{ to: string; values: Part[]; change: Range3 }> }

/**
 * The large party that keeps the fewest of its voters, date by date: those who stay, then those who
 * would choose each of the other two, the most first. Null while the file has no months.
 */
export function monthSeries(file: VoteTransfers): MonthSeries | null {
  const [party, ...others] = drawnParties(file);
  const rows = file.months?.to[party];
  if (!file.months || !rows) return null;
  const { dates, change } = file.months;
  const at = dates.map((_, i) => counts(Object.fromEntries(Object.entries(rows).map(([to, values]) => [to, values[i]])), party));
  const today = at.at(-1)!;
  return {
    party,
    dates,
    lines: [party, ...others.sort((a, b) => today[b].range[0] - today[a].range[0])].map(to => ({ to, values: at.map(c => c[to]), change: change[party][to] })),
  };
}

/** The change a reader sees between the first figure and the last, and whether its margin stays clear of zero in the whole numbers the page prints. */
export const seriesChange = ({ values, change }: MonthSeries['lines'][number]) =>
  ({ n: values.at(-1)!.n - values[0].n, clear: Math.round(change[1]) > 0 || Math.round(change[2]) < 0 });

/** Of the three largest parties' voters at each past election, those among whom most had not voted at the one before. */
export function pastOrigin(file: VoteTransfers): { party: string; from: number; to: number; row: TransferRow } | null {
  const all = (file.history ?? []).flatMap(({ from, to, came }) => file.parties.slice(0, 3).filter(p => came?.[p]).map(party => ({ party, from, to, row: came![party] })));
  return all.length > 0 ? all.reduce((a, b) => (b.row[ABSTAINED][0] > a.row[ABSTAINED][0] ? b : a)) : null;
}

/** The least that changed between past elections in whole people, rounded down so that "at least" stays true. */
export const leastChanged = (file: VoteTransfers): LeastChanged[] =>
  (file.least_changed ?? []).map(l => ({ ...l, people: Math.floor(l.people) })).sort((a, b) => a.from - b.from);
