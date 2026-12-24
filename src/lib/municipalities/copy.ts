/**
 * What a municipality's page says, each a rule over its figures with a fallback, so it still reads
 * right when the polls move. `copy.test.ts` holds the wording on invented places; no test and no
 * sentence pins a live value.
 */
import { Art, art, partyName } from '@/lib/nowcast-copy';
import { InPlace, inPlace } from './in-place';
import type { MunicipalityFile, ParishVote, PlaceEstimate } from './types';

export type Lang = 'pt' | 'en';

export interface Chance { party: string; p: number }

const FEMININE = new Set(['AD', 'IL', 'CDU']);
const and = (items: readonly string[], lang: Lang) =>
  (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} ${lang === 'pt' ? 'e' : 'and'} ${items.at(-1)}`);

/** Lists in the order of their chance of coming first; `other` names the place's largest other list. */
export function chances(place: PlaceEstimate, other?: string): Chance[] {
  return Object.entries(place.first)
    .map(([party, p]) => ({ party: party === 'OTH' && other ? other : party, p }))
    .sort((a, b) => b.p - a.p);
}

/** From these odds up, one party "would come first"; from the second line up it is the favourite; below, two contend. */
const SURE = 0.95;
const FAVOURITE = 0.7;
/** A third party is in the race from here. */
const THIRD = 0.12;

/** The page's h1: the place, then who can come first in it. */
export function municipalityTitle(place: Pick<MunicipalityFile, 'name' | 'district'>, race: readonly Chance[], lang: Lang): string {
  const where = InPlace(place.name, place.district, lang);
  const [a, b, c] = race;
  if (!a) return place.name;
  const pt = lang === 'pt';
  if (a.p >= SURE) return pt ? `${where}, ${art(a.party)} ficaria em primeiro` : `${where}, ${partyName(a.party)} would come first`;
  if (c && c.p >= THIRD) return pt ? `${where}, três partidos podem ficar em primeiro` : `${where}, three parties could come first`;
  if (a.p >= FAVOURITE || !b) {
    return pt ? `${where}, ${art(a.party)} é ${FEMININE.has(a.party) ? 'favorita' : 'favorito'}` : `${where}, ${partyName(a.party)} is the favourite`;
  }
  return pt ? `${where}, ${art(a.party)} e ${art(b.party)} disputam o primeiro lugar` : `${where}, ${partyName(a.party)} and ${partyName(b.party)} compete for first place`;
}

/** Whole numbers out of a hundred, rounded as the table under them prints them: they may add up to 99 or 101. */
const outOfHundred = (race: readonly Chance[]): Chance[] => race.map(r => ({ party: r.party, p: Math.round(r.p * 100) }));

/** The standfirst: the race out of a hundred possible results, then who won last time. */
export function municipalityLede(race: readonly Chance[], last: { year: string; first: string; share: number }, lang: Lang): string {
  const pt = lang === 'pt';
  const shown = outOfHundred(race).filter(r => r.p >= 1).slice(0, 3);
  const share = `${Math.round(last.share / 10)}%`;
  const before = pt ? `Em ${last.year} ganhou ${art(last.first)}, com ${share}.` : `${partyName(last.first)} won in ${last.year}, with ${share}.`;
  const [a, ...others] = shown;
  if (!a) return before;
  if (race[0].p > 0.99) {
    return pt
      ? `Se as legislativas fossem hoje, ${art(a.party)} ficaria em primeiro em quase todos os resultados possíveis. ${before}`
      : `If the election were held today, ${partyName(a.party)} would come first in almost every possible result. ${before}`;
  }
  const rest = others.map(o => (pt ? `${art(o.party)} em ${o.p}` : `${partyName(o.party)} in ${o.p}`));
  return pt
    ? `Se as legislativas fossem hoje, ${and([`${art(a.party)} ficaria em primeiro em ${a.p} de cada 100 resultados possíveis`, ...rest], lang)}. ${before}`
    : `If the election were held today, ${and([`${partyName(a.party)} would come first in ${a.p} out of 100 possible results`, ...rest], lang)}. ${before}`;
}

const TIMES: Record<Lang, string[]> = {
  pt: ['', 'uma', 'duas', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove'],
  en: ['', 'once', 'twice', 'three times', 'four times', 'five times', 'six times', 'seven times', 'eight times', 'nine times'],
};

/** What a place's winners since the first election say: always the same, always the country's, a new one, or how often each. */
export function historyTitle(first: Record<string, string>, country: Record<string, string>, lang: Lang): string {
  const pt = lang === 'pt';
  const years = Object.keys(first).sort();
  const [from, last] = [years[0], years.at(-1)!];
  const winners = years.map(y => first[y]);
  const now = winners.at(-1)!;
  if (new Set(winners).size === 1) {
    if (now === 'AD') return pt ? `Desde ${from}, o PSD ganhou sempre aqui, com ou sem o CDS` : `The PSD, with or without the CDS, has won every election here since ${from}`;
    return pt ? `Desde ${from}, ${art(now)} ganhou sempre aqui` : `${partyName(now)} has won every election here since ${from}`;
  }
  if (years.every(y => first[y] === country[y])) {
    return pt ? `Desde ${from}, quem ganha aqui ganha no país` : `Since ${from}, whoever wins here wins nationally`;
  }
  if (!winners.slice(0, -1).includes(now)) {
    if (now === 'CH') return pt ? `Em ${last}, o Chega ganhou aqui pela primeira vez` : `Chega won here for the first time in ${last}`;
    return pt ? `Em ${last}, ${art(now)} ganhou aqui pela primeira vez desde ${from}` : `${partyName(now)} won here in ${last} for the first time since ${from}`;
  }
  const count = [...new Set(winners)].map(party => ({ party, n: winners.filter(w => w === party).length })).sort((a, b) => b.n - a.n);
  const [a, ...others] = count;
  return pt
    ? `Desde ${from}, ${and([`${art(a.party)} ganhou aqui ${TIMES.pt[a.n]} ${a.n === 1 ? 'vez' : 'vezes'}`, ...others.map(o => `${art(o.party)} ${TIMES.pt[o.n]}`)], lang)}`
    : `Since ${from}, ${and([`${partyName(a.party)} has won here ${TIMES.en[a.n]}`, ...others.map(o => `${partyName(o.party)} ${TIMES.en[o.n]}`)], lang)}`;
}

/** "A AD ganhou em 22 das 27 freguesias, o Chega em 5". */
export function parishesTitle(parishes: readonly ParishVote[], lang: Lang): string {
  const pt = lang === 'pt';
  const count = new Map<string, number>();
  for (const p of parishes) count.set(p[4], (count.get(p[4]) ?? 0) + 1);
  const [a, ...others] = [...count.entries()].map(([party, n]) => ({ party, n })).sort((x, y) => y.n - x.n);
  if (!a) return pt ? 'As freguesias' : 'The parishes';
  if (others.length === 0) {
    if (a.n === 2) return pt ? `${Art(a.party)} ganhou nas duas freguesias` : `${partyName(a.party)} won in both parishes`;
    return pt
      ? `${Art(a.party)} ganhou em todas as ${a.n} freguesias`
      : `${partyName(a.party)} won in all ${a.n} parishes`;
  }
  return pt
    ? `${Art(a.party)} ganhou em ${a.n} das ${parishes.length} freguesias, ${and(others.map(o => `${art(o.party)} em ${o.n}`), lang)}`
    : `${partyName(a.party)} won in ${a.n} of the ${parishes.length} parishes, ${and(others.map(o => `${partyName(o.party)} in ${o.n}`), lang)}`;
}

/** Gaps smaller than this many tenths of a point are not worth a word. */
const GAP_SHOWN = 10;

/** The vote against what the inhabitants suggest: "AD 4,5 pontos abaixo, Chega 1,9 acima"; null when nothing stands out. */
export function beyondPeople(gaps: Record<string, number>, lang: Lang): string | null {
  const pt = lang === 'pt';
  const shown = Object.entries(gaps).filter(([, v]) => Math.abs(v) >= GAP_SHOWN).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 3);
  if (shown.length === 0) return null;
  const size = (v: number) => (Math.abs(v) / 10).toLocaleString(pt ? 'pt-PT' : 'en-GB', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return shown
    .map(([party, v], i) => `${partyName(party)} ${size(v)}${i === 0 ? (pt ? ' pontos' : ' points') : ''} ${v > 0 ? (pt ? 'acima' : 'above') : (pt ? 'abaixo' : 'below')}`)
    .join(', ');
}

/** The parties a place's chart draws: those that came first or second at least once, the last vote's order, five at most. */
export function chartParties(file: Pick<MunicipalityFile, 'history'>, lists: readonly string[]): string[] {
  const seen = new Set<string>();
  const parties = lists.slice(0, 8);
  for (const vote of Object.values(file.history)) {
    parties.map((party, k) => ({ party, v: vote.share[k] })).sort((a, b) => b.v - a.v).slice(0, 2).forEach(r => seen.add(r.party));
  }
  const last = file.history[Object.keys(file.history).sort().at(-1)!].share;
  const rank = (party: string) => last[lists.indexOf(party)];
  // The three largest of the last election are always there: they are the race of today's estimate.
  [...parties].sort((a, b) => rank(b) - rank(a)).slice(0, 3).forEach(party => seen.add(party));
  return [...seen].sort((a, b) => rank(b) - rank(a)).slice(0, 5);
}

/** The page's document title (the site's suffix is added by siteTitle) and description. */
export function headText(place: Pick<MunicipalityFile, 'name' | 'district'>, lang: Lang): { title: string; description: string } {
  const where = inPlace(place.name, place.district, lang);
  return lang === 'pt'
    ? {
      title: `Próximas legislativas ${where}`,
      description: `Quem ficaria em primeiro ${where} se as legislativas fossem hoje, como o concelho vota desde 2009 e o resultado em cada freguesia.`,
    }
    : {
      title: `Next parliamentary election ${where}`,
      description: `Who would come first ${where} if the election were held today, how the municipality has voted since 2009 and the result in each parish.`,
    };
}
