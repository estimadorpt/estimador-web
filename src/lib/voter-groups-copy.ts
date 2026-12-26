/**
 * The words of "Quem votou em quem". The headings follow the table by rule, so a new file rewrites
 * them, and a lead that is not clear of the margin is never told as a win.
 */
import { formatElectionNumber } from './election-display';
import { Art, art, deArt, partyName } from './nowcast-copy';
import { circleName } from './simulator/circle-names';
import { ABSTENTION } from './simulator/engine';
import {
  ALL, COUNTRY, REST, electorates, readGroup,
  type Group, type GroupReading, type Level, type Sex, type VoterGroups,
} from './voter-groups';

export type Locale = 'pt' | 'en';
type Words = { pt: string; en: string };

export const SEX_WORDS: Record<Sex, Words> = {
  all: { pt: 'Homens e mulheres', en: 'Men and women' },
  women: { pt: 'Mulheres', en: 'Women' },
  men: { pt: 'Homens', en: 'Men' },
};
export const LEVEL_WORDS: Record<Level, Words> = {
  all: { pt: 'com qualquer escolaridade', en: 'with any level of education' },
  basic: { pt: 'com o 9.º ano ou menos', en: 'with up to 9 years of schooling' },
  secondary: { pt: 'com o secundário', en: 'with secondary education' },
  tertiary: { pt: 'com curso superior', en: 'with a degree' },
};
/** The same over the grid's columns. */
export const LEVEL_HEADS: Record<Level, Words> = {
  all: { pt: 'Todos', en: 'All' },
  basic: { pt: 'Até ao 9.º ano', en: 'Up to 9th year' },
  secondary: { pt: '12.º ano', en: '12th year' },
  tertiary: { pt: 'Curso superior', en: 'Degree' },
};

const ends = (band: string): [number, number | null] => {
  const [from, to] = band.replace('+', '-').split('-').map(Number);
  return [from, to || null];
};

/** "25–34", "65 ou mais": a row or a column head. */
export function bandHead(band: string, locale: Locale): string {
  const [from, to] = ends(band);
  return to ? `${from}–${to}` : locale === 'pt' ? `${from} ou mais` : `${from} or over`;
}

/** "de 25 a 34 anos", "com 65 ou mais anos", "de todas as idades". */
export function bandWords(band: string, locale: Locale): string {
  if (band === ALL) return locale === 'pt' ? 'de todas as idades' : 'of all ages';
  const [from, to] = ends(band);
  if (locale === 'pt') return to ? `de ${from} a ${to} anos` : `com ${from} ou mais anos`;
  return to ? `aged ${from} to ${to}` : `aged ${from} or over`;
}

const IN: Record<string, Words> = {
  [COUNTRY]: { pt: 'em todo o país', en: 'across the country' },
  Guarda: { pt: 'no distrito da Guarda', en: 'in the Guarda district' },
  Porto: { pt: 'no distrito do Porto', en: 'in the Porto district' },
  Açores: { pt: 'nos Açores', en: 'in the Azores' },
  Madeira: { pt: 'na Madeira', en: 'in Madeira' },
};

/** "em todo o país", "no distrito de Setúbal", "na Madeira". */
export function placeWords(place: string, locale: Locale): string {
  return IN[place]?.[locale] ?? (locale === 'pt' ? `no distrito de ${place}` : `in the ${circleName(place, 'en')} district`);
}

/** "Mulheres de 25 a 34 anos com curso superior"; what is left at "all" is not said. */
export function groupName(g: Group, locale: Locale): string {
  const parts = [SEX_WORDS[g.sex][locale], g.band === ALL ? '' : bandWords(g.band, locale), g.edu === ALL ? '' : LEVEL_WORDS[g.edu][locale]];
  return parts.filter(Boolean).join(' ');
}

/** A row's name: the party, the rest of the ballots, or who stayed at home. */
export function optionName(list: string, locale: Locale): string {
  if (list === ALL) return locale === 'pt' ? 'Todos os votos' : 'All votes';
  if (list === REST) return locale === 'pt' ? 'Outros, brancos e nulos' : 'Others, blank and spoilt';
  if (list === ABSTENTION) return locale === 'pt' ? 'Não votaram' : 'Did not vote';
  return partyName(list);
}

const inList = (items: string[], and: string) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} ${and} ${items[items.length - 1]}`);

/** "entre os 25 e os 44 anos", "até aos 34 anos", "a partir dos 65 anos". */
function runWords(from: string, to: string, first: string, locale: Locale, voters = false): string {
  const [start] = ends(from);
  const [, end] = ends(to);
  if (end == null) return locale === 'pt' ? `a partir dos ${start} anos` : `among voters aged ${start} or over`;
  if (from === first && to !== first) return locale === 'pt' ? `até aos ${end} anos` : `among voters aged up to ${end}`;
  if (locale === 'pt' && voters) return `entre os eleitores dos ${start} aos ${end} anos`;
  return locale === 'pt' ? `entre os ${start} e os ${end} anos` : `among voters aged ${start} to ${end}`;
}

interface Run { list: string; second: string; clear: boolean; from: string; to: string }

/** The ages in a row that one party led, apart where the lead is not clear. */
export function ageRuns(v: VoterGroups): Run[] {
  const runs: Run[] = [];
  for (const band of v.bands) {
    const r = readGroup(v, { sex: ALL, band, edu: ALL });
    const [a, b] = r.parties.map(p => p.list);
    const last = runs[runs.length - 1];
    if (last && last.list === a && last.clear === r.clear && (r.clear || last.second === b)) last.to = band;
    else runs.push({ list: a, second: b, clear: r.clear, from: band, to: band });
  }
  return runs;
}

const winnerOf = (v: VoterGroups) => readGroup(v, { sex: ALL, band: ALL, edu: ALL }).parties[0].list;

/** The ages each party other than the country's winner clearly led: "O Chega ganhou entre os eleitores dos 25 aos 44 anos e o PS a partir dos 65 anos". */
export function pageTitle(v: VoterGroups, locale: Locale): string {
  const pt = locale === 'pt';
  const winner = winnerOf(v);
  const others = ageRuns(v).filter(r => r.clear && r.list !== winner);
  if (others.length === 0) return pt ? 'Quem votou em quem nas legislativas de 2025' : 'Who voted for whom in the 2025 election';
  const and = pt ? 'e' : 'and';
  const said = Array.from(new Set(others.map(r => r.list))).map((list, i) => {
    const ages = inList(others.filter(r => r.list === list).map(r => runWords(r.from, r.to, v.bands[0], locale, true)), and);
    if (pt) return `${i === 0 ? `${Art(list)} ganhou` : art(list)} ${ages}`;
    return `${partyName(list)} ${i === 0 ? 'won ' : ''}${ages}`;
  });
  return inList(said, and);
}

/** The winner's own ages, and the ages where the lead is within the margin. */
export function pageLede(v: VoterGroups, locale: Locale): string {
  const pt = locale === 'pt';
  const winner = winnerOf(v);
  const runs = ageRuns(v);
  const own = runs.filter(r => r.clear && r.list === winner).map(r => runWords(r.from, r.to, v.bands[0], locale));
  const near = runs.filter(r => !r.clear).map(r => ({ ...r, ages: runWords(r.from, r.to, '', locale) }));
  const pairs = near.map(r => `${r.ages} (${partyName(r.list)} ${pt ? 'e' : 'and'} ${partyName(r.second)})`);
  const close = near.length === 0 ? [] : near.length > 1
    ? [pt ? `A diferença está dentro da margem ${inList(pairs, 'e')}.` : `The gap is within the margin ${inList(pairs, 'and')}.`]
    : near.map(r => {
      const ages = `${r.ages.charAt(0).toUpperCase()}${r.ages.slice(1)}`;
      return pt
        ? `${ages}, a diferença entre ${art(r.list)} e ${art(r.second)} está dentro da margem.`
        : `${ages}, the gap between ${partyName(r.list)} and ${partyName(r.second)} is within the margin.`;
    });
  const first = own.length === 0 ? [] : [pt
    ? `${Art(winner)}, que venceu as eleições de 2025, ficou à frente ${inList(own, 'e')}.`
    : `${partyName(winner)}, which won the 2025 election, led ${inList(own, 'and')}.`];
  return [...first, ...close, pt ? 'Escolhe um grupo para ver como votou.' : 'Pick a group to see how they voted.'].join(' ');
}

export const whole = (share: number, locale: Locale) => (100 * share < 0.5 ? '<1' : formatElectionNumber(100 * share, locale));

/** What the group did, in a sentence: who was ahead, or the two parties whose gap is within the margin. */
export function groupFinding(r: GroupReading, locale: Locale): string {
  const [a, b] = r.parties;
  const [x, y] = [a, b].map(p => `${whole(p.share, locale)}%`);
  if (locale === 'pt') {
    return r.clear
      ? `${Art(a.list)} ficou à frente com ${x} dos votos. ${Art(b.list)} teve ${y}.`
      : `${Art(a.list)} teve ${x} dos votos e ${art(b.list)} ${y}. A diferença está dentro da margem.`;
  }
  return r.clear
    ? `${partyName(a.list)} led with ${x} of the vote. ${partyName(b.list)} took ${y}.`
    : `${partyName(a.list)} took ${x} of the vote and ${partyName(b.list)} ${y}. The gap is within the margin.`;
}

/** Who stayed at home, beside the whole place. */
export function awayWords(r: GroupReading, place: string, locale: Locale): string {
  const { share, low, high, place: all } = r.away;
  const [n, lo, hi, there] = [share, low, high, all].map(x => whole(x, locale));
  const same = hi === lo;
  const where = place === COUNTRY ? (locale === 'pt' ? 'No país' : 'Across the country') : (locale === 'pt' ? 'No círculo' : 'Across the district');
  if (locale === 'pt') return same ? `Em cada 100 cidadãos portugueses com 18 ou mais anos, ${n} não votaram.` : `Neste grupo, ${n} em cada 100 pessoas não votaram (${lo} a ${hi}). ${where} foram ${there}.`;
  return same ? `Of every 100 Portuguese citizens aged 18 or over, ${n} did not vote.` : `In this group, ${n} in 100 did not vote (${lo} to ${hi}). ${where}, the figure was ${there}.`;
}

/** Levels of education in a row, as the end of "todos os grupos entre os 25 e os 44 anos …"; nothing for all of them. */
const LEVEL_RUN: Record<string, Words> = {
  basic: { pt: ' com o 9.º ano ou menos', en: ' with up to 9 years of schooling' },
  secondary: { pt: ' com o secundário', en: ' with secondary education' },
  tertiary: { pt: ' com curso superior', en: ' with a degree' },
  'basic secondary': { pt: ' sem curso superior', en: ' without a degree' },
  'secondary tertiary': { pt: ' com o secundário ou mais', en: ' with at least secondary education' },
};

/**
 * The grid's heading: the largest block of it (ages in a row by levels in a row, men and women alike)
 * where one party clearly led every group. Between blocks of one size, somebody other than the place's winner.
 */
export function gridTitle(v: VoterGroups, place: string, locale: Locale): string {
  const pt = locale === 'pt';
  const winner = readGroup(v, { sex: ALL, band: ALL, edu: ALL }, place).parties[0].list;
  const ahead = v.bands.map(band => v.levels.map(edu => {
    const lists = v.sexes.map(sex => readGroup(v, { sex, band, edu } as Group, place)).map(r => (r.clear ? r.parties[0].list : ''));
    return lists.every(l => l === lists[0]) ? lists[0] : '';
  }));
  let best = { size: 1, list: '', ages: [0, 0], levels: [0, 0] };
  v.bands.forEach((_, a) => v.levels.forEach((__, e) => {
    const list = ahead[a][e];
    if (!list) return;
    for (let to = e; to < v.levels.length && ahead[a][to] === list; to += 1) {
      let end = a;
      while (end + 1 < v.bands.length && ahead[end + 1].slice(e, to + 1).every(l => l === list)) end += 1;
      const size = (end - a + 1) * (to - e + 1);
      if (size > best.size || (size === best.size && best.list === winner && list !== winner)) best = { size, list, ages: [a, end], levels: [e, to] };
    }
  }));
  const where = place === COUNTRY ? '' : placeWords(place, locale);
  if (!best.list) {
    return pt ? `Quem ficou à frente em cada grupo${where && ` ${where}`}` : `Who led in each group${where && ` ${where}`}`;
  }
  const levels = LEVEL_RUN[v.levels.slice(best.levels[0], best.levels[1] + 1).join(' ')]?.[locale] ?? '';
  const [from, to] = best.ages.map(i => v.bands[i]);
  const [start, , end] = [...ends(from), ends(to)[1]];
  const ages = from === v.bands[0] && end == null ? ''
    : pt ? ` ${runWords(from, to, v.bands[0], 'pt')}`
      : end == null ? ` aged ${start} or over` : ` aged ${start} to ${end}`;
  const said = pt
    ? `${where ? art(best.list) : Art(best.list)} ficou à frente em todos os grupos${ages}${levels}`
    : `${partyName(best.list)} led in every group${ages}${levels}`;
  return where ? `${where.charAt(0).toUpperCase()}${where.slice(1)}, ${said}` : said;
}

/** The party of at least a tenth of the vote whose votes lean most to one age: "Em cada 100 votos do PS, 46 vieram de pessoas com 65 ou mais anos". */
export function electorateTitle(v: VoterGroups, locale: Locale): string {
  const [everyone, ...rows] = electorates(v);
  const share = new Map(readGroup(v, { sex: ALL, band: ALL, edu: ALL }).parties.map(p => [p.list, p.share]));
  let best = { list: '', band: '', part: 0, excess: -1 };
  for (const row of rows.filter(r => (share.get(r.list) ?? 0) >= 0.1)) {
    v.bands.forEach((band, i) => {
      const excess = row.parts[i].share - everyone.parts[i].share;
      if (excess > best.excess) best = { list: row.list, band, part: row.parts[i].share, excess };
    });
  }
  const n = whole(best.part, locale);
  return locale === 'pt'
    ? `Em cada 100 votos ${deArt(best.list)}, ${n} vieram de pessoas ${bandWords(best.band, 'pt')}`
    : `Of every 100 votes for ${partyName(best.list)}, ${n} came from people ${bandWords(best.band, 'en')}`;
}
