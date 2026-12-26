/**
 * Every word of /populacao/cruzar. Each answer has a name for the table, the words that make it a group
 * ("pessoas com curso superior") and the words that say it of a group ("têm curso superior"), so the
 * finding of any cell of any pair is a sentence.
 */
import { inPlace, percent } from '@/lib/homes/copy';
import type { Locale } from '@/lib/population/labels';
import { ASKED, type Asked, type QuestionId, type Row } from './questions';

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
    label: { pt: 'quem vive na mesma casa', en: 'who lives in the home' },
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
    label: { pt: 'a escolaridade do companheiro', en: 'partner’s education' },
    answers: SCHOOL.map((s, i) => a(
      [SCHOOL_NAME[i].pt, `cujo companheiro tem ${s.pt}`, `têm um companheiro com ${s.pt}`],
      [SCHOOL_NAME[i].en, `whose partner has ${s.en}`, `have a partner with ${s.en}`])),
  },
  partnerJob: {
    label: { pt: 'o que faz o companheiro', en: 'partner’s work status' },
    answers: [
      a(['Trabalha', 'cujo companheiro trabalha', 'têm um companheiro que trabalha'], ['In work', 'whose partner works', 'have a partner who works']),
      a(['Desempregado', 'cujo companheiro está desempregado', 'têm um companheiro desempregado'], ['Unemployed', 'whose partner is unemployed', 'have an unemployed partner']),
      a(['Reformado', 'cujo companheiro está reformado', 'têm um companheiro reformado'], ['Retired', 'whose partner is retired', 'have a retired partner']),
      a(['Outra situação', 'cujo companheiro estuda, cuida da casa ou não pode trabalhar', 'têm um companheiro que estuda, cuida da casa ou não pode trabalhar'], ['Other', 'whose partner studies, looks after the home or cannot work', 'have a partner who studies, looks after the home or cannot work']),
    ],
  },
  partnerIndustry: {
    label: { pt: 'o setor do companheiro', en: 'partner’s sector' },
    answers: SECTORS.map(([pt, ptIn, en, enIn]) => a(
      [pt, `cujo companheiro trabalha ${ptIn}`, `têm o companheiro a trabalhar ${ptIn}`],
      [en, `whose partner works ${enIn}`, `have a partner working ${enIn}`])),
  },
  parentsEducation: {
    label: { pt: 'a escolaridade dos pais com quem vivem', en: 'education of parents at home' },
    answers: SCHOOL.map((s, i) => a(
      [SCHOOL_NAME[i].pt, `que vivem com pais que têm ${s.pt}`, `vivem com pais que têm ${s.pt}`],
      [SCHOOL_NAME[i].en, `living with parents who have ${s.en}`, `live with parents who have ${s.en}`])),
  },
  youngest: {
    label: { pt: 'a idade da criança mais nova em casa', en: 'age of the youngest under-18 at home' },
    answers: [
      a(['Até 5 anos', 'que vivem numa casa com uma criança até aos 5 anos', 'vivem numa casa com uma criança até aos 5 anos'], ['Under 6', 'in a home with a child under 6', 'live in a home with a child under 6']),
      a(['6 a 11 anos', 'que vivem numa casa onde a pessoa mais nova tem 6 a 11 anos', 'vivem numa casa onde a pessoa mais nova tem 6 a 11 anos'], ['6 to 11', 'in a home where the youngest person is 6 to 11', 'live in a home where the youngest person is 6 to 11']),
      a(['12 a 17 anos', 'que vivem numa casa onde a pessoa mais nova tem 12 a 17 anos', 'vivem numa casa onde a pessoa mais nova tem 12 a 17 anos'], ['12 to 17', 'in a home where the youngest person is 12 to 17', 'live in a home where the youngest person is 12 to 17']),
      a(['Sem menores', 'que vivem numa casa sem menores', 'vivem numa casa sem menores'], ['No under-18s', 'in a home with no under-18s', 'live in a home with no under-18s']),
    ],
  },
  sex: {
    label: { pt: 'o sexo', en: 'sex' },
    answers: [a(['Mulheres', 'do sexo feminino', 'são mulheres'], ['Women', 'who are women', 'are women']), a(['Homens', 'do sexo masculino', 'são homens'], ['Men', 'who are men', 'are men'])],
  },
  age: {
    label: { pt: 'a idade', en: 'age' },
    answers: ['15 a 24', '25 a 34', '35 a 44', '45 a 54', '55 a 64', '65 a 74'].map(r => a([r, `com ${r} anos`, `têm ${r} anos`], [r.replace(' a ', ' to '), `aged ${r.replace(' a ', ' to ')}`, `are aged ${r.replace(' a ', ' to ')}`]))
      .concat(a(['75 ou mais', 'com 75 ou mais anos', 'têm 75 ou mais anos'], ['75 and over', 'aged 75 or over', 'are aged 75 or over'])),
  },
  education: {
    label: { pt: 'a escolaridade', en: 'education' },
    answers: SCHOOL.map((s, i) => a([SCHOOL_NAME[i].pt, `com ${s.pt}`, `têm ${s.pt}`], [SCHOOL_NAME[i].en, `with ${s.en}`, `have ${s.en}`])),
  },
  job: {
    label: { pt: 'o que fazem', en: 'work status' },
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
    label: { pt: 'a profissão', en: 'occupation' },
    answers: [
      a(['Dirigentes', 'em cargos de direção ou gestão', 'são dirigentes ou gestores'], ['Managers', 'who are managers', 'are managers']),
      a(['Especialistas', 'em profissões intelectuais e científicas', 'têm uma profissão intelectual ou científica'], ['Professionals', 'who are professionals', 'are professionals']),
      a(['Técnicos', 'em profissões técnicas', 'são técnicos de nível intermédio'], ['Technicians', 'who are technicians', 'are technicians']),
      a(['Administrativos', 'em trabalho administrativo', 'fazem trabalho administrativo'], ['Clerical', 'in clerical work', 'do clerical work']),
      a(['Serviços e vendas', 'que trabalham nos serviços pessoais, na segurança ou nas vendas', 'trabalham nos serviços pessoais, na segurança ou nas vendas'], ['Service and sales', 'in service and sales jobs', 'work in service or sales']),
      a(['Agricultura', 'em profissões da agricultura ou da pesca', 'têm uma profissão da agricultura ou da pesca'], ['Farming', 'in farming and fishing jobs', 'do farming or fishing work']),
      a(['Operários', 'que trabalham como operários ou artífices', 'trabalham como operários ou artífices'], ['Trades', 'in skilled trades', 'work in skilled trades']),
      a(['Máquinas e condução', 'que operam máquinas ou conduzem', 'operam máquinas ou conduzem'], ['Machines and driving', 'who operate machinery or drive', 'operate machinery or drive']),
      a(['Não qualificados', 'em trabalho não qualificado', 'fazem trabalho não qualificado'], ['Unskilled', 'in unskilled work', 'do unskilled work']),
      a(['Forças Armadas', 'nas Forças Armadas', 'estão nas Forças Armadas'], ['Armed forces', 'in the armed forces', 'are in the armed forces']),
    ],
  },
  industry: {
    label: { pt: 'o setor onde trabalham', en: 'sector of work' },
    answers: SECTORS.map(([pt, ptIn, en, enIn]) => a([pt, `que trabalham ${ptIn}`, `trabalham ${ptIn}`], [en, `who work ${enIn}`, `work ${enIn}`])),
  },
  contract: {
    label: { pt: 'para quem trabalham', en: 'who people work for' },
    answers: [
      a(['Por conta de outrem', 'que trabalham por conta de outrem', 'trabalham por conta de outrem'], ['Employee', 'who work for an employer', 'work for an employer']),
      a(['Por conta própria', 'que trabalham por conta própria sem empregados', 'trabalham por conta própria sem empregados'], ['Self-employed', 'who are self-employed with no staff', 'are self-employed with no staff']),
      a(['Empregadores', 'que são empregadores', 'são empregadores'], ['Employer', 'who employ others', 'employ others']),
    ],
  },
  place: {
    label: { pt: 'onde trabalham', en: 'where people work' },
    answers: [
      a(['Em casa', 'que trabalham em casa', 'trabalham em casa'], ['At home', 'who work at home', 'work at home']),
      a(['Na sua freguesia', 'que trabalham na sua freguesia', 'trabalham na sua freguesia'], ['Own parish', 'who work in their own parish', 'work in their own parish']),
      a(['No seu concelho', 'que trabalham noutra freguesia do seu concelho', 'trabalham noutra freguesia do seu concelho'], ['Own municipality', 'who work in another parish of their municipality', 'work in another parish of their municipality']),
      a(['Noutro concelho', 'que trabalham noutro concelho ou país', 'trabalham noutro concelho ou país'], ['Elsewhere', 'who work in another municipality or country', 'work in another municipality or country']),
      a(['Sem local fixo', 'que trabalham sem local fixo', 'trabalham sem local fixo'], ['No fixed place', 'who have no fixed workplace', 'have no fixed workplace']),
    ],
  },
  transport: {
    label: { pt: 'como vão para o trabalho', en: 'how people get to work' },
    answers: [
      a(['A pé ou de bicicleta', 'que vão trabalhar a pé ou de bicicleta', 'vão trabalhar a pé ou de bicicleta'], ['Walk or cycle', 'who walk or cycle to work', 'walk or cycle to work']),
      a(['Carro ou mota', 'que vão trabalhar de carro ou de mota', 'vão trabalhar de carro ou de mota'], ['Car or motorbike', 'who get to work by car or motorbike', 'get to work by car or motorbike']),
      a(['Autocarro', 'que vão trabalhar de autocarro', 'vão trabalhar de autocarro'], ['Bus', 'who get to work by bus', 'get to work by bus']),
      a(['Comboio, metro ou barco', 'que vão trabalhar de comboio, metro ou barco', 'vão trabalhar de comboio, metro ou barco'], ['Train, metro or boat', 'who get to work by train, metro or boat', 'get to work by train, metro or boat']),
      a(['Outro', 'que vão trabalhar de outra forma', 'vão trabalhar de outra forma'], ['Other', 'who get to work some other way', 'get to work some other way']),
    ],
  },
  income: {
    label: { pt: 'de que vivem', en: 'what people live on' },
    answers: ([
      ['Trabalho', 'do trabalho', 'Work', 'income from work'], ['Pensão', 'de uma pensão', 'Pension', 'a pension'], ['Subsídios', 'de subsídios ou do RSI', 'Benefits', 'benefits'],
      ['Família', 'da família', 'Family', 'family support'], ['Outro', 'de rendas ou de outra fonte', 'Other', 'rent or other income'],
    ] as const).map(([pt, ptOf, en, enOn]) => a([pt, `que vivem sobretudo ${ptOf}`, `vivem sobretudo ${ptOf}`], [en, `living mainly on ${enOn}`, `live mainly on ${enOn}`])),
  },
  marital: {
    label: { pt: 'o estado civil', en: 'marital status' },
    answers: ([['Solteiras', 'Single'], ['Casadas', 'Married'], ['Divorciadas', 'Divorced'], ['Viúvas', 'Widowed']] as const)
      .map(([pt, en]) => a([pt, pt.toLowerCase(), `são ${pt.toLowerCase()}`], [en, `who are ${en.toLowerCase()}`, `are ${en.toLowerCase()}`])),
  },
  nationality: {
    label: { pt: 'a nacionalidade', en: 'nationality' },
    answers: [
      a(['Portuguesa', 'de nacionalidade portuguesa', 'têm nacionalidade portuguesa'], ['Portuguese', 'with Portuguese nationality', 'have Portuguese nationality']),
      a(['Estrangeira', 'de nacionalidade estrangeira', 'têm nacionalidade estrangeira'], ['Foreign', 'with foreign nationality', 'have foreign nationality']),
    ],
  },
  tenure: {
    label: { pt: 'se a casa é própria ou arrendada', en: 'whether the home is owned or rented' },
    answers: ([['Própria', 'numa casa própria', 'Owned', 'in an owned home'], ['Arrendada', 'numa casa arrendada', 'Rented', 'in a rented home'], ['Outra situação', 'numa casa cedida ou noutra situação', 'Other', 'in a home lent to them or under another arrangement']] as const)
      .map(([pt, ptIn, en, enIn]) => a([pt, `que vivem ${ptIn}`, `vivem ${ptIn}`], [en, `living ${enIn}`, `live ${enIn}`])),
  },
  rooms: {
    label: { pt: 'quantas divisões tem a casa', en: 'how many rooms the home has' },
    answers: ([['1 ou 2', '1 or 2'], ['3', '3'], ['4', '4'], ['5 ou mais', '5 or more']] as const)
      .map(([pt, en]) => a([pt, `que vivem numa casa com ${pt} divisões`, `vivem numa casa com ${pt} divisões`], [en, `in a home with ${en} rooms`, `live in a home with ${en} rooms`])),
  },
  built: {
    label: { pt: 'quando o edifício foi construído', en: 'when the building was built' },
    answers: ([['Até 1945', 'até 1945', 'Up to 1945', 'in 1945 or earlier'], ['1946 a 1980', 'entre 1946 e 1980', '1946 to 1980', 'between 1946 and 1980'], ['1981 a 2000', 'entre 1981 e 2000', '1981 to 2000', 'between 1981 and 2000'], ['2001 a 2010', 'entre 2001 e 2010', '2001 to 2010', 'between 2001 and 2010'], ['2011 a 2021', 'entre 2011 e 2021', '2011 to 2021', 'between 2011 and 2021']] as const)
      .map(([pt, ptIn, en, enIn]) => a([pt, `que vivem num edifício construído ${ptIn}`, `vivem num edifício construído ${ptIn}`], [en, `in a building built ${enIn}`, `live in a building built ${enIn}`])),
  },
  access: {
    label: { pt: 'se uma cadeira de rodas entra', en: 'wheelchair access' },
    answers: [
      a(['Entra', 'que vivem numa casa com acesso para cadeira de rodas', 'vivem numa casa com acesso para cadeira de rodas'], ['Has access', 'in a home with wheelchair access', 'live in a home with wheelchair access']),
      a(['Não entra', 'que vivem numa casa sem acesso para cadeira de rodas', 'vivem numa casa sem acesso para cadeira de rodas'], ['No access', 'in a home without wheelchair access', 'live in a home without wheelchair access']),
    ],
  },
};

/** Who the table counts, for every combination of asked groups. */
const WHO: Record<string, Text> = {
  '': { pt: 'pessoas com 15 ou mais anos', en: 'people aged 15 or over' },
  adult: { pt: 'pessoas com 25 ou mais anos', en: 'people aged 25 or over' },
  couple: { pt: 'pessoas que vivem em casal', en: 'people living with a partner' },
  parent: { pt: 'pessoas que vivem com o pai ou a mãe', en: 'people living with a parent' },
  worker: { pt: 'pessoas que trabalham', en: 'people who work' },
  'adult+couple': { pt: 'pessoas com 25 ou mais anos que vivem em casal', en: 'people aged 25 or over living with a partner' },
  'adult+parent': { pt: 'pessoas com 25 ou mais anos que vivem com o pai ou a mãe', en: 'people aged 25 or over living with a parent' },
  'adult+worker': { pt: 'pessoas com 25 ou mais anos que trabalham', en: 'people aged 25 or over who work' },
  'couple+parent': { pt: 'pessoas que vivem em casal e com o pai ou a mãe', en: 'people living with a partner and a parent' },
  pair: { pt: 'pessoas cujo companheiro trabalha', en: 'people whose partner works' },
  'adult+pair': { pt: 'pessoas com 25 ou mais anos cujo companheiro trabalha', en: 'people aged 25 or over whose partner works' },
  'couple+pair': { pt: 'pessoas cujo companheiro trabalha', en: 'people whose partner works' },
  'pair+parent': { pt: 'pessoas que vivem com o pai ou a mãe e cujo companheiro trabalha', en: 'people living with a parent whose partner works' },
  'pair+worker': { pt: 'pessoas que trabalham e cujo companheiro também trabalha', en: 'working people whose partner also works' },
  'couple+worker': { pt: 'pessoas que trabalham e vivem em casal', en: 'people who work and live with a partner' },
  'parent+worker': { pt: 'pessoas que trabalham e vivem com o pai ou a mãe', en: 'people who work and live with a parent' },
};
const EXTRA_PT: Record<string, string> = {
  adult: ', entre as que têm 25 ou mais anos',
  couple: ', entre as que vivem em casal',
  parent: ', entre as que vivem com o pai ou a mãe',
  worker: ', entre as que trabalham',
  'adult+couple': ', entre as que têm 25 ou mais anos e vivem em casal',
  'adult+parent': ', entre as que têm 25 ou mais anos e vivem com o pai ou a mãe',
  'adult+worker': ', entre as que têm 25 ou mais anos e trabalham',
  'couple+parent': ', entre as que vivem em casal e com o pai ou a mãe',
  'couple+worker': ', entre as que trabalham e vivem em casal',
  'parent+worker': ', entre as que trabalham e vivem com o pai ou a mãe',
};
/** "pessoas com 25 ou mais anos que vivem em casal": who the table is about. */
export function whoIsIn(rows: QuestionId, columns: QuestionId, locale: Locale): string {
  const asked = [...new Set([ASKED[rows], ASKED[columns]])].filter((x): x is Asked => x !== undefined).sort();
  return WHO[asked.join('+')]?.[locale] ?? WHO[''][locale];
}

/** Where the figures are from: a municipality or a parish, as they start a sentence. */
export interface Named { name: string; of?: string }
const starting = (place: Named | null, locale: Locale) => {
  if (!place) return inPlace('Portugal', locale);
  return place.of ? `${locale === 'pt' ? 'Em' : 'In'} ${place.name}, ${place.of}` : inPlace(place.name, locale);
};

// What the row group already says is not repeated in the finding.
const implied = (x: Asked, rows: QuestionId, r: number) =>
  (x === 'adult' && rows === 'age' && r > 0)
  || (x === 'couple' && (rows === 'partnerEducation' || rows === 'partnerJob' || rows === 'partnerIndustry' || (rows === 'family' && r <= 1)))
  || (x === 'parent' && (rows === 'parentsEducation' || (rows === 'family' && r === 3)))
  || (x === 'worker' && rows === 'job' && r === 0);

/** A cell as a sentence that stands on its own. */
export function finding(rows: QuestionId, columns: QuestionId, cell: readonly [number, number], row: Row, place: Named | null, locale: Locale): string {
  const [, group] = WORDS[rows].answers[cell[0]][locale];
  const [, , says] = WORDS[columns].answers[cell[1]][locale];
  const extra = [ASKED[rows] === 'adult' ? 'adult' as const : undefined, ASKED[columns]]
    .filter((x, i, all): x is Asked => x !== undefined && all.indexOf(x) === i && (x === 'adult' || x !== ASKED[rows]) && !implied(x, rows, cell[0]))
    .sort();
  const p = percent({ homes: row.counts[cell[1]], of: row.total }, locale);
  if (extra.includes('pair')) {
    const adult = extra.includes('adult'), both = ASKED[rows] === 'worker', named = rows === 'partnerEducation';
    return locale === 'pt'
      ? `${starting(place, locale)}, das pessoas ${group}${adult ? ', com 25 ou mais anos' : ''} e ${named ? '' : 'cujo companheiro '}${both ? 'também ' : ''}trabalha, ${p} ${says}.`
      : `${starting(place, locale)}, of people${adult ? ' aged 25 or over' : ''} ${group} and ${named ? '' : 'whose partner '}${both ? 'also ' : ''}works, ${p} ${says}.`;
  }
  if (locale === 'pt') return `${starting(place, locale)}, das pessoas ${group}${EXTRA_PT[extra.join('+')] ?? ''}, ${p} ${says}.`;
  const subject = `${extra.includes('worker') ? 'working people' : 'people'}${extra.includes('adult') ? ' aged 25 or over' : ''}`;
  const home = [extra.includes('couple') && 'a partner', extra.includes('parent') && 'a parent'].filter(Boolean).join(' and ');
  return `${starting(place, locale)}, of ${subject} ${group}${home && `, among those living with ${home}`}, ${p} ${says}.`;
}

/** The same share in the whole country, after a place's own. */
export const inCountry = (cell: number, row: Row, locale: Locale) => {
  const p = percent({ homes: row.counts[cell], of: row.total }, locale);
  return locale === 'pt' ? `No país são ${p}.` : `In Portugal as a whole, it is ${p}.`;
};

export const PAGE = {
  tab: { pt: 'Cruzar', en: 'Combine' },
  title: { pt: 'Cruza duas perguntas', en: 'Combine two questions' },
  lede: {
    pt: 'O INE não publica a maioria dos cruzamentos dos Censos, sobretudo sobre o companheiro, os pais ou os filhos com quem se vive. Estes números cruzam 22 perguntas para Portugal, os 308 concelhos e as freguesias.',
    en: 'INE does not publish most combinations of Census questions, above all those about the partner, parents or children somebody lives with. These figures combine 22 questions for Portugal, its 308 municipalities and its parishes.',
  },
  meta: { pt: 'Estimativa do modelo para abril de 2021, a partir dos Censos', en: 'Model estimate for April 2021, based on the Census' },
  description: {
    pt: 'Cruza 22 perguntas sobre família, trabalho, escolaridade e casa em Portugal, 308 concelhos e freguesias. São estimativas para abril de 2021.',
    en: 'Combine 22 questions on family, work, education and housing for Portugal, 308 municipalities and parishes, using April 2021 model estimates.',
  },
  of: { pt: 'Cruzar', en: 'Combine' },
  ask: { pt: 'com', en: 'with' },
  swap: { pt: 'Trocar linhas e colunas', en: 'Swap rows and columns' },
  rows: { pt: 'Linhas', en: 'Rows' },
  columns: { pt: 'Colunas', en: 'Columns' },
  country: { pt: 'Portugal', en: 'Portugal' },
  back: { pt: 'Ver o país', en: 'Back to Portugal' },
  search: { pt: 'Procurar concelho ou freguesia', en: 'Find a municipality or parish' },
  all: { pt: 'Total', en: 'All' },
  people: { pt: 'Pessoas', en: 'People' },
  margin: { pt: 'Margem', en: 'Margin' },
  few: { pt: 'menos de 100 pessoas', en: 'fewer than 100 people' },
  tooSmall: { pt: 'Esta freguesia tem menos de 500 pessoas com 15 ou mais anos, poucas para cruzar perguntas. Mostramos o concelho.', en: 'This parish has fewer than 500 people aged 15 or over, too few to combine questions. We show its municipality instead.' },
  published: { pt: 'O INE também publica este cruzamento.', en: 'INE also publishes this table.' },
  ready: { pt: 'Algumas perguntas', en: 'Some questions' },
  map: { pt: 'Mapa por concelho', en: 'Map by municipality' },
  listed: { pt: 'Só concelhos com pelo menos 1000 pessoas no grupo.', en: 'Only municipalities with at least 1,000 people in the group.' },
  pick: { pt: 'Escolhe um valor na tabela para o ver por concelho.', en: 'Pick a figure in the table to see it by municipality.' },
  copy: { pt: 'Copiar frase', en: 'Copy sentence' },
  copied: { pt: 'Frase copiada.', en: 'Sentence copied.' },
  failed: { pt: 'Não conseguimos carregar os dados.', en: 'The data could not be loaded.' },
  retry: { pt: 'Tentar de novo', en: 'Try again' },
  method: { pt: 'Como chegámos a estes números', en: 'How we estimated these figures' },
  source: {
    pt: 'População gerada pelo estimador.pt a partir dos Censos 2021 (INE).',
    en: 'Population generated by estimador.pt from the 2021 Census (INE).',
  },
  link: { pt: 'Fazer download da população completa', en: 'Download the full population' },
} as const;

/** What the margin column means, under the table: a place was compared with INE's tables, the country with the Census sample. */
export const marginNote = (inPlace: boolean, locale: Locale) => (locale === 'pt'
  ? `Cada linha mostra as percentagens dentro desse grupo. Nove em cada dez valores ficam dentro da margem indicada, em pontos, face ${inPlace ? 'às tabelas do INE' : 'à amostra pública dos Censos'}.`
  : `Each row shows shares within that group. Nine in ten figures fall within the margin shown, in points, of ${inPlace ? 'INE’s own tables' : 'the public Census sample'}.`);

/** Added in a place when a question is about the people somebody lives with. */
export const AT_HOME_NOTE: Text = {
  pt: 'O INE não publica respostas sobre as pessoas com quem se vive, por isso esta margem vem de outras perguntas.',
  en: 'INE does not publish answers about the people somebody lives with, so this margin comes from other questions.',
};

export const quote = (sentence: string, locale: Locale) =>
  `${sentence} ${locale === 'pt' ? 'Estimativa do estimador.pt para abril de 2021, a partir dos Censos.' : 'estimador.pt estimate for April 2021, based on the Census.'}`;

/** The pairs offered ready made, the first being the one the page opens on. */
export const READY: ReadonlyArray<{ rows: QuestionId; columns: QuestionId; cell: readonly [number, number]; words: Text }> = [
  { rows: 'education', columns: 'partnerEducation', cell: [3, 3], words: { pt: 'Quem tem curso superior vive em casal com quem também tem?', en: 'Do graduates have partners with degrees?' } },
  { rows: 'industry', columns: 'partnerIndustry', cell: [6, 6], words: { pt: 'Quem vive em casal trabalha no mesmo setor?', en: 'Do couples work in the same sector?' } },
  { rows: 'youngest', columns: 'place', cell: [0, 0], words: { pt: 'Quem vive com crianças pequenas trabalha mais a partir de casa?', en: 'Do people living with small children work from home more?' } },
  { rows: 'job', columns: 'partnerJob', cell: [1, 0], words: { pt: 'Num casal, quando um está desempregado, o outro trabalha?', en: 'When one partner is unemployed, does the other work?' } },
  { rows: 'occupation', columns: 'tenure', cell: [8, 1], words: { pt: 'Em que profissões se vive mais em casa arrendada?', en: 'In which jobs do people most often live in rented homes?' } },
  { rows: 'age', columns: 'family', cell: [1, 3], words: { pt: 'Com quem se vive em cada idade?', en: 'Who do people live with at each age?' } },
  { rows: 'industry', columns: 'transport', cell: [4, 2], words: { pt: 'Como se vai para o trabalho em cada setor?', en: 'How do people get to work in each sector?' } },
];

export const METHOD: Record<Locale, readonly string[]> = {
  pt: [
    'O INE publica tabelas para cada freguesia, quase sempre com uma pergunta de cada vez, por sexo e idade. O nosso modelo gerou uma população completa, casa a casa, que bate certo com essas tabelas. Os números resultam de contar essa população, o que permite cruzar quase todas as 22 perguntas entre si.',
    'O modelo aprendeu como as respostas andam juntas numa amostra pública dos Censos, que só indica a região. Depois ajustou cada freguesia aos totais que o INE publica para ela. Uma diferença local face à região só aparece se estiver nesses totais.',
    'Medimos a margem em tabelas do INE que o modelo não conhecia, sobre casa própria ou arrendada por tamanho e tipo de família, profissão por setor e idade, e nacionalidade por idade. Um em cada dez valores afasta-se mais do que a margem, e os casos mais extremos passaram dos 15 pontos. No país, a margem foi medida face à amostra dos Censos. As respostas sobre o companheiro, os pais e os filhos só podem ser verificadas por região, porque o INE não as publica. Por região, quase todas ficam a menos de 3 pontos da amostra. No setor do companheiro, a maior diferença chegou aos 13 pontos, no Alentejo, entre quem trabalha em hotéis e restaurantes.',
    'Os números são de abril de 2021 e contam as pessoas com 15 ou mais anos em casas particulares. Quem vive em lares, prisões ou outros alojamentos coletivos fica de fora. A escolaridade só é perguntada a partir dos 25 anos. Quando uma freguesia tem menos de 500 pessoas com 15 ou mais anos, mostramos o concelho. Grupos com menos de 100 pessoas não mostram percentagem.',
    'Companheiro inclui marido, mulher ou parceiro sem casamento, de qualquer sexo. O setor do companheiro só conta pessoas que vivem em casal e cujo companheiro trabalha. A pergunta sobre a criança mais nova refere-se à pessoa mais nova com menos de 18 anos na casa, seja filho, irmão, neto ou outro morador.',
  ],
  en: [
    'INE publishes tables for every parish, almost always one question at a time, by sex and age. Our model generated a full population, home by home, that matches those tables. These figures count that population, so almost any two of the 22 questions can be combined.',
    'The model learned how answers go together from a public Census sample that only gives the region. It then adjusted each parish to the totals INE publishes for it. Any local difference from the region only shows if it appears in those totals.',
    'We measured the margin on INE tables the model had not seen, covering owned or rented homes by family size and type, occupation by sector and by age, and nationality by age. One figure in ten is further off than the margin, and the most extreme were over 15 points out. For Portugal as a whole, the margin was measured against the Census sample. Answers about partners, parents and children can only be checked by region, because INE does not publish them. At regional level, almost all are within 3 points of the sample. For partner’s sector, the largest gap was 13 points, among hotel and restaurant workers in Alentejo.',
    'The figures are for April 2021 and count people aged 15 or over in private homes. People in care homes, prisons and other collective quarters are not counted. Education is asked from age 25. For parishes with fewer than 500 people aged 15 or over, we show the municipality. Groups of fewer than 100 people show no percentage.',
    'Partner covers husbands, wives and unmarried partners of either sex. Partner’s sector only counts people living with a partner who works. The question on the youngest under-18 counts the youngest person under 18 in the home, whether that is a son or daughter, a sibling, a grandchild or someone else.',
  ],
};
