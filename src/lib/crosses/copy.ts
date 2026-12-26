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
  { pt: 'até ao 2.º ciclo', en: 'up to year 6' }, { pt: '3.º ciclo', en: 'year 9' }, { pt: 'ensino secundário', en: 'secondary school' }, { pt: 'curso superior', en: 'a degree' },
] as const;
const SCHOOL_NAME = [
  { pt: 'Até ao 2.º ciclo', en: 'Up to year 6' }, { pt: '3.º ciclo', en: 'Year 9' }, { pt: 'Secundário', en: 'Secondary' }, { pt: 'Superior', en: 'Degree' },
] as const;

export const WORDS: Record<QuestionId, Words> = {
  family: {
    label: { pt: 'com quem vivem', en: 'who they live with' },
    answers: [
      a(['Em casal, sem filhos', 'que vivem em casal sem filhos', 'vivem em casal sem filhos'], ['Partner, no children', 'living with a partner and no children', 'live with a partner and no children']),
      a(['Em casal, com filhos', 'que vivem em casal com filhos', 'vivem em casal com filhos'], ['Partner and children', 'living with a partner and children', 'live with a partner and children']),
      a(['Com filhos, sem casal', 'que vivem com filhos e sem companheiro', 'vivem com filhos e sem companheiro'], ['Children, no partner', 'living with children and no partner', 'live with children and no partner']),
      a(['Com pai ou mãe', 'que vivem com o pai ou a mãe', 'vivem com o pai ou a mãe'], ['With a parent', 'living with a parent', 'live with a parent']),
      a(['Sozinhas', 'que vivem sozinhas', 'vivem sozinhas'], ['Alone', 'living alone', 'live alone']),
      a(['Com outras pessoas', 'que vivem com outros familiares ou amigos', 'vivem com outros familiares ou amigos'], ['With others', 'living with other relatives or friends', 'live with other relatives or friends']),
    ],
  },
  partnerEducation: {
    label: { pt: 'a escolaridade do companheiro', en: 'their partner’s education' },
    answers: SCHOOL.map((s, i) => a(
      [SCHOOL_NAME[i].pt, `cujo companheiro tem ${s.pt}`, `vivem com alguém que tem ${s.pt}`],
      [SCHOOL_NAME[i].en, `whose partner has ${s.en}`, `live with a partner who has ${s.en}`])),
  },
  partnerJob: {
    label: { pt: 'o que faz o companheiro', en: 'what their partner does' },
    answers: [
      a(['Trabalha', 'cujo companheiro trabalha', 'têm um companheiro que trabalha'], ['Works', 'whose partner works', 'have a partner who works']),
      a(['Desempregado', 'cujo companheiro está desempregado', 'têm um companheiro desempregado'], ['Unemployed', 'whose partner is unemployed', 'have an unemployed partner']),
      a(['Reformado', 'cujo companheiro está reformado', 'têm um companheiro reformado'], ['Retired', 'whose partner is retired', 'have a retired partner']),
      a(['Outra situação', 'cujo companheiro estuda, cuida da casa ou não pode trabalhar', 'têm um companheiro que estuda, cuida da casa ou não pode trabalhar'], ['Other', 'whose partner studies, looks after the home or cannot work', 'have a partner who studies, looks after the home or cannot work']),
    ],
  },
  parentsEducation: {
    label: { pt: 'a escolaridade dos pais com quem vivem', en: 'the education of the parents they live with' },
    answers: SCHOOL.map((s, i) => a(
      [SCHOOL_NAME[i].pt, `que vivem com pais que têm ${s.pt}`, `vivem com pais que têm ${s.pt}`],
      [SCHOOL_NAME[i].en, `living with parents who have ${s.en}`, `live with parents who have ${s.en}`])),
  },
  youngest: {
    label: { pt: 'a idade da criança mais nova em casa', en: 'the age of the youngest child at home' },
    answers: [
      a(['Até 5 anos', 'com uma criança até 5 anos em casa', 'têm uma criança até 5 anos em casa'], ['Under 6', 'with a child under 6 at home', 'have a child under 6 at home']),
      a(['6 a 11 anos', 'cuja criança mais nova em casa tem 6 a 11 anos', 'têm em casa uma criança mais nova de 6 a 11 anos'], ['6 to 11', 'whose youngest child at home is 6 to 11', 'have a youngest child of 6 to 11 at home']),
      a(['12 a 17 anos', 'cujo menor mais novo em casa tem 12 a 17 anos', 'têm em casa um menor mais novo de 12 a 17 anos'], ['12 to 17', 'whose youngest child at home is 12 to 17', 'have a youngest child of 12 to 17 at home']),
      a(['Sem menores', 'sem menores em casa', 'não têm menores em casa'], ['No under-18s', 'with no under-18s at home', 'have no under-18s at home']),
    ],
  },
  sex: {
    label: { pt: 'o sexo', en: 'their sex' },
    answers: [a(['Mulheres', 'do sexo feminino', 'são mulheres'], ['Women', 'who are women', 'are women']), a(['Homens', 'do sexo masculino', 'são homens'], ['Men', 'who are men', 'are men'])],
  },
  age: {
    label: { pt: 'a idade', en: 'their age' },
    answers: ['15 a 24', '25 a 34', '35 a 44', '45 a 54', '55 a 64', '65 a 74'].map(r => a([`${r} anos`, `de ${r} anos`, `têm ${r} anos`], [r.replace(' a ', ' to '), `aged ${r.replace(' a ', ' to ')}`, `are aged ${r.replace(' a ', ' to ')}`]))
      .concat(a(['75 ou mais', 'de 75 ou mais anos', 'têm 75 ou mais anos'], ['75 and over', 'aged 75 or over', 'are aged 75 or over'])),
  },
  education: {
    label: { pt: 'a escolaridade', en: 'their education' },
    answers: SCHOOL.map((s, i) => a([SCHOOL_NAME[i].pt, `com ${s.pt}`, `têm ${s.pt}`], [SCHOOL_NAME[i].en, `with ${s.en}`, `have ${s.en}`])),
  },
  job: {
    label: { pt: 'o que fazem', en: 'what they do' },
    answers: [
      a(['Trabalham', 'que trabalham', 'trabalham'], ['Work', 'who work', 'work']),
      a(['Desempregadas', 'desempregadas', 'estão desempregadas'], ['Unemployed', 'who are unemployed', 'are unemployed']),
      a(['Estudam', 'que estudam', 'estudam'], ['Study', 'who study', 'study']),
      a(['Cuidam da casa', 'que cuidam da casa', 'cuidam da casa'], ['Look after the home', 'who look after the home', 'look after the home']),
      a(['Reformadas', 'reformadas', 'estão reformadas'], ['Retired', 'who are retired', 'are retired']),
      a(['Outra situação', 'sem poder trabalhar ou noutra situação', 'não podem trabalhar ou estão noutra situação'], ['Other', 'who cannot work or do something else', 'cannot work or do something else']),
    ],
  },
  occupation: {
    label: { pt: 'a profissão', en: 'their occupation' },
    answers: [
      a(['Dirigentes', 'em cargos de direção', 'são dirigentes ou gestores'], ['Managers', 'who are managers', 'are managers']),
      a(['Especialistas', 'em profissões intelectuais e científicas', 'têm uma profissão intelectual ou científica'], ['Professionals', 'who are professionals', 'are professionals']),
      a(['Técnicos', 'em profissões técnicas', 'são técnicos de nível intermédio'], ['Technicians', 'who are technicians', 'are technicians']),
      a(['Administrativos', 'em trabalho administrativo', 'são administrativos'], ['Clerical', 'in clerical jobs', 'have clerical jobs']),
      a(['Serviços e vendas', 'nos serviços pessoais, segurança e vendas', 'trabalham nos serviços pessoais, segurança ou vendas'], ['Service and sales', 'in service and sales jobs', 'have service or sales jobs']),
      a(['Agricultura', 'em profissões da agricultura e pesca', 'têm uma profissão da agricultura ou da pesca'], ['Farming', 'in farming and fishing jobs', 'have farming or fishing jobs']),
      a(['Operários', 'operárias e artífices', 'são operários ou artífices'], ['Trades', 'in skilled trades', 'have skilled trades']),
      a(['Máquinas e condução', 'que operam máquinas ou conduzem', 'operam máquinas ou conduzem'], ['Machines and driving', 'who run machines or drive', 'run machines or drive']),
      a(['Não qualificados', 'em trabalho não qualificado', 'têm trabalho não qualificado'], ['Unskilled', 'in unskilled jobs', 'have unskilled jobs']),
      a(['Forças Armadas', 'nas Forças Armadas', 'estão nas Forças Armadas'], ['Armed forces', 'in the armed forces', 'are in the armed forces']),
    ],
  },
  industry: {
    label: { pt: 'o setor onde trabalham', en: 'the sector they work in' },
    answers: ([
      ['Agricultura', 'na agricultura e pesca', 'Farming', 'in farming and fishing'], ['Indústria', 'na indústria e energia', 'Industry', 'in industry and energy'],
      ['Construção', 'na construção', 'Construction', 'in construction'], ['Comércio', 'no comércio', 'Trade', 'in trade'],
      ['Hotéis e restaurantes', 'em hotéis e restaurantes', 'Hotels and restaurants', 'in hotels and restaurants'], ['Empresas e transportes', 'em serviços às empresas e transportes', 'Business and transport', 'in business services and transport'],
      ['Estado, ensino e saúde', 'na administração pública, no ensino ou na saúde', 'Public, schools, health', 'in public administration, education or health'], ['Outros serviços', 'noutros serviços', 'Other services', 'in other services'],
    ] as const).map(([pt, ptIn, en, enIn]) => a([pt, `que trabalham ${ptIn}`, `trabalham ${ptIn}`], [en, `who work ${enIn}`, `work ${enIn}`])),
  },
  contract: {
    label: { pt: 'para quem trabalham', en: 'who they work for' },
    answers: [
      a(['Por conta de outrem', 'que trabalham por conta de outrem', 'trabalham por conta de outrem'], ['An employer', 'who work for an employer', 'work for an employer']),
      a(['Por conta própria', 'que trabalham por conta própria, sem empregados', 'trabalham por conta própria, sem empregados'], ['Themselves', 'who work for themselves, with no staff', 'work for themselves, with no staff']),
      a(['São patrões', 'que são patrões', 'são patrões'], ['Employers', 'who employ others', 'employ others']),
    ],
  },
  place: {
    label: { pt: 'onde trabalham', en: 'where they work' },
    answers: ([
      ['Em casa', 'em casa', 'At home', 'at home'], ['Na sua freguesia', 'na sua freguesia', 'Own parish', 'in their own parish'], ['No seu concelho', 'noutra freguesia do seu concelho', 'Own municipality', 'in another parish of their municipality'],
      ['Noutro concelho', 'noutro concelho ou país', 'Elsewhere', 'in another municipality or country'], ['Sem local fixo', 'sem local fixo', 'No fixed place', 'with no fixed place'],
    ] as const).map(([pt, ptIn, en, enIn]) => a([pt, `que trabalham ${ptIn}`, `trabalham ${ptIn}`], [en, `who work ${enIn}`, `work ${enIn}`])),
  },
  transport: {
    label: { pt: 'como vão para o trabalho', en: 'how they get to work' },
    answers: ([
      ['A pé ou de bicicleta', 'a pé ou de bicicleta', 'Walk or cycle', 'on foot or by bike'], ['Carro ou mota', 'de carro ou de mota', 'Car or motorbike', 'by car or motorbike'], ['Autocarro', 'de autocarro', 'Bus', 'by bus'],
      ['Comboio, metro ou barco', 'de comboio, metro ou barco', 'Train, metro or boat', 'by train, metro or boat'], ['Outro', 'de outra forma', 'Other', 'some other way'],
    ] as const).map(([pt, ptIn, en, enIn]) => a([pt, `que vão trabalhar ${ptIn}`, `vão trabalhar ${ptIn}`], [en, `who get to work ${enIn}`, `get to work ${enIn}`])),
  },
  income: {
    label: { pt: 'de que vivem', en: 'what they live on' },
    answers: ([
      ['Trabalho', 'do trabalho', 'Work', 'their work'], ['Pensão', 'de uma pensão', 'Pension', 'a pension'], ['Subsídios', 'de subsídios ou do RSI', 'Benefits', 'benefits'],
      ['Família', 'da família', 'Family', 'their family'], ['Outro', 'de rendas ou de outra fonte', 'Other', 'rents or another source'],
    ] as const).map(([pt, ptOf, en, enOn]) => a([pt, `que vivem sobretudo ${ptOf}`, `vivem sobretudo ${ptOf}`], [en, `living mainly on ${enOn}`, `live mainly on ${enOn}`])),
  },
  marital: {
    label: { pt: 'o estado civil', en: 'their marital status' },
    answers: ([['Solteiras', 'Single'], ['Casadas', 'Married'], ['Divorciadas', 'Divorced'], ['Viúvas', 'Widowed']] as const)
      .map(([pt, en]) => a([pt, pt.toLowerCase(), `são ${pt.toLowerCase()}`], [en, `who are ${en.toLowerCase()}`, `are ${en.toLowerCase()}`])),
  },
  nationality: {
    label: { pt: 'a nacionalidade', en: 'their nationality' },
    answers: [
      a(['Portuguesa', 'de nacionalidade portuguesa', 'têm nacionalidade portuguesa'], ['Portuguese', 'with Portuguese nationality', 'have Portuguese nationality']),
      a(['Estrangeira', 'de nacionalidade estrangeira', 'têm nacionalidade estrangeira'], ['Foreign', 'with foreign nationality', 'have foreign nationality']),
    ],
  },
  tenure: {
    label: { pt: 'se a casa é própria ou arrendada', en: 'whether the home is owned or rented' },
    answers: ([['Própria', 'numa casa própria', 'Owned', 'in an owned home'], ['Arrendada', 'numa casa arrendada', 'Rented', 'in a rented home'], ['Outra situação', 'numa casa cedida ou noutra situação', 'Other', 'in a home lent to them or held another way']] as const)
      .map(([pt, ptIn, en, enIn]) => a([pt, `que vivem ${ptIn}`, `vivem ${ptIn}`], [en, `living ${enIn}`, `live ${enIn}`])),
  },
  rooms: {
    label: { pt: 'quantas divisões tem a casa', en: 'how many rooms the home has' },
    answers: ([['1 ou 2', '1 or 2'], ['3', '3'], ['4', '4'], ['5 ou mais', '5 or more']] as const)
      .map(([pt, en]) => a([pt, `em casas de ${pt} divisões`, `vivem em casas de ${pt} divisões`], [en, `in homes of ${en} rooms`, `live in homes of ${en} rooms`])),
  },
  built: {
    label: { pt: 'quando o prédio foi construído', en: 'when the building was built' },
    answers: ([['Até 1945', 'até 1945', 'Up to 1945', 'up to 1945'], ['1946 a 1980', 'entre 1946 e 1980', '1946 to 1980', 'from 1946 to 1980'], ['1981 a 2000', 'entre 1981 e 2000', '1981 to 2000', 'from 1981 to 2000'], ['2001 a 2010', 'entre 2001 e 2010', '2001 to 2010', 'from 2001 to 2010'], ['2011 a 2021', 'entre 2011 e 2021', '2011 to 2021', 'from 2011 to 2021']] as const)
      .map(([pt, ptIn, en, enIn]) => a([pt, `em edifícios construídos ${ptIn}`, `vivem em edifícios construídos ${ptIn}`], [en, `in buildings from ${enIn.replace('from ', '')}`, `live in buildings from ${enIn.replace('from ', '')}`])),
  },
  access: {
    label: { pt: 'se uma cadeira de rodas entra', en: 'whether a wheelchair can get in' },
    answers: [
      a(['Entra', 'em casas com acesso para cadeira de rodas', 'vivem em casas com acesso para cadeira de rodas'], ['Can get in', 'in homes with wheelchair access', 'live in homes with wheelchair access']),
      a(['Não entra', 'em casas sem acesso para cadeira de rodas', 'vivem em casas sem acesso para cadeira de rodas'], ['Cannot get in', 'in homes without wheelchair access', 'live in homes without wheelchair access']),
    ],
  },
};

/** The people a question is asked of, after "people …". */
const AMONG: Record<Asked, Text> = {
  couple: { pt: 'que vivem em casal', en: 'living with a partner' },
  parent: { pt: 'que vivem com o pai ou a mãe', en: 'living with a parent' },
  worker: { pt: 'que trabalham', en: 'who work' },
  adult: { pt: 'de 25 ou mais anos', en: 'aged 25 or over' },
};
/** "pessoas de 25 ou mais anos que vivem em casal": who the table is about. */
export function whoIsIn(rows: QuestionId, columns: QuestionId, locale: Locale): string {
  const asked = [...new Set([ASKED[rows], ASKED[columns]])].filter(x => x !== undefined).sort();
  const text = asked.map(x => AMONG[x][locale]).join(' ');
  return `${locale === 'pt' ? 'pessoas' : 'people'} ${text || (locale === 'pt' ? 'de 15 ou mais anos' : 'aged 15 or over')}`;
}

/** Where the figures are from: a municipality or a parish, as they start a sentence. */
export interface Named { name: string; of?: string }
const starting = (place: Named | null, locale: Locale) => {
  if (!place) return inPlace('Portugal', locale);
  return place.of ? `${locale === 'pt' ? 'Em' : 'In'} ${place.name}, ${place.of}` : inPlace(place.name, locale);
};

/** A cell as a sentence that stands on its own. */
export function finding(rows: QuestionId, columns: QuestionId, cell: readonly [number, number], row: Row, place: Named | null, locale: Locale): string {
  const [, group] = WORDS[rows].answers[cell[0]][locale];
  const [, , says] = WORDS[columns].answers[cell[1]][locale];
  const extra = [ASKED[rows] === 'adult' ? 'adult' as const : undefined, ASKED[columns]].filter((x, i, all) => x !== undefined && all.indexOf(x) === i && (x === 'adult' || x !== ASKED[rows]));
  // What the group already says is not said twice: "que trabalham" of people who work in hotels.
  const among = extra.filter(x => !(x === 'couple' && rows === 'partnerJob')).map(x => `, ${AMONG[x!][locale]}`).join('');
  const p = percent({ homes: row.counts[cell[1]], of: row.total }, locale);
  return locale === 'pt'
    ? `${starting(place, locale)}, das pessoas ${group}${among}, ${p} ${says}.`
    : `${starting(place, locale)}, of people ${group}${among}, ${p} ${says}.`;
}

/** The same share in the whole country, after a place's own. */
export const inCountry = (cell: number, row: Row, locale: Locale) => {
  const p = percent({ homes: row.counts[cell], of: row.total }, locale);
  return locale === 'pt' ? `No país são ${p}.` : `In the whole country it is ${p}.`;
};

export const PAGE = {
  tab: { pt: 'Cruzar', en: 'Cross' },
  title: { pt: 'Cruza duas perguntas', en: 'Cross two questions' },
  lede: {
    pt: 'Escolhe duas perguntas sobre as pessoas e com quem vivem, e vê a resposta no país, num concelho ou numa freguesia.',
    en: 'Choose two questions about people and who they live with, and see the answer for the country, a municipality or a parish.',
  },
  meta: { pt: 'Estimativa do modelo para 2021, a partir dos Censos', en: 'Model estimate for 2021, based on the Census' },
  description: {
    pt: 'Cruza duas perguntas sobre trabalho, escolaridade, família e casa, e vê a resposta no país, em 308 concelhos e nas freguesias.',
    en: 'Cross two questions on work, education, family and home, and see the answer for the country, 308 municipalities and parishes.',
  },
  of: { pt: 'Cruzar', en: 'Cross' },
  ask: { pt: 'com', en: 'with' },
  swap: { pt: 'Trocar linhas e colunas', en: 'Swap rows and columns' },
  rows: { pt: 'Linhas', en: 'Rows' },
  columns: { pt: 'Colunas', en: 'Columns' },
  country: { pt: 'Portugal', en: 'Portugal' },
  back: { pt: 'Ver o país', en: 'See the country' },
  search: { pt: 'Procurar concelho ou freguesia', en: 'Find a municipality or parish' },
  all: { pt: 'Todos', en: 'All' },
  people: { pt: 'Pessoas', en: 'People' },
  margin: { pt: 'Margem', en: 'Margin' },
  few: { pt: 'menos de 100 pessoas', en: 'fewer than 100 people' },
  tooSmall: { pt: 'Esta freguesia tem menos de 500 pessoas de 15 ou mais anos, poucas para cruzar perguntas. Mostramos o concelho.', en: 'This parish has fewer than 500 people aged 15 or over, too few to cross questions. We show its municipality.' },
  published: { pt: 'O INE também publica este cruzamento.', en: 'INE also publishes this table.' },
  ready: { pt: 'Para começar', en: 'To start with' },
  map: { pt: 'Por concelho', en: 'By municipality' },
  listed: { pt: 'Só concelhos com pelo menos 1000 pessoas no grupo.', en: 'Only municipalities with at least 1,000 people in the group.' },
  pick: { pt: 'Toca num valor da tabela para o ver em cada concelho.', en: 'Tap a figure in the table to see it in each municipality.' },
  copy: { pt: 'Copiar frase', en: 'Copy sentence' },
  copied: { pt: 'Frase copiada.', en: 'Sentence copied.' },
  failed: { pt: 'Não deu para carregar os dados. Tenta de novo.', en: 'The data could not be loaded. Try again.' },
  retry: { pt: 'Tentar de novo', en: 'Try again' },
  method: { pt: 'Como chegámos a estes números', en: 'How we worked this out' },
  source: {
    pt: 'População sintética do estimador.pt, gerada a partir dos Censos 2021 (INE).',
    en: 'estimador.pt synthetic population, generated from the 2021 Census (INE).',
  },
  link: { pt: 'Descarregar a população completa', en: 'Download the full population' },
} as const;

/** What the margin column means, under the table. */
export const marginNote = (locale: Locale) => (locale === 'pt'
  ? 'Percentagens de cada linha. A margem é a distância, em pontos, a que ficam nove em cada dez valores quando os comparamos com tabelas do INE.'
  : 'Shares of each row. The margin is how far, in points, nine in ten figures are from INE’s own tables.');

/** Added in a place when a question is about the people somebody lives with. */
export const AT_HOME_NOTE: Text = {
  pt: 'O INE não publica respostas sobre as pessoas com quem se vive, por isso aqui a margem é a que medimos noutras perguntas.',
  en: 'INE publishes no answers about the people somebody lives with, so here the margin is the one we measured on other questions.',
};

export const quote = (sentence: string, locale: Locale) =>
  `${sentence} ${locale === 'pt' ? 'Estimativa do estimador.pt para 2021, a partir dos Censos.' : 'estimador.pt estimate for 2021, based on the Census.'}`;

/** The pairs offered ready made, the first being the one the page opens on. */
export const READY: ReadonlyArray<{ rows: QuestionId; columns: QuestionId; cell: readonly [number, number]; words: Text }> = [
  { rows: 'education', columns: 'partnerEducation', cell: [3, 3], words: { pt: 'Quem tem curso superior vive com quem também tem?', en: 'Do graduates live with graduates?' } },
  { rows: 'youngest', columns: 'place', cell: [0, 0], words: { pt: 'Quem tem crianças pequenas em casa trabalha mais a partir de casa?', en: 'Do people with small children at home work from home more?' } },
  { rows: 'job', columns: 'partnerJob', cell: [1, 0], words: { pt: 'Quando um está desempregado, o outro trabalha?', en: 'When one is unemployed, does the other work?' } },
  { rows: 'occupation', columns: 'tenure', cell: [8, 1], words: { pt: 'Que profissões vivem em casas arrendadas?', en: 'Which occupations live in rented homes?' } },
  { rows: 'age', columns: 'family', cell: [1, 3], words: { pt: 'Com quem se vive em cada idade?', en: 'Who do people live with at each age?' } },
  { rows: 'industry', columns: 'transport', cell: [4, 2], words: { pt: 'Como vai trabalhar cada setor?', en: 'How does each sector get to work?' } },
];

export const METHOD: Record<Locale, readonly string[]> = {
  pt: [
    'O INE publica tabelas para cada freguesia, quase sempre com uma pergunta de cada vez, por sexo e idade. O nosso modelo gerou uma população completa, casa a casa, que respeita essas tabelas. Aqui contamos essa população, por isso qualquer pergunta se pode cruzar com outra.',
    'O modelo aprende como as respostas andam juntas numa amostra pública dos Censos, que só diz a região. Depois acerta cada freguesia com os totais que o INE publica para ela. O que uma terra tem de diferente do resto da região só aparece se estiver nesses totais.',
    'Para medir a margem usámos tabelas do INE que o modelo não conhecia: a casa própria ou arrendada por tamanho e tipo de família, a profissão por setor e idade, e a nacionalidade por idade. Num em cada dez valores a distância é maior do que a margem, e nos casos mais extremos passou dos 15 pontos. No país comparámos com a amostra dos Censos. As respostas do companheiro, dos pais e dos filhos só se podem verificar por região, porque o INE não as publica: aí ficam quase sempre a menos de 3 pontos da amostra.',
    'Contam as pessoas de 15 ou mais anos que vivem em casas. Quem vive em lares, prisões e outros alojamentos coletivos fica de fora. Os números são de abril de 2021.',
  ],
  en: [
    'INE publishes tables for every parish, almost always one question at a time, by sex and age. Our model generated a complete population, home by home, that matches those tables. Here we count that population, so any question can be crossed with another.',
    'The model learns how answers go together from a public sample of the Census, which only gives the region. It then adjusts each parish to the totals INE publishes for it. Whatever sets a place apart from its region only shows if it is in those totals.',
    'To measure the margin we used INE tables the model had not seen: owned or rented homes by family size and type, occupation by sector and age, and nationality by age. One figure in ten is further off than the margin, and the most extreme were over 15 points out. For the country we compared with the Census sample. The answers of partners, parents and children can only be checked by region, because INE does not publish them: there they are nearly always within 3 points of the sample.',
    'We count people aged 15 or over who live in homes. Care homes, prisons and other collective quarters are left out. The figures are for April 2021.',
  ],
};
