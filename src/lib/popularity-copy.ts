import { against, inOffice, largestMove, lastLevel, votesPart, yearBefore, type Popularity } from './popularity';

/**
 * Every sentence of /eleicoes/popularidade that depends on the figures: a rule with a fallback,
 * tested on invented ones (popularity.test.ts).
 */
type Locale = 'pt' | 'en';

const SHORT: Record<string, string> = {
  'Pedro Passos Coelho': 'Passos Coelho',
  'Aníbal Cavaco Silva': 'Cavaco Silva',
  'Marcelo Rebelo de Sousa': 'Marcelo',
};
/** The name a newspaper would use. */
export const shortName = (person: string) => SHORT[person] ?? person.split(' ').slice(-1)[0];

export const whole = (v: number) => String(Math.round(v));

/** The reading's own scale, said once at the top. */
export function governmentLede(p: Popularity, locale: Locale): string {
  const { now } = inOffice(p.governments);
  const year = yearBefore(now);
  const [today, then] = [whole(lastLevel(now).good), year && whole(year.good)];
  const past = then && then !== today
    ? locale === 'pt' ? ` Há um ano eram ${then}.` : ` A year ago it was ${then}.`
    : '';
  return locale === 'pt'
    ? `De cada 100 pessoas que avaliam o governo, bem ou mal, ${today} avaliam bem.${past}`
    : `Of every 100 people who judge the government, well or badly, ${today} judge it well.${past}`;
}

/** The government in office beside the last level of the one before it. */
export function governmentTitle(p: Popularity, locale: Locale): string {
  const { now, before } = inOffice(p.governments);
  const [a, b] = [shortName(now.person), shortName(before.person)];
  const how = against(lastLevel(now), lastLevel(before));
  const well = lastLevel(now).good >= 50;
  if (locale === 'pt') {
    if (how === 'same') return `O governo de ${a} está tão ${well ? 'bem' : 'mal'} avaliado como o de ${b} quando saiu`;
    return `O governo de ${a} está mais ${how === 'above' ? 'bem' : 'mal'} avaliado do que o de ${b} quando saiu`;
  }
  if (how === 'same') return `${a}’s government is rated as ${well ? 'well' : 'poorly'} as ${b}’s was when it left`;
  return `${a}’s government is rated ${how === 'above' ? 'better' : 'worse'} than ${b}’s was when it left`;
}

export function votesTitle(p: Popularity, locale: Locale): string {
  const part = votesPart(p.votes);
  if (part === null) return locale === 'pt' ? 'A avaliação do governo e o voto seguinte' : 'The government’s rating and the next vote';
  return locale === 'pt'
    ? `Os governos avaliados abaixo de ${part} perderam votos, os outros ganharam`
    : `Governments rated under ${part} lost votes, the others gained`;
}

const COUNT = {
  pt: ['', 'uma', 'duas', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez'],
  en: ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'],
};

export function votesLede(p: Popularity, locale: Locale): string {
  const n = COUNT[locale][p.votes.length] ?? String(p.votes.length);
  return locale === 'pt'
    ? `A avaliação de cada governo no mês da eleição e o que o partido do primeiro-ministro ganhou ou perdeu. São só ${n} eleições.`
    : `Each government’s rating in the month of the election, and what the prime minister’s party gained or lost. That is only ${n} elections.`;
}

export function leadersTitle(p: Popularity, locale: Locale): string {
  const best = [...p.leaders].sort((a, b) => b.good - a.good)[0];
  if (best.hi < 50) {
    return locale === 'pt' ? 'Nenhum líder partidário tem mais avaliações boas do que más' : 'No party leader has more good ratings than bad';
  }
  return locale === 'pt' ? `${best.person} é o líder partidário com melhor avaliação` : `${best.person} is the best rated party leader`;
}

export function leadersLede(p: Popularity, locale: Locale): string | null {
  const move = largestMove(p.leaders);
  if (!move) return null;
  const [name, then, now] = [shortName(move.person), whole(move.before), whole(move.good)];
  return locale === 'pt'
    ? `A maior mudança num ano foi a de ${name}: de ${then} para ${now}.`
    : `The largest change in a year was ${name}’s: from ${then} to ${now}.`;
}

export function presidentsTitle(p: Popularity, locale: Locale): string {
  const { now, before } = inOffice(p.presidents);
  const [a, b] = [shortName(now.person), shortName(before.person)];
  const how = against(lastLevel(now), lastLevel(before));
  if (locale === 'pt') {
    if (how === 'same') return `${a} é avaliado como ${b} no fim do mandato`;
    return `${a} é mais ${how === 'above' ? 'bem' : 'mal'} avaliado do que ${b} no fim do mandato`;
  }
  if (how === 'same') return `${a} is rated as ${b} was at the end of the term`;
  return `${a} is rated ${how === 'above' ? 'better' : 'worse'} than ${b} was at the end of the term`;
}

/** The pollsters' names as they sign their polls. */
const FIRMS: Record<string, string> = {
  aximage: 'Aximage', cesop_ucp: 'Universidade Católica', duplimetrica: 'Duplimétrica', eurosondagem: 'Eurosondagem', gfk_metris: 'GfK Metris',
  ics_iscte: 'ICS/ISCTE', intercampus: 'Intercampus', marktest: 'Marktest', pitagorica: 'Pitagórica',
};
export const firmName = (firm: string) => FIRMS[firm] ?? firm;
