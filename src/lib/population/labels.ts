/**
 * Words for the synthetic population: card titles, category labels and the
 * quality / fallback / refusal copy. Every surface takes its wording from here
 * so the same thing is never called two names.
 *
 * Each card below states its population in full (from v1.0.2 the
 * producer's own titles do too). The household questions, "who lives alone"
 * and "elders alone" count private households only (is_institutional = 0,
 * INE's household universe). Categories are listed in their natural order, never by
 * size: with a single model run nothing here may rank (handoff §3).
 */
import { POPULATION_RELEASE } from '@/lib/config/population';
import { formatCount } from './format';
import type { LayerRecipe, PopulationMeta, PortraitRecipe, ReasonCode, SizeBand } from '@/types/population';

export type Locale = 'pt' | 'en';
type Text = Record<Locale, string>;

export interface RecipeCopy {
  /**
   * The card's title, a statement of what it shows ("Escolaridade"), the
   * heading a reader scans for in the page, the rail and the game's clues.
   */
  short: Text;
  /** Who is counted, and anything a reader would get wrong without it. */
  population: Text;
  /** The permalink anchor on a parish page. */
  anchor: string;
  /** The response cell to lead with as a single number, if one stands for the card. */
  headline?: Record<string, string>;
}

export const RECIPE_COPY: Record<PortraitRecipe, RecipeCopy> = {
  elders_alone: {
    short: { pt: 'Pessoas com 65+ que vivem sozinhas', en: 'People aged 65+ living alone' },
    population: {
      pt: 'Pessoas com 65 ou mais anos em agregados privados, fora de lares.',
      en: 'People aged 65 or over in private households, excluding care homes.',
    },
    anchor: 'vivem-sozinhas',
    headline: { living_alone: 'yes' },
  },
  who_lives_alone: {
    short: { pt: 'Quem vive sozinho e o trabalho', en: 'Living alone and work' },
    population: {
      pt: 'Pessoas que vivem sozinhas num agregado privado. Cada faixa etária soma 100%.',
      en: 'People living alone in private households. Each age band adds up to 100%.',
    },
    anchor: 'quem-vive-sozinho',
  },
  multigenerational: {
    short: { pt: 'Agregados com criança e pessoa de 65+', en: 'Households with a child and someone 65+' },
    population: {
      pt: 'Agregados privados com pelo menos uma criança com menos de 15 anos e alguém com 65 ou mais. Não são necessariamente avós e netos.',
      en: 'Private households with at least one person under 15 and someone aged 65 or over. They are not necessarily grandparents and grandchildren.',
    },
    anchor: 'varias-geracoes',
    headline: { multigenerational: 'yes' },
  },
  age: {
    short: { pt: 'Idades', en: 'Ages' },
    population: { pt: 'Todas as pessoas, em grupos de cinco anos.', en: 'All residents, in five-year age groups.' },
    anchor: 'idades',
  },
  employment: {
    short: { pt: 'Condição perante o trabalho', en: 'Employment status' },
    population: {
      pt: 'Todas as pessoas. Crianças, estudantes e reformados contam como inativos.',
      en: 'All residents. Children, students and retired people count as inactive.',
    },
    anchor: 'trabalho',
  },
  education: {
    short: { pt: 'Escolaridade', en: 'Education' },
    population: {
      pt: 'Todas as pessoas, pelo nível mais alto que completaram. As crianças contam em «Nenhum» até terminarem o 1.º ciclo.',
      en: 'All residents, by the highest level completed. Children count under “None” until they finish the first cycle of basic education.',
    },
    anchor: 'escolaridade',
  },
  household_size: {
    short: { pt: 'Pessoas por agregado', en: 'People per household' },
    population: {
      pt: 'Agregados privados, por número de pessoas.',
      en: 'Private households, by number of people.',
    },
    anchor: 'pessoas-por-casa',
  },
  household_type: {
    short: { pt: 'Núcleos familiares por agregado', en: 'Family nuclei per household' },
    population: {
      pt: 'Agregados privados. Um núcleo é um casal, com ou sem filhos, ou um pai ou uma mãe com filhos.',
      en: 'Private households. A nucleus is a couple, with or without children, or a parent with children.',
    },
    anchor: 'familias',
  },
  // ---- v1.2 and its census-facts layer (docs/population/v1.2-parish-questions.md §2) ----
  nationality: {
    short: { pt: 'Nacionalidade', en: 'Nationality' },
    population: {
      pt: 'Todas as pessoas. Quem não tem nacionalidade conta em «Estrangeira».',
      en: 'All residents. Stateless people count as foreign.',
    },
    anchor: 'nacionalidade',
  },
  marital: {
    short: { pt: 'Estado civil', en: 'Marital status' },
    population: {
      pt: 'Pessoas com 12 ou mais anos, pelo estado civil legal. Quem vive em união de facto conta pelo seu estado civil legal.',
      en: 'People aged 12 or over, by legal marital status. People in a de facto union count under their legal status.',
    },
    anchor: 'estado-civil',
  },
  income_source: {
    short: { pt: 'Principal meio de vida', en: 'Main source of livelihood' },
    population: {
      pt: 'Pessoas com 15 ou mais anos, pela principal fonte de rendimento.',
      en: 'People aged 15 or over, by their main source of income.',
    },
    anchor: 'meio-de-vida',
  },
  sitprof: {
    short: { pt: 'Situação na profissão', en: 'Status in employment' },
    population: {
      pt: 'Pessoas empregadas com 15 ou mais anos.',
      en: 'Employed people aged 15 or over.',
    },
    anchor: 'situacao-na-profissao',
  },
  occupation: {
    short: { pt: 'Profissões', en: 'Occupations' },
    population: {
      pt: 'Pessoas empregadas, pelo grande grupo da Classificação Portuguesa das Profissões (2010).',
      en: 'Employed people, by major group of the Portuguese Classification of Occupations (2010).',
    },
    anchor: 'profissoes',
  },
  industry: {
    short: { pt: 'Atividade económica', en: 'Industry' },
    population: {
      pt: 'Pessoas empregadas, pela secção da CAE Rev. 3.',
      en: 'Employed people, by CAE Rev. 3 industry section.',
    },
    anchor: 'atividade-economica',
  },
  work_place: {
    short: { pt: 'Onde trabalham ou estudam', en: 'Where people work or study' },
    population: {
      pt: 'Pessoas empregadas e estudantes.',
      en: 'Employed people and students.',
    },
    anchor: 'local-de-trabalho',
  },
  transport: {
    short: { pt: 'Como vão para o trabalho ou a escola', en: 'How people get to work or study' },
    population: {
      pt: 'Pessoas empregadas e estudantes que se deslocam, pelo principal meio de transporte. Quem trabalha ou estuda em casa ou sem local fixo não entra na conta.',
      en: 'Employed people and students who travel to work or study, by main means of transport. People who work or study at home or have no fixed place are not counted.',
    },
    anchor: 'transporte',
  },
  tenure: {
    short: { pt: 'Casa própria ou arrendada', en: 'Owned or rented homes' },
    population: {
      pt: 'Agregados privados num alojamento clássico de residência habitual.',
      en: 'Private households in a conventional dwelling used as their usual residence.',
    },
    anchor: 'casa-propria-ou-arrendada',
  },
  rooms: {
    short: { pt: 'Divisões por casa', en: 'Rooms per home' },
    population: {
      pt: 'Agregados privados num alojamento clássico de residência habitual.',
      en: 'Private households in a conventional dwelling used as their usual residence.',
    },
    anchor: 'divisoes',
  },
  building_period: {
    short: { pt: 'Época de construção do edifício', en: 'When the building was built' },
    population: {
      pt: 'Agregados privados num alojamento clássico de residência habitual.',
      en: 'Private households in a conventional dwelling used as their usual residence.',
    },
    anchor: 'epoca-de-construcao',
  },
  accessibility: {
    short: { pt: 'Casas acessíveis em cadeira de rodas', en: 'Homes a wheelchair user can reach' },
    population: {
      pt: 'Agregados privados num alojamento clássico de residência habitual.',
      en: 'Private households in a conventional dwelling used as their usual residence.',
    },
    anchor: 'acessibilidade',
  },
  lived_abroad: {
    short: { pt: 'Já viveram no estrangeiro', en: 'Have lived abroad' },
    population: {
      pt: 'Todas as pessoas, consoante tenham ou não vivido no estrangeiro durante um ano ou mais.',
      en: 'All residents, by whether they have lived abroad for a year or more.',
    },
    anchor: 'viveram-no-estrangeiro',
    headline: { lived_abroad: '1' },
  },
  literate: {
    short: { pt: 'Ler e escrever', en: 'Reading and writing' },
    population: {
      pt: 'Pessoas com 10 ou mais anos.',
      en: 'People aged 10 or over.',
    },
    anchor: 'ler-e-escrever',
  },
  // ---- Modelled, anchored at município level at most (contract §2e) ----
  income: {
    short: { pt: 'Rendimento bruto declarado', en: 'Gross declared income' },
    population: {
      pt: 'Pessoas com 18 ou mais anos em agregados privados, pelo rendimento bruto declarado no IRS de 2021 em nome próprio. Quem não entregou declaração em nome próprio pode ter rendimento.',
      en: 'People aged 18 or over in private households, by gross income declared in their own name for 2021 tax. People who filed no return in their own name may still have an income.',
    },
    anchor: 'rendimento',
  },
  birthplace: {
    short: { pt: 'Onde nasceram', en: 'Where people were born' },
    population: {
      pt: 'Todas as pessoas.',
      en: 'All residents.',
    },
    anchor: 'onde-nasceram',
  },
  residence_2019: {
    short: { pt: 'Onde viviam em 2019', en: 'Where people lived in 2019' },
    population: {
      pt: 'Todas as pessoas, pela morada a 31 de dezembro de 2019.',
      en: 'All residents, by where they lived on 31 December 2019.',
    },
    anchor: 'onde-viviam-em-2019',
  },
  school_attendance: {
    short: { pt: 'Frequência de ensino', en: 'School attendance' },
    population: {
      pt: 'Todas as pessoas, pela situação escolar em 2021.',
      en: 'All residents, by schooling status in 2021.',
    },
    anchor: 'frequencia-de-ensino',
  },
};

/** The recipes v1.2 and its layers add (contract §2), in the order the page lists them. */
export const LAYER_RECIPES = [
  'nationality',
  'marital',
  'income_source',
  'lived_abroad',
  'literate',
  'sitprof',
  'occupation',
  'industry',
  'work_place',
  'transport',
  'tenure',
  'rooms',
  'building_period',
  'accessibility',
  'income',
  'birthplace',
  'residence_2019',
  'school_attendance',
] as const satisfies readonly LayerRecipe[];

/**
 * The modelled recipes: no parish table fixes them, so they sit apart, labelled
 * (contract §2e). Income is anchored per município; residence in 2019 and
 * school attendance by no table at any level; birthplace per parish on one
 * share only. So the label says "modelled", and each source line says what,
 * if anything, anchors it (MODELLED_ANCHOR).
 */
export const MODELLED_RECIPES: readonly LayerRecipe[] = ['income', 'birthplace', 'residence_2019', 'school_attendance'];

/** A recipe name the site has copy for (a newer bundle may carry one it does not: that card is skipped, not guessed). */
export function isPortraitRecipe(name: string): name is PortraitRecipe {
  return Object.prototype.hasOwnProperty.call(RECIPE_COPY, name);
}

/** Dimension names, for table headers. */
export const DIMENSION_LABEL: Record<string, Text> = {
  living_alone: { pt: 'Situação', en: 'Living arrangement' },
  age_story_band: { pt: 'Faixa etária', en: 'Age band' },
  employment_status_coarse3: { pt: 'Condição perante o trabalho', en: 'Employment status' },
  multigenerational: { pt: 'Agregado', en: 'Household' },
  age_5y: { pt: 'Idade', en: 'Age' },
  education_level_coarse5: { pt: 'Escolaridade', en: 'Education' },
  hh_size_bin: { pt: 'Pessoas no agregado', en: 'People in the household' },
  hh_type_top: { pt: 'Núcleos familiares', en: 'Family nuclei' },
  nationality_group: { pt: 'Nacionalidade', en: 'Nationality' },
  marital_status_code: { pt: 'Estado civil', en: 'Marital status' },
  income_source_code: { pt: 'Principal meio de vida', en: 'Main source of livelihood' },
  sitprof_code: { pt: 'Situação na profissão', en: 'Status in employment' },
  occupation_major: { pt: 'Grande grupo de profissões', en: 'Major occupation group' },
  industry_section: { pt: 'Secção de atividade', en: 'Industry section' },
  work_location_type: { pt: 'Local de trabalho ou estudo', en: 'Place of work or study' },
  transport_mode: { pt: 'Meio de transporte', en: 'Means of transport' },
  hh_tenure_code: { pt: 'Regime de ocupação', en: 'Tenure' },
  hh_rooms_bin: { pt: 'Divisões', en: 'Rooms' },
  building_period_code: { pt: 'Época de construção', en: 'Construction period' },
  accessibility_code: { pt: 'Acesso em cadeira de rodas', en: 'Wheelchair access' },
  lived_abroad: { pt: 'Viveram no estrangeiro', en: 'Lived abroad' },
  literate: { pt: 'Ler e escrever', en: 'Reading and writing' },
  income_band: { pt: 'Rendimento bruto anual', en: 'Gross yearly income' },
  birthplace: { pt: 'Onde nasceram', en: 'Place of birth' },
  residence_2019: { pt: 'Onde viviam em 2019', en: 'Residence in 2019' },
  school_attendance: { pt: 'Frequência de ensino', en: 'School attendance' },
};

const AGE_BANDS = [
  '0 - 4 anos', '5 - 9 anos', '10 - 14 anos', '15 - 19 anos', '20 - 24 anos', '25 - 29 anos', '30 - 34 anos',
  '35 - 39 anos', '40 - 44 anos', '45 - 49 anos', '50 - 54 anos', '55 - 59 anos', '60 - 64 anos', '65 - 69 anos',
  '70 - 74 anos', '75 - 79 anos', '80 - 84 anos', '85 - 89 anos', '90 ou mais anos',
];

function ageLabel(value: string): Text {
  if (value === '90 ou mais anos') return { pt: '90+', en: '90+' };
  const [low, high] = value.replace(' anos', '').split(' - ');
  return { pt: `${low}–${high}`, en: `${low}–${high}` };
}

/** Every category value, in its natural order, with its words. */
export const VALUES: Record<string, Array<{ value: string; label: Text }>> = {
  living_alone: [
    { value: 'yes', label: { pt: 'Vivem sozinhas', en: 'Live alone' } },
    { value: 'no', label: { pt: 'Vivem com outras pessoas', en: 'Live with others' } },
  ],
  multigenerational: [
    { value: 'yes', label: { pt: 'Com criança e pessoa de 65+', en: 'With a child and someone 65+' } },
    { value: 'no', label: { pt: 'Outros agregados', en: 'Other households' } },
  ],
  age_story_band: [
    { value: 'under_45', label: { pt: 'Menos de 45 anos', en: 'Under 45' } },
    { value: '45_64', label: { pt: '45 a 64 anos', en: '45 to 64' } },
    { value: '65_plus', label: { pt: '65 ou mais anos', en: '65 or over' } },
  ],
  employment_status_coarse3: [
    { value: '11', label: { pt: 'Empregadas', en: 'Employed' } },
    { value: '12', label: { pt: 'Desempregadas', en: 'Unemployed' } },
    { value: '2', label: { pt: 'Inativas', en: 'Inactive' } },
  ],
  education_level_coarse5: [
    { value: '1', label: { pt: 'Nenhum', en: 'None' } },
    { value: '2', label: { pt: 'Ensino básico', en: 'Basic education' } },
    { value: '3', label: { pt: 'Ensino secundário', en: 'Upper secondary' } },
    { value: '4', label: { pt: 'Pós-secundário', en: 'Post-secondary' } },
    { value: '5', label: { pt: 'Ensino superior', en: 'Tertiary' } },
  ],
  hh_size_bin: [
    { value: '1', label: { pt: '1 pessoa', en: '1 person' } },
    { value: '2', label: { pt: '2 pessoas', en: '2 people' } },
    { value: '3', label: { pt: '3 pessoas', en: '3 people' } },
    { value: '4', label: { pt: '4 pessoas', en: '4 people' } },
    { value: '5', label: { pt: '5 ou mais', en: '5 or more' } },
  ],
  hh_type_top: [
    { value: '1', label: { pt: 'Sem núcleo familiar', en: 'No family nucleus' } },
    { value: '2', label: { pt: 'Um núcleo', en: 'One nucleus' } },
    { value: '3', label: { pt: 'Dois núcleos', en: 'Two nuclei' } },
    { value: '4', label: { pt: 'Três ou mais núcleos', en: 'Three or more nuclei' } },
  ],
  age_5y: AGE_BANDS.map(value => ({ value, label: ageLabel(value) })),
  // ---- v1.2: codes from release.json label_maps (v1.0.3) and the census-facts layer ----
  nationality_group: [
    { value: 'PT', label: { pt: 'Portuguesa', en: 'Portuguese' } },
    { value: 'Foreign', label: { pt: 'Estrangeira', en: 'Foreign' } },
  ],
  marital_status_code: [
    { value: '1', label: { pt: 'Solteiras', en: 'Single' } },
    { value: '2', label: { pt: 'Casadas', en: 'Married' } },
    { value: '3', label: { pt: 'Viúvas', en: 'Widowed' } },
    { value: '4', label: { pt: 'Divorciadas', en: 'Divorced' } },
  ],
  income_source_code: [
    { value: '1', label: { pt: 'Trabalho', en: 'Work' } },
    { value: '2', label: { pt: 'Reforma ou pensão', en: 'Retirement or other pension' } },
    { value: '3', label: { pt: 'Subsídio de desemprego', en: 'Unemployment benefit' } },
    { value: '4', label: { pt: 'Rendimento social de inserção', en: 'Social integration income (RSI)' } },
    { value: '5', label: { pt: 'Outro subsídio temporário (doença, parentalidade…)', en: 'Other temporary benefit (sickness, parental…)' } },
    { value: '6', label: { pt: 'Rendimentos de propriedade ou de empresa', en: 'Income from property or a business' } },
    { value: '7', label: { pt: 'A cargo da família', en: 'Supported by the family' } },
    { value: '8', label: { pt: 'Outra situação', en: 'Other' } },
  ],
  sitprof_code: [
    { value: '1', label: { pt: 'Empregador, com menos de 10 empregados', en: 'Employer, under 10 employees' } },
    { value: '2', label: { pt: 'Empregador, com 10 ou mais empregados', en: 'Employer, 10 or more employees' } },
    { value: '3', label: { pt: 'Por conta própria, sem empregados', en: 'Self-employed, no employees' } },
    { value: '4', label: { pt: 'Por conta de outrem', en: 'Employee' } },
    { value: '5', label: { pt: 'Outra situação', en: 'Other' } },
  ],
  occupation_major: [
    { value: '0', label: { pt: 'Forças armadas', en: 'Armed forces' } },
    { value: '1', label: { pt: 'Dirigentes, diretores e gestores', en: 'Managers and directors' } },
    { value: '2', label: { pt: 'Especialistas das atividades intelectuais e científicas', en: 'Professionals' } },
    { value: '3', label: { pt: 'Técnicos e profissões de nível intermédio', en: 'Technicians and associate professionals' } },
    { value: '4', label: { pt: 'Pessoal administrativo', en: 'Clerical support workers' } },
    { value: '5', label: { pt: 'Serviços pessoais, proteção e segurança, vendas', en: 'Service and sales workers' } },
    { value: '6', label: { pt: 'Agricultura, pesca e floresta (qualificados)', en: 'Skilled agricultural, forestry and fishery workers' } },
    { value: '7', label: { pt: 'Indústria, construção e artífices (qualificados)', en: 'Craft and related trades workers' } },
    { value: '8', label: { pt: 'Operadores de instalações e máquinas, montagem', en: 'Plant and machine operators and assemblers' } },
    { value: '9', label: { pt: 'Trabalhadores não qualificados', en: 'Elementary occupations' } },
  ],
  industry_section: [
    { value: 'A', label: { pt: 'Agricultura, floresta e pesca', en: 'Agriculture, forestry and fishing' } },
    { value: 'B', label: { pt: 'Indústrias extrativas', en: 'Mining and quarrying' } },
    { value: 'C', label: { pt: 'Indústrias transformadoras', en: 'Manufacturing' } },
    { value: 'D', label: { pt: 'Eletricidade e gás', en: 'Electricity and gas' } },
    { value: 'E', label: { pt: 'Água, saneamento e resíduos', en: 'Water, sewerage and waste' } },
    { value: 'F', label: { pt: 'Construção', en: 'Construction' } },
    { value: 'G', label: { pt: 'Comércio e reparação de veículos', en: 'Trade and vehicle repair' } },
    { value: 'H', label: { pt: 'Transportes e armazenagem', en: 'Transport and storage' } },
    { value: 'I', label: { pt: 'Alojamento e restauração', en: 'Accommodation and food services' } },
    { value: 'J', label: { pt: 'Informação e comunicação', en: 'Information and communication' } },
    { value: 'K', label: { pt: 'Atividades financeiras e de seguros', en: 'Finance and insurance' } },
    { value: 'L', label: { pt: 'Atividades imobiliárias', en: 'Real estate' } },
    { value: 'M', label: { pt: 'Consultoria, ciência e técnica', en: 'Professional, scientific and technical activities' } },
    { value: 'N', label: { pt: 'Serviços administrativos e de apoio', en: 'Administrative and support services' } },
    { value: 'O', label: { pt: 'Administração pública e defesa', en: 'Public administration and defence' } },
    { value: 'P', label: { pt: 'Educação', en: 'Education' } },
    { value: 'Q', label: { pt: 'Saúde e apoio social', en: 'Health and social work' } },
    { value: 'R', label: { pt: 'Artes, espetáculos, desporto e recreio', en: 'Arts, entertainment and recreation' } },
    { value: 'S_94_96', label: { pt: 'Outros serviços (associações, serviços pessoais)', en: 'Other services (associations, personal services)' } },
    { value: 'S_95', label: { pt: 'Reparação de computadores e bens pessoais', en: 'Repair of computers and personal goods' } },
    { value: 'T', label: { pt: 'Famílias empregadoras de pessoal doméstico', en: 'Households as employers of domestic staff' } },
    { value: 'U', label: { pt: 'Organismos internacionais', en: 'International organisations' } },
  ],
  work_location_type: [
    { value: '1', label: { pt: 'Em casa', en: 'At home' } },
    { value: '2', label: { pt: 'Nesta freguesia', en: 'In this parish' } },
    { value: '3', label: { pt: 'Noutra freguesia do concelho', en: 'In another parish of the municipality' } },
    { value: '4', label: { pt: 'Noutro concelho', en: 'In another municipality' } },
    { value: '5', label: { pt: 'No estrangeiro', en: 'Abroad' } },
    { value: '6', label: { pt: 'Sem local fixo', en: 'No fixed place' } },
  ],
  transport_mode: [
    { value: '01', label: { pt: 'A pé', en: 'On foot' } },
    { value: '02', label: { pt: 'Automóvel, a conduzir', en: 'Car, driving' } },
    { value: '03', label: { pt: 'Automóvel, como passageiro', en: 'Car, as a passenger' } },
    { value: '04', label: { pt: 'Autocarro', en: 'Bus' } },
    { value: '05', label: { pt: 'Transporte da empresa ou da escola', en: 'Company or school transport' } },
    { value: '06', label: { pt: 'Metropolitano', en: 'Metro' } },
    { value: '07', label: { pt: 'Comboio', en: 'Train' } },
    { value: '08', label: { pt: 'Motociclo', en: 'Motorcycle' } },
    { value: '09', label: { pt: 'Bicicleta', en: 'Bicycle' } },
    { value: '10', label: { pt: 'Barco', en: 'Boat' } },
    { value: '11', label: { pt: 'Outro', en: 'Other' } },
    { value: 'NR', label: { pt: 'Não indicado', en: 'Not stated' } },
  ],
  hh_tenure_code: [
    { value: '1', label: { pt: 'Casa própria', en: 'Owned' } },
    { value: '3', label: { pt: 'Arrendada', en: 'Rented' } },
    { value: '4', label: { pt: 'Outra situação', en: 'Other' } },
  ],
  hh_rooms_bin: [
    { value: '1_2', label: { pt: '1 ou 2 divisões', en: '1 or 2 rooms' } },
    { value: '3_4', label: { pt: '3 ou 4 divisões', en: '3 or 4 rooms' } },
    { value: '5+', label: { pt: '5 ou mais divisões', en: '5 or more rooms' } },
  ],
  building_period_code: [
    { value: '21', label: { pt: 'Antes de 1919', en: 'Before 1919' } },
    { value: '22', label: { pt: '1919–1945', en: '1919–1945' } },
    { value: '23', label: { pt: '1946–1960', en: '1946–1960' } },
    { value: '24', label: { pt: '1961–1980', en: '1961–1980' } },
    { value: '25', label: { pt: '1981–1990', en: '1981–1990' } },
    { value: '26', label: { pt: '1991–2000', en: '1991–2000' } },
    { value: '27', label: { pt: '2001–2005', en: '2001–2005' } },
    { value: '28', label: { pt: '2006–2010', en: '2006–2010' } },
    { value: '29', label: { pt: '2011–2015', en: '2011–2015' } },
    { value: '30', label: { pt: '2016–2021', en: '2016–2021' } },
  ],
  accessibility_code: [
    { value: '1', label: { pt: 'Acessível em cadeira de rodas', en: 'Accessible to a wheelchair user' } },
    { value: '2', label: { pt: 'Não acessível', en: 'Not accessible' } },
  ],
  lived_abroad: [
    { value: '1', label: { pt: 'Viveram no estrangeiro um ano ou mais', en: 'Have lived abroad for a year or more' } },
    { value: '2', label: { pt: 'Não viveram no estrangeiro um ano ou mais', en: 'Have not lived abroad for a year or more' } },
  ],
  literate: [
    { value: '1', label: { pt: 'Sabem ler e escrever', en: 'Can read and write' } },
    { value: '2', label: { pt: 'Não sabem ler nem escrever', en: 'Cannot read or write' } },
  ],
  // income_band: INE's bracket edges, the ones the model holds per município (half-open:
  // exactly 5 000 € is in the second band). Code 0 is "filed no return", never "no income".
  income_band: [
    { value: '0', label: { pt: 'Não entregou IRS em nome próprio', en: 'Filed no return in their own name' } },
    { value: '1', label: { pt: 'Menos de 5 000 €', en: 'Under €5,000' } },
    { value: '2', label: { pt: '5 000 a 10 000 €', en: '€5,000 to €10,000' } },
    { value: '3', label: { pt: '10 000 a 13 500 €', en: '€10,000 to €13,500' } },
    { value: '4', label: { pt: '13 500 a 19 000 €', en: '€13,500 to €19,000' } },
    { value: '5', label: { pt: '19 000 a 32 500 €', en: '€19,000 to €32,500' } },
    { value: '6', label: { pt: '32 500 € ou mais', en: '€32,500 or more' } },
  ],
  birthplace: [
    { value: '1', label: { pt: 'Nesta freguesia', en: 'In this parish' } },
    { value: '2', label: { pt: 'Noutra freguesia do concelho', en: 'In another parish of the municipality' } },
    { value: '3', label: { pt: 'Noutro concelho', en: 'In another municipality' } },
    { value: '4', label: { pt: 'No estrangeiro', en: 'Abroad' } },
  ],
  residence_2019: [
    { value: '2', label: { pt: 'Na mesma casa', en: 'In the same home' } },
    { value: '3', label: { pt: 'Noutra casa da freguesia', en: 'In another home in the parish' } },
    { value: '4', label: { pt: 'Noutra freguesia do concelho', en: 'In another parish of the municipality' } },
    { value: '5', label: { pt: 'Noutro concelho', en: 'In another municipality' } },
    { value: '6', label: { pt: 'No estrangeiro', en: 'Abroad' } },
    { value: '1', label: { pt: 'Ainda não tinham nascido', en: 'Not yet born' } },
  ],
  school_attendance: [
    { value: '1', label: { pt: 'Estudavam', en: 'Studying' } },
    { value: '2', label: { pt: 'Já estudaram', en: 'No longer studying' } },
    { value: '3', label: { pt: 'Nunca frequentaram', en: 'Never attended' } },
  ],
};

export function valueLabel(dimension: string, value: string, locale: Locale): string {
  return VALUES[dimension]?.find(entry => entry.value === value)?.label[locale] ?? value;
}

/** The four size bands in their natural order, smallest first: never ordered by error. */
export const SIZE_BAND_ORDER: readonly SizeBand[] = ['lt_500', '500_2k', '2k_10k', 'gt_10k'];

const NB = '\u00a0';

/**
 * A parish's size band in the site's words (contract 2.0, data release v1.1:
 * the band replaced the A/B/C grade). It is set by INE's residents (Censos
 * 2021), with the release ruler's bounds: under 500, 500 to 1,999, 2,000 to
 * 10,000, over 10,000. What a band means for reading the figures is the
 * release's own note (`meta.size_bands[band].note_pt` / `note_en`), shown
 * verbatim, never retyped here. `short` sits where a letter used to (the map's
 * readout, the region tables).
 */
export const SIZE_BAND_COPY: Record<SizeBand, { label: Text; short: Text }> = {
  lt_500: { label: { pt: 'Menos de 500 habitantes', en: 'Under 500 residents' }, short: { pt: `<${NB}500`, en: `<${NB}500` } },
  '500_2k': { label: { pt: `500 a 1${NB}999 habitantes`, en: '500 to 1,999 residents' }, short: { pt: `500–1${NB}999`, en: '500–1,999' } },
  '2k_10k': { label: { pt: `2${NB}000 a 10${NB}000 habitantes`, en: '2,000 to 10,000 residents' }, short: { pt: `2${NB}000–10${NB}000`, en: '2,000–10,000' } },
  gt_10k: { label: { pt: `Mais de 10${NB}000 habitantes`, en: 'Over 10,000 residents' }, short: { pt: `>${NB}10${NB}000`, en: `>${NB}10,000` } },
};

export function isSizeBand(value: unknown): value is SizeBand {
  return typeof value === 'string' && (SIZE_BAND_ORDER as readonly string[]).includes(value);
}

/**
 * What a band's error means for a reader, with the band's own median from the release. The
 * sentences are the site's; without a measured median the note says so and gives no figure.
 */
export function bandNote(bands: Pick<PopulationMeta, 'size_bands'>['size_bands'] | null | undefined, band: SizeBand, locale: Locale): string | null {
  const entry = bands?.[band];
  if (!entry) return null;
  const median = entry.person_srmse_median?.median;
  if (median == null || !Number.isFinite(median)) {
    return locale === 'pt'
      ? 'Esta dimensão não tem erro medido nesta versão. As categorias pequenas e os cruzamentos que o INE não publica continuam incertos.'
      : 'This size band has no measured error in this release. Small categories and combinations INE does not publish remain uncertain.';
  }
  const err = formatErrorPercent(median, locale);
  if (locale === 'pt') {
    if (band === 'lt_500') return `As freguesias desta dimensão têm um erro típico de ${err} face às tabelas do INE. Com menos de 500 habitantes, cada pessoa pesa muito numa percentagem e os grupos pequenos são pouco fiáveis.`;
    if (band === '500_2k') return `As freguesias desta dimensão têm um erro típico de ${err} face às tabelas do INE. Lê com cautela as categorias pequenas e os cruzamentos que o INE não publica.`;
    if (band === '2k_10k') return `As freguesias desta dimensão têm um erro típico de ${err} face às tabelas do INE. As categorias com poucas pessoas e os cruzamentos que o INE não publica continuam incertos.`;
    return `As freguesias desta dimensão têm um erro típico de ${err} face às tabelas do INE. Mesmo nas maiores freguesias, as categorias pequenas e os cruzamentos que o INE não publica continuam incertos.`;
  }
  if (band === 'lt_500') return `Parishes of this size have a typical error of ${err} against INE’s tables. With under 500 residents, each person shifts a percentage a lot and small groups are rough.`;
  if (band === '500_2k') return `Parishes of this size have a typical error of ${err} against INE’s tables. Read small categories and combinations INE does not publish with care.`;
  if (band === '2k_10k') return `Parishes of this size have a typical error of ${err} against INE’s tables. Small categories and combinations INE does not publish remain uncertain.`;
  return `Parishes of this size have a typical error of ${err} against INE’s tables. Even in the largest parishes, small categories and combinations INE does not publish remain uncertain.`;
}

/** Every band's note in one language, for a client component that gets them as props (the map). */
export function bandNotesFor(bands: Pick<PopulationMeta, 'size_bands'>['size_bands'] | null | undefined, locale: Locale): Partial<Record<SizeBand, string>> {
  const notes: Partial<Record<SizeBand, string>> = {};
  for (const band of SIZE_BAND_ORDER) {
    const note = bandNote(bands, band, locale);
    if (note) notes[band] = note;
  }
  return notes;
}

/**
 * An SRMSE as a share of an average cell, the way the release's own notes
 * write it (DECISIONS §28: percentages everywhere): 0.104 → "10%", 0.0167 →
 * "1,7%" ("1.7%" in English). The rule is the producer's `_percent`
 * (estimador-microsynthesis commands/package.py): whole percent from 9.95%,
 * one decimal below it, and a tie on the decimal goes to the even digit, as
 * Python's format does. 0 is an exact fit ("0,0%").
 */
export function formatErrorPercent(value: number, locale: Locale): string {
  return `${percentDigits(value * 100, locale)}%`;
}

/**
 * A change in that error, in percentage points of an average cell (the
 * run-to-run spread): 0.0364 → "3,6 pontos percentuais".
 */
export function formatErrorPoints(value: number, locale: Locale): string {
  const { digits, unit } = errorPoints(value, locale);
  return `${digits} ${unit}`;
}

/** The same, in two parts, for a figure printed over its unit. */
export function errorPoints(value: number, locale: Locale): { digits: string; unit: string } {
  const digits = percentDigits(value * 100, locale);
  const one = digits === '1';
  const unit = locale === 'pt'
    ? (one ? 'ponto percentual' : 'pontos percentuais')
    : (one ? 'percentage point' : 'percentage points');
  return { digits, unit };
}

/** The producer's digits for a percentage: whole from 9.95, else one decimal; ties to even; pt-PT comma. */
function percentDigits(pct: number, locale: Locale): string {
  const decimals = pct >= 9.95 ? 0 : 1;
  let text = pct.toFixed(decimals);
  // toFixed rounds an exact tie up; Python's format rounds it to even. The
  // exact decimal expansion says whether the double is a tie.
  const exact = pct.toFixed(20);
  const [whole, fraction = ''] = exact.split('.');
  const kept = decimals === 0 ? whole : `${whole}.${fraction.slice(0, 1)}`;
  if (/^50*$/.test(fraction.slice(decimals))) {
    const last = Number(kept.replace('.', '').slice(-1));
    if (last % 2 === 0) text = kept;
  }
  return locale === 'pt' ? text.replace('.', ',') : text;
}

/**
 * A parish's error (`person_srmse_median`) and its band's median (over the
 * band's parishes, measured on this release), both as a share of an average
 * cell ("1,5%"), the way the release's notes write them. Null when the parish
 * is not scored. The two are printed side by side, never as "better" or
 * "worse": one run cannot rank parishes.
 */
export function parishError(
  error: number | null | undefined,
  band: SizeBand,
  bands: Pick<PopulationMeta, 'size_bands'>['size_bands'] | null | undefined,
  locale: Locale,
): { value: string; typical: string | null } | null {
  if (error == null || !Number.isFinite(error)) return null;
  const typical = bands?.[band]?.person_srmse_median?.median;
  return { value: formatErrorPercent(error, locale), typical: typical == null ? null : formatErrorPercent(typical, locale) };
}

/**
 * One name per evaluated table, keyed on the scorecard's `constraints[].key`
 * (and quality.csv's `worst_constraint`, which is `srmse_` + the key). The
 * scorecard file stays verbatim; its own labels are not shown, because two of
 * them used other words than the rest of the site ("Situação perante o
 * trabalho", "Trabalho × rendimento": the table is MEIOVIDA, the main source of
 * livelihood, not income). `age_single` is scored but is not one of the 12.
 */
export const CONSTRAINT_LABEL: Record<string, Text> = {
  p_age5: { pt: 'Idade (grupos de 5 anos)', en: 'Age (5-year bands)' },
  p_marital: { pt: 'Estado civil', en: 'Marital status' },
  p_educ: { pt: 'Escolaridade', en: 'Education' },
  p_labour: { pt: 'Condição perante o trabalho', en: 'Labour-force status' },
  p_income: { pt: 'Principal meio de vida', en: 'Main source of livelihood' },
  p_labour3_educ5: { pt: 'Trabalho × escolaridade', en: 'Labour × education' },
  p_labour3_income: { pt: 'Trabalho × principal meio de vida', en: 'Labour × source of livelihood' },
  p_nat: { pt: 'Nacionalidade', en: 'Nationality' },
  p_religion: { pt: 'Religião', en: 'Religion' },
  p_sitprof: { pt: 'Situação na profissão', en: 'Status in employment' },
  p_sector: { pt: 'Setor de atividade (quatro grandes grupos)', en: 'Activity sector (four groups)' },
  p_union: { pt: 'União de facto', en: 'De facto union' },
  p_age_single: { pt: 'Idade ano a ano', en: 'Single-year age' },
  // v1.2: the work tables fitted per parish after the household choice
  // (contract §2b) and the home tables bound per parish (§2c). Keys from the
  // v1.2 facts sheet (f), 10 Dec: the scorecard's srmse_ prefix dropped.
  w_occupation: { pt: 'Profissão (grande grupo da CPP)', en: 'Occupation (CPP major group)' },
  w_industry: { pt: 'Ramo de atividade (secção da CAE)', en: 'Industry (CAE section)' },
  w_worklocation: { pt: 'Local de trabalho ou estudo', en: 'Place of work or study' },
  w_transport: { pt: 'Meio de transporte', en: 'Means of transport' },
  h_tenure: { pt: 'Regime de ocupação da casa', en: 'Tenure of the home' },
  h_rooms: { pt: 'Divisões por casa', en: 'Rooms per home' },
  h_building_period: { pt: 'Época de construção do edifício', en: 'When the building was built' },
  h_accessibility: { pt: 'Acessibilidade a cadeira de rodas', en: 'Wheelchair accessibility' },
};

/**
 * A fit statistic at three decimals, as the model card prints it. The pages
 * print errors as percentages (`formatErrorPercent`, DECISIONS §28); this stays
 * for the raw column values the data page quotes.
 */
export function formatFit(value: number, locale: Locale): string {
  return new Intl.NumberFormat(locale === 'pt' ? 'pt-PT' : 'en-GB', {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
  }).format(value);
}

/**
 * The producer's glossary, adapted where its wording would mislead on this
 * site (the contract allows rewording, never changing the code):
 * - `joint_not_publication_grade` says "cruzamento" even for one variable;
 * - `use_municipio_or_wait_for_v1_1` offers a municipal result that no
 *   release ships for a refused question.
 * No answer since v1.0.1 is a fallback or a refusal and no cell is suppressed;
 * the copy stays because the contract can still express them. The last two
 * codes followed the A/B/C grade of contract 1.0: 2.0 producers never emit
 * them (they stay in the code list), and their words name no grade.
 */
export const REASON_COPY: Record<ReasonCode, Text> = {
  population_below_500: {
    pt: 'Esta freguesia tem menos de 500 habitantes, pelo que se mostram os números do concelho.',
    en: 'This parish has fewer than 500 residents, so municipality figures are shown.',
  },
  eval_incomplete: {
    pt: 'A avaliação ainda não foi concluída.',
    en: 'The evaluation is not yet complete.',
  },
  joint_not_publication_grade: {
    pt: 'Nesta freguesia, o resultado não atingiu qualidade para publicar.',
    en: 'In this parish, this result did not meet publication quality.',
  },
  cell_below_minimum: {
    pt: 'O valor foi omitido por haver menos de 10 pessoas geradas nesta categoria.',
    en: 'The value is withheld because there are fewer than 10 generated people in this category.',
  },
  field_unvalidated: {
    pt: 'Esta variável ainda não foi validada para publicação.',
    en: 'This variable has not yet been validated for publication.',
  },
  use_municipio_or_wait_for_v1_1: {
    pt: 'Não foi publicado para esta freguesia nesta versão.',
    en: 'Not published for this parish in this release.',
  },
};

/**
 * How a card's figures were made, in the one vocabulary the methodology uses.
 * `fitted`: the field's INE table is among those the population was fitted to,
 * parish by parish (the five core ones and, from v1.2, people's nationality,
 * marital status and source of livelihood, the work tables §64 fits after the
 * household choice, and the four home tables bound since v1.1). `tilted`: a
 * census-facts layer column, drawn for each person by a model of the Census
 * public-use sample and tilted per parish to an INE table. `derived`: built
 * from the generated population by a fixed rule (living alone = a household of
 * one person; a child and someone 65+ in the same household; age bands), so no
 * table checks it.
 */
export type RecipeProvenance = 'fitted' | 'tilted' | 'modelled' | 'derived';

export const RECIPE_PROVENANCE: Record<PortraitRecipe, RecipeProvenance> = {
  age: 'fitted',
  education: 'fitted',
  employment: 'fitted',
  household_size: 'fitted',
  household_type: 'fitted',
  elders_alone: 'derived',
  multigenerational: 'derived',
  who_lives_alone: 'derived',
  nationality: 'fitted',
  marital: 'fitted',
  income_source: 'fitted',
  sitprof: 'fitted',
  occupation: 'fitted',
  industry: 'fitted',
  work_place: 'fitted',
  transport: 'fitted',
  tenure: 'fitted',
  rooms: 'fitted',
  building_period: 'fitted',
  accessibility: 'fitted',
  lived_abroad: 'tilted',
  literate: 'tilted',
  income: 'modelled',
  birthplace: 'modelled',
  residence_2019: 'modelled',
  school_attendance: 'modelled',
};

/**
 * What anchors a modelled card, the part of its source line after the model:
 * a município table, a parish table that fixes only part of it, or nothing.
 * The census thread's per-attribute table (doc 240 §7) is the source.
 */
export const MODELLED_ANCHOR: Partial<Record<PortraitRecipe, Text>> = {
  income: {
    pt: 'Está ancorado ao IRS de 2021 por concelho (INE) e às pensões da Segurança Social. Não há quadro por freguesia',
    en: 'It is anchored to 2021 income tax returns by municipality (INE) and Social Security pensions. There is no parish table',
  },
  birthplace: {
    pt: 'A única parte ajustada a um quadro do INE (12296) é o número de portugueses nascidos no estrangeiro',
    en: 'The only part fitted to an INE table (12296) is the number of Portuguese people born abroad',
  },
  residence_2019: {
    pt: 'Não é ajustado a nenhum quadro do INE. Foi verificado apenas face ao quadro 12312',
    en: 'It is not fitted to any INE table. It was checked only against table 12312',
  },
  school_attendance: {
    pt: 'Não é ajustado a nenhum quadro do INE. É estimado a partir da idade e da escolaridade',
    en: 'It is not fitted to any INE table. It is estimated from age and education',
  },
};

/**
 * The INE table that fixes a layer question in each parish, named on its
 * source line (contract §2); the Portuguese carries its contraction ("ao
 * quadro", "à BGRI"). The core recipes keep the generic wording they
 * have carried since v1.0.0.
 */
export const RECIPE_TABLE: Partial<Record<PortraitRecipe, Text>> = {
  occupation: { pt: 'ao quadro 12306 do INE', en: 'INE table 12306' },
  industry: { pt: 'ao quadro 12370 do INE', en: 'INE table 12370' },
  work_place: { pt: 'ao quadro 12369 do INE', en: 'INE table 12369' },
  transport: { pt: 'ao quadro 12371 do INE', en: 'INE table 12371' },
  tenure: { pt: 'ao quadro 12498 do INE', en: 'INE table 12498' },
  building_period: { pt: 'ao quadro 11541 do INE', en: 'INE table 11541' },
  accessibility: { pt: 'à BGRI 2021 do INE', en: 'INE’s BGRI 2021' },
  lived_abroad: { pt: 'ao quadro 12297 do INE', en: 'INE table 12297' },
  literate: { pt: 'ao quadro 12274 do INE', en: 'INE table 12274' },
};

/**
 * A response the site shows as published but whose figures, the producer
 * found, may not match the downloadable microdata (POP3-ACC-01): v1.0.3's
 * household_type answers were computed before the release's final packaging
 * recounted the family nuclei. The site neither recomputes them nor prints
 * its own measure of the gap (handoff §3); it says so wherever the figures
 * appear (the card, the game clue, the methodology row, the column
 * dictionary) until the producer ships a corrected release.
 */
export const RECIPE_CAVEAT: Partial<Record<PortraitRecipe, Text>> = {
  // v1.0.3's household_type note is gone: v1.2.0's answers equal the microdata's
  // private-household hh_type_top shares in all 3,092 parishes (checked on the
  // package, 11 Dec 2026). A future caveat goes here and reaches every surface.
};

/**
 * Census facts on residents of collective quarters (v1.2.0, quality check of
 * 14 December 2026, doc 241 check M; the model card's "Known limitations"):
 * the layer was fitted on private households only and was not validated for
 * the 146,008 residents of care homes and other collective quarters, whom the
 * birthplace and residence-in-2019 cards count. The note shows on those two
 * cards where such residents are at least `COLLECTIVE_NOTE_SHARE` of the
 * parish's residents (quality.csv publication_population): every parish where
 * leaving them out moves one of the two cards by a full point is at 3% or
 * more (229 of them; 699 parishes meet the rule, the smallest count 7, so the
 * text needs no singular). Only on the parish page: not the game, not the
 * share card. It prints the residents' count, which the hero already prints,
 * and no recounted share.
 */
export const COLLECTIVE_NOTE_SHARE = 0.03;

export const COLLECTIVE_NOTE: Partial<Record<PortraitRecipe, (residents: string) => Text>> = {
  birthplace: n => ({
    pt: `Inclui ${n} pessoas em lares e outros alojamentos coletivos. O modelo só foi validado em agregados privados e tende a dar demasiados utentes como nascidos na freguesia do lar.`,
    en: `Includes ${n} residents of care homes and other collective quarters. The model was validated only on private households and overstates how often care-home residents were born in the care home’s parish.`,
  }),
  residence_2019: n => ({
    pt: `Inclui ${n} pessoas em lares e outros alojamentos coletivos. O modelo só foi validado em agregados privados e tende a dar demasiados utentes na mesma casa desde 2019, quando muitos entraram depois.`,
    en: `Includes ${n} residents of care homes and other collective quarters. The model was validated only on private households and overstates how often care-home residents lived in the same home in 2019, when many moved in later.`,
  }),
};

/** The collective-quarters note for one card of one parish, or null where it does not apply. */
export function collectiveNote(recipe: PortraitRecipe, collectiveResidents: number, publicationPopulation: number, locale: Locale): string | null {
  const note = COLLECTIVE_NOTE[recipe];
  if (!note || !(collectiveResidents > 0) || !(publicationPopulation > 0)) return null;
  if (collectiveResidents / publicationPopulation < COLLECTIVE_NOTE_SHARE) return null;
  return note(formatCount(collectiveResidents, locale))[locale];
}

/**
 * Person questions whose field, for residents of collective living quarters,
 * was assigned after the fit (education imputed from similar records,
 * employment status filled in): the source line says so, since "fitted" is
 * not true of those rows (POP3-ACC-V02, INSTITUTIONAL_RECORDS). v1.2 writes
 * those residents inside the generator (DECISIONS §65, C2): their fields are
 * generated with everyone else's, so from v1.2 the list is empty. The
 * mechanism stays for a release that appends residents after the fit again.
 */
const INSTITUTIONAL_AFTER_FIT: readonly PortraitRecipe[] = [];

/**
 * A card's source line. It ends with the recipe's caveat, if it has one, so a
 * surface that shows only the source (the game's clue) still carries it; the
 * parish card passes `withCaveat: false` and sets the caveat apart as a note.
 */
export function sourceLine(recipe: PortraitRecipe, locale: Locale, { withCaveat = true }: { withCaveat?: boolean } = {}): string {
  const provenance = RECIPE_PROVENANCE[recipe];
  const table = RECIPE_TABLE[recipe]?.[locale];
  const institutional = INSTITUTIONAL_AFTER_FIT.includes(recipe)
    ? (locale === 'pt'
      ? '. Para quem vive em alojamentos coletivos, estes valores foram atribuídos depois do ajuste'
      : '. For residents of collective quarters, these values were assigned after the fit')
    : '';
  const caveat = withCaveat && RECIPE_CAVEAT[recipe] ? `. ${RECIPE_CAVEAT[recipe]![locale]}` : '';
  const release = locale === 'pt' ? `População sintética v${POPULATION_RELEASE}` : `Synthetic population v${POPULATION_RELEASE}`;
  if (locale === 'pt') {
    if (provenance === 'derived') {
      const unit = recipe === 'multigenerational' ? 'nos agregados gerados' : 'nas pessoas geradas';
      return `${release}. Valor contado ${unit}, sem tabela do INE${caveat}`;
    }
    if (provenance === 'modelled') return `${release}. Valor modelado${recipe === 'income' ? '' : ' a partir da amostra dos Censos 2021'} (média de 5 sorteios). ${MODELLED_ANCHOR[recipe]?.pt ?? 'Não há quadro por freguesia'}${caveat}`;
    if (provenance === 'tilted') return `${release}. Valor modelado a partir da amostra dos Censos 2021 e ajustado ${table ?? 'ao quadro do INE'} (média de 5 sorteios)${caveat}`;
    return table
      ? `${release}, ajustada ${table} (Censos 2021)${institutional}${caveat}`
      : `${release}, ajustada às tabelas dos Censos 2021 (INE)${institutional}${caveat}`;
  }
  if (provenance === 'derived') {
    const unit = recipe === 'multigenerational' ? 'the generated households' : 'the generated people';
    return `${release}. Counted from ${unit}, not from an INE table${caveat}`;
  }
  if (provenance === 'modelled') return `${release}. Modelled${recipe === 'income' ? '' : ' from the 2021 Census sample'} (mean of 5 draws). ${MODELLED_ANCHOR[recipe]?.en ?? 'There is no parish table'}${caveat}`;
  if (provenance === 'tilted') return `${release}. Modelled from the 2021 Census sample and fitted to ${table ?? 'INE’s table'} (mean of 5 draws)${caveat}`;
  return table
    ? `${release}, fitted to ${table} (2021 Census)${institutional}${caveat}`
    : `${release}, fitted to the 2021 Census tables (INE)${institutional}${caveat}`;
}

export const SUPPRESSED: Text = { pt: 'Suprimido', en: 'Suppressed' };
export const NOT_PUBLISHED: Text = { pt: 'Sem valor publicado', en: 'No published value' };

/** Lines that travel with every population number. */
export const HONESTY = {
  synthetic: {
    pt: 'As pessoas e os agregados foram inventados por um modelo. Nenhum existe na realidade.',
    en: 'The people and households were invented by a model. None of them is real.',
  },
  singleRun: {
    pt: 'O modelo correu uma única vez, sem margem de erro. Não dá para ordenar freguesias nem comparar diferenças pequenas.',
    en: 'The model ran once, with no margin of error. You cannot rank parishes or read much into small differences.',
  },
  positioning: {
    pt: 'Pelo que sabemos, é a primeira população sintética aberta para todas as freguesias do país.',
    en: 'As far as we know, this is the first open synthetic population covering every parish in Portugal.',
  },
  /** The generic source line (a chart of several kinds of field, or a national figure). */
  source: {
    pt: `População sintética v${POPULATION_RELEASE}, gerada a partir dos Censos 2021 (INE)`,
    en: `Synthetic population v${POPULATION_RELEASE}, generated from the 2021 Census (INE)`,
  },
  zero: {
    pt: 'Um 0,0% quer dizer que não há pessoas nem agregados gerados nessa categoria, ou há tão poucos que a percentagem arredonda para zero.',
    en: '0.0% means there are no generated people or households in that category, or so few that the share rounds to zero.',
  },
  /** The same, for a list that already prints «0,0%» as its term. */
  zeroMeaning: {
    pt: 'Não há pessoas nem agregados gerados nessa categoria, ou há tão poucos que a percentagem arredonda para zero.',
    en: 'There are no generated people or households in that category, or so few that the share rounds to zero.',
  },
} satisfies Record<string, Text>;
