/**
 * The live nowcast's headings, written from the figures every time the daily job runs.
 * Each is a rule with a fallback that still reads right when the polls move; none pins a
 * value. Portuguese reads like a newspaper (PT-PT), English like en-GB.
 */

export type NowcastLocale = 'pt' | 'en';

/** The name a reader knows: Chega and Livre in full, the others by their usual letters. */
export function partyName(party: string): string {
  return ({ CH: 'Chega', L: 'Livre' } as Record<string, string>)[party] ?? party;
}

const FEMININE = new Set(['AD', 'IL', 'CDU']);
/** "o PS", "a AD". */
export const art = (p: string) => `${FEMININE.has(p) ? 'a' : 'o'} ${partyName(p)}`;
/** "O PS", "A AD". */
export const Art = (p: string) => `${FEMININE.has(p) ? 'A' : 'O'} ${partyName(p)}`;
/** "do PS", "da AD". */
export const deArt = (p: string) => `${FEMININE.has(p) ? 'da' : 'do'} ${partyName(p)}`;
/** "ao PS", "à AD". */
export const aArt = (p: string) => `${FEMININE.has(p) ? 'à' : 'ao'} ${partyName(p)}`;

/** Pollster names with their article in Portuguese: "a Intercampus", "o ICS/ISCTE". */
const MASCULINE_POLLSTERS = /^(ICS|CESOP)/;
export const pollsterArt = (name: string) => `${MASCULINE_POLLSTERS.test(name) ? 'o' : 'a'} ${name}`;
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const andList = (items: readonly string[], locale: NowcastLocale) => {
  const and = locale === 'pt' ? ' e ' : ' and ';
  return items.length > 1 ? `${items.slice(0, -1).join(', ')}${and}${items.at(-1)}` : items.join('');
};
const orList = (items: readonly string[], locale: NowcastLocale) => {
  const or = locale === 'pt' ? ' ou ' : ' or ';
  return items.length > 1 ? `${items.slice(0, -1).join(', ')}${or}${items.at(-1)}` : items.join('');
};
const pctText = (p: number, locale: NowcastLocale) =>
  p > 0.99 ? (locale === 'pt' ? 'mais de 99%' : 'over 99%')
    : p < 0.01 ? (locale === 'pt' ? 'menos de 1%' : 'under 1%')
      : `${Math.round(p * 100)}%`;

const FRACTIONS: Array<[number, string, string, string, string]> = [
  // value, pt (first mention), pt (short), en (first), en (short)
  [1 / 20, 'uma vez em vinte', 'uma em vinte', 'once in twenty', 'one in twenty'],
  [1 / 10, 'uma vez em dez', 'uma em dez', 'once in ten', 'one in ten'],
  [1 / 8, 'uma vez em oito', 'uma em oito', 'once in eight', 'one in eight'],
  [1 / 6, 'uma vez em seis', 'uma em seis', 'once in six', 'one in six'],
  [1 / 5, 'uma vez em cinco', 'uma em cinco', 'once in five', 'one in five'],
  [1 / 4, 'uma vez em quatro', 'uma em quatro', 'once in four', 'one in four'],
  [1 / 3, 'uma vez em três', 'uma em três', 'once in three', 'one in three'],
  [1 / 2, 'metade das vezes', 'metade', 'half the time', 'half the time'],
  [2 / 3, 'duas vezes em três', 'duas em três', 'two times in three', 'two in three'],
  [3 / 4, 'três vezes em quatro', 'três em quatro', 'three times in four', 'three in four'],
  [4 / 5, 'quatro vezes em cinco', 'quatro em cinco', 'four times in five', 'four in five'],
  [9 / 10, 'nove vezes em dez', 'nove em dez', 'nine times in ten', 'nine in ten'],
];

/** A chance as people say it: "uma vez em duas" when it sits near a simple fraction, else "em 61% dos casos"; `short` for the second of a pair ("um em três", "em 39%"). */
export function chance(p: number, locale: NowcastLocale, short = false): string {
  if (p >= 0.93) return locale === 'pt' ? 'quase sempre' : 'almost every time';
  if (p < 0.02) return locale === 'pt' ? 'quase nunca' : 'almost never';
  const hit = FRACTIONS.find(([v]) => Math.abs(p - v) <= Math.max(0.01, v * 0.08));
  if (hit) return locale === 'pt' ? (short ? hit[2] : hit[1]) : (short ? hit[4] : hit[3]);
  const n = Math.round(p * 100);
  if (short) return locale === 'pt' ? `em ${n}%` : `in ${n}%`;
  return locale === 'pt' ? `em ${n}% dos casos` : `in ${n}% of cases`;
}

/** "um ponto", "4 pontos", "menos de um ponto" (whole points). */
export function points(v: number, locale: NowcastLocale): string {
  const n = Math.round(Math.abs(v));
  if (n < 1) return locale === 'pt' ? 'menos de um ponto' : 'less than a point';
  if (n === 1) return locale === 'pt' ? 'um ponto' : 'one point';
  return locale === 'pt' ? `${n} pontos` : `${n} points`;
}

/** "quase 10 pontos" for 9,5 to 9,99; "mais de 9 pontos" for 9,0 to 9,49 (a newspaper's rounding). */
export function aboutPoints(v: number, locale: NowcastLocale): string {
  const x = Math.abs(v);
  const whole = Math.floor(x);
  if (x < 1) return points(x, locale);
  if (x - whole >= 0.5) return locale === 'pt' ? `quase ${whole + 1} pontos` : `almost ${whole + 1} points`;
  if (x - whole < 0.05) return points(whole, locale);
  return locale === 'pt' ? `mais de ${points(whole, 'pt')}` : `more than ${points(whole, 'en')}`;
}

export interface SeatChange { party: string; seats: number; before: number; lo: number; hi: number }

/**
 * The overview's h1: who leads on seats and how firmly, then the largest change since the
 * last election that the margin does not cover.
 */
export function overviewTitle(rows: readonly SeatChange[], first: Record<string, number>, locale: NowcastLocale): string {
  const byFirst = [...rows].sort((a, b) => (first[b.party] ?? 0) - (first[a.party] ?? 0));
  const [a, b] = byFirst;
  if (!a) return locale === 'pt' ? 'Próximas legislativas' : 'Next parliamentary election';
  const pa = first[a.party] ?? 0;
  const pb = b ? first[b.party] ?? 0 : 0;
  const clear = rows
    .filter(r => r.before < r.lo || r.before > r.hi)
    .sort((x, y) => Math.abs(y.seats - y.before) - Math.abs(x.seats - x.before))[0];
  const hasClear = Boolean(clear && Math.abs(clear.seats - clear.before) >= 5);
  const n = clear ? Math.abs(clear.seats - clear.before) : 0;
  const lose = clear ? clear.seats < clear.before : false;
  const pt = locale === 'pt';

  if (pa >= 0.9) {
    if (!hasClear || !clear) return pt ? `${Art(a.party)} elegeria mais deputados` : `${partyName(a.party)} would win the most seats`;
    if (clear.party === a.party) {
      return lose
        ? (pt ? `${Art(a.party)} ficaria em primeiro mesmo perdendo ${n} deputados` : `${partyName(a.party)} would finish first despite losing ${n} seats`)
        : (pt ? `${Art(a.party)} ganharia ${n} deputados e ficaria em primeiro` : `${partyName(a.party)} would gain ${n} seats and finish first`);
    }
    return pt
      ? `${Art(a.party)} ficaria em primeiro e ${art(clear.party)} ${lose ? 'perderia' : 'ganharia'} ${n} deputados`
      : `${partyName(a.party)} would finish first and ${partyName(clear.party)} would ${lose ? 'lose' : 'gain'} ${n} seats`;
  }

  if (pa >= 0.7 || !b || pb < 0.2) {
    const aheadPt = b ? `${Art(a.party)} ficaria à frente ${deArt(b.party)}` : `${Art(a.party)} ficaria à frente`;
    const aheadEn = b ? `${partyName(a.party)} would finish ahead of ${partyName(b.party)}` : `${partyName(a.party)} would finish ahead`;
    if (!hasClear || !clear) return pt ? aheadPt : aheadEn;
    if (clear.party === a.party) {
      return lose
        ? (pt ? `${Art(a.party)} perderia ${n} deputados, mas ficaria à frente${b ? ` ${deArt(b.party)}` : ''}` : `${aheadEn} despite losing ${n} seats`)
        : (pt ? `${Art(a.party)} ganharia ${n} deputados e ficaria à frente${b ? ` ${deArt(b.party)}` : ''}` : `${partyName(a.party)} would gain ${n} seats and finish ahead${b ? ` of ${partyName(b.party)}` : ''}`);
    }
    return pt
      ? `${aheadPt} e ${art(clear.party)} ${lose ? 'perderia' : 'ganharia'} ${n} deputados`
      : `${aheadEn}, while ${partyName(clear.party)} would ${lose ? 'lose' : 'gain'} ${n} seats`;
  }

  const lead = pt
    ? `${partyName(a.party)} e ${partyName(b.party)} disputam o primeiro lugar`
    : `${partyName(a.party)} and ${partyName(b.party)} vie for first place`;
  if (!hasClear || !clear) return lead;
  return pt
    ? `${lead} e ${art(clear.party)} ${lose ? 'perderia' : 'ganharia'} ${n} deputados`
    : `${lead}, while ${partyName(clear.party)} would ${lose ? 'lose' : 'gain'} ${n} seats`;
}

/** The overview's standfirst: the seats of the top three, the majority, the odds of first place. */
export function overviewLede(top: ReadonlyArray<{ party: string; seats: number }>, first: Record<string, number>, majority: { party: string; reach: number }, since: string, locale: NowcastLocale): string {
  const [a, b, c] = top;
  if (!a || !b || !c) return '';
  const seatsLine = locale === 'pt'
    ? `O modelo dá cerca de ${a.seats} deputados ${aArt(a.party)}, ${b.seats} ${aArt(b.party)} e ${c.seats} ${aArt(c.party)}, com as sondagens desde ${since}.`
    : `The model puts ${partyName(a.party)} at about ${a.seats} seats, ${partyName(b.party)} at ${b.seats} and ${partyName(c.party)} at ${c.seats}, on polls since ${since}.`;
  const majorityLine = majority.reach < 0.05
    ? (locale === 'pt' ? 'Nenhum partido chega aos 116 da maioria absoluta.' : 'No party reaches the 116 needed for a majority.')
    : (locale === 'pt'
      ? `${Art(majority.party)} chega aos 116 em ${pctText(majority.reach, 'pt')} dos casos.`
      : `${partyName(majority.party)} reaches 116 in ${pctText(majority.reach, 'en')} of cases.`);
  const ranked = Object.entries(first).filter(([, p]) => p > 0).sort((x, y) => y[1] - x[1]);
  const [one, two] = ranked;
  const oddsLine = !one
    ? ''
    : one[1] >= 0.9 || !two || two[1] < 0.01
      ? (locale === 'pt' ? `${Art(one[0])} fica em primeiro em ${pctText(one[1], 'pt')} dos casos.` : `${partyName(one[0])} finishes first in ${pctText(one[1], 'en')} of cases.`)
      : (locale === 'pt'
        ? `${Art(one[0])} fica em primeiro em ${pctText(one[1], 'pt')} dos casos e ${art(two[0])} em ${pctText(two[1], 'pt')}.`
        : `${partyName(one[0])} finishes first in ${pctText(one[1], 'en')} of cases and ${partyName(two[0])} in ${pctText(two[1], 'en')}.`);
  return [seatsLine, majorityLine, oddsLine].filter(Boolean).join(' ');
}

const GROUP_NAME: Record<string, [string, string]> = {
  'PS+AD': ['PS e AD', 'PS and AD'],
  'AD+IL': ['AD e IL', 'AD and IL'],
  'PS+L+CDU+BE+PAN': ['a esquerda', 'the left'],
};
const groupName = (parties: readonly string[], locale: NowcastLocale) => {
  const g = GROUP_NAME[parties.join('+')];
  return g ? g[locale === 'pt' ? 0 : 1] : andList(parties.map(partyName), locale);
};
const isPluralGroup = (parties: readonly string[]) => parties.join('+') !== 'PS+L+CDU+BE+PAN' && parties.length > 1;

/** Who can govern without Chega: the groups that reach 116 in at least half the scenarios. */
export function governTitle(majorities: ReadonlyArray<{ parties: readonly string[]; reach: number }>, locale: NowcastLocale): string {
  const reach = majorities.filter(m => m.reach >= 0.5);
  if (reach.length === 0) return locale === 'pt' ? 'Sem o Chega, nenhuma soma chega aos 116 deputados' : 'Without Chega, no combination reaches 116 seats';
  if (reach.length === 1) {
    const plural = isPluralGroup(reach[0].parties);
    return locale === 'pt'
      ? `Sem o Chega, só ${groupName(reach[0].parties, 'pt')} ${plural ? 'teriam' : 'teria'} maioria`
      : `Without Chega, only ${groupName(reach[0].parties, 'en')} would have a majority`;
  }
  const names = reach.map(m => groupName(m.parties, locale));
  if (locale === 'pt') {
    const withCom = names.map(name => `com ${name}`);
    return `Sem o Chega, haveria maioria ${orList(withCom, 'pt')}`;
  }
  if (names.length === 2) return `Without Chega, either ${names[0]} or ${names[1]} would have a majority`;
  return `Without Chega, ${orList(names, 'en')} would have a majority`;
}

export interface PublishedPoll { name: string; shares: Record<string, number> }

/** The latest polls as published: who each puts ahead, and the one that disagrees. */
export function pollsTitle(polls: readonly PublishedPoll[], parties: readonly string[], locale: NowcastLocale): string {
  const n = polls.length;
  if (n === 0) return locale === 'pt' ? 'As sondagens mais recentes' : 'The latest polls';
  const leaders = polls.map(poll => {
    const ranked = parties.filter(p => poll.shares[p] != null).sort((a, b) => (poll.shares[b] ?? 0) - (poll.shares[a] ?? 0));
    return { name: poll.name, leader: ranked[0], gap: 100 * ((poll.shares[ranked[0]] ?? 0) - (poll.shares[ranked[1]] ?? 0)) };
  });
  const distinct = [...new Set(leaders.map(l => l.leader))];
  const howMany = locale === 'pt' ? ({ 2: 'As duas', 3: 'As três', 4: 'As quatro', 5: 'As cinco' } as Record<number, string>)[n] ?? `As ${n}` : ({ 2: 'The two', 3: 'The three', 4: 'The four', 5: 'The five' } as Record<number, string>)[n] ?? `The ${n}`;
  if (distinct.length === 1 && leaders[0]) {
    if (n === 1) {
      return locale === 'pt'
        ? `A sondagem mais recente põe ${art(leaders[0].leader)} à frente`
        : `The latest poll puts ${partyName(leaders[0].leader)} ahead`;
    }
    return locale === 'pt'
      ? `${howMany} últimas sondagens põem ${art(leaders[0].leader)} à frente`
      : `${howMany} latest polls put ${partyName(leaders[0].leader)} ahead`;
  }
  if (distinct.length === 2) {
    const counts = distinct.map(p => leaders.filter(l => l.leader === p).length);
    const odd = distinct[counts[0] <= counts[1] ? 0 : 1];
    const main = distinct.find(p => p !== odd)!;
    const oddPolls = leaders.filter(l => l.leader === odd);
    const others = leaders.filter(l => l.leader === main);
    if (oddPolls.length === 1) {
      const o = oddPolls[0];
      return locale === 'pt'
        ? `${cap(pollsterArt(o.name))} põe ${art(odd)} à frente por ${points(o.gap, 'pt')}, enquanto ${andList(others.map(x => pollsterArt(x.name)), 'pt')} ${others.length === 1 ? 'dá' : 'dão'} a liderança ${aArt(main)}`
        : `${o.name} puts ${partyName(odd)} ahead by ${points(o.gap, 'en')}, while ${andList(others.map(x => x.name), 'en')} ${others.length === 1 ? 'puts' : 'put'} ${partyName(main)} first`;
    }
  }
  return locale === 'pt' ? `${howMany} últimas sondagens divergem sobre quem lidera` : `${howMany} latest polls disagree on who leads`;
}

/** The trend page's h1: who fell and who rose clearly since the last election (two points or more). */
export function trendTitle(changes: ReadonlyArray<{ party: string; change: number }>, year: string, locale: NowcastLocale): string {
  const fell = changes.filter(c => c.change <= -2).sort((a, b) => a.change - b.change);
  const rose = changes.filter(c => c.change >= 2).sort((a, b) => b.change - a.change);
  if (fell[0] && rose.length > 0) {
    const rosePt = rose.length === 1 ? art(rose[0].party) : andList(rose.map(x => partyName(x.party)), 'pt');
    const roseEn = andList(rose.map(x => partyName(x.party)), 'en');
    return locale === 'pt'
      ? `${Art(fell[0].party)} caiu ${aboutPoints(fell[0].change, 'pt')} desde ${year}, enquanto ${rosePt} ${rose.length > 1 ? 'subiram' : 'subiu'}`
      : `${partyName(fell[0].party)} is down ${aboutPoints(fell[0].change, 'en')} since ${year}, while ${roseEn} ${rose.length > 1 ? 'are' : 'is'} up`;
  }
  if (rose[0]) {
    return locale === 'pt'
      ? `${Art(rose[0].party)} subiu ${aboutPoints(rose[0].change, 'pt')} desde ${year}`
      : `${partyName(rose[0].party)} is up ${aboutPoints(rose[0].change, 'en')} since ${year}`;
  }
  if (fell[0]) {
    return locale === 'pt'
      ? `${Art(fell[0].party)} caiu ${aboutPoints(fell[0].change, 'pt')} desde ${year}`
      : `${partyName(fell[0].party)} is down ${aboutPoints(fell[0].change, 'en')} since ${year}`;
  }
  return locale === 'pt' ? `Sondagens desde ${year}` : `Polls since ${year}`;
}

export interface GapRow { name: string; polls: number; gap: Record<string, number>; above: Record<string, number> }

/** The pollster block's h2: the firm whose lean is largest and most regular (five polls or more, at least four in five on one side). */
export function gapTitle(rows: readonly GapRow[], locale: NowcastLocale): string {
  const candidates = rows.flatMap(r => Object.entries(r.gap).map(([party, g]) => ({ r, party, g, side: g > 0 ? r.above[party] : r.polls - r.above[party] })))
    .filter(c => c.r.polls >= 5 && Number.isFinite(c.g) && Math.abs(c.g) >= 1.5 && c.side >= 0.8 * c.r.polls)
    .sort((a, b) => Math.abs(b.g) - Math.abs(a.g));
  const top = candidates[0];
  if (!top) return locale === 'pt' ? 'Nenhuma empresa se afasta muito da estimativa' : 'No pollster strays far from the estimate';
  const always = top.side === top.r.polls;
  const g = Math.abs(top.g).toFixed(1);
  return locale === 'pt'
    ? `${cap(pollsterArt(top.r.name))} ficou ${top.g < 0 ? 'abaixo' : 'acima'} da estimativa para ${art(top.party)} em ${always ? 'todas' : 'quase todas'} as ${top.r.polls} sondagens, por ${g.replace('.', ',')} pontos em média`
    : `${top.r.name} put ${partyName(top.party)} ${top.g < 0 ? 'below' : 'above'} the estimate in ${always ? 'all' : 'nearly all'} ${top.r.polls} polls, by ${g} points on average`;
}

/** The seats page's h1: the odds of first place. */
export function firstTitle(first: Record<string, number>, locale: NowcastLocale): string {
  const ranked = Object.entries(first).filter(([, p]) => p > 0).sort((x, y) => y[1] - x[1]);
  const [one, two] = ranked;
  if (!one) return locale === 'pt' ? 'Quem elege mais deputados' : 'Who wins the most seats';
  const aPctEn = (p: number) => {
    if (p > 0.99) return 'over a 99%';
    if (p < 0.01) return 'under a 1%';
    const n = Math.round(p * 100);
    return `${n === 8 || n === 11 || n === 18 || (n >= 80 && n <= 89) ? 'an' : 'a'} ${n}%`;
  };
  if (!two || one[1] > 0.99 || two[1] < 0.01) {
    return locale === 'pt'
      ? `${Art(one[0])} tem ${pctText(one[1], 'pt')} de hipóteses de eleger mais deputados`
      : `${partyName(one[0])} has ${aPctEn(one[1])} chance of winning the most seats`;
  }
  return locale === 'pt'
    ? `${Art(one[0])} tem ${pctText(one[1], 'pt')} de hipóteses de eleger mais deputados e ${art(two[0])} tem ${pctText(two[1], 'pt')}`
    : `${partyName(one[0])} has ${aPctEn(one[1])} chance of winning the most seats and ${partyName(two[0])} has ${pctText(two[1], 'en')}`;
}

/** The majorities block: which groups without Chega reach 116 almost always, and which almost never. */
export function majoritiesTitle(majorities: ReadonlyArray<{ parties: readonly string[]; reach: number }>, locale: NowcastLocale): string {
  const sure = majorities.filter(m => m.reach >= 0.9);
  const never = majorities.filter(m => m.reach < 0.05);
  const pairWith = (parties: readonly string[], loc: NowcastLocale) => {
    if (parties.join('+') === 'PS+L+CDU+BE+PAN') return loc === 'pt' ? 'a esquerda' : 'the left';
    if (parties.length === 2) {
      return loc === 'pt' ? `${art(parties[0])} com ${art(parties[1])}` : `${partyName(parties[0])} with ${partyName(parties[1])}`;
    }
    return groupName(parties, loc);
  };
  if (sure.length === 1 && never.length === majorities.length - 1 && never.length > 0) {
    const s = sure[0];
    const sName = cap(pairWith(s.parties, locale));
    const sPlural = s.parties.length > 2 && s.parties.join('+') !== 'PS+L+CDU+BE+PAN';
    if (locale === 'pt') {
      const lead = `${sName} ${sPlural ? 'chegam' : 'chega'} quase sempre aos 116 deputados`;
      if (never.length === 1) {
        const nPlural = never[0].parties.length > 2 && never[0].parties.join('+') !== 'PS+L+CDU+BE+PAN';
        return `${lead}, mas ${pairWith(never[0].parties, 'pt')} quase nunca ${nPlural ? 'conseguem' : 'consegue'}`;
      }
      if (never.length === 2) {
        return `${lead}, mas nem ${pairWith(never[0].parties, 'pt')} nem ${pairWith(never[1].parties, 'pt')} conseguem`;
      }
      return `${lead}, mas as outras somas quase nunca conseguem`;
    }
    const lead = `${sName} ${sPlural ? 'reach' : 'reaches'} 116 seats almost every time`;
    if (never.length === 1) {
      const nPlural = never[0].parties.length > 2 && never[0].parties.join('+') !== 'PS+L+CDU+BE+PAN';
      return `${lead}, while ${pairWith(never[0].parties, 'en')} almost never ${nPlural ? 'do' : 'does'}`;
    }
    if (never.length === 2) {
      const nPlural = never[1].parties.length > 2 && never[1].parties.join('+') !== 'PS+L+CDU+BE+PAN';
      return `${lead}, while neither ${pairWith(never[0].parties, 'en')} nor ${pairWith(never[1].parties, 'en')} ${nPlural ? 'do' : 'does'}`;
    }
    return `${lead}, while the other combinations almost never do`;
  }
  return locale === 'pt' ? 'Quem chega aos 116 deputados' : 'Who reaches 116 seats';
}

/** The emigration block: how often the choice between the two recent patterns changes the winner. */
export function emigrationTitle(share: number, years: readonly string[], locale: NowcastLocale): string {
  if (!Number.isFinite(share) || years.length < 2) return locale === 'pt' ? 'Os 4 deputados da emigração' : 'The 4 emigration seats';
  const [a, b] = years;
  const c = chance(share, locale);
  if (locale === 'pt') {
    if (c === 'quase nunca' || c === 'quase sempre') {
      return `Quem fica em primeiro ${c} depende de os deputados da emigração se repartirem como em ${a} ou como em ${b}`;
    }
    return `${cap(c)}, quem fica em primeiro depende de os deputados da emigração se repartirem como em ${a} ou como em ${b}`;
  }
  if (c === 'almost never' || c === 'almost every time') {
    const adv = c === 'almost every time' ? 'almost always' : c;
    return `Who comes first ${adv} depends on whether the emigration seats are shared out as in ${a} or as in ${b}`;
  }
  return `${cap(c)}, who comes first depends on whether the emigration seats are shared out as in ${a} or as in ${b}`;
}

/** The lead histogram's heading: how far ahead in votes the leader must be to win more seats than the runner-up. */
export function leadTitle(h: { a: string; b: string; crossover: number | null }, locale: NowcastLocale): string {
  const x = h.crossover;
  if (x == null || x > 5 || x < -5) {
    return locale === 'pt'
      ? `Quem elege mais deputados conforme a vantagem ${deArt(h.a)} sobre ${art(h.b)}`
      : `Who wins the most seats by ${partyName(h.a)}’s vote lead over ${partyName(h.b)}`;
  }
  if (x === 0) {
    return locale === 'pt'
      ? `Com mais votos do que ${art(h.b)}, ${art(h.a)} tende a eleger mais deputados`
      : `Ahead of ${partyName(h.b)} in votes, ${partyName(h.a)} usually wins more seats`;
  }
  if (x > 0) {
    return locale === 'pt'
      ? `${Art(h.a)} precisa de cerca de ${points(x, 'pt')} de vantagem nos votos para eleger mais deputados do que ${art(h.b)}`
      : `${partyName(h.a)} needs a lead of about ${points(x, 'en')} in votes to win more seats than ${partyName(h.b)}`;
  }
  return locale === 'pt'
    ? `${Art(h.a)} pode ficar até ${points(-x, 'pt')} atrás nos votos e ainda eleger mais deputados do que ${art(h.b)}`
    : `${partyName(h.a)} can trail by up to ${points(-x, 'en')} in votes and still win more seats than ${partyName(h.b)}`;
}
