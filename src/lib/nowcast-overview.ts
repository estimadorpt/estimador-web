/**
 * The nowcast's overview for the Resumo page (`/eleicoes/proximas-legislativas`): the
 * headline, the standfirst, the seat rows and the source line. The homepage hero reads its
 * seat rows from here too, so it never prints a seat the page it links to does not.
 */
import { PARLIAMENTARY_2025_SEATS } from '@/lib/config/elections';
import { majorityThreshold } from '@/lib/config/blocs';
import { governTitle, overviewLede, overviewTitle, partyName, type NowcastLocale } from '@/lib/nowcast-copy';
import { seatTotal } from '@/lib/nowcast-summary';
import type { SeatRowData } from '@/components/nowcast/parts';
import type { LegislativeNowcast } from '@/lib/utils/data-loader';

export type AvailableNowcast = Extract<LegislativeNowcast, { available: true }>;

export interface NowcastOverview {
  /** Every party, most seats first: the seats, the 90% range, 2025 and the vote share. */
  rows: SeatRowData[];
  /** The h1 of the Resumo page: who leads on seats, then the largest change the margin does not cover. */
  title: string;
  /** The standfirst: the top three's seats, the majority, the odds of first place. */
  lede: string;
  /** The last election's year ("2025") and month in words ("maio de 2025"). */
  prevYear: string;
  prevMonth: string;
  /** The first poll's fieldwork end, the start of the source line's span. */
  firstPoll: string;
  /** The source line's note: the vote base and the emigration patterns. */
  emigrationNote: string;
}

export function nowcastOverview(nowcast: AvailableNowcast, locale: string): NowcastOverview {
  const pt = locale !== 'en';
  const loc: NowcastLocale = pt ? 'pt' : 'en';
  const { file, seats, votes, singleMajority, patternYears } = nowcast;
  const { previous } = file;
  const prevYear = previous.date.slice(0, 4);
  const prevMonth = new Date(`${previous.date}T12:00:00Z`).toLocaleDateString(pt ? 'pt-PT' : 'en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const firstPoll = [...file.polls].sort((a, b) => a.fieldwork_end.localeCompare(b.fieldwork_end))[0]?.fieldwork_end ?? previous.date;

  const rows: SeatRowData[] = [...seats.seats]
    .sort((a, b) => b.seats - a.seats)
    .map(s => ({ party: s.party, seats: s.seats, lo: seats.range[s.party].lo, hi: seats.range[s.party].hi, before: PARLIAMENTARY_2025_SEATS[s.party] ?? null, vote: votes[s.party] ?? 0 }));
  const title = overviewTitle(rows.filter(r => r.before != null).map(r => ({ ...r, before: r.before! })), seats.first, loc);
  const lede = overviewLede(rows.slice(0, 3), seats.first, singleMajority, prevMonth, loc);
  const emigrationNote = pt
    ? `Votos em percentagem dos oito maiores partidos; os outros, como o JPP, ficam de fora do modelo. Os 4 deputados da emigração repartidos como em ${patternYears.join(' e ')}.`
    : `Votes as a share of the eight largest parties; the others, such as JPP, are not in the model. The 4 emigration seats shared out as in ${patternYears.join(' and ')}.`;

  return { rows, title, lede, prevYear, prevMonth, firstPoll, emigrationNote };
}

/** A group of parties in words: "PS e AD", "PS, Livre, CDU, BE e PAN". */
export function groupLabel(parties: readonly string[], locale: string): string {
  const and = locale === 'en' ? ' and ' : ' e ';
  const names = parties.map(partyName);
  return names.length > 1 ? `${names.slice(0, -1).join(', ')}${and}${names.at(-1)}` : names.join('');
}

/**
 * Who could govern without Chega: each group's estimated seats and the heading over them.
 * Both are decided by the same figures, the seats the rows print: the heading says a group
 * "teria maioria" exactly when its sum reaches 116. (The heading used to count the share of
 * draws that reach 116, which could name a group whose printed sum fell a seat short, or
 * leave out one whose sum reached it.)
 */
export function governSums(
  seats: ReadonlyArray<{ party: string; seats: number }>,
  majorities: ReadonlyArray<{ parties: readonly string[] }>,
  locale: string,
): { sums: Array<{ parties: readonly string[]; total: number }>; title: string } {
  const sums = majorities.map(m => ({ parties: m.parties, total: seatTotal(seats, m.parties) }));
  const title = governTitle(sums.map(s => ({ parties: s.parties, reach: s.total >= majorityThreshold ? 1 : 0 })), locale === 'en' ? 'en' : 'pt');
  return { sums, title };
}
