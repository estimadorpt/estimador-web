/**
 * Every word of /populacao/casais. A finding is put together from the reader's choices, so any choice
 * reads as a sentence.
 */
import { inPlace } from '@/lib/homes/copy';
import type { Locale } from '@/lib/population/labels';
import { hundred, type Age, type Me, type Partners, type Place, type Trait, type Who } from './couples';

type Text = Record<Locale, string>;
interface Answer { /** On the chart. */ name: Text; /** After "I", in the reader's sentence. */ me: Text; /** After "women" or "partner". */ of: Text }

const SCHOOL: readonly Answer[] = ([
  ['Até ao 2.º ciclo', 'escolaridade até ao 2.º ciclo', 'Up to 6 years', 'up to 6 years of schooling'],
  ['3.º ciclo', 'o 3.º ciclo', '9 years', '9 years of schooling'],
  ['Secundário', 'o ensino secundário', 'Secondary', 'secondary education'],
  ['Superior', 'curso superior', 'Degree', 'a degree'],
] as const).map(([pt, ptHas, en, enHas]) => ({
  name: { pt, en }, me: { pt: `tenho ${ptHas}`, en: `have ${enHas}` }, of: { pt: `com ${ptHas}`, en: `with ${enHas}` },
}));
const FIELDS: readonly Answer[] = ([
  ['Agricultura e pesca', 'na agricultura ou na pesca', 'Farming and fishing', 'in farming or fishing'],
  ['Indústria e energia', 'na indústria ou na energia', 'Industry and energy', 'in industry or energy'],
  ['Construção', 'na construção', 'Construction', 'in construction'],
  ['Comércio', 'no comércio', 'Retail and wholesale', 'in retail or wholesale'],
  ['Transportes', 'nos transportes', 'Transport', 'in transport'],
  ['Hotéis e restaurantes', 'em hotéis ou restaurantes', 'Hotels and restaurants', 'in hotels or restaurants'],
  ['Informática e média', 'na informática ou nos média', 'Tech and media', 'in tech or media'],
  ['Banca e imobiliário', 'na banca, nos seguros ou no imobiliário', 'Banking and property', 'in banking, insurance or property'],
  ['Consultoria e ciência', 'em consultoria, engenharia ou ciência', 'Consulting and science', 'in consulting, engineering or science'],
  ['Limpeza e segurança', 'em limpeza, segurança ou apoio a empresas', 'Cleaning and security', 'in cleaning, security or business support'],
  ['Administração pública', 'na administração pública ou na defesa', 'Public administration', 'in public administration or defence'],
  ['Ensino', 'no ensino', 'Education', 'in education'],
  ['Saúde e apoio social', 'na saúde ou no apoio social', 'Health and social care', 'in health or social care'],
  ['Outros serviços', 'noutros serviços', 'Other services', 'in other services'],
] as const).map(([pt, ptIn, en, enIn]) => ({
  name: { pt, en }, me: { pt: `trabalho ${ptIn}`, en: `work ${enIn}` }, of: { pt: `que trabalham ${ptIn}`, en: `working ${enIn}` },
}));
export const ANSWERS: Record<Trait, readonly Answer[]> = { edu: SCHOOL, field: FIELDS };

export const WHO_WORDS: Record<Who, Text> = { woman: { pt: 'uma mulher', en: 'a woman' }, man: { pt: 'um homem', en: 'a man' } };
export const AGE_WORDS: Record<Age, Text> = {
  all: { pt: 'de qualquer idade', en: 'of any age' }, 15: { pt: 'com menos de 35 anos', en: 'under 35' }, 35: { pt: 'dos 35 aos 49 anos', en: 'aged 35 to 49' },
  50: { pt: 'dos 50 aos 64 anos', en: 'aged 50 to 64' }, 65: { pt: 'com 65 ou mais anos', en: 'aged 65 or over' },
};
export const TRAIT_WORDS: Record<Trait, Text> = { edu: { pt: 'Escolaridade', en: 'Education' }, field: { pt: 'Área de trabalho', en: 'Field of work' } };

const PEOPLE: Record<Who, Text> = { woman: { pt: 'mulheres', en: 'women' }, man: { pt: 'homens', en: 'men' } };

/** The hundred partners of people like the reader, in a sentence: how many share the reader's answer, and how many would at random. */
export function finding(me: Me, partners: Partners, locale: Locale): string {
  const real = hundred(partners.real)[me.answer];
  const chance = hundred(partners.chance)[me.answer];
  const answer = ANSWERS[me.trait][me.answer].of[locale];
  const age = me.age === 'all' ? '' : ` ${AGE_WORDS[me.age][locale]}`;
  const works = me.trait === 'field';
  if (locale === 'pt') {
    const she = me.who === 'woman';
    const join = !works && (me.age === '15' || me.age === '65') ? ' e ' : ' ';
    const group = works
      ? `${answer} e ${she ? 'cujo companheiro' : 'cuja companheira'} também trabalha`
      : `${answer} que vivem em casal`;
    const match = works
      ? `${real === 1 ? 'vive' : 'vivem'} com ${she ? 'um homem' : 'uma mulher'} da mesma área`
      : `${real === 1 ? 'tem' : 'têm'} a mesma escolaridade que ${she ? 'o companheiro' : 'a companheira'}`;
    return `De cada 100 ${PEOPLE[me.who].pt}${age}${join}${group}, ${real} ${match}. Ao acaso, ${chance <= 1 ? 'seria' : 'seriam'} ${chance}.`;
  }
  const partner = me.who === 'woman' ? 'a man' : 'a woman';
  const group = works ? 'whose partner also works' : 'who live in a couple';
  const match = works
    ? `${real === 1 ? 'lives' : 'live'} with ${partner} in the same field`
    : `${real === 1 ? 'has' : 'have'} a partner with the same level of education`;
  return `Of every 100 ${PEOPLE[me.who].en}${age} ${answer} ${group}, ${real} ${match}. At random, ${chance} would.`;
}

/** How many couples share a field of work, over all fields: the heading of the list. */
export function fieldsTitle(all: Place, locale: Locale): string {
  const [real, chance] = [all.sameField, all.sameFieldChance].map(share => Math.round(100 * share));
  return locale === 'pt'
    ? `${real} em cada 100 casais em que ambos trabalham são da mesma área. Ao acaso, seriam ${chance}.`
    : `In ${real} of every 100 couples where both work, they work in the same field. At random it would be ${chance}.`;
}

/** What is measured in a municipality. */
export const MEASURES = [
  { key: 'edu', name: { pt: 'Têm a mesma escolaridade', en: 'Both have the same education' } },
  { key: 'she', name: { pt: 'A mulher tem mais escolaridade', en: 'The woman has more education' } },
  { key: 'field', name: { pt: 'Trabalham na mesma área', en: 'Both work in the same field' } },
] as const;
const PLACE_MEASURES: readonly Text[] = [
  { pt: 'casais com a mesma escolaridade', en: 'couples with the same level of education' },
  { pt: 'casais em que a mulher tem mais escolaridade', en: 'couples where the woman has more education' },
  { pt: 'casais que trabalham na mesma área', en: 'couples who work in the same field' },
];
/** A gap between a municipality and the country is only put into words from this many points. */
const GAP = 10;
export function placeNote(place: Place, all: Place, locale: Locale): string | null {
  const gaps = ([['sameEdu', 0], ['sheMore', 1], ['sameField', 2]] as const).map(([key, i]) => ({ i, by: Math.round(100 * place[key]) - Math.round(100 * all[key]) }));
  const widest = gaps.sort((a, b) => Math.abs(b.by) - Math.abs(a.by))[0];
  if (Math.abs(widest.by) < GAP) return null;
  const group = PLACE_MEASURES[widest.i][locale];
  const where = inPlace(place.name, locale);
  const diff = Math.abs(widest.by);
  return locale === 'pt'
    ? `${where}, a percentagem de ${group} fica ${diff} pontos ${widest.by > 0 ? 'acima' : 'abaixo'} da de Portugal.`
    : `${where}, the share of ${group} is ${diff} points ${widest.by > 0 ? 'higher' : 'lower'} than in Portugal as a whole.`;
}

export const PAGE = {
  tab: { pt: 'Casais', en: 'Couples' },
  title: { pt: 'Os casais em Portugal', en: 'Couples in Portugal' },
  lede: {
    pt: 'Nos 2,5 milhões de casais do país, ter a mesma escolaridade ou trabalhar na mesma área é mais comum do que seria ao acaso.',
    en: 'Among the country’s 2.5 million couples, having the same education or working in the same field is more common than it would be at random.',
  },
  meta: { pt: 'Estimativa do modelo para abril de 2021, com base nos Censos', en: 'Model estimate for April 2021, from the Census' },
  description: {
    pt: 'Os 2,5 milhões de casais em Portugal, por escolaridade e área de trabalho, no país e em cada concelho.',
    en: 'Portugal’s 2.5 million couples by education and field of work, in the country and in each municipality.',
  },
  iam: { pt: 'Sou', en: 'I am' }, and: { pt: 'e', en: 'and' },
  who: { pt: 'Mulher ou homem', en: 'Woman or man' }, age: { pt: 'Idade', en: 'Age' }, answer: { pt: 'Escolaridade ou área de trabalho', en: 'Education or field of work' },
  trait: { pt: 'O que comparar', en: 'What to compare' },
  now: { pt: 'Com quem vivem 100 pessoas como tu', en: '100 partners of people like you' },
  then: { pt: 'Com quem viveriam ao acaso', en: '100 partners at random' },
  shuffle: { pt: 'Baralhar os casais', en: 'Shuffle the couples' },
  undo: { pt: 'Voltar aos casais', en: 'Back to the couples' },
  real: { pt: 'Casais', en: 'Couples' }, chance: { pt: 'Ao acaso', en: 'At random' },
  fieldsNote: {
    pt: 'Em cada área, nos casais em que ambos trabalham, quantas pessoas em 100 vivem com alguém da mesma área e quantas vezes mais isso acontece do que ao acaso.',
    en: 'In each field, among couples where both work, the share with a partner in the same field and how many times as often as at random.',
  },
  fieldsOpen: { pt: 'Ver as 14 áreas de trabalho', en: 'See the 14 fields of work' },
  place: { pt: 'Os casais do teu concelho', en: 'Couples in your municipality' },
  search: { pt: 'Procurar concelho ou freguesia', en: 'Find a municipality or parish' },
  portugal: { pt: 'Portugal', en: 'Portugal' },
  few: { pt: 'poucos casais', en: 'too few couples' },
  method: { pt: 'Como estimámos estes números', en: 'How we estimated these figures' },
  source: { pt: 'População gerada pelo estimador.pt a partir dos Censos 2021 (INE).', en: 'Population generated by estimador.pt from the 2021 Census (INE).' },
  link: { pt: 'Descarregar a população completa', en: 'Download the full population' },
} as const;

export const METHOD: Record<Locale, readonly string[]> = {
  pt: [
    'O INE não publica tabelas sobre os dois membros de um casal. O modelo gerou uma população completa para abril de 2021, casa a casa. Os totais de cada freguesia seguem de perto as tabelas que o INE publica. Contamos os 2,5 milhões de casais dessa população. Cada casal é formado por um homem e uma mulher, casados ou não, a viver numa casa particular.',
    'Ao baralhar, todos ficam no seu concelho e com alguém do mesmo grupo de idade da pessoa com quem vivem. Só muda quem vive com quem. Os valores ao acaso são a média de todas as formas de o fazer.',
    'A área de trabalho só conta casais em que ambos trabalham. No total, a percentagem de casais na mesma área é igual à da amostra pública dos Censos (26%). Área a área, há diferenças de até 8 pontos. A maior é a das mulheres que trabalham na agricultura ou na pesca: 61% no modelo e 53% na amostra.',
    'Os quatro níveis de escolaridade são até ao 2.º ciclo, 3.º ciclo, secundário e superior. Por região, a diferença para a amostra dos Censos não passa de 2 pontos.',
    'Partilhar a escolaridade ou a área de trabalho não explica por que razão duas pessoas vivem juntas.',
  ],
  en: [
    'INE publishes no tables about both members of a couple. Our model generated a full population for April 2021, home by home. Its totals closely follow the tables INE publishes for each parish. The figures count the 2.5 million couples in that population. Each couple is a man and a woman, married or not, living in a private home.',
    'When couples are shuffled, everybody stays in their municipality and with somebody in the same age group as their partner. Only the pairing changes. The figures at random are the average of every way of doing it.',
    'Field of work counts only couples where both work. Overall, the share of couples in the same field is the same as in the public Census sample (26%). Single fields differ by up to 8 points. The largest gap is for women in farming or fishing: 61% in the model and 53% in the sample.',
    'The four levels of education are up to 6 years, 9 years, secondary and a degree. By region, these figures are within 2 points of the Census sample.',
    'Sharing a level of education or a field of work does not explain why two people live together.',
  ],
};
