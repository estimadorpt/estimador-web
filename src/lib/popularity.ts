/**
 * How governments, Presidents and party leaders have been rated since 2009 (/eleicoes/popularidade).
 * The file is estimador-elections `src/popularity.py`'s: of 100 people who judge a government or a
 * person well or badly, how many judge well, one level a month from every firm's polls.
 *
 * On the site since the owner's yes of 24 December 2026. Without the file the page says so, is
 * noindex and is linked from nowhere. The tests run on invented figures.
 */
export { popularityProblems } from './popularity-rules.mjs';

export interface Margin { good: number; lo: number; hi: number }
export interface Level extends Margin { month: string }
export interface Holder { person: string; party: string | null; start: string; end: string | null; line: Level[] }
export interface Office {
  /** In order; the last one is in office. */
  holders: Holder[];
  ratings: Array<{ date: string; firm: string; good: number }>;
  firms: Array<{ firm: string; ratings: number }>;
}
export interface VoteRating extends Margin { date: string; person: string; party: string; change: number }
export interface LeaderRating extends Level { person: string; party: string; before: number | null; ratings: number }
export interface Popularity {
  schema: number;
  /** The last day of the newest poll. */
  to: string;
  governments: Office;
  votes: VoteRating[];
  presidents: Office;
  leaders: LeaderRating[];
}

/** Whoever is in office, and whoever was before. */
export function inOffice(office: Office): { now: Holder; before: Holder } {
  const [before, now] = office.holders.slice(-2);
  return { now, before };
}

export const lastLevel = (h: Holder): Level => h.line[h.line.length - 1];

/** The level a year before the last one, when there is one. */
export function yearBefore(h: Holder): Level | null {
  const [year, month] = lastLevel(h).month.split('-');
  return h.line.find(l => l.month === `${Number(year) - 1}-${month}`) ?? null;
}

/** Whether one level is clear of another: apart only when their margins do not touch. */
export function against(a: Margin, b: Margin): 'above' | 'below' | 'same' {
  return a.lo > b.hi ? 'above' : a.hi < b.lo ? 'below' : 'same';
}

/**
 * The rating that parts the governments whose party lost votes from those whose party gained:
 * a round number between the two groups. Null when they overlap or one of them is empty.
 */
export function votesPart(votes: readonly VoteRating[]): number | null {
  const lost = votes.filter(v => v.change < 0).map(v => v.good);
  const won = votes.filter(v => v.change > 0).map(v => v.good);
  if (!lost.length || !won.length) return null;
  const [low, high] = [Math.max(...lost), Math.min(...won)];
  for (const step of [10, 5]) {
    const round = step * Math.round((low + high) / 2 / step);
    if (low < round && round < high) return round;
  }
  return null;
}

/** The leader whose rating moved the most in a year, by at least `least` points. */
export function largestMove(leaders: readonly LeaderRating[], least = 5): (LeaderRating & { before: number }) | null {
  const moved = leaders.filter((l): l is LeaderRating & { before: number } => l.before !== null && Math.abs(l.good - l.before) >= least);
  return moved.sort((a, b) => Math.abs(b.good - b.before) - Math.abs(a.good - a.before))[0] ?? null;
}
