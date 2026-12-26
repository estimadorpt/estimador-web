/**
 * Every word of /populacao/casas: the parts of the sentence the reader edits, and the findings written
 * from them. A finding is put together from the same parts, so any question reads as a sentence.
 */
import { WITH_ARTICLE } from '@/lib/municipalities/in-place';
import { formatCount } from '@/lib/population/format';
import type { Locale } from '@/lib/population/labels';
import { CHOICES, FEWEST, asksSomething, share, type Answer, type Choice, type Part, type Question, type Ready } from './question';

type Text = Record<Locale, string>;

/** What each part of the sentence is called, for a screen reader. */
export const PART_LABELS: Record<Part, Text> = {
  who: { pt: 'Quem vive na casa', en: 'Who lives in the home' },
  tenure: { pt: 'Casa própria ou arrendada', en: 'Owned or rented' },
  work: { pt: 'Trabalho e rendimento', en: 'Work and income' },
  ages: { pt: 'Idades', en: 'Ages' },
  access: { pt: 'Acesso em cadeira de rodas', en: 'Wheelchair access' },
};

/** Around the choices: the question before the homes, between them and what is asked, and at its end. */
export const FRAME = {
  start: { pt: 'Das casas', en: 'Of homes' },
  ask: { pt: 'em quantas', en: 'how many have' },
} as const satisfies Record<string, Text>;

/** Each choice as it stands in the sentence. For a part with nothing chosen, what a tap adds. */
export const WORDS: { [P in Part]: Record<Choice<P>, Text> } = {
  who: {
    any: { pt: 'de todo o tipo', en: 'of every kind' },
    kid12: { pt: 'com crianças até 11 anos', en: 'with children under 12' },
    kid18: { pt: 'com menores de 18 anos', en: 'with under-18s' },
    loneParent: { pt: 'com menores e um só adulto', en: 'with under-18s and one adult' },
    young: { pt: 'com alguém entre os 25 e os 34 anos', en: 'with someone aged 25 to 34' },
    worker: { pt: 'com alguém a trabalhar', en: 'with someone in work' },
    old65: { pt: 'com alguém de 65 ou mais anos', en: 'with someone aged 65 or over' },
    alone: { pt: 'de quem vive só', en: 'where someone lives alone' },
    old75alone: { pt: 'de quem vive só e tem 75 ou mais anos', en: 'where someone aged 75 or over lives alone' },
  },
  tenure: {
    any: { pt: 'próprias ou arrendadas', en: 'owned or rented' },
    owned: { pt: 'próprias', en: 'owned' },
    rented: { pt: 'arrendadas', en: 'rented' },
  },
  work: {
    any: { pt: '+ trabalho', en: '+ work' },
    allAway: { pt: 'todos os adultos trabalham fora de casa', en: 'every adult working away from home' },
    otherTown: { pt: 'alguém trabalha noutro concelho', en: 'someone working in another municipality' },
    hotels: { pt: 'todos os que trabalham estão em hotéis, restaurantes ou cafés', en: 'all workers in hotels, restaurants or cafés' },
    jobless: { pt: 'há alguém desempregado', en: 'someone unemployed' },
    nobodyWorks: { pt: 'ninguém trabalha', en: 'nobody working' },
    pension: { pt: 'alguém vive sobretudo de uma pensão', en: 'someone living mainly on a pension' },
  },
  ages: {
    any: { pt: '+ idades', en: '+ ages' },
    no65: { pt: 'ninguém tem 65 ou mais anos', en: 'nobody aged 65 or over' },
    some65: { pt: 'há alguém com 65 ou mais anos', en: 'someone aged 65 or over' },
    all65: { pt: 'todos têm 65 ou mais anos', en: 'everyone aged 65 or over' },
    youngWithParent: { pt: 'alguém entre os 25 e os 34 anos vive com o pai ou a mãe', en: 'someone aged 25 to 34 living with a parent' },
  },
  access: {
    any: { pt: '+ acesso', en: '+ access' },
    noAccess: { pt: 'não há acesso em cadeira de rodas', en: 'no wheelchair access' },
  },
};

/** In the list of choices, the one that asks nothing. */
export const NO_CONDITION: Text = { pt: 'Sem esta condição', en: 'Without this condition' };

/** The ready-made questions, as the page lists them. */
export const READY_WORDS: Record<Ready, Text> = {
  school: { pt: 'Em quantas casas com crianças até 11 anos todos os adultos trabalham fora de casa e ninguém tem 65 ou mais anos?', en: 'How many homes with children under 12 have every adult working away from home and nobody aged 65 or over?' },
  stairs: { pt: 'Quantas pessoas com 75 ou mais anos vivem sozinhas em casas sem acesso em cadeira de rodas?', en: 'How many people aged 75 or over live alone in homes with no wheelchair access?' },
  pension: { pt: 'Em quantas casas com menores de 18 anos há alguém que vive sobretudo de uma pensão?', en: 'How many homes with under-18s have someone living mainly on a pension?' },
  tenants: { pt: 'Em quantas casas arrendadas todos têm 65 ou mais anos?', en: 'In how many rented homes is everyone aged 65 or over?' },
  hotels: { pt: 'Das casas com alguém a trabalhar, em quantas todos os que trabalham estão em hotéis, restaurantes ou cafés?', en: 'In how many homes with someone in work are all workers in hotels, restaurants or cafés?' },
  parents: { pt: 'Em quantas casas com alguém entre os 25 e os 34 anos essa pessoa vive com o pai ou a mãe?', en: 'In how many homes with someone aged 25 to 34 does that person live with their father or mother?' },
};

export const wordsOf = <P extends Part>(part: P, choice: Choice<P>, locale: Locale) => (WORDS[part] as Record<string, Text>)[choice][locale];
export const choicesOf = <P extends Part>(part: P) => CHOICES[part] as readonly Choice<P>[];

/** Counts have three figures, and none is finer than ten. */
export const toThreeFigures = (n: number) => {
  const step = 10 ** Math.max(1, Math.floor(Math.log10(Math.max(n, 1))) - 2);
  return Math.round(n / step) * step;
};
/** A modelled count, to three figures: "426 mil", "4,15 milhões", "6 330"; to the ten below a thousand. */
export function about(n: number, locale: Locale): string {
  if (n === 0) return locale === 'pt' ? 'nenhuma' : 'none';
  if (n < 10) return locale === 'pt' ? 'menos de 10' : 'fewer than 10';
  const round = toThreeFigures(n);
  const decimal = (x: number) => String(x).replace('.', locale === 'pt' ? ',' : '.');
  if (round >= 1e6) return `${decimal(round / 1e6)}\u00a0${locale === 'pt' ? (round >= 2e6 ? 'milhões' : 'milhão') : 'million'}`;
  if (locale === 'pt' && round >= 1e4) return `${decimal(round / 1e3)}\u00a0mil`;
  return formatCount(round, locale);
}

/** A share in whole numbers from 10%, with one decimal below. */
export function percent(a: Answer, locale: Locale): string {
  const p = share(a);
  if (a.homes === 0) return '0%';
  if (p < 0.1) return locale === 'pt' ? 'menos de 0,1%' : 'under 0.1%';
  if (p > 99 && a.homes < a.of) return locale === 'pt' ? 'mais de 99%' : 'over 99%';
  const text = p < 9.95 ? p.toFixed(1) : String(Math.round(p));
  return `${locale === 'pt' ? text.replace('.', ',') : text}%`;
}

/** "casas arrendadas com crianças até 11 anos". */
export function homesOf(q: Question, locale: Locale): string {
  const tenure = q.tenure === 'any' ? '' : wordsOf('tenure', q.tenure, locale);
  const who = q.who === 'any' ? '' : wordsOf('who', q.who, locale);
  return (locale === 'pt' ? ['casas', tenure, who] : [tenure, 'homes', who]).filter(Boolean).join(' ');
}

/** "todos os adultos trabalham fora de casa e ninguém tem 65 ou mais anos". */
function asked(q: Question, locale: Locale): string {
  const parts = (['work', 'ages', 'access'] as const).filter(p => q[p] !== 'any').map(p => (WORDS[p] as Record<string, Text>)[q[p]][locale]);
  const and = locale === 'pt' ? ' e ' : ' and ';
  return parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')}${and}${parts[parts.length - 1]}`;
}

const joined = (n: string, what: string, locale: Locale) => `${n}${locale === 'pt' && /milh(ão|ões)$/.test(n) ? ' de' : ''} ${what}`;

/** The count that heads the answer: "426 mil casas". */
export const homesCount = (n: number, locale: Locale) => (locale === 'pt' ? joined(n === 0 ? 'Nenhuma' : about(n, locale), n === 0 ? 'casa' : 'casas', locale) : `${n === 0 ? 'No' : about(n, locale)} homes`);

/** "das 766 mil casas", "do 1,11 milhão de casas", "dos 2,67 milhões de casas". */
const ofThe = (n: number, homes: string) => {
  const text = joined(about(n, 'pt'), homes, 'pt');
  return `${text.includes('milhão') ? 'do' : text.includes('milhões') ? 'dos' : 'das'} ${text}`;
};

/** "Em Leiria", "No Porto", "Na Calheta (Açores)", "In Porto"; the Lagoa in the Azores takes an article, the other does not. */
export function inPlace(name: string, locale: Locale): string {
  if (locale === 'en') return `In ${name}`;
  const article = name === 'Lagoa (Açores)' ? 'na' : name === 'Lagoa' ? 'em' : WITH_ARTICLE[name.replace(/ \(.*\)$/, '')] ?? 'em';
  return `${article.charAt(0).toUpperCase()}${article.slice(1)} ${name}`;
}

/** The answer as a sentence that stands on its own, for the country (`place` null) or for a municipality. */
export function finding(q: Question, a: Answer, place: string | null, locale: Locale): string {
  const pt = locale === 'pt';
  const homes = homesOf(q, locale);
  const where = place ?? 'Portugal';
  const there = inPlace(where, locale);
  if (a.of === 0) return pt ? `${there} não há ${homes}.` : `There are no ${homes} in ${where}.`;
  if (!asksSomething(q)) {
    if (a.homes === a.of) return pt ? `${there} há ${joined(about(a.homes, locale), 'casas habitadas', locale)}.` : `${where} has ${about(a.homes, locale)} occupied homes.`;
    return pt
      ? `${there} há ${joined(about(a.homes, locale), homes, locale)}, ${percent(a, locale)} do total.`
      : `${where} has ${about(a.homes, locale)} ${homes}, ${percent(a, locale)} of the total.`;
  }
  // Too few homes for a share, as on the map and in the table.
  if (a.of < FEWEST) return pt ? `${there} há menos de ${FEWEST} ${homes}, poucas para uma percentagem.` : `${where} has fewer than ${FEWEST} ${homes}, too few for a share.`;
  const what = asked(q, locale);
  if (a.homes === 0) return pt ? `${there}, em nenhuma das ${homes} ${what}.` : `${there}, none of the ${homes} have ${what}.`;
  return pt
    ? `${there}, em ${about(a.homes, locale)} ${ofThe(a.of, homes)}, ${what}. São ${percent(a, locale)}.`
    : `${there}, ${about(a.homes, locale)} of the ${about(a.of, locale)} ${homes} have ${what}. That is ${percent(a, locale)}.`;
}

/** The sentence with its source, to paste. */
export const quote = (q: Question, a: Answer, place: string | null, locale: Locale) =>
  `${finding(q, a, place, locale)} ${locale === 'pt' ? 'Estimativa do estimador.pt para 2021, a partir dos Censos.' : 'estimador.pt estimate for 2021, based on the Census.'}`;

/** The map's key: one label a band, from the shares where they meet. */
export function bandLabels(cuts: readonly number[], locale: Locale): string[] {
  const pt = locale === 'pt';
  if (cuts.length === 0) return [];
  return [
    pt ? `menos de ${cuts[0]}%` : `under ${cuts[0]}%`,
    ...cuts.slice(1).map((c, i) => (pt ? `${cuts[i]} a ${c}%` : `${cuts[i]} to ${c}%`)),
    pt ? `${cuts[cuts.length - 1]}% ou mais` : `${cuts[cuts.length - 1]}% or more`,
  ];
}

export const PAGE = {
  tab: { pt: 'Casas', en: 'Homes' },
  title: { pt: 'Em quantas casas?', en: 'How many homes?' },
  lede: {
    pt: 'Muda a frase e vê quantas casas são, no país e em cada concelho.',
    en: 'Change the sentence to see how many homes match, across the country and in each municipality.',
  },
  meta: { pt: 'Estimativa do modelo para 2021, a partir dos Censos', en: 'Model estimate for 2021, based on the Census' },
  description: {
    pt: 'Escolhe quem vive na casa, o trabalho e as idades, e vê quantas casas são assim em cada um dos 308 concelhos.',
    en: 'Choose who lives in a home, their work and their ages, and see how many homes fit in each of the 308 municipalities.',
  },
  ready: { pt: 'Perguntas prontas', en: 'Ready-made questions' },
  map: { pt: 'Por concelho', en: 'By municipality' },
  pick: { pt: 'Escolhe um concelho no mapa ou procura-o pelo nome.', en: 'Choose a municipality on the map or search for it.' },
  search: { pt: 'Procurar concelho ou freguesia', en: 'Find a municipality or parish' },
  few: { pt: 'menos de 100 casas', en: 'fewer than 100 homes' },
  most: { pt: 'Onde a percentagem é maior', en: 'Where the share is highest' },
  least: { pt: 'Onde a percentagem é menor', en: 'Where the share is lowest' },
  listed: { pt: 'Concelhos com pelo menos 1 000 destas casas.', en: 'Municipalities with at least 1,000 of these homes.' },
  copy: { pt: 'Copiar frase', en: 'Copy sentence' },
  copied: { pt: 'Frase copiada.', en: 'Sentence copied.' },
  failed: { pt: 'Não foi possível carregar os dados.', en: 'The data could not be loaded.' },
  retry: { pt: 'Tentar de novo', en: 'Try again' },
  table: { pt: 'Ver os 308 concelhos em tabela', en: 'View all 308 municipalities as a table' },
  columns: { pt: ['Concelho', 'Casas', 'De um total de', 'Percentagem'], en: ['Municipality', 'Homes', 'Out of', 'Share'] },
  method: { pt: 'Como chegámos a estes números', en: 'How we worked this out' },
  source: {
    pt: 'População sintética do estimador.pt, gerada a partir dos Censos 2021 (INE).',
    en: 'estimador.pt synthetic population, generated from the 2021 Census (INE).',
  },
  link: { pt: 'Fazer download da população completa', en: 'Download the full population' },
} as const;

export const METHOD: Record<Locale, readonly string[]> = {
  pt: [
    'O INE publica tabelas sobre pessoas e tabelas sobre casas, mas quase nenhuma cruza o trabalho, a idade e a casa de quem vive junto. O nosso modelo gerou uma população completa, casa a casa, que reproduz de perto as tabelas de cada freguesia. Estes números contam as casas dessa população.',
    'Uma casa é uma pessoa só ou um grupo de pessoas que vive no mesmo alojamento. Lares, prisões e outros alojamentos coletivos ficam de fora.',
    'Os números são de abril de 2021. Desde então mais gente passou a trabalhar em casa e chegaram muitos imigrantes.',
    'Comparámos 12 perguntas deste género com a amostra pública dos Censos. No país, os resultados diferem no máximo cerca de 1 ponto percentual. Nas regiões do continente a maior diferença é de 4 pontos e nas ilhas de 7. Comparámos também a população com tabelas que o modelo não viu, publicadas pelo INE para os 308 concelhos. Nove em cada dez números não se afastam mais de 2 a 4 pontos dessas tabelas. Por isso, só vale a pena reparar em diferenças de 10 pontos ou mais entre dois concelhos.',
  ],
  en: [
    'INE publishes tables about people and tables about homes, but almost none that combine the work, ages and housing of people who live together. Our model generated a complete population, home by home, that closely matches the tables for every parish. These figures count the homes in that population.',
    'A home is one person or a group of people living in the same dwelling. Care homes, prisons and other collective quarters are left out.',
    'The figures are for April 2021. Since then more people have started working from home and many immigrants have arrived.',
    'We compared 12 questions of this kind with the public Census sample. For the country, results differ by about 1 percentage point at most. In the mainland regions the largest gap is 4 points, and in the islands 7. We also compared the population with tables the model had not seen, published by INE for the 308 municipalities. Nine in ten figures are within 2 to 4 points of those tables. So only differences of 10 points or more between two municipalities are worth noting.',
  ],
};
