/**
 * What a municipality's page says, each a rule over its figures with a fallback, so it still reads
 * right when the polls move. `copy.test.ts` holds the wording on invented places; no test and no
 * sentence pins a live value.
 */
import { Art, art, deArt, partyName } from '@/lib/nowcast-copy';
import { inListedPlace, InPlace } from './in-place';
import { cameFirst, shareIn } from './lists';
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

/** From these odds up, one party "would come first"; from the second line up it is the favourite; below, the race is open, here and on the page of all the municipalities. */
const SURE = 0.95;
export const FAVOURITE = 0.7;
/** In an open race, a third party contends from here. */
const THIRD = 0.12;

/** The page's h1: the place, then who can come first in it. */
export function municipalityTitle(place: Pick<MunicipalityFile, 'name' | 'district'>, race: readonly Chance[], lang: Lang): string {
  const where = InPlace(place.name, place.district, lang);
  const [a, b, c] = race;
  if (!a) return place.name;
  const pt = lang === 'pt';
  if (a.p >= SURE) return pt ? `${where}, ${art(a.party)} ficaria em primeiro` : `${where}, ${partyName(a.party)} would come first`;
  if (a.p >= FAVOURITE || !b) {
    return pt ? `${where}, ${art(a.party)} é ${FEMININE.has(a.party) ? 'favorita' : 'favorito'}` : `${where}, ${partyName(a.party)} is the favourite`;
  }
  if (c && c.p >= THIRD) return pt ? `${where}, três partidos podem ficar em primeiro` : `${where}, three parties could come first`;
  return pt ? `${where}, ${art(a.party)} e ${art(b.party)} disputam o primeiro lugar` : `${where}, ${partyName(a.party)} and ${partyName(b.party)} compete for first place`;
}

/** Who won the last election, or who tied, and with how much (in tenths of a point): "Em 2025 ganhou a AD, com 35%". */
export function wonWords(last: { year: string; first: string; share: number }, lang: Lang, unit = ''): string {
  const pt = lang === 'pt';
  const lists = cameFirst(last.first);
  const size = `${Math.round(last.share / 10)}%${unit}`;
  if (lists.length > 1) {
    return pt ? `Em ${last.year} empataram ${and(lists.map(art), lang)}, com ${size} cada um` : `${and(lists.map(partyName), lang)} tied in ${last.year}, with ${size} each`;
  }
  return pt ? `Em ${last.year} ganhou ${art(last.first)}, com ${size}` : `${partyName(last.first)} won in ${last.year}, with ${size}`;
}

/** Whole numbers out of a hundred, rounded as the table under them prints them: they may add up to 99 or 101. */
const outOfHundred = (race: readonly Chance[]): Chance[] => race.map(r => ({ party: r.party, p: Math.round(r.p * 100) }));

/** The standfirst: the race out of a hundred possible results, then who won last time. */
export function municipalityLede(race: readonly Chance[], last: { year: string; first: string; share: number }, lang: Lang): string {
  const pt = lang === 'pt';
  const shown = outOfHundred(race).filter(r => r.p >= 1).slice(0, 3);
  const before = `${wonWords(last, lang)}.`;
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

const CARDINAL: Record<Lang, string[]> = {
  pt: ['', 'uma', 'duas', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove'],
  en: ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'],
};
/** A list's wins, most first. A tie is nobody's win. */
const wins = (firsts: readonly string[]) => {
  const won = firsts.filter(first => cameFirst(first).length === 1);
  return [...new Set(won)].map(party => ({ party, n: won.filter(w => w === party).length })).sort((a, b) => b.n - a.n);
};

/** What a place's winners since the first election say: always the same, always the country's, a new one, or how often each. */
export function historyTitle(first: Record<string, string>, country: Record<string, string>, lang: Lang): string {
  const pt = lang === 'pt';
  const years = Object.keys(first).sort();
  const [from, last] = [years[0], years.at(-1)!];
  const now = first[last];
  const ties = years.filter(y => cameFirst(first[y]).length > 1);
  if (years.every(y => first[y] === now) && ties.length === 0) {
    if (now === 'AD') return pt ? `Desde ${from}, o PSD ganhou sempre aqui, com ou sem o CDS` : `The PSD, with or without the CDS, has won every election here since ${from}`;
    return pt ? `Desde ${from}, ${art(now)} ganhou sempre aqui` : `${partyName(now)} has won every election here since ${from}`;
  }
  if (years.every(y => first[y] === country[y])) {
    return pt ? `Desde ${from}, quem ganhou aqui ganhou sempre no país` : `Since ${from}, whoever won here has always won nationally`;
  }
  const before = new Set(years.slice(0, -1).flatMap(y => cameFirst(first[y])));
  if (!ties.includes(last) && !before.has(now)) {
    if (now === 'CH') return pt ? `Em ${last}, o Chega ganhou aqui pela primeira vez` : `Chega won here for the first time in ${last}`;
    const n = years.length - 1;
    if (before.size === 1 && n > 1) {
      const [party] = before;
      return pt ? `Em ${last}, ${art(now)} ganhou aqui, depois de ${CARDINAL.pt[n]} vitórias seguidas ${deArt(party)}` : `${partyName(now)} won here in ${last}, after ${CARDINAL.en[n]} straight ${partyName(party)} wins`;
    }
    return pt ? `Em ${last}, ${art(now)} ganhou aqui pela primeira vez em ${CARDINAL.pt[years.length]} eleições` : `${partyName(now)} won here in ${last} for the first time in ${CARDINAL.en[years.length]} elections`;
  }
  const [a, ...others] = wins(years.map(y => first[y]));
  if (!a) return pt ? `Os resultados desde ${from}` : `The results since ${from}`;
  const tied = ties.length === 0 ? ''
    : pt ? `, com ${ties.length === 1 ? 'um empate' : 'empates'} em ${and(ties, lang)}` : `, with ${ties.length === 1 ? 'a tie' : 'ties'} in ${and(ties, lang)}`;
  return pt
    ? `Desde ${from}, ${and([`${art(a.party)} ganhou aqui ${TIMES.pt[a.n]} ${a.n === 1 ? 'vez' : 'vezes'}`, ...others.map(o => `${art(o.party)} ${TIMES.pt[o.n]}`)], lang)}${tied}`
    : `Since ${from}, ${and([`${partyName(a.party)} has won here ${TIMES.en[a.n]}`, ...others.map(o => `${partyName(o.party)} ${TIMES.en[o.n]}`)], lang)}${tied}`;
}

/**
 * The elections in which PSD and CDS stood apart and, added up as the chart adds them, had more votes
 * than the list that came first: without this the chart seems to contradict its heading. Null when there are none.
 */
export function addedUpLine(file: Pick<MunicipalityFile, 'history' | 'other'>, lists: readonly string[], lang: Lang): string | null {
  const share = (list: string, year: string) => shareIn(file, lists, list, year) ?? 0;
  const years = Object.keys(file.history).sort().filter(year =>
    cameFirst(file.history[year].first).some(list => list !== 'AD' && share('AD', year) > share(list, year)));
  if (years.length === 0) return null;
  return lang === 'pt'
    ? `Em ${and(years, lang)}, PSD e CDS concorreram separados e, somados, tiveram mais votos do que quem ficou em primeiro.`
    : `In ${and(years, lang)}, PSD and CDS stood separately and, added together, had more votes than the list that came first.`;
}

/** "A AD ganhou em 22 das 27 freguesias, o Chega em 5". */
export function parishesTitle(parishes: readonly ParishVote[], lang: Lang): string {
  const pt = lang === 'pt';
  const [a, ...others] = wins(parishes.map(p => p[4]));
  if (!a) return pt ? 'As freguesias' : 'The parishes';
  const ties = parishes.filter(p => cameFirst(p[4]).length > 1).length;
  if (others.length === 0 && ties === 0) {
    if (a.n === 2) return pt ? `${Art(a.party)} ganhou nas duas freguesias` : `${partyName(a.party)} won in both parishes`;
    return pt
      ? `${Art(a.party)} ganhou em todas as ${a.n} freguesias`
      : `${partyName(a.party)} won in all ${a.n} parishes`;
  }
  if (parishes.length === 2 && ties === 0) {
    const [b] = others;
    return pt ? `${Art(a.party)} ganhou numa das duas freguesias e ${art(b.party)} na outra` : `${partyName(a.party)} won in one of the two parishes and ${partyName(b.party)} in the other`;
  }
  const rest = others.length === 0 ? '' : `, ${and(others.map(o => (pt ? `${art(o.party)} em ${o.n}` : `${partyName(o.party)} in ${o.n}`)), lang)}`;
  const tied = ties === 0 ? '' : pt ? `, com ${ties === 1 ? 'um empate' : `${ties} empates`}` : `, with ${ties === 1 ? 'one tie' : `${ties} ties`}`;
  return pt
    ? `${Art(a.party)} ganhou em ${a.n} das ${parishes.length} freguesias${rest}${tied}`
    : `${partyName(a.party)} won in ${a.n} of the ${parishes.length} parishes${rest}${tied}`;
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

/** A place's lists by their share in one election, largest first: the eight parties and its largest other list. */
export function ranked(file: Pick<MunicipalityFile, 'history' | 'other'>, lists: readonly string[], year: string): string[] {
  const share = (list: string) => shareIn(file, lists, list, year) ?? 0;
  return [...lists.slice(0, 8), ...(file.other ? [file.other.name] : [])].sort((a, b) => share(b) - share(a));
}

/** The lists a place's chart draws: those that came first or second at least once, the last vote's order, five at most. */
export function chartParties(file: Pick<MunicipalityFile, 'history' | 'other'>, lists: readonly string[]): string[] {
  const years = Object.keys(file.history).sort();
  const now = ranked(file, lists, years.at(-1)!);
  // The three largest of the last election are always there: they are the race of today's estimate.
  const seen = new Set([...years.flatMap(year => ranked(file, lists, year).slice(0, 2)), ...now.slice(0, 3)]);
  return now.filter(list => seen.has(list)).slice(0, 5);
}

/** The longest title that still fits a search result with the site's suffix after it. */
const TITLE_MAX = 55;

/** The page's document title (the site's suffix is added by siteTitle) and description. */
export function headText(place: Pick<MunicipalityFile, 'name' | 'district'>, lang: Lang): { title: string; description: string } {
  const where = inListedPlace(place.name, place.district, lang);
  if (lang === 'pt') {
    return {
      title: `Próximas legislativas ${where}`,
      description: `Quem ficaria em primeiro ${where} se as legislativas fossem hoje, como o concelho vota desde 2009 e o resultado em cada freguesia.`,
    };
  }
  const title = `Next parliamentary election ${where}`;
  return {
    title: title.length <= TITLE_MAX ? title : `Next election ${where}`,
    description: `Who would come first ${where} if the election were held today, how the municipality has voted since 2009 and the result in each parish.`,
  };
}
