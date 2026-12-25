/**
 * The page of all the municipalities: who won each last time, who is ahead in each now, and the ones
 * that always pick the country's winner. Pure functions over the published files; every sentence is a
 * rule with a fallback, tested on invented places (`hub.test.ts`), never on a live value.
 */
import { Art, art, partyName } from '@/lib/nowcast-copy';
import { FAVOURITE, type Lang } from './copy';
import { listedName } from './in-place';
import { cameFirst, shareIn } from './lists';
import type { MunicipalitiesEstimate, MunicipalityFile, MunicipalityIndex } from './types';

export interface HubRow {
  code: string;
  /** With its district where two places share the name. */
  name: string;
  slug: string;
  district: string;
  votes: number;
  /** Who won the last election here (both names in a tie, as in the files), and with what share (percent). */
  before: { party: string; share: number };
  /** Who is the likeliest to come first now, its chance, and whether that makes it the favourite; null without an estimate. */
  now: { party: string; p: number; favourite: boolean } | null;
  /** The country's winner came first here at every election since the first in the files. */
  bellwether: boolean;
}

/** One row a municipality, the most votes first. */
export function hubRows(index: MunicipalityIndex, files: readonly MunicipalityFile[], estimate: MunicipalitiesEstimate | null, lang: Lang): HubRow[] {
  const years = Object.keys(index.elections).sort();
  const last = years.at(-1)!;
  const slugs = new Map(index.places.map(p => [p[0], p[2]]));
  return files.map(file => {
    const vote = file.history[last];
    const share = shareIn(file, index.lists, cameFirst(vote.first)[0], last) ?? 0;
    const lead = Object.entries(estimate?.places[file.code]?.first ?? {}).sort((a, b) => b[1] - a[1])[0];
    return {
      code: file.code,
      name: listedName(file.name, file.district, lang),
      slug: slugs.get(file.code) ?? '',
      district: file.district,
      votes: vote.votes,
      before: { party: vote.first, share: share / 10 },
      now: lead ? { party: lead[0] === 'OTH' && file.other ? file.other.name : lead[0], p: lead[1], favourite: lead[1] >= FAVOURITE } : null,
      bellwether: years.every(y => file.history[y]?.first === index.first[y]),
    };
  }).sort((a, b) => b.votes - a.votes);
}

const count = (parties: readonly string[]) => {
  const n = new Map<string, number>();
  for (const p of parties) n.set(p, (n.get(p) ?? 0) + 1);
  return [...n.entries()].map(([party, places]) => ({ party, places })).sort((a, b) => b.places - a.places);
};

/** How many places each party won last time (a tie is nobody's), and in how many it is ahead now, most first. */
export const wonBefore = (rows: readonly HubRow[]) => count(rows.map(r => r.before.party).filter(p => cameFirst(p).length === 1));
export const aheadNow = (rows: readonly HubRow[]) => count(rows.flatMap(r => (r.now ? [r.now.party] : [])));

const and = (items: readonly string[], lang: Lang) =>
  (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} ${lang === 'pt' ? 'e' : 'and'} ${items.at(-1)}`);

/** The h1: the party that won most places last time, and how many it would win now. */
export function hubTitle(rows: readonly HubRow[], year: string, lang: Lang): string {
  const pt = lang === 'pt';
  const [won] = wonBefore(rows);
  const now = aheadNow(rows);
  if (!won) return pt ? 'Os concelhos' : 'The municipalities';
  if (now.length === 0) return pt ? `${Art(won.party)} ganhou em ${won.places} dos ${rows.length} concelhos em ${year}` : `${partyName(won.party)} won ${won.places} of the ${rows.length} municipalities in ${year}`;
  const today = now.find(n => n.party === won.party)?.places ?? 0;
  return pt
    ? `${Art(won.party)} ganhou em ${won.places} concelhos em ${year}. Hoje está à frente em ${today}`
    : `${partyName(won.party)} won ${won.places} municipalities in ${year}. Today it leads in ${today}`;
}

/** The standfirst: who is ahead where, and in how many places nobody is clearly ahead. */
export function hubLede(rows: readonly HubRow[], lang: Lang): string {
  const pt = lang === 'pt';
  const now = aheadNow(rows);
  if (now.length === 0) return pt ? 'Como votou cada concelho desde 2009 e o resultado em cada freguesia.' : 'How each municipality has voted since 2009 and the result in each parish.';
  const lead = and(now.map(({ party, places }, i) => {
    if (i > 0) return pt ? `${art(party)} em ${places}` : `${partyName(party)} in ${places}`;
    return pt ? `${art(party)} ficaria à frente em ${places} dos ${rows.length} concelhos` : `${partyName(party)} would lead in ${places} of the ${rows.length} municipalities`;
  }), lang);
  const open = rows.filter(r => r.now && !r.now.favourite).length;
  const tail = open === 0 ? '' : pt ? ` Em ${open}, a disputa está em aberto.` : ` In ${open} of them, the race is open.`;
  return pt ? `Se as legislativas fossem hoje, ${lead}.${tail}` : `If the election were held today, ${lead}.${tail}`;
}

/** The places that have always picked the country's winner: how many, and who leads in them now. */
export function bellwetherText(rows: readonly HubRow[], from: string, lang: Lang): { title: string; text: string } | null {
  const pt = lang === 'pt';
  const always = rows.filter(r => r.bellwether);
  if (always.length < 2) return null;
  const now = aheadNow(always);
  const lead = and(now.map(({ party, places }, i) => {
    if (i > 0) return pt ? `${art(party)} em ${places}` : `${partyName(party)} in ${places}`;
    return pt ? `${art(party)} está à frente em ${places}` : `${partyName(party)} leads in ${places}`;
  }), lang);
  return {
    title: pt ? `Há ${always.length} concelhos que votaram sempre em quem ganhou no país desde ${from}` : `${always.length} municipalities have backed the national winner at every election since ${from}`,
    text: now.length === 0 ? '' : pt ? `Nesses ${always.length} concelhos, hoje ${lead}.` : `Across those ${always.length} municipalities today, ${lead}.`,
  };
}
