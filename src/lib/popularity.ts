/**
 * How governments, Presidents and party leaders have been rated since 2009 (/eleicoes/popularidade).
 * The file is estimador-elections `src/popularity.py`'s: of 100 people who judge a government or a
 * person well or badly, how many judge well, one level a month from every firm's polls.
 *
 * It rests on figures the site publishes only on the owner's word: while the file is not there the
 * page says so, is noindex and is linked from nowhere. Never commit it, nor a figure from it; the
 * tests run on invented ones.
 */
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

const sound = (m: Margin) => 0 <= m.lo && m.lo <= m.good && m.good <= m.hi && m.hi <= 100;

/** What is wrong with a file; empty when the page can draw it. */
export function popularityProblems(p: Popularity): string[] {
  const out: string[] = [];
  if (p.schema !== 1) return [`schema ${p.schema}, not 1`];
  if (!/^\d{4}-\d\d-\d\d$/.test(p.to)) out.push(`to: ${p.to}`);
  for (const [name, office] of [['governments', p.governments], ['presidents', p.presidents]] as const) {
    if (office.holders.length < 2) out.push(`${name}: fewer than two`);
    office.holders.forEach((h, i) => {
      if (h.line.length === 0 || !h.line.every(sound)) out.push(`${name}: ${h.person} has a level out of its margin or none`);
      if ((h.end === null) !== (i === office.holders.length - 1)) out.push(`${name}: ${h.person} ${h.end === null ? 'has no end' : 'has left'}`);
      if (h.line.some((l, k) => k > 0 && l.month <= h.line[k - 1].month)) out.push(`${name}: ${h.person}'s months are out of order`);
    });
    if (office.ratings.some(r => !(r.good >= 0 && r.good <= 100))) out.push(`${name}: a rating outside 0 to 100`);
  }
  if (!p.votes.length || !p.votes.every(v => sound(v) && Number.isFinite(v.change))) out.push('votes');
  if (!p.leaders.length || !p.leaders.every(sound)) out.push('leaders');
  return out;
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
