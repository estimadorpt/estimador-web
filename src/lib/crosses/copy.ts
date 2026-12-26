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
  ['Agricultura e pesca', 'na agricultura e pesca', 'Farming and fishing', 'in farming and fishing'],
  ['Indústria e energia', 'na indústria e energia', 'Industry and energy', 'in industry and energy'],
  ['Construção', 'na construção', 'Construction', 'in construction'],
  ['Comércio', 'no comércio', 'Wholesale and retail', 'in wholesale and retail'],
  ['Hotéis e restaurantes', 'em hotéis e restaurantes', 'Hotels and restaurants', 'in hotels and restaurants'],
  ['Serviços às empresas e transportes', 'em serviços às empresas e transportes', 'Business services and transport', 'in business services and transport'],
  ['Administração pública, ensino e saúde', 'na administração pública, no ensino ou na saúde', 'Public administration, education and health', 'in public administration, education or health'],
  ['Outros serviços', 'noutros serviços', 'Other services', 'in other services'],
] as const;

export const WORDS: Record<QuestionId, Words> = {
  family: {
    label: { pt: 'Situação familiar', en: 'Living arrangements' },
    answers: [
      a(['Com companheiro, sem filhos', 'que vivem em casal sem filhos em casa', 'vivem em casal sem filhos em casa'], ['Partner, no children', 'living with a partner but no children', 'live with a partner but no children']),
      a(['Com companheiro e filhos', 'que vivem em casal com filhos', 'vivem em casal com filhos'], ['Partner and children', 'living with a partner and children', 'live with a partner and children']),
      a(['Com filhos, sem companheiro', 'que vivem com filhos mas sem companheiro', 'vivem com filhos mas sem companheiro'], ['Children, no partner', 'living with children but no partner', 'live with children but no partner']),
      a(['Com o pai ou a mãe', 'que vivem com o pai ou a mãe', 'vivem com o pai ou a mãe'], ['With a parent', 'living with a parent', 'live with a parent']),
      a(['Sozinhas', 'que vivem sozinhas', 'vivem sozinhas'], ['Alone', 'living alone', 'live alone']),
      a(['Com outras pessoas', 'que vivem com outras pessoas', 'vivem com outras pessoas'], ['With others', 'living with other people', 'live with other people']),
    ],
  },
  partnerEducation: {
    label: { pt: 'Escolaridade do companheiro', en: 'Partner’s education' },
    answers: SCHOOL.map((s, i) => a(
      [SCHOOL_NAME[i].pt, `cujo companheiro tem ${s.pt}`, `têm um companheiro com ${s.pt}`],
      [SCHOOL_NAME[i].en, `whose partner has ${s.en}`, `have a partner with ${s.en}`])),
  },
  partnerJob: {
    label: { pt: 'Situação laboral do companheiro', en: 'Partner’s employment status' },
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
      [pt, `cujo companheiro trabalha ${ptIn}`, `têm um companheiro que trabalha ${ptIn}`],
      [en, `whose partner works ${enIn}`, `have a partner who works ${enIn}`])),
  },
  parentsEducation: {
    label: { pt: 'Escolaridade dos pais', en: 'Parents’ education' },
    answers: SCHOOL.map((s, i) => a(
      [SCHOOL_NAME[i].pt, `que vivem com pais que têm ${s.pt}`, `vivem com pais que têm ${s.pt}`],
      [SCHOOL_NAME[i].en, `living with parents who have ${s.en}`, `live with parents who have ${s.en}`])),
  },
  youngest: {
    label: { pt: 'Idade do mais novo em casa', en: 'Age of youngest at home' },
    answers: [
      a(['0 a 5 anos', 'que vivem com pelo menos uma criança com menos de 6 anos', 'vivem com pelo menos uma criança com menos de 6 anos'], ['0 to 5', 'living with at least one child under 6', 'live with at least one child under 6']),
      a(['6 a 11 anos', 'que vivem numa casa onde a pessoa mais nova tem entre 6 e 11 anos', 'vivem numa casa onde a pessoa mais nova tem entre 6 e 11 anos'], ['6 to 11', 'living in a home where the youngest person is aged 6 to 11', 'live in a home where the youngest person is aged 6 to 11']),
      a(['12 a 17 anos', 'que vivem numa casa onde a pessoa mais nova tem entre 12 e 17 anos', 'vivem numa casa onde a pessoa mais nova tem entre 12 e 17 anos'], ['12 to 17', 'living in a home where the youngest person is aged 12 to 17', 'live in a home where the youngest person is aged 12 to 17']),
      a(['Só adultos', 'que vivem numa casa só com adultos', 'vivem numa casa só com adultos'], ['Adults only', 'living in a home with adults only', 'live in a home with adults only']),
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
    label: { pt: 'Situação laboral', en: 'Employment status' },
    answers: [
      a(['Trabalham', 'que trabalham', 'trabalham'], ['In work', 'who work', 'work']),
      a(['Desempregadas', 'desempregadas', 'estão desempregadas'], ['Unemployed', 'who are unemployed', 'are unemployed']),
      a(['Estudantes', 'que estudam', 'estudam'], ['Students', 'who study', 'study']),
      a(['Cuidam da casa', 'que cuidam da casa', 'cuidam da casa'], ['Looking after the home', 'who look after the home', 'look after the home']),
      a(['Reformadas', 'reformadas', 'estão reformadas'], ['Retired', 'who are retired', 'are retired']),
      a(['Outra situação', 'que não podem trabalhar ou estão noutra situação', 'não podem trabalhar ou estão noutra situação'], ['Other', 'who cannot work or are in another situation', 'cannot work or are in another situation']),
    ],
  },
  occupation: {
    label: { pt: 'Profissão', en: 'Occupation' },
    answers: [
      a(['Dirigentes e gestores', 'que têm um cargo de direção ou gestão', 'têm um cargo de direção ou gestão'], ['Managers', 'who are managers', 'are managers']),
      a(['Especialistas', 'que têm uma profissão intelectual ou científica', 'têm uma profissão intelectual ou científica'], ['Professionals', 'who are professionals', 'are professionals']),
      a(['Técnicos de nível intermédio', 'que têm uma profissão técnica de nível intermédio', 'têm uma profissão técnica de nível intermédio'], ['Technicians', 'who are technicians', 'are technicians']),
      a(['Administrativos', 'que fazem trabalho administrativo', 'fazem trabalho administrativo'], ['Clerical workers', 'who do clerical work', 'do clerical work']),
      a(['Serviços, segurança e vendas', 'que trabalham nos serviços pessoais, na segurança ou nas vendas', 'trabalham nos serviços pessoais, na segurança ou nas vendas'], ['Services, security and sales', 'who work in personal services, security or sales', 'work in personal services, security or sales']),
      a(['Agricultura e pesca', 'que têm uma profissão da agricultura ou da pesca', 'têm uma profissão da agricultura ou da pesca'], ['Farming and fishing', 'who have a farming or fishing occupation', 'have a farming or fishing occupation']),
      a(['Operários e artífices', 'que trabalham como operários ou artífices', 'trabalham como operários ou artífices'], ['Skilled trades', 'who work in skilled trades', 'work in skilled trades']),
      a(['Operadores de máquinas e condutores', 'que operam máquinas ou conduzem', 'operam máquinas ou conduzem'], ['Machine operators and drivers', 'who operate machinery or drive', 'operate machinery or drive']),
      a(['Trabalho não qualificado', 'que fazem trabalho não qualificado', 'fazem trabalho não qualificado'], ['Unskilled work', 'who do unskilled work', 'do unskilled work']),
      a(['Forças Armadas', 'que estão nas Forças Armadas', 'estão nas Forças Armadas'], ['Armed forces', 'who are in the armed forces', 'are in the armed forces']),
    ],
  },
  industry: {
    label: { pt: 'Setor', en: 'Sector' },
    answers: SECTORS.map(([pt, ptIn, en, enIn]) => a([pt, `que trabalham ${ptIn}`, `trabalham ${ptIn}`], [en, `who work ${enIn}`, `work ${enIn}`])),
  },
  contract: {
    label: { pt: 'Vínculo profissional', en: 'Type of employment' },
    answers: [
      a(['Por conta de outrem', 'que trabalham por conta de outrem', 'trabalham por conta de outrem'], ['Employees', 'who work for an employer', 'work for an employer']),
      a(['Por conta própria, sem empregados', 'que trabalham por conta própria sem empregados', 'trabalham por conta própria sem empregados'], ['Self-employed, no staff', 'who are self-employed with no staff', 'are self-employed with no staff']),
      a(['Empregadores', 'que empregam outras pessoas', 'empregam outras pessoas'], ['Employers', 'who employ others', 'employ others']),
    ],
  },
  place: {
    label: { pt: 'Local de trabalho', en: 'Place of work' },
    answers: [
      a(['Em casa', 'que trabalham em casa', 'trabalham em casa'], ['At home', 'who work at home', 'work at home']),
      a(['Na freguesia onde vivem', 'que trabalham na sua freguesia', 'trabalham na sua freguesia'], ['Same parish', 'who work in their own parish', 'work in their own parish']),
      a(['Noutra freguesia do concelho', 'que trabalham noutra freguesia do seu concelho', 'trabalham noutra freguesia do seu concelho'], ['Elsewhere in the municipality', 'who work in another parish of their municipality', 'work in another parish of their municipality']),
      a(['Noutro concelho ou país', 'que trabalham noutro concelho ou país', 'trabalham noutro concelho ou país'], ['Another municipality or country', 'who work in another municipality or country', 'work in another municipality or country']),
      a(['Sem local fixo', 'que trabalham sem local fixo', 'trabalham sem local fixo'], ['No fixed workplace', 'who have no fixed workplace', 'have no fixed workplace']),
    ],
  },
  transport: {
    label: { pt: 'Transporte para o trabalho', en: 'Travel to work' },
    answers: [
      a(['A pé ou de bicicleta', 'que vão trabalhar a pé ou de bicicleta', 'vão trabalhar a pé ou de bicicleta'], ['Walking or cycling', 'who walk or cycle to work', 'walk or cycle to work']),
      a(['Carro ou mota', 'que vão trabalhar de carro ou de mota', 'vão trabalhar de carro ou de mota'], ['Car or motorbike', 'who get to work by car or motorbike', 'get to work by car or motorbike']),
      a(['Autocarro', 'que vão trabalhar de autocarro', 'vão trabalhar de autocarro'], ['Bus', 'who get to work by bus', 'get to work by bus']),
      a(['Comboio, metro ou barco', 'que vão trabalhar de comboio, metro ou barco', 'vão trabalhar de comboio, metro ou barco'], ['Train, metro or boat', 'who get to work by train, metro or boat', 'get to work by train, metro or boat']),
      a(['Outro', 'que vão trabalhar de outra forma', 'vão trabalhar de outra forma'], ['Other', 'who get to work some other way', 'get to work some other way']),
    ],
  },
  income: {
    label: { pt: 'Fonte de rendimento', en: 'Main source of income' },
    answers: ([
      ['Trabalho', 'do trabalho', 'Work', 'income from work'], ['Pensão', 'de uma pensão', 'Pension', 'a pension'], ['Subsídios ou RSI', 'de subsídios ou do RSI', 'Benefits', 'benefits'],
      ['Apoio da família', 'do apoio da família', 'Family support', 'family support'], ['Outra fonte', 'de rendas ou de outra fonte', 'Other', 'rent or other income'],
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
    answers: ([['Própria', 'numa casa própria', 'Owned', 'in an owned home'], ['Arrendada', 'numa casa arrendada', 'Rented', 'in a rented home'], ['Outra situação', 'numa casa cedida ou noutra situação', 'Other', 'in a home provided rent-free or under another arrangement']] as const)
      .map(([pt, ptIn, en, enIn]) => a([pt, `que vivem ${ptIn}`, `vivem ${ptIn}`], [en, `living ${enIn}`, `live ${enIn}`])),
  },
  rooms: {
    label: { pt: 'Número de divisões', en: 'Number of rooms' },
    answers: ([['1 ou 2', '1 or 2'], ['3', '3'], ['4', '4'], ['5 ou mais', '5 or more']] as const)
      .map(([pt, en]) => a([pt, `que vivem numa casa com ${pt} divisões`, `vivem numa casa com ${pt} divisões`], [en, `living in a home with ${en} rooms`, `live in a home with ${en} rooms`])),
  },
  built: {
    label: { pt: 'Época de construção', en: 'Construction period' },
    answers: ([['Até 1945', 'até 1945', '1945 or earlier', 'in 1945 or earlier'], ['1946 a 1980', 'entre 1946 e 1980', '1946 to 1980', 'between 1946 and 1980'], ['1981 a 2000', 'entre 1981 e 2000', '1981 to 2000', 'between 1981 and 2000'], ['2001 a 2010', 'entre 2001 e 2010', '2001 to 2010', 'between 2001 and 2010'], ['2011 a 2021', 'entre 2011 e 2021', '2011 to 2021', 'between 2011 and 2021']] as const)
      .map(([pt, ptIn, en, enIn]) => a([pt, `que vivem num edifício construído ${ptIn}`, `vivem num edifício construído ${ptIn}`], [en, `living in a building built ${enIn}`, `live in a building built ${enIn}`])),
  },
  access: {
    label: { pt: 'Acesso para cadeira de rodas', en: 'Wheelchair access' },
    answers: [
      a(['Com acesso', 'que vivem numa casa com acesso para cadeira de rodas', 'vivem numa casa com acesso para cadeira de rodas'], ['Has access', 'living in a home with wheelchair access', 'live in a home with wheelchair access']),
      a(['Sem acesso', 'que vivem numa casa sem acesso para cadeira de rodas', 'vivem numa casa sem acesso para cadeira de rodas'], ['No access', 'living in a home without wheelchair access', 'live in a home without wheelchair access']),
    ],
  },
};

export const TOPIC_NAMES: Record<TopicId, Text> = {
  person: { pt: 'Pessoa', en: 'Person' },
  work: { pt: 'Trabalho', en: 'Work' },
  family: { pt: 'Família', en: 'Family' },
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
    : `${starting(place, locale)}, among ${groupOf(cross, said, locale)}, ${p} ${told}.`;
}

/** The same share in the whole country, after a place's own. */
export const inCountry = (figure: Figure, locale: Locale) =>
  (locale === 'pt' ? `Em Portugal, a percentagem é de ${percent(figure, locale)}.` : `The figure for Portugal is ${percent(figure, locale)}.`);

export const PAGE = {
  tab: { pt: 'Cruzar', en: 'Crosstab' },
  title: { pt: 'Tabelas cruzadas da população', en: 'Population crosstabs' },
  lede: {
    pt: 'Podes cruzar quantas quiseres de 22 perguntas sobre pessoas, trabalho, família e casa. Há estimativas para Portugal, para os 308 concelhos e para as freguesias.',
    en: 'You can combine as many as you like of 22 questions about people, work, family and housing. There are estimates for Portugal, its 308 municipalities and its parishes.',
  },
  meta: { pt: 'Estimativa do modelo para abril de 2021, a partir dos Censos', en: 'Model estimate for April 2021, based on the Census' },
  description: {
    pt: 'Cruza 22 perguntas sobre a população de Portugal. Estimativas do modelo por concelho e freguesia, a partir dos Censos 2021.',
    en: 'Combine 22 questions about Portugal’s population. Model estimates by municipality and parish, based on the 2021 Census.',
  },
  rows: { pt: 'Linhas', en: 'Rows' },
  columns: { pt: 'Colunas', en: 'Columns' },
  only: { pt: 'Filtros', en: 'Filters' },
  addRow: { pt: 'Adicionar às linhas', en: 'Add to rows' },
  addColumn: { pt: 'Adicionar às colunas', en: 'Add to columns' },
  addOnly: { pt: 'Adicionar filtro', en: 'Add filter' },
  remove: { pt: 'Remover', en: 'Remove' },
  swap: { pt: 'Trocar linhas e colunas', en: 'Swap rows and columns' },
  measure: { pt: 'Valores', en: 'Figures' },
  country: { pt: 'Portugal', en: 'Portugal' },
  back: { pt: 'Ver o país', en: 'Back to Portugal' },
  search: { pt: 'Concelho ou freguesia', en: 'Municipality or parish' },
  all: { pt: 'Total', en: 'Total' },
  people: { pt: 'Pessoas', en: 'People' },
  margin: { pt: 'Margem de erro', en: 'Margin of error' },
  few: { pt: 'menos de 100 pessoas', en: 'fewer than 100 people' },
  counting: { pt: 'A contar 8,9 milhões de pessoas…', en: 'Counting 8.9 million people…' },
  nobody: { pt: 'Todos os grupos têm menos de 100 pessoas. Remove um filtro ou uma pergunta.', en: 'Every group has fewer than 100 people. Remove a filter or a question.' },
  tooSmall: { pt: 'Esta freguesia tem menos de 500 habitantes com 15 ou mais anos. Os valores são do concelho.', en: 'This parish has fewer than 500 residents aged 15 or over. The figures are for the whole municipality.' },
  ready: { pt: 'Exemplos', en: 'Examples' },
  map: { pt: 'Mapa por concelho', en: 'Map by municipality' },
  listed: { pt: 'Só concelhos com pelo menos 1\u00a0000 pessoas no grupo.', en: 'Only municipalities with at least 1,000 people in the group.' },
  pick: { pt: 'Escolhe um valor para comparar os concelhos.', en: 'Select a figure to compare municipalities.' },
  copy: { pt: 'Copiar frase', en: 'Copy sentence' },
  copied: { pt: 'Frase copiada.', en: 'Sentence copied.' },
  file: { pt: 'Fazer download da tabela (CSV)', en: 'Download table (CSV)' },
  rounded: { pt: 'As contagens estão arredondadas a três algarismos.', en: 'Counts are rounded to three figures.' },
  failed: { pt: 'Não foi possível carregar os dados.', en: 'The data could not be loaded.' },
  retry: { pt: 'Tentar de novo', en: 'Try again' },
  method: { pt: 'Como chegámos a estes números', en: 'How we estimated these figures' },
  source: {
    pt: 'Estimativas do estimador.pt com base nos Censos 2021 do INE.',
    en: 'Estimates by estimador.pt based on INE’s 2021 Census.',
  },
  link: { pt: 'Fazer download da população sintética completa', en: 'Download the full synthetic population' },
} as const satisfies Record<string, Text>;

/** Under the table: the groups too small to show, and what the margin column means. */
export const hiddenNote = (n: number, locale: Locale) => (locale === 'pt'
  ? `${n === 1 ? 'Omitimos 1 grupo' : `Omitimos ${n} grupos`} com menos de 100 pessoas.`
  : `We left out ${n === 1 ? '1 group' : `${n} groups`} with fewer than 100 people.`);
export const moreRows = (n: number, locale: Locale) => (locale === 'pt' ? `Mostrar mais ${n} ${n === 1 ? 'linha' : 'linhas'}` : `Show ${n} more ${n === 1 ? 'row' : 'rows'}`);
export const MARGIN_NOTE: Text = {
  pt: 'Em 9 de cada 10 comparações com os Censos, a diferença ficou dentro da margem de erro, em pontos percentuais.',
  en: 'In 9 out of 10 comparisons with the Census, the difference was within the margin of error, in percentage points.',
};

export const quote = (sentence: string, locale: Locale) =>
  `${sentence} ${locale === 'pt' ? 'Estimativa do estimador.pt para abril de 2021, com base nos Censos 2021 do INE.' : 'Estimate by estimador.pt for April 2021, based on INE’s 2021 Census.'}`;

/** The tables offered ready made, the first being the one the page opens on. */
export const READY: ReadonlyArray<{ rows: readonly QuestionId[]; columns: readonly QuestionId[]; cell: Cell; words: Text }> = [
  { rows: ['sex', 'education'], columns: ['partnerEducation'], cell: { row: [0, 3], column: [3] }, words: { pt: 'As mulheres com curso superior têm companheiros com curso superior?', en: 'Do women with a degree have partners with a degree?' } },
  { rows: ['youngest', 'sex'], columns: ['job'], cell: { row: [0, 0], column: [0] }, words: { pt: 'Com crianças até aos 5 anos em casa, trabalham tantas mulheres como homens?', en: 'With a child under 6 at home, are women as likely as men to work?' } },
  { rows: ['age', 'education'], columns: ['family'], cell: { row: [1, 3], column: [3] }, words: { pt: 'Quem vive com os pais entre os 25 e os 34 anos?', en: 'Who lives with their parents between 25 and 34?' } },
  { rows: ['nationality', 'education'], columns: ['occupation'], cell: { row: [1, 3], column: [8] }, words: { pt: 'Que profissões têm os estrangeiros com curso superior?', en: 'What jobs do foreign nationals with a degree have?' } },
  { rows: ['age', 'family'], columns: ['tenure'], cell: { row: [1, 4], column: [1] }, words: { pt: 'Em que idades e famílias é mais comum arrendar casa?', en: 'Which ages and families are most likely to rent?' } },
  { rows: ['occupation', 'sex'], columns: ['place'], cell: { row: [1, 0], column: [0] }, words: { pt: 'Em que profissões é mais comum trabalhar em casa?', en: 'In which occupations is working at home most common?' } },
  { rows: ['industry'], columns: ['partnerIndustry'], cell: { row: [6], column: [6] }, words: { pt: 'Os casais trabalham no mesmo setor?', en: 'Do couples work in the same sector?' } },
];

export const METHOD: Record<Locale, readonly string[]> = {
  pt: [
    'O INE publica tabelas por freguesia, quase sempre com as respostas a uma só pergunta, por sexo e idade. O modelo simulou a população completa, casa a casa, de forma a reproduzir essas tabelas. Nessa população é possível cruzar quase todas as combinações das 22 perguntas.',
    'O modelo aprendeu como as respostas se relacionam numa amostra pública dos Censos, que só identifica a região. Depois ajustou a população de cada freguesia aos totais do INE. Só esses totais permitem distinguir a freguesia da região.',
    'Comparámos 900 tabelas de duas, três e quatro perguntas com a amostra. O erro depende sobretudo do tamanho do grupo e muito pouco do número de perguntas. Em Portugal, 9 em cada 10 diferenças ficaram abaixo de 2 pontos percentuais nos grupos com pelo menos 10\u00a0000 pessoas. O limite foi de 3 pontos a partir de 2\u00a0000 pessoas, 5 a partir de 500 e 8 abaixo de 500. Nos concelhos e nas freguesias, a margem mínima é de 3 pontos, porque a medimos também em tabelas do INE que o modelo nunca tinha visto. O erro real pode ser um pouco maior, porque o modelo aprendeu com a mesma amostra. Há casos piores: no setor do companheiro, a maior diferença foi de 13 pontos, entre quem trabalha em hotéis e restaurantes no Alentejo.',
    'As estimativas referem-se a abril de 2021 e abrangem pessoas com 15 ou mais anos em casas particulares. Excluem quem vive em lares, prisões ou outros alojamentos coletivos. A escolaridade só conta a partir dos 25 anos. A profissão, o setor, o vínculo, o local de trabalho e o transporte só contam quem trabalha. Cada tabela inclui apenas quem responde a todas as perguntas escolhidas.',
    'O companheiro pode ser de qualquer sexo, com ou sem casamento. O setor do companheiro só conta quem vive em casal e tem um companheiro que trabalha. A idade do mais novo em casa é a do morador mais novo com menos de 18 anos, seja filho, irmão, neto ou outra pessoa.',
  ],
  en: [
    'Statistics Portugal (INE) publishes tables for each parish, usually with the answers to one question by sex and age. The model simulated the entire population, household by household, to match those tables. In that population, almost any of the 22 questions can be combined.',
    'The model learnt how answers relate to each other from a public Census sample, which only identifies the region. It then adjusted each parish’s population to match INE’s totals. Local differences from the region appear only if those totals reflect them.',
    'We compared 900 tables of two, three and four questions with the sample. The error depends mainly on the size of the group and very little on the number of questions. For Portugal, 9 in 10 differences were below 2 percentage points for groups of at least 10,000 people. The limit was 3 points for groups of at least 2,000, 5 for at least 500 and 8 for smaller groups. For municipalities and parishes the margin is at least 3 points, because we also measured it on INE tables the model had never seen. The true error may be slightly higher, because the model learnt from the same sample. Some cases are worse: for the partner’s sector, the largest difference was 13 points, among hotel and restaurant workers in Alentejo.',
    'The estimates cover people aged 15 or over living in private households in April 2021. They exclude residents of care homes, prisons and other communal establishments. Education only counts people aged 25 or over. Occupation, sector, type of employment, place of work and travel to work only count people in work. Each table includes only people who answer every question chosen.',
    'A partner can be of either sex, married or not. The partner’s sector only counts people who live with a partner in work. The age of the youngest at home is that of the youngest person under 18 in the household, whether a child, a sibling, a grandchild or someone else.',
  ],
};
