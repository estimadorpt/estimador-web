/**
 * The nowcast's overview, read once for the two places that print it: the Resumo page
 * (`/eleicoes/proximas-legislativas`) and the homepage hero. Both show the same headline,
 * standfirst, seat rows and source line, so the homepage can never say something the
 * page it links to does not.
 */
import { PARLIAMENTARY_2025_SEATS } from '@/lib/config/elections';
import { overviewLede, overviewTitle, partyName, type NowcastLocale } from '@/lib/nowcast-copy';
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
    ? `Votos em percentagem dos oito maiores partidos. Os 4 deputados da emigração repartidos como em ${patternYears.join(' e ')}.`
    : `Votes as a share of the eight largest parties. The 4 emigration seats shared out as in ${patternYears.join(' and ')}.`;

  return { rows, title, lede, prevYear, prevMonth, firstPoll, emigrationNote };
}

/** A group of parties in words: "PS e AD", "PS, Livre, CDU, BE e PAN". */
export function groupLabel(parties: readonly string[], locale: string): string {
  const and = locale === 'en' ? ' and ' : ' e ';
  const names = parties.map(partyName);
  return names.length > 1 ? `${names.slice(0, -1).join(', ')}${and}${names.at(-1)}` : names.join('');
}
