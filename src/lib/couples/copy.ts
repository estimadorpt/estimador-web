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
  ['Bancos e imobiliário', 'em bancos, seguros ou imobiliárias', 'Banking and property', 'in banking, insurance or property'],
  ['Consultoria e ciência', 'em consultoria, engenharia ou ciência', 'Consulting and science', 'in consulting, engineering or science'],
  ['Limpeza e segurança', 'na limpeza, segurança ou outros serviços a empresas', 'Cleaning and security', 'in cleaning, security or other support services'],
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
    const partnered = works ? ` e ${she ? 'cujo companheiro' : 'cuja companheira'} também trabalha` : ' que vivem em casal';
    return `De cada 100 ${PEOPLE[me.who].pt}${age} ${answer}${partnered}, ${real} vivem com ${she ? 'um homem' : 'uma mulher'} ${works ? 'da mesma área' : 'com a mesma escolaridade'}. Ao acaso, seriam ${chance}.`;
  }
  const partner = me.who === 'woman' ? 'a man' : 'a woman';
  return `Of every 100 ${PEOPLE[me.who].en}${age} ${answer} ${works ? 'whose partner also works' : 'who live with a partner'}, ${real} live with ${partner} ${works ? 'in the same field' : 'with the same level of education'}. At random it would be ${chance}.`;
}

/** The largest leap over chance among the fields of work, as the heading of their list. */
export function fieldsTitle(list: ReadonlyArray<{ field: number; real: number; chance: number }>, who: Who, locale: Locale): string {
  const top = list[0];
  const times = Math.floor(top.real / top.chance);
  const where = FIELDS[top.field].of[locale];
  return locale === 'pt'
    ? `${who === 'woman' ? 'As mulheres' : 'Os homens'} ${where} vivem com alguém da mesma área ${times} vezes mais do que ao acaso`
    : `${who === 'woman' ? 'Women' : 'Men'} ${where} are ${times} times likelier than chance to live with someone in the same field`;
}

/** What is measured in a municipality. */
export const MEASURES = [
  { key: 'edu', name: { pt: 'Têm a mesma escolaridade', en: 'Same level of education' } },
  { key: 'she', name: { pt: 'A mulher estudou mais', en: 'She has more education' } },
  { key: 'field', name: { pt: 'Trabalham na mesma área', en: 'Work in the same field' } },
] as const;
/** A gap between a municipality and the country is only put into words from this many points. */
const GAP = 10;
export function placeNote(place: Place, all: Place, locale: Locale): string | null {
  const gaps = ([['sameEdu', 0], ['sheMore', 1], ['sameField', 2]] as const).map(([key, i]) => ({ i, by: Math.round(100 * place[key]) - Math.round(100 * all[key]) }));
  const widest = gaps.sort((a, b) => Math.abs(b.by) - Math.abs(a.by))[0];
  if (Math.abs(widest.by) < GAP) return null;
  const measure = MEASURES[widest.i].name[locale];
  const where = inPlace(place.name, locale);
  return locale === 'pt'
    ? `${where}, a diferença maior para o país é em «${measure.toLowerCase()}»: ${Math.abs(widest.by)} pontos ${widest.by > 0 ? 'acima' : 'abaixo'}.`
    : `${where}, the widest gap with the country is in “${measure.toLowerCase()}”: ${Math.abs(widest.by)} points ${widest.by > 0 ? 'higher' : 'lower'}.`;
}

export const PAGE = {
  tab: { pt: 'Casais', en: 'Couples' },
  title: { pt: 'Quem vive com quem', en: 'Who lives with whom' },
  lede: {
    pt: 'Vê com quem vivem as pessoas como tu. Depois baralha todos os casais do país e compara.',
    en: 'See who people like you live with. Then shuffle every couple in the country and compare.',
  },
  meta: { pt: 'Estimativa do modelo para abril de 2021, a partir dos Censos', en: 'Model estimate for April 2021, based on the Census' },
  description: {
    pt: 'A escolaridade e a área de trabalho dos casais em Portugal, comparadas com o que seria se os pares fossem feitos ao acaso.',
    en: 'The education and field of work of couples in Portugal, compared with what they would be if couples were paired at random.',
  },
  iam: { pt: 'Sou', en: 'I am' }, and: { pt: 'e', en: 'and' },
  who: { pt: 'Mulher ou homem', en: 'Woman or man' }, age: { pt: 'Idade', en: 'Age' }, answer: { pt: 'Escolaridade ou área de trabalho', en: 'Education or field of work' },
  trait: { pt: 'O que comparar', en: 'What to compare' },
  now: { pt: '100 companheiros de pessoas como tu', en: '100 partners of people like you' },
  then: { pt: '100 companheiros ao acaso', en: '100 partners at random' },
  shuffle: { pt: 'Baralhar os casais', en: 'Shuffle the couples' },
  undo: { pt: 'Voltar aos casais', en: 'Back to the couples' },
  real: { pt: 'Casais', en: 'Couples' }, chance: { pt: 'Ao acaso', en: 'At random' },
  fieldsNote: { pt: 'De cada 100 com companheiro que também trabalha, quantos partilham a área, e quantas vezes mais isso acontece do que ao acaso. Escolhe uma área para ver os 100.', en: 'Out of 100 whose partner also works, how many share the field, and how many times more often than at random. Pick a field to see all 100.' },
  place: { pt: 'Os casais do teu concelho', en: 'Couples in your municipality' },
  search: { pt: 'Procurar concelho ou freguesia', en: 'Find a municipality or parish' },
  portugal: { pt: 'Portugal', en: 'Portugal' },
  few: { pt: 'poucos casais', en: 'too few couples' },
  method: { pt: 'Como chegámos a estes números', en: 'How we worked this out' },
  source: { pt: 'População gerada pelo estimador.pt a partir dos Censos 2021 (INE).', en: 'Population generated by estimador.pt from the 2021 Census (INE).' },
  link: { pt: 'Fazer download da população completa', en: 'Download the full population' },
} as const;

export const METHOD: Record<Locale, readonly string[]> = {
  pt: [
    'O INE não publica tabelas sobre os dois membros de um casal. O nosso modelo gerou uma população completa, casa a casa, que bate certo com as tabelas de cada freguesia, e estes números contam os 2,5 milhões de casais dessa população.',
    'Ao baralhar, cada pessoa fica no seu concelho e com alguém do mesmo grupo de idade do seu companheiro. Só muda o par. Os valores ao acaso são a média de todas as formas de o fazer.',
    'A área de trabalho só conta casais em que ambos trabalham. O nosso modelo juntava alguns setores demasiadas ou poucas vezes, até 8 pontos na agricultura, por isso no país usamos os pares da amostra pública dos Censos, ajustados ao número de homens e mulheres de cada área.',
    'A escolaridade compara quatro níveis: até ao 2.º ciclo, 3.º ciclo, secundário e superior. Por região, estes números ficam a menos de 2 pontos da amostra dos Censos.',
    'Contamos casais de um homem e uma mulher, casados ou não, que vivem numa casa particular.',
  ],
  en: [
    'INE publishes no tables about both members of a couple. Our model generated a full population, home by home, that matches the tables of every parish, and these figures count its 2.5 million couples.',
    'When we shuffle, everybody stays in their municipality and with somebody in the same age group as their partner. Only the match changes. The figures at random are the average of every way of doing it.',
    'Field of work counts only couples where both work. Our model paired some fields too often or too seldom, by up to 8 points in farming, so for the country we use the pairs in the public Census sample, adjusted to the number of men and women in each field.',
    'Education compares four levels: up to 6 years, 9 years, secondary and a degree. By region, these figures are within 2 points of the Census sample.',
    'We count couples of a man and a woman, married or not, who live in a private home.',
  ],
};
