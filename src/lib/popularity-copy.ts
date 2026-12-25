import { PARLIAMENTARY_PARTY_ORDER } from './election-display';
import { Art, art, partyName } from './nowcast-copy';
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
    ? locale === 'pt' ? ` Há um ano eram ${then}.` : ` A year ago the figure was ${then}.`
    : '';
  return locale === 'pt'
    ? `Em cada 100 pessoas que fazem uma avaliação positiva ou negativa do governo, ${today} avaliam-no positivamente.${past}`
    : `Of every 100 people who rate the government positively or negatively, ${today} rate it positively.${past}`;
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
  if (how === 'same') return `${a}’s government is rated as ${well ? 'well' : 'poorly'} as ${b}’s when it left office`;
  return `${a}’s government is rated ${how === 'above' ? 'better' : 'worse'} than ${b}’s when it left office`;
}

export function votesTitle(p: Popularity, locale: Locale): string {
  const part = votesPart(p.votes);
  if (part === null) return locale === 'pt' ? 'Avaliação do governo e votos na eleição seguinte' : 'Government ratings and votes at the next election';
  return locale === 'pt'
    ? `Os governos avaliados abaixo de ${part} perderam votos e os restantes ganharam`
    : `Governments rated below ${part} lost votes and the rest gained`;
}

const COUNT = {
  pt: ['', 'uma', 'duas', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez'],
  en: ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'],
};

export function votesLede(p: Popularity, locale: Locale): string {
  const n = COUNT[locale][p.votes.length] ?? String(p.votes.length);
  return locale === 'pt'
    ? `Avaliação de cada governo na altura da eleição e o que o partido do primeiro-ministro ganhou ou perdeu em votos. São apenas ${n} eleições.`
    : `Each government’s rating at the time of the election and how much the prime minister’s party gained or lost in votes. There are only ${n} elections.`;
}

export function leadersTitle(p: Popularity, locale: Locale): string {
  const best = [...p.leaders].sort((a, b) => b.good - a.good)[0];
  if (best.hi < 50) {
    return locale === 'pt' ? 'Nenhum destes líderes partidários tem mais avaliações positivas do que negativas' : 'None of these party leaders has more positive than negative ratings';
  }
  return locale === 'pt' ? `${best.person} tem a melhor avaliação entre estes líderes partidários` : `${best.person} is the highest-rated of these party leaders`;
}

export function leadersLede(p: Popularity, locale: Locale): string | null {
  const move = largestMove(p.leaders);
  if (!move) return null;
  const [name, then, now] = [shortName(move.person), whole(move.before), whole(move.good)];
  return locale === 'pt'
    ? `${name} teve a maior variação num ano, passando de ${then} para ${now}.`
    : `${name} had the biggest shift in a year, moving from ${then} to ${now}.`;
}

/** The party a leader leads: Montenegro leads the PSD, which runs with the CDS as AD. */
export const leaderParty = (party: string) => (party === 'AD' ? 'PSD' : partyName(party));

/** The parties of our estimate whose leader is not on the list: the file needs a few recent ratings of each. */
export function leadersMissing(p: Popularity, locale: Locale): string | null {
  const missing = PARLIAMENTARY_PARTY_ORDER.filter(party => !p.leaders.some(l => l.party === party));
  if (missing.length === 0) return null;
  const and = locale === 'pt' ? 'e' : 'and';
  const names = missing.map((party, i) => (locale === 'en' ? partyName(party) : i === 0 ? Art(party) : art(party)));
  const said = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} ${and} ${names[names.length - 1]}`;
  if (locale === 'pt') {
    return names.length === 1
      ? `${said} não aparece porque há poucas avaliações recentes do seu líder.`
      : `${said} não aparecem porque há poucas avaliações recentes dos seus líderes.`;
  }
  return names.length === 1
    ? `${said} is not included because there are few recent ratings of its leader.`
    : `${said} are not included because there are few recent ratings of their leaders.`;
}

export function presidentsTitle(p: Popularity, locale: Locale): string {
  const { now, before } = inOffice(p.presidents);
  const [a, b] = [shortName(now.person), shortName(before.person)];
  const how = against(lastLevel(now), lastLevel(before));
  if (locale === 'pt') {
    if (how === 'same') return `${a} tem uma avaliação semelhante à de ${b} no fim do mandato`;
    return `${a} tem ${how === 'above' ? 'melhor' : 'pior'} avaliação do que ${b} tinha no fim do mandato`;
  }
  if (how === 'same') return `${a} has a similar rating to ${b}’s on leaving office`;
  return `${a} is rated ${how === 'above' ? 'more highly' : 'lower'} than ${b} was on leaving office`;
}

/** The pollsters' names as they sign their polls. */
const FIRMS: Record<string, string> = {
  aximage: 'Aximage', cesop_ucp: 'Universidade Católica', duplimetrica: 'Duplimétrica', eurosondagem: 'Eurosondagem', gfk_metris: 'GfK Metris',
  ics_iscte: 'ICS/ISCTE', intercampus: 'Intercampus', marktest: 'Marktest', pitagorica: 'Pitagórica',
};
export const firmName = (firm: string) => FIRMS[firm] ?? firm;
