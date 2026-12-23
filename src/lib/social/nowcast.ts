/**
 * When the legislative nowcast posts, and what it says.
 *
 * The estimate is refitted whenever the poll feed changes, and most refits are
 * corrections: a poll's date or figures fixed, a row merged. They move the
 * seats by a seat or two and are not news. A new poll is: one post per poll
 * the estimate takes in, naming the poll as published (pollster, outlet,
 * fieldwork, sample, its top three) and what the estimate gives with it, in
 * the words of the page it links to. Polls whose fieldwork ended more than
 * 14 days before the estimate (a late entry in the feed) are not posted.
 *
 * Two polls taken in before the first one went out share one post: the draft
 * of the first is replaced by a draft that names both.
 */
import { formatShortDate } from '@/lib/football-format';
import { formatElectionNumber, formatElectionShortDate } from '@/lib/election-display';
import { partyColors } from '@/lib/config/colors';
import { partyName, pollsterArt } from '@/lib/nowcast-copy';
import type { NowcastOverview } from '@/lib/nowcast-overview';
import type { NowcastFile, NowcastPoll } from '@/lib/legislative-nowcast';
import { lisbonInstant } from './schedule';
import { slugify, type Paragraph, type SocialPost } from './post';
import { SITE } from './liga';

export const NOWCAST_PAGE = `${SITE}/pt/eleicoes/proximas-legislativas/`;
/** A poll is news while its fieldwork ended at most this many days before the estimate. */
export const POLL_NEWS_DAYS = 14;
/** A nowcast post not out by the end of the second day after its estimate is dropped. */
const NOWCAST_POST_LIFE_DAYS = 2;
const DAY = 86_400_000;

/** The ledger key of a poll: who and when its fieldwork ended. */
export const pollKey = (poll: Pick<NowcastPoll, 'pollster' | 'fieldwork_end'>) => `${poll.pollster}|${poll.fieldwork_end}`;

/** "da Pitagórica", "do ICS/ISCTE". */
const ofPollster = (name: string) => pollsterArt(name).replace(/^a /, 'da ').replace(/^o /, 'do ');

const partyTo = (party: string) => `${['AD', 'IL', 'CDU'].includes(party) ? 'à' : 'ao'} ${partyName(party)}`;

/** "28,7% ao PS, 26,3% à AD e 25,6% ao Chega": the poll's three largest modelled parties, as published (one decimal, as pollsters print them). */
export function pollTopThree(poll: NowcastPoll, parties: readonly string[]): string {
  const top = parties
    .filter(p => typeof poll.shares[p] === 'number')
    .sort((a, b) => poll.shares[b] - poll.shares[a])
    .slice(0, 3)
    .map(p => `${formatElectionNumber(poll.shares[p] * 100, 'pt', 1)}% ${partyTo(p)}`);
  return top.length > 1 ? `${top.slice(0, -1).join(', ')} e ${top.at(-1)}` : top.join('');
}

/** "A nova sondagem da Pitagórica para a CNN Portugal dá 28,7% ao PS, 26,3% à AD e 25,6% ao Chega (23 nov. a 18 dez., 804 entrevistas)." */
export function pollSentence(poll: NowcastPoll, parties: readonly string[], outlet: string | null, { lead }: { lead: string }): string {
  const span = poll.fieldwork_start && poll.fieldwork_start !== poll.fieldwork_end
    ? `${formatShortDate(poll.fieldwork_start, 'pt')} a ${formatShortDate(poll.fieldwork_end, 'pt')}`
    : formatShortDate(poll.fieldwork_end, 'pt');
  const sample = poll.sample_size ? `, ${formatElectionNumber(poll.sample_size, 'pt')} entrevistas` : '';
  return `${lead} ${ofPollster(poll.pollster)}${outlet ? ` para ${outlet}` : ''} dá ${pollTopThree(poll, parties)} (${span}${sample}).`;
}

/**
 * The polls the estimate holds that no post has named yet (by `handled`, the
 * keys of the posts made or stopped by hand), newest first, within
 * POLL_NEWS_DAYS of the estimate.
 */
export function newPolls(file: NowcastFile, handled: ReadonlySet<string>): NowcastPoll[] {
  const since = Date.parse(file.run.as_of) - POLL_NEWS_DAYS * DAY;
  const fresh = file.polls
    .filter(p => !handled.has(pollKey(p)) && Date.parse(p.fieldwork_end) >= since)
    .sort((a, b) => b.fieldwork_end.localeCompare(a.fieldwork_end) || a.pollster.localeCompare(b.pollster));
  // The first post ever names the latest poll only, not every poll of the last two weeks.
  return handled.size === 0 ? fresh.filter(p => p.fieldwork_end === fresh[0]?.fieldwork_end) : fresh;
}

/** The overview's standfirst, cut into its sentences (seats, majority, first place). */
export function ledeSentences(lede: string): string[] {
  return lede.split(/(?<=\.)\s+(?=[A-ZÁÉÍÓÚ])/).map(s => s.trim()).filter(Boolean);
}

export interface NowcastCardData {
  title: string;
  asOf: string;
  lastPoll: string;
  rows: Array<{ party: string; name: string; color: string; seats: number; lo: number; hi: number; before: number | null }>;
}

/**
 * The post for the polls the estimate took in since the last post, or null
 * when there are none. `outletOf` names the outlet from a poll's source link.
 */
export function nowcastPost({ file, overview, handled, outletOf }: {
  file: NowcastFile;
  overview: Pick<NowcastOverview, 'title' | 'lede' | 'rows'>;
  handled: ReadonlySet<string>;
  outletOf: (url: string | null) => string | null;
}): SocialPost | null {
  const fresh = newPolls(file, handled);
  if (fresh.length === 0) return null;
  const [newest] = fresh;
  const parties = file.parties;

  const paragraphs: Paragraph[] = [{ text: `${overview.title}.`, drop: null }];
  if (fresh.length <= 2) {
    fresh.forEach((poll, i) => paragraphs.push({
      text: pollSentence(poll, parties, outletOf(poll.source_url), { lead: i === 0 ? (fresh.length === 1 ? 'A nova sondagem' : 'A sondagem mais recente') : 'A sondagem' }),
      // The first poll stays; a second one goes first when the post is long.
      drop: i === 0 ? null : 1,
    }));
  } else {
    const names = [...new Set(fresh.map(p => ofPollster(p.pollster)))];
    const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} e ${names.at(-1)}`;
    paragraphs.push({ text: `Entraram na estimativa ${fresh.length} novas sondagens, ${list}.`, drop: null });
  }
  const [a, b, c] = overview.rows;
  if (a && b && c) {
    paragraphs.push({
      text: `A estimativa dá ${a.seats} deputados ${partyTo(a.party)}, ${b.seats} ${partyTo(b.party)} e ${c.seats} ${partyTo(c.party)}.`,
      drop: 3,
    });
  }
  const [, majority, first] = ledeSentences(overview.lede);
  if (first) paragraphs.push({ text: first, drop: 2 });
  if (majority) paragraphs.push({ text: majority, drop: 0 });

  const expires = lisbonInstant(file.run.as_of, 23 * 60 + 59) + NOWCAST_POST_LIFE_DAYS * DAY;
  const card: NowcastCardData = {
    title: overview.title,
    asOf: file.run.as_of,
    lastPoll: file.run.last_poll,
    rows: overview.rows.slice(0, 5).map(r => ({ party: r.party, name: partyName(r.party), color: (partyColors as Record<string, string>)[r.party] ?? '#8a8a8a', seats: r.seats, lo: r.lo, hi: r.hi, before: r.before })),
  };
  return {
    id: `legislativas-${newest.fieldwork_end}-${slugify(newest.pollster)}${fresh.length > 1 ? `-${fresh.length}` : ''}`,
    kind: 'nowcast',
    paragraphs,
    link: NOWCAST_PAGE,
    alt: `${overview.title}. O gráfico da estimativa de ${formatElectionShortDate(file.run.as_of, 'pt')} para as próximas legislativas mostra os deputados dos cinco maiores partidos, a margem de 90% e o resultado de 2025.`,
    card: { kind: 'nowcast', data: card },
    notBefore: new Date(Date.parse(file.run.as_of)).toISOString(),
    expiresAt: new Date(expires).toISOString(),
    // Every poll the estimate holds is behind the figures this post prints, so
    // once it goes out none of them is news again (the first post names only
    // the latest poll, and the others must not follow it as "new" an hour later).
    keys: [...new Set(file.polls.map(pollKey))],
    why: `The estimate of ${file.run.as_of} (run ${file.run.id}) took in ${fresh.length === 1 ? 'a poll' : `${fresh.length} polls`} no post has named: ${fresh.map(p => `${p.pollster}, fieldwork to ${p.fieldwork_end}`).join('; ')}.`,
  };
}
