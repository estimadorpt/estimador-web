/**
 * Every word of /populacao/cruzar. Each answer has a name for the table, the words that make it a group
 * ("pessoas com curso superior") and the words that say it of a group ("têm curso superior"), so any
 * figure of any table is a sentence.
 */
import { about, inPlace, percent } from '@/lib/homes/copy';
import type { Locale } from '@/lib/population/labels';
import { ASKED, filtersOf, usedBy, type Asked, type Cell, type Cross, type Measure, type QuestionId, type TopicId } from './questions';

type Text = Record<Locale, string>;
/** In each language: the name, the group after "people", and what is said of a group. */
type Answer = Record<Locale, readonly [name: string, group: string, says: string]>;
interface Words { label: Text; answers: readonly Answer[] }

const a = (pt: Answer['pt'], en: Answer['en']): Answer => ({ pt, en });
const SCHOOL = [
  { pt: 'escolaridade até ao 2.º ciclo', en: 'up to 6 years of schooling' },
  { pt: 'o 3.º ciclo', en: '9 years of schooling' },
  { pt: 'o ensino secundário', en: 'secondary education' },
  { pt: 'curso superior', en: 'a degree' },
] as const;
const SCHOOL_NAME = [
  { pt: 'Até ao 2.º ciclo', en: 'Up to 6 years' },
  { pt: '3.º ciclo', en: '9 years' },
  { pt: 'Secundário', en: 'Secondary' },
  { pt: 'Superior', en: 'Degree' },
] as const;

/** Name and "works in…", in Portuguese and in English. */
const SECTORS = [
  ['Agricultura', 'na agricultura e pesca', 'Farming', 'in farming and fishing'], ['Indústria', 'na indústria e energia', 'Industry', 'in industry and energy'],
  ['Construção', 'na construção', 'Construction', 'in construction'], ['Comércio', 'no comércio', 'Retail and wholesale', 'in retail and wholesale'],
  ['Hotéis e restaurantes', 'em hotéis e restaurantes', 'Hotels and restaurants', 'in hotels and restaurants'], ['Empresas e transportes', 'em serviços às empresas e transportes', 'Business and transport', 'in business services and transport'],
  ['Estado, ensino e saúde', 'na administração pública, no ensino ou na saúde', 'Public, schools, health', 'in public administration, education or health'], ['Outros serviços', 'noutros serviços', 'Other services', 'in other services'],
] as const;

export const WORDS: Record<QuestionId, Words> = {
  family: {
    label: { pt: 'Com quem vive', en: 'Who they live with' },
    answers: [
      a(['Em casal, sem filhos', 'que vivem em casal sem filhos', 'vivem em casal sem filhos'], ['Partner, no children', 'living with a partner and no children', 'live with a partner and no children']),
      a(['Em casal, com filhos', 'que vivem em casal com filhos', 'vivem em casal com filhos'], ['Partner and children', 'living with a partner and children', 'live with a partner and children']),
      a(['Com filhos, sem companheiro', 'que vivem com filhos e sem companheiro', 'vivem com filhos e sem companheiro'], ['Children, no partner', 'living with children and no partner', 'live with children and no partner']),
      a(['Com pai ou mãe', 'que vivem com o pai ou a mãe', 'vivem com o pai ou a mãe'], ['With a parent', 'living with a parent', 'live with a parent']),
      a(['Sozinhas', 'que vivem sozinhas', 'vivem sozinhas'], ['Alone', 'living alone', 'live alone']),
      a(['Com outras pessoas', 'que vivem com outros familiares ou amigos', 'vivem com outros familiares ou amigos'], ['With others', 'living with other relatives or friends', 'live with other relatives or friends']),
    ],
  },
  partnerEducation: {
    label: { pt: 'Escolaridade do companheiro', en: 'Partner’s education' },
    answers: SCHOOL.map((s, i) => a(
      [SCHOOL_NAME[i].pt, `cujo companheiro tem ${s.pt}`, `têm um companheiro com ${s.pt}`],
      [SCHOOL_NAME[i].en, `whose partner has ${s.en}`, `have a partner with ${s.en}`])),
  },
  partnerJob: {
    label: { pt: 'Situação do companheiro no trabalho', en: 'Partner’s work status' },
    answers: [
      a(['Trabalha', 'cujo companheiro trabalha', 'têm um companheiro que trabalha'], ['In work', 'whose partner works', 'have a partner who works']),
      a(['Desempregado', 'cujo companheiro está desempregado', 'têm um companheiro desempregado'], ['Unemployed', 'whose partner is unemployed', 'have an unemployed partner']),
      a(['Reformado', 'cujo companheiro está reformado', 'têm um companheiro reformado'], ['Retired', 'whose partner is retired', 'have a retired partner']),
      a(['Outra situação', 'cujo companheiro estuda, cuida da casa ou não pode trabalhar', 'têm um companheiro que estuda, cuida da casa ou não pode trabalhar'], ['Other', 'whose partner studies, looks after the home or cannot work', 'have a partner who studies, looks after the home or cannot work']),
    ],
  },
  partnerIndustry: {
    label: { pt: 'Setor do companheiro', en: 'Partner’s sector' },
    answers: SECTORS.map(([pt, ptIn, en, enIn]) => a(
      [pt, `cujo companheiro trabalha ${ptIn}`, `têm o companheiro a trabalhar ${ptIn}`],
      [en, `whose partner works ${enIn}`, `have a partner working ${enIn}`])),
  },
  parentsEducation: {
    label: { pt: 'Escolaridade dos pais', en: 'Parents’ education' },
    answers: SCHOOL.map((s, i) => a(
      [SCHOOL_NAME[i].pt, `que vivem com pais que têm ${s.pt}`, `vivem com pais que têm ${s.pt}`],
      [SCHOOL_NAME[i].en, `living with parents who have ${s.en}`, `live with parents who have ${s.en}`])),
  },
  youngest: {
    label: { pt: 'Idade do menor mais novo em casa', en: 'Youngest under-18 at home' },
    answers: [
      a(['Até 5 anos', 'que vivem numa casa com uma criança até aos 5 anos', 'vivem numa casa com uma criança até aos 5 anos'], ['Under 6', 'living in a home with a child under 6', 'live in a home with a child under 6']),
      a(['6 a 11 anos', 'que vivem numa casa onde a pessoa mais nova tem 6 a 11 anos', 'vivem numa casa onde a pessoa mais nova tem 6 a 11 anos'], ['6 to 11', 'living in a home where the youngest person is 6 to 11', 'live in a home where the youngest person is 6 to 11']),
      a(['12 a 17 anos', 'que vivem numa casa onde a pessoa mais nova tem 12 a 17 anos', 'vivem numa casa onde a pessoa mais nova tem 12 a 17 anos'], ['12 to 17', 'living in a home where the youngest person is 12 to 17', 'live in a home where the youngest person is 12 to 17']),
      a(['Sem menores', 'que vivem numa casa sem menores', 'vivem numa casa sem menores'], ['No under-18s', 'living in a home with no under-18s', 'live in a home with no under-18s']),
    ],
  },
  sex: {
    label: { pt: 'Sexo', en: 'Sex' },
    answers: [a(['Mulheres', 'do sexo feminino', 'são mulheres'], ['Women', 'who are women', 'are women']), a(['Homens', 'do sexo masculino', 'são homens'], ['Men', 'who are men', 'are men'])],
  },
  age: {
    label: { pt: 'Idade', en: 'Age' },
    answers: ['15 a 24', '25 a 34', '35 a 44', '45 a 54', '55 a 64', '65 a 74'].map(r => a([r, `com ${r} anos`, `têm ${r} anos`], [r.replace(' a ', ' to '), `aged ${r.replace(' a ', ' to ')}`, `are aged ${r.replace(' a ', ' to ')}`]))
      .concat(a(['75 ou mais', 'com 75 ou mais anos', 'têm 75 ou mais anos'], ['75 and over', 'aged 75 or over', 'are aged 75 or over'])),
  },
  education: {
    label: { pt: 'Escolaridade', en: 'Education' },
    answers: SCHOOL.map((s, i) => a([SCHOOL_NAME[i].pt, `com ${s.pt}`, `têm ${s.pt}`], [SCHOOL_NAME[i].en, `with ${s.en}`, `have ${s.en}`])),
  },
  job: {
    label: { pt: 'Situação no trabalho', en: 'Work status' },
    answers: [
      a(['Trabalham', 'que trabalham', 'trabalham'], ['In work', 'who work', 'work']),
      a(['Desempregadas', 'desempregadas', 'estão desempregadas'], ['Unemployed', 'who are unemployed', 'are unemployed']),
      a(['Estudam', 'que estudam', 'estudam'], ['Studying', 'who study', 'study']),
      a(['Cuidam da casa', 'que cuidam da casa', 'cuidam da casa'], ['Looking after home', 'who look after the home', 'look after the home']),
      a(['Reformadas', 'reformadas', 'estão reformadas'], ['Retired', 'who are retired', 'are retired']),
      a(['Outra situação', 'que não podem trabalhar ou estão noutra situação', 'não podem trabalhar ou estão noutra situação'], ['Other', 'who cannot work or are in another situation', 'cannot work or are in another situation']),
    ],
  },
  occupation: {
    label: { pt: 'Profissão', en: 'Occupation' },
    answers: [
      a(['Dirigentes', 'que são dirigentes ou gestores', 'são dirigentes ou gestores'], ['Managers', 'who are managers', 'are managers']),
      a(['Especialistas', 'que têm uma profissão intelectual ou científica', 'têm uma profissão intelectual ou científica'], ['Professionals', 'who are professionals', 'are professionals']),
      a(['Técnicos', 'que são técnicos de nível intermédio', 'são técnicos de nível intermédio'], ['Technicians', 'who are technicians', 'are technicians']),
      a(['Administrativos', 'que fazem trabalho administrativo', 'fazem trabalho administrativo'], ['Clerical', 'who do clerical work', 'do clerical work']),
      a(['Serviços e vendas', 'que trabalham nos serviços pessoais, na segurança ou nas vendas', 'trabalham nos serviços pessoais, na segurança ou nas vendas'], ['Service and sales', 'who work in service or sales', 'work in service or sales']),
      a(['Agricultura', 'que têm uma profissão da agricultura ou da pesca', 'têm uma profissão da agricultura ou da pesca'], ['Farming', 'who do farming or fishing work', 'do farming or fishing work']),
      a(['Operários', 'que trabalham como operários ou artífices', 'trabalham como operários ou artífices'], ['Trades', 'who work in skilled trades', 'work in skilled trades']),
      a(['Máquinas e condução', 'que operam máquinas ou conduzem', 'operam máquinas ou conduzem'], ['Machines and driving', 'who operate machinery or drive', 'operate machinery or drive']),
      a(['Não qualificados', 'que fazem trabalho não qualificado', 'fazem trabalho não qualificado'], ['Unskilled', 'who do unskilled work', 'do unskilled work']),
      a(['Forças Armadas', 'que estão nas Forças Armadas', 'estão nas Forças Armadas'], ['Armed forces', 'who are in the armed forces', 'are in the armed forces']),
    ],
  },
  industry: {
    label: { pt: 'Setor', en: 'Sector' },
    answers: SECTORS.map(([pt, ptIn, en, enIn]) => a([pt, `que trabalham ${ptIn}`, `trabalham ${ptIn}`], [en, `who work ${enIn}`, `work ${enIn}`])),
  },
  contract: {
    label: { pt: 'Vínculo', en: 'Type of employment' },
    answers: [
      a(['Por conta de outrem', 'que trabalham por conta de outrem', 'trabalham por conta de outrem'], ['Employee', 'who work for an employer', 'work for an employer']),
      a(['Por conta própria', 'que trabalham por conta própria sem empregados', 'trabalham por conta própria sem empregados'], ['Self-employed', 'who are self-employed with no staff', 'are self-employed with no staff']),
      a(['Empregadores', 'que são empregadores', 'são empregadores'], ['Employer', 'who employ others', 'employ others']),
    ],
  },
  place: {
    label: { pt: 'Local de trabalho', en: 'Place of work' },
    answers: [
      a(['Em casa', 'que trabalham em casa', 'trabalham em casa'], ['At home', 'who work at home', 'work at home']),
      a(['Na sua freguesia', 'que trabalham na sua freguesia', 'trabalham na sua freguesia'], ['Own parish', 'who work in their own parish', 'work in their own parish']),
      a(['No seu concelho', 'que trabalham noutra freguesia do seu concelho', 'trabalham noutra freguesia do seu concelho'], ['Own municipality', 'who work in another parish of their municipality', 'work in another parish of their municipality']),
      a(['Noutro concelho', 'que trabalham noutro concelho ou país', 'trabalham noutro concelho ou país'], ['Elsewhere', 'who work in another municipality or country', 'work in another municipality or country']),
      a(['Sem local fixo', 'que trabalham sem local fixo', 'trabalham sem local fixo'], ['No fixed place', 'who have no fixed workplace', 'have no fixed workplace']),
    ],
  },
  transport: {
    label: { pt: 'Transporte para o trabalho', en: 'Travel to work' },
    answers: [
      a(['A pé ou de bicicleta', 'que vão trabalhar a pé ou de bicicleta', 'vão trabalhar a pé ou de bicicleta'], ['Walk or cycle', 'who walk or cycle to work', 'walk or cycle to work']),
      a(['Carro ou mota', 'que vão trabalhar de carro ou de mota', 'vão trabalhar de carro ou de mota'], ['Car or motorbike', 'who get to work by car or motorbike', 'get to work by car or motorbike']),
      a(['Autocarro', 'que vão trabalhar de autocarro', 'vão trabalhar de autocarro'], ['Bus', 'who get to work by bus', 'get to work by bus']),
      a(['Comboio, metro ou barco', 'que vão trabalhar de comboio, metro ou barco', 'vão trabalhar de comboio, metro ou barco'], ['Train, metro or boat', 'who get to work by train, metro or boat', 'get to work by train, metro or boat']),
      a(['Outro', 'que vão trabalhar de outra forma', 'vão trabalhar de outra forma'], ['Other', 'who get to work some other way', 'get to work some other way']),
    ],
  },
  income: {
    label: { pt: 'Principal fonte de rendimento', en: 'Main source of income' },
    answers: ([
      ['Trabalho', 'do trabalho', 'Work', 'income from work'], ['Pensão', 'de uma pensão', 'Pension', 'a pension'], ['Subsídios', 'de subsídios ou do RSI', 'Benefits', 'benefits'],
      ['Família', 'da família', 'Family', 'family support'], ['Outro', 'de rendas ou de outra fonte', 'Other', 'rent or other income'],
    ] as const).map(([pt, ptOf, en, enOn]) => a([pt, `que vivem sobretudo ${ptOf}`, `vivem sobretudo ${ptOf}`], [en, `living mainly on ${enOn}`, `live mainly on ${enOn}`])),
  },
  marital: {
    label: { pt: 'Estado civil', en: 'Marital status' },
    answers: ([['Solteiras', 'Single'], ['Casadas', 'Married'], ['Divorciadas', 'Divorced'], ['Viúvas', 'Widowed']] as const)
      .map(([pt, en]) => a([pt, pt.toLowerCase(), `são ${pt.toLowerCase()}`], [en, `who are ${en.toLowerCase()}`, `are ${en.toLowerCase()}`])),
  },
  nationality: {
    label: { pt: 'Nacionalidade', en: 'Nationality' },
    answers: [
      a(['Portuguesa', 'de nacionalidade portuguesa', 'têm nacionalidade portuguesa'], ['Portuguese', 'with Portuguese nationality', 'have Portuguese nationality']),
      a(['Estrangeira', 'de nacionalidade estrangeira', 'têm nacionalidade estrangeira'], ['Foreign', 'with foreign nationality', 'have foreign nationality']),
    ],
  },
  tenure: {
    label: { pt: 'Casa própria ou arrendada', en: 'Home owned or rented' },
    answers: ([['Própria', 'numa casa própria', 'Owned', 'in an owned home'], ['Arrendada', 'numa casa arrendada', 'Rented', 'in a rented home'], ['Outra situação', 'numa casa cedida ou noutra situação', 'Other', 'living in a home lent to them or under another arrangement']] as const)
      .map(([pt, ptIn, en, enIn]) => a([pt, `que vivem ${ptIn}`, `vivem ${ptIn}`], [en, `living ${enIn}`, `live ${enIn}`])),
  },
  rooms: {
    label: { pt: 'Divisões da casa', en: 'Rooms in the home' },
    answers: ([['1 ou 2', '1 or 2'], ['3', '3'], ['4', '4'], ['5 ou mais', '5 or more']] as const)
      .map(([pt, en]) => a([pt, `que vivem numa casa com ${pt} divisões`, `vivem numa casa com ${pt} divisões`], [en, `living in a home with ${en} rooms`, `live in a home with ${en} rooms`])),
  },
  built: {
    label: { pt: 'Época de construção', en: 'When the building was built' },
    answers: ([['Até 1945', 'até 1945', 'Up to 1945', 'in 1945 or earlier'], ['1946 a 1980', 'entre 1946 e 1980', '1946 to 1980', 'between 1946 and 1980'], ['1981 a 2000', 'entre 1981 e 2000', '1981 to 2000', 'between 1981 and 2000'], ['2001 a 2010', 'entre 2001 e 2010', '2001 to 2010', 'between 2001 and 2010'], ['2011 a 2021', 'entre 2011 e 2021', '2011 to 2021', 'between 2011 and 2021']] as const)
      .map(([pt, ptIn, en, enIn]) => a([pt, `que vivem num edifício construído ${ptIn}`, `vivem num edifício construído ${ptIn}`], [en, `living in a building built ${enIn}`, `live in a building built ${enIn}`])),
  },
  access: {
    label: { pt: 'Entrada de cadeira de rodas', en: 'Wheelchair access' },
    answers: [
      a(['Entra', 'que vivem numa casa com acesso para cadeira de rodas', 'vivem numa casa com acesso para cadeira de rodas'], ['Has access', 'living in a home with wheelchair access', 'live in a home with wheelchair access']),
      a(['Não entra', 'que vivem numa casa sem acesso para cadeira de rodas', 'vivem numa casa sem acesso para cadeira de rodas'], ['No access', 'living in a home without wheelchair access', 'live in a home without wheelchair access']),
    ],
  },
};

export const TOPIC_NAMES: Record<TopicId, Text> = {
  person: { pt: 'Pessoa', en: 'Person' },
  work: { pt: 'Trabalho', en: 'Work' },
  family: { pt: 'Família em casa', en: 'Family at home' },
  home: { pt: 'Casa', en: 'Home' },
};

export const MEASURE_NAMES: Record<Measure, Text> = {
  rows: { pt: '% da linha', en: '% of row' },
  columns: { pt: '% da coluna', en: '% of column' },
  all: { pt: '% do total', en: '% of total' },
  people: { pt: 'Pessoas', en: 'People' },
};

const AND: Text = { pt: ' e ', en: ' and ' };
const OR: Text = { pt: ' ou ', en: ' or ' };
const listed = (parts: readonly string[], last: Text, locale: Locale) =>
  (parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')}${last[locale]}${parts.at(-1)}`);

/** Whom a question is asked of, said of a group. */
const ONLY_ASKED: Record<Asked, Text> = {
  adult: { pt: 'com 25 ou mais anos', en: 'aged 25 or over' },
  worker: { pt: 'que trabalham', en: 'who work' },
  couple: { pt: 'que vivem em casal', en: 'who live with a partner' },
  pair: { pt: 'cujo companheiro trabalha', en: 'whose partner works' },
  parent: { pt: 'que vivem com o pai ou a mãe', en: 'who live with a parent' },
};
/** The order in which a group's answers are said, within each kind of phrase. */
const ORDER: readonly QuestionId[] = [
  'sex', 'age', 'nationality', 'education', 'marital', 'job', 'occupation', 'industry', 'contract', 'place', 'transport', 'income',
  'family', 'youngest', 'partnerEducation', 'partnerJob', 'partnerIndustry', 'parentsEducation', 'tenure', 'rooms', 'built', 'access',
];

/** Some answers to one question: those of a row or a column, or a filter's. */
export interface Said { question: QuestionId; answers: readonly number[] }

const AGES = [15, 25, 35, 45, 55, 65, 75];
/** Ages next to each other are one span: "com 25 a 54 anos". */
function ages(answers: readonly number[], form: 1 | 2, locale: Locale): string | null {
  if (answers.length < 2 || answers.some((a, i) => i > 0 && a !== answers[i - 1] + 1)) return null;
  const from = AGES[answers[0]], last = answers.at(-1)!;
  const span = last === 6 ? `${from} ${locale === 'pt' ? 'ou mais' : 'or over'}` : `${from} ${locale === 'pt' ? 'a' : 'to'} ${AGES[last + 1] - 1}`;
  return locale === 'pt' ? `${form === 1 ? 'com' : 'têm'} ${span} anos` : `${form === 1 ? '' : 'are '}aged ${span}`;
}
/** Several answers without what they all begin with: "que vivem numa casa própria ou arrendada". */
function either(phrases: readonly string[], locale: Locale): string {
  const words = phrases.map(p => p.split(' '));
  const own = words[0].findIndex((word, i) => words.some(w => w[i] !== word || w.length <= i + 1));
  return listed(phrases.map((p, i) => (i === 0 || own < 1 ? p : words[i].slice(own).join(' '))), OR, locale);
}
/** The words of some answers to a question, as a group (1) or said of one (2). */
const phrase = ({ question, answers }: Said, form: 1 | 2, locale: Locale) =>
  (question === 'age' ? ages(answers, form, locale) : null) ?? either(answers.map(a => WORDS[question].answers[a][locale][form]), locale);

/** What the words of a group already say of whom they are about. */
function saysItself(asked: Asked, group: readonly Said[]): boolean {
  const all = (question: QuestionId, right: (answer: number) => boolean) => group.some(s => s.question === question && s.answers.every(right));
  switch (asked) {
    case 'adult': return all('age', a => a > 0);
    case 'worker': return all('job', a => a === 0) || group.some(s => ASKED[s.question] === 'worker');
    case 'couple': return all('family', a => a < 2) || group.some(s => ASKED[s.question] === 'couple' || ASKED[s.question] === 'pair');
    case 'pair': return all('partnerJob', a => a === 0) || group.some(s => ASKED[s.question] === 'pair');
    case 'parent': return all('family', a => a === 3) || group.some(s => ASKED[s.question] === 'parent');
  }
}

/** Portuguese words agree with "pessoas"; a group of men needs them to agree with "homens". */
const ofMen = (text: string) => text.replace(/\b(desempregad|reformad|solteir|casad|divorciad|viúv|sozinh)as\b/g, '$1os');
const isMen = (group: readonly Said[]) => group.some(s => s.question === 'sex' && s.answers.length === 1 && s.answers[0] === 1);

/** The kinds of phrase a group is made of, in the order they are said: "casadas", "de nacionalidade portuguesa", "com…", "que…". */
const KINDS: Record<Locale, readonly RegExp[]> = { pt: [/^(?!de |com |que |cujo )/, /^de /, /^com /, /^(que|cujo) /], en: [/^aged /, /^with /, /^living /, /^(who|whose) /] };

/** "mulheres com 25 a 34 anos e curso superior que trabalham na construção": a group, and everyone its table is asked of. */
export function groupOf(cross: Cross, said: readonly Said[], locale: Locale, everyone = false): string {
  const sex = said.find(s => s.question === 'sex' && s.answers.length === 1);
  const noun = sex ? (sex.answers[0] === 0 ? { pt: 'mulheres', en: 'women' } : { pt: 'homens', en: 'men' }) : { pt: 'pessoas', en: 'people' };
  const asked = [...new Set(usedBy({ ...cross, only: filtersOf(cross) }).map(q => ASKED[q]))].filter((a): a is Asked => a !== undefined);
  const needed = asked.filter(a => !saysItself(a, said) && !(a === 'couple' && asked.includes('pair')));
  const aged = needed.includes('adult') || said.some(s => s.question === 'age');
  const phrases = [
    ...(everyone && !aged ? [locale === 'pt' ? 'com 15 ou mais anos' : 'aged 15 or over'] : []),
    ...needed.filter(a => a === 'adult').map(a => ONLY_ASKED[a][locale]),
    ...said.filter(s => s !== sex).sort((a, b) => ORDER.indexOf(a.question) - ORDER.indexOf(b.question)).map(s => phrase(s, 1, locale)),
    ...needed.filter(a => a !== 'adult').map(a => ONLY_ASKED[a][locale]),
  ];
  const kinds = KINDS[locale].map(kind => phrases.filter(p => kind.test(p)))
    // "com 25 a 34 anos e curso superior", not "com 25 a 34 anos e com curso superior"; "que trabalham e vivem em casal".
    .map(same => listed(same.map((p, i) => (i > 0 && p.split(' ')[0] === same[i - 1].split(' ')[0] ? p.replace(/^(com|que|with|who|living) /, '') : p)), AND, locale)).filter(Boolean);
  const text = [noun[locale], ...kinds].join(' ');
  return locale === 'pt' && isMen(said) ? ofMen(text) : text;
}
/** "Pessoas com 25 ou mais anos que vivem em casal": whom the whole table counts. */
export function whoIsIn(cross: Cross, locale: Locale): string {
  const all = groupOf(cross, filtersOf(cross), locale, true);
  return all.charAt(0).toUpperCase() + all.slice(1);
}

/** Where the figures are from: a municipality or a parish, as they start a sentence. */
export interface Named { name: string; of?: string }
const starting = (place: Named | null, locale: Locale) => {
  if (!place) return inPlace('Portugal', locale);
  return place.of ? `${locale === 'pt' ? 'Em' : 'In'} ${place.name}, ${place.of}` : inPlace(place.name, locale);
};

/** The people of a figure, and everyone it is a share of: its row, its column or the table. */
export interface Figure { homes: number; of: number }

/** More answers than this make a group nobody can follow in a sentence: they are listed after it. */
const SAID_AT_ONCE = 3;
const howMany = (said: readonly Said[]) => said.filter(s => s.question !== 'sex').length;
/** "Idade: 25 a 34; Setor: Construção", and whom the table is asked of. */
function listOf(cross: Cross, said: readonly Said[], locale: Locale): string {
  const answers = said.map(s => `${WORDS[s.question].label[locale]}: ${listed(s.answers.map(a => WORDS[s.question].answers[a][locale][0]), OR, locale)}`);
  return `${locale === 'pt' ? 'Grupo' : 'Group'}: ${[groupOf(cross, [], locale, true), ...answers].join('; ')}.`;
}

/** A figure of the table as a sentence that stands on its own. */
export function finding(cross: Cross, measure: Measure, cell: Cell, figure: Figure, place: Named | null, locale: Locale): string {
  const saidBy = (questions: readonly QuestionId[], answers: readonly number[]): Said[] => answers.map((a, i) => ({ question: questions[i], answers: [a] }));
  const rows = saidBy(cross.rows, cell.row), columns = saidBy(cross.columns, cell.column), only = filtersOf(cross);
  if (measure === 'people') {
    const all = [...only, ...rows, ...columns], long = howMany(all) > SAID_AT_ONCE;
    const group = long ? `${locale === 'pt' ? 'pessoas neste grupo' : 'people in this group'}. ${listOf(cross, all, locale).slice(0, -1)}` : groupOf(cross, all, locale);
    const n = about(figure.homes, locale);
    return locale === 'pt' ? `${starting(place, locale)} há ${/milh/.test(n) ? `${n} de` : n} ${group}.` : `${starting(place, locale)} there are ${n} ${group}.`;
  }
  const [among, says] = measure === 'rows' ? [rows, columns] : measure === 'columns' ? [columns, rows] : [[], [...rows, ...columns]];
  const said = [...only, ...among];
  const told = listed(says.map(s => phrase(s, 2, locale)), AND, locale);
  const p = percent(figure, locale);
  if (howMany(said) > SAID_AT_ONCE) return `${starting(place, locale)}, ${p} ${told}. ${listOf(cross, said, locale)}`;
  return locale === 'pt'
    ? `${starting(place, locale)}, ${isMen(said) ? 'dos' : 'das'} ${groupOf(cross, said, locale)}, ${p} ${isMen(said) ? ofMen(told) : told}.`
    : `${starting(place, locale)}, of ${groupOf(cross, said, locale)}, ${p} ${told}.`;
}

/** The same share in the whole country, after a place's own. */
export const inCountry = (figure: Figure, locale: Locale) =>
  (locale === 'pt' ? `No país são ${percent(figure, locale)}.` : `In Portugal as a whole, it is ${percent(figure, locale)}.`);

export const PAGE = {
  tab: { pt: 'Cruzar', en: 'Crosstab' },
  title: { pt: 'Tabelas cruzadas dos Censos', en: 'Census crosstabs' },
  lede: {
    pt: 'Escolhe as perguntas que queres nas linhas e nas colunas e filtra quem entra na conta. Há 22 perguntas sobre pessoas, trabalho, família e casa, para o país, os concelhos e as freguesias.',
    en: 'Choose the questions for the rows and columns, then filter who is counted. There are 22 questions on people, work, family and housing, for Portugal, its municipalities and its parishes.',
  },
  meta: { pt: 'Estimativa do modelo para abril de 2021, a partir dos Censos', en: 'Model estimate for April 2021, based on the Census' },
  description: {
    pt: 'Faz a tua tabela com 22 perguntas sobre família, trabalho, escolaridade e casa, para Portugal, 308 concelhos e as freguesias. Estimativas para abril de 2021.',
    en: 'Build a table from 22 questions on family, work, education and housing for Portugal, 308 municipalities and the parishes. Estimates for April 2021.',
  },
  rows: { pt: 'Linhas', en: 'Rows' },
  columns: { pt: 'Colunas', en: 'Columns' },
  only: { pt: 'Filtros', en: 'Filters' },
  addRow: { pt: 'Juntar às linhas', en: 'Add to rows' },
  addColumn: { pt: 'Juntar às colunas', en: 'Add to columns' },
  addOnly: { pt: 'Juntar filtro', en: 'Add filter' },
  remove: { pt: 'Tirar', en: 'Remove' },
  swap: { pt: 'Trocar linhas e colunas', en: 'Swap rows and columns' },
  measure: { pt: 'Valores', en: 'Figures' },
  country: { pt: 'Portugal', en: 'Portugal' },
  back: { pt: 'Ver o país', en: 'Back to Portugal' },
  search: { pt: 'Concelho ou freguesia', en: 'Municipality or parish' },
  all: { pt: 'Total', en: 'Total' },
  people: { pt: 'Pessoas', en: 'People' },
  margin: { pt: 'Margem', en: 'Margin' },
  few: { pt: 'menos de 100 pessoas', en: 'fewer than 100 people' },
  counting: { pt: 'A contar 8,9 milhões de pessoas…', en: 'Counting 8.9 million people…' },
  nobody: { pt: 'Nenhum grupo desta tabela tem 100 pessoas ou mais. Tira um filtro ou uma pergunta.', en: 'No group in this table has 100 people or more. Remove a filter or a question.' },
  tooSmall: { pt: 'Esta freguesia tem menos de 500 pessoas com 15 ou mais anos. Mostramos o concelho.', en: 'This parish has fewer than 500 people aged 15 or over. We show its municipality instead.' },
  ready: { pt: 'Exemplos', en: 'Examples' },
  map: { pt: 'Mapa por concelho', en: 'Map by municipality' },
  listed: { pt: 'Só concelhos com pelo menos 1000 pessoas no grupo.', en: 'Only municipalities with at least 1,000 people in the group.' },
  pick: { pt: 'Toca num valor da tabela para o ver em todos os concelhos.', en: 'Tap a figure in the table to see it in every municipality.' },
  copy: { pt: 'Copiar frase', en: 'Copy sentence' },
  copied: { pt: 'Frase copiada.', en: 'Sentence copied.' },
  file: { pt: 'Fazer download da tabela (CSV)', en: 'Download table (CSV)' },
  failed: { pt: 'Não conseguimos carregar os dados.', en: 'The data could not be loaded.' },
  retry: { pt: 'Tentar de novo', en: 'Try again' },
  method: { pt: 'Como chegámos a estes números', en: 'How we estimated these figures' },
  source: {
    pt: 'População gerada pelo estimador.pt a partir dos Censos 2021 (INE).',
    en: 'Population generated by estimador.pt from the 2021 Census (INE).',
  },
  link: { pt: 'Fazer download da população completa', en: 'Download the full population' },
} as const satisfies Record<string, Text>;

/** Under the table: the groups too small to show, and what the margin column means. */
export const hiddenNote = (n: number, locale: Locale) => (locale === 'pt'
  ? `${n === 1 ? 'Falta 1 grupo' : `Faltam ${n} grupos`} com menos de 100 pessoas.`
  : `${n === 1 ? '1 group' : `${n} groups`} of fewer than 100 people ${n === 1 ? 'is' : 'are'} left out.`);
export const moreRows = (n: number, locale: Locale) => (locale === 'pt' ? `Mostrar mais ${n} linhas` : `Show ${n} more rows`);
export const MARGIN_NOTE: Text = {
  pt: 'Nove em cada dez percentagens ficam dentro da margem, em pontos, quando comparadas com os Censos.',
  en: 'Nine in ten shares are within the margin, in points, when compared with the Census.',
};

export const quote = (sentence: string, locale: Locale) =>
  `${sentence} ${locale === 'pt' ? 'Estimativa do estimador.pt para abril de 2021, a partir dos Censos.' : 'estimador.pt estimate for April 2021, based on the Census.'}`;

/** The tables offered ready made, the first being the one the page opens on. */
export const READY: ReadonlyArray<{ rows: readonly QuestionId[]; columns: readonly QuestionId[]; cell: Cell; words: Text }> = [
  { rows: ['sex', 'education'], columns: ['partnerEducation'], cell: { row: [0, 3], column: [3] }, words: { pt: 'As mulheres com curso superior vivem com quem também tem?', en: 'Do women with a degree live with partners who have one?' } },
  { rows: ['youngest', 'sex'], columns: ['job'], cell: { row: [0, 0], column: [0] }, words: { pt: 'Com crianças pequenas em casa, trabalham tantas mulheres como homens?', en: 'With small children at home, do as many women work as men?' } },
  { rows: ['age', 'education'], columns: ['family'], cell: { row: [1, 3], column: [3] }, words: { pt: 'Quem vive com os pais aos 25 a 34 anos, por escolaridade?', en: 'Who lives with their parents at 25 to 34, by education?' } },
  { rows: ['nationality', 'education'], columns: ['occupation'], cell: { row: [1, 3], column: [8] }, words: { pt: 'Que profissões têm os estrangeiros com curso superior?', en: 'What jobs do foreign graduates have?' } },
  { rows: ['age', 'family'], columns: ['tenure'], cell: { row: [1, 4], column: [1] }, words: { pt: 'Quem arrenda casa, por idade e família?', en: 'Who rents, by age and family?' } },
  { rows: ['occupation', 'sex'], columns: ['place'], cell: { row: [1, 0], column: [0] }, words: { pt: 'Quem trabalha em casa, por profissão e sexo?', en: 'Who works at home, by occupation and sex?' } },
  { rows: ['industry'], columns: ['partnerIndustry'], cell: { row: [6], column: [6] }, words: { pt: 'Os casais trabalham no mesmo setor?', en: 'Do couples work in the same sector?' } },
];

export const METHOD: Record<Locale, readonly string[]> = {
  pt: [
    'O INE publica tabelas para cada freguesia, quase sempre com uma pergunta de cada vez, por sexo e idade. O nosso modelo gerou uma população completa, casa a casa, que bate certo com essas tabelas. Esta página conta as pessoas dessa população, e por isso aceita quase qualquer combinação das 22 perguntas.',
    'O modelo aprendeu como as respostas andam juntas numa amostra pública dos Censos, que só indica a região. Depois ajustou cada freguesia aos totais que o INE publica para ela. Uma diferença local face à região só aparece se estiver nesses totais.',
    'Comparámos 900 tabelas de duas, três e quatro perguntas com essa amostra. A diferença depende do tamanho do grupo e quase nada do número de perguntas. No país, nove em cada dez percentagens ficam a menos de 2 pontos em grupos com 10 mil pessoas ou mais, de 3 a partir de 2 mil, de 5 a partir de 500 e de 8 abaixo disso. Nos concelhos e nas freguesias a margem é de pelo menos 3 pontos, porque a medimos também em tabelas do INE que o modelo não conhecia. O modelo aprendeu com a mesma amostra, por isso o erro real pode ser um pouco maior. Há casos piores: no setor do companheiro, a maior diferença chegou aos 13 pontos, no Alentejo, entre quem trabalha em hotéis e restaurantes.',
    'Os números são de abril de 2021 e contam as pessoas com 15 ou mais anos em casas particulares. Quem vive em lares, prisões ou outros alojamentos coletivos fica de fora. A escolaridade só conta a partir dos 25 anos, e a profissão, o setor, o vínculo, o local e o transporte só contam quem trabalha. Uma tabela só inclui quem responde a todas as perguntas escolhidas.',
    'Companheiro inclui marido, mulher ou parceiro sem casamento, de qualquer sexo. O setor do companheiro só conta pessoas que vivem em casal e cujo companheiro trabalha. O menor mais novo é a pessoa mais nova com menos de 18 anos na casa, seja filho, irmão, neto ou outro morador.',
  ],
  en: [
    'INE publishes tables for every parish, almost always one question at a time, by sex and age. Our model generated a full population, home by home, that matches those tables. This page counts the people in that population, so it takes almost any combination of the 22 questions.',
    'The model learned how answers go together from a public Census sample that only gives the region. It then adjusted each parish to the totals INE publishes for it. Any local difference from the region only shows if it appears in those totals.',
    'We compared 900 tables of two, three and four questions with that sample. The gap depends on the size of the group and hardly at all on the number of questions. For Portugal as a whole, nine in ten shares are within 2 points in groups of 10,000 people or more, 3 from 2,000, 5 from 500 and 8 below that. For municipalities and parishes the margin is at least 3 points, because we also measured it on INE tables the model had not seen. The model learned from the same sample, so its real error may be a little larger. Some cases are worse: for partner’s sector, the largest gap was 13 points, among hotel and restaurant workers in Alentejo.',
    'The figures are for April 2021 and count people aged 15 or over in private homes. People in care homes, prisons and other collective quarters are not counted. Education only counts people aged 25 or over, and occupation, sector, type of employment, place of work and travel only count people in work. A table only includes people who answer every question chosen.',
    'Partner covers husbands, wives and unmarried partners of either sex. Partner’s sector only counts people living with a partner who works. The youngest under-18 is the youngest person under 18 in the home, whether that is a son or daughter, a sibling, a grandchild or someone else.',
  ],
};
