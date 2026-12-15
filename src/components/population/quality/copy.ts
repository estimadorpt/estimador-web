/**
 * The trust pages' wording, taken from the producer's model card
 * (estimador-microsynthesis docs/public/model_card.md, published as
 * MODEL_CARD.md in github.com/estimadorpt/pt-synthpop) and the handoff (doc 206
 * §3 for v1.0.0; §5–§7 for v1.0.1 to v1.0.3, which keep v1.0.0's generated
 * population and change the public answers, two label columns and nuts2).
 * These are quotations of the producer's claims, in plain PT
 * and EN: no number here is computed on the site. When a release changes the
 * model card, this file changes with it.
 */
import { CONSTRAINT_LABEL, RECIPE_COPY, formatFit, SIZE_BAND_COPY, type Locale } from '@/lib/population/labels';
import { formatCount } from '@/lib/population/format';
import { POPULATION_PUBLISHED, POPULATION_RELEASE } from '@/lib/config/population';

type Text = Record<Locale, string>;

/** The fail-closed release gates, as the model card lists them. */
export const RELEASE_GATES: Text[] = [
  {
    pt: 'Cobertura completa: 25 tabelas avaliadas em todas as 3 092 freguesias e em todos os 308 concelhos.',
    en: 'Coverage complete: 25 scored tables in all 3,092 parishes and all 308 municipalities.',
  },
  // What a "structural violation" is: the glossary (METH3-03).
  { pt: 'Zero violações estruturais (registos impossíveis; ver o glossário).', en: 'Structural violations: 0 (impossible records; see the glossary).' },
  {
    // v1.2.0 scorecard headline.child_deficit = +0.00019254: the worst stratum sits above the published share.
    pt: 'A proporção de crianças nunca fica mais de 10% abaixo da publicada, em nenhuma região nem classe de tamanho. Nenhuma ficou abaixo: no pior caso fica 0,02% acima (o limite era −10%).',
    en: 'The child share is never more than 10% below the published one, in any region or size band. None fell below it: the worst case is 0.02% above (the limit was −10%).',
  },
  {
    pt: 'O total exato de menores de 15 anos em todas as 3 092 freguesias (1 331 188 crianças), em toda a população residente.',
    en: 'The exact under-15 total in all 3,092 parishes (1,331,188 children), in the resident universe.',
  },
  {
    pt: 'Os residentes em alojamentos coletivos exatos: 146 008 gerados contra 146 008 publicados, em todas as freguesias e células.',
    en: 'The residents of collective quarters exact: 146,008 generated against 146,008 published, in every parish and cell.',
  },
  {
    pt: 'Uma auditoria de integridade de cada freguesia, com zero erros.',
    en: 'An integrity audit of every parish, with 0 errors.',
  },
];

/**
 * What a resident of a collective living quarter carries in the microdata
 * (is_institutional = 1). From v1.2 the generator writes these residents with
 * everyone else (DECISIONS §65, C2): they keep their seed record's attributes,
 * work included, and the person tables count them (contract §2b). Facts sheet (e),
 * 10 Dec: drawn exactly to INE 12381 (parish × sex × age group × institution
 * type) as one-person units, decoded by the same network as everyone else;
 * no kin or family-nucleus fields, hh_type_top and n_nuclei null.
 */
export const INSTITUTIONAL_RECORDS: Text = {
  pt: 'As pessoas que vivem em lares e noutros alojamentos coletivos são geradas e ajustadas com o resto da população, à tabela do INE que as conta por freguesia, sexo, grupo etário e tipo de alojamento. Os seus campos pessoais, trabalho incluído, vêm do mesmo modelo que os das outras pessoas; não têm núcleo familiar nem tipo de agregado. As tabelas de pessoas do ajuste contam-nas; as perguntas sobre agregados e casas contam só os agregados privados.',
  en: 'People living in care homes and other collective quarters are generated and fitted with the rest of the population, to INE’s table that counts them by parish, sex, age group and type of quarters. Their personal fields, work included, come from the same model as everyone else’s; they have no family nucleus and no household type. The fitted person tables count them; the questions about households and homes count private households only.',
};

/**
 * The known limitations of the population, declared rather than hidden: the
 * ones v1.2.0's model card states (work fitted after the households, rare
 * family shapes, collective quarters residents' nucleus, the census facts on
 * those residents, combinations no published table fixes) and the housing
 * caveat its column dictionary states.
 */
export const LIMITATIONS: Array<{ title: Text; body: Text }> = [
  {
    title: { pt: 'O trabalho é ajustado depois da escolha dos agregados', en: 'Work is fitted after the households are chosen' },
    body: {
      pt: 'A profissão (grande grupo da CPP), o ramo de atividade (secção da CAE), o local de trabalho ou estudo e o meio de transporte entram no ajuste de cada freguesia desde a versão 1.2, mas só depois de escolhidos os agregados inteiros: os agregados não mudam para acertar estas tabelas, mudam os campos de trabalho de quem já lá vive. A ficha do modelo diz quão perto cada uma fica das tabelas do INE.',
      en: 'Occupation (CPP major group), industry (CAE section), place of work or study and means of transport are fitted per parish from release 1.2, but only once the whole households have been chosen: the households do not change to match these tables, the work fields of the people already in them do. The model card says how close each one comes to INE’s tables.',
    },
  },
  {
    // v1.2's model card (be325b27), "Known limitations of v1.2": family structure, measured by the release gates.
    title: { pt: 'Algumas famílias com formas raras', en: 'Some families with rare shapes' },
    body: {
      pt: 'Nos agregados privados, 855 de 3,13 milhões de núcleos familiares não têm ninguém com 15 ou mais anos, 1 508 não têm nem um casal nem alguém em idade de ser pai ou mãe, e 563 de 1,28 milhões de pares mãe e filho têm mais de 50 anos de diferença. A amostra do INE tem menos destes casos. As ligações entre pais, filhos e cônjuges são modeladas: nenhuma tabela do INE as fixa.',
      en: 'In private households, 855 of 3.13 million family nuclei have no member aged 15 or over, 1,508 have neither a couple nor anyone of parent age, and 563 of 1.28 million mother–child pairs are more than 50 years apart. INE’s sample has fewer such cases. The links between parents, children and spouses are modelled: no INE table fixes them.',
    },
  },
  {
    title: { pt: 'Residentes em alojamentos coletivos não têm núcleo familiar', en: 'Residents of collective quarters have no family nucleus' },
    body: {
      // One statement on every page (METH3-20, POP3-ACC-V02, PRO3-10), as the v1.0.3 persons file has it:
      // which columns are filled for is_institutional = 1 and which are null for all of them.
      pt: INSTITUTIONAL_RECORDS.pt,
      en: INSTITUTIONAL_RECORDS.en,
    },
  },
  {
    // v1.2.0's quality check (14 Dec 2026, doc 241 check M) and the corrected model card
    // (final3): the census facts were fitted on private households only. The parish
    // pages' birthplace and residence-in-2019 cards say so where these residents are 3%
    // or more of the parish (COLLECTIVE_NOTE in labels.ts).
    title: { pt: 'Factos dos Censos: não validados para quem vive em alojamentos coletivos', en: 'Census facts: not validated for residents of collective quarters' },
    body: {
      pt: 'Os factos dos Censos (origem, migração e escola) vêm de um modelo ajustado só a quem vive em agregados privados; para as 146 008 pessoas em lares e noutros alojamentos coletivos não foram validados. Duas respostas são pouco plausíveis para quem vive em lares. 94% dos residentes com 80 ou mais anos aparecem na mesma casa que em 2019 (92% nas pessoas da mesma idade em agregados privados), quando muitos terão entrado no lar depois dessa data. E 54% aparecem como nascidos na freguesia do lar (44% nos agregados privados). Os cartões «Onde nasceram» e «Onde viviam em 2019» das páginas de freguesia contam estes residentes, e dizem-no onde eles são pelo menos 3 em cada 100 residentes da freguesia.',
      en: 'The census facts (origin, migration and schooling) come from a model fitted only to people in private households; for the 146,008 people in care homes and other collective quarters they were not validated. Two answers look implausible for care-home residents. 94% of residents aged 80 or over are shown in the same home as in 2019 (92% of people of the same age in private households), although many will have moved into the care home after that date. And 54% are shown as born in the parish of the care home (44% in private households). The “Where people were born” and “Where people lived in 2019” cards on parish pages count these residents, and say so where they are at least 3 in every 100 of the parish’s residents.',
    },
  },
  {
    // v1.2: the four home tables are bound per parish (contract §2c). The v1.0
    // line on single-member nuclei waits for v1.2's model card (ask (d)).
    title: { pt: 'Casas: só os alojamentos clássicos de residência habitual', en: 'Homes: habitual classical dwellings only' },
    body: {
      pt: 'O regime de ocupação, o número de divisões, a época de construção do edifício e a acessibilidade a cadeira de rodas são ajustados, freguesia a freguesia, às tabelas do INE, mas só existem para os agregados privados em alojamentos clássicos de residência habitual: ficam vazios para os outros agregados privados e para quem vive em alojamentos coletivos.',
      en: 'Tenure, number of rooms, when the building was built and wheelchair accessibility are fitted, parish by parish, to INE’s tables, but exist only for private households in habitual classical dwellings: they are empty for other private households and for residents of collective quarters.',
    },
  },
  {
    // v1.2.0's model card (final3, dec827e7), "Combinations no published table fixes":
    // pairs of attributes against the census sample (private households, 15 Dec 2026).
    title: { pt: 'Combinações que nenhuma tabela do INE fixa', en: 'Combinations no INE table fixes' },
    body: {
      pt: 'Nos agregados privados, comparámos a população com a amostra do INE em pares de características que nenhuma tabela publicada fixa. A maioria mantém a ligação que a amostra mostra; três ficam mais fracas. Ter casa própria ou arrendada está pouco ligado à escolaridade e à profissão: a ligação entre haver no agregado alguém com curso superior e a casa ser própria é cerca de um terço da que a amostra mostra. Nos casais, a diferença de idades é um pouco maior do que na amostra, sobretudo a partir dos 65 anos, e há cerca de 10% menos casais de nacionalidades diferentes. E, nos factos dos Censos, o percurso de uma criança não está ligado ao dos pais: 10 908 agregados têm uma criança nascida no estrangeiro e nenhum adulto que tenha nascido ou vivido no estrangeiro, quando pela amostra seriam cerca de 1 700.',
      en: 'In private households, we compared the population with INE’s sample on pairs of characteristics that no published table fixes. Most keep the link the sample shows; three are weaker. Owning or renting a home is only loosely tied to education and occupation: the link between a household having a degree holder and owning its home is about a third of the sample’s. Partners’ age gaps are slightly wider than in the sample, mostly among couples aged 65 or over, and there are about 10% fewer couples of different nationalities. And in the census facts, a child’s history is not tied to the parents’: 10,908 households have a child born abroad and no adult who was born or has lived abroad, against about 1,700 at the sample’s rate.',
    },
  },
];

// One name per evaluated table (and the fit formatter): they live with the
// rest of the population wording in labels.ts, which formats a parish page's
// typical error too.
export { CONSTRAINT_LABEL, formatFit };

/** A scorecard key's site label, or the scorecard's own label for a key the map does not know yet. */
export function constraintLabel(key: string, fallback: Text, locale: Locale): string {
  return CONSTRAINT_LABEL[key]?.[locale] ?? fallback[locale];
}

/** The 12 fitted person tables, in the scorecard's order (the chart's rows). */
export const FITTED_PERSON_KEYS = ['p_age5', 'p_marital', 'p_educ', 'p_labour', 'p_income', 'p_labour3_educ5', 'p_labour3_income', 'p_nat', 'p_religion', 'p_sitprof', 'p_sector', 'p_union'] as const;

const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
const listOf = (items: string[], and: string) => `${items.slice(0, -1).join(', ')} ${and} ${items[items.length - 1]}`;

/**
 * Which tables the population was fitted to and which were only scored, in
 * the evaluation's own terms (scorecard `constraints` with `was_constrained`,
 * the release's column dictionary for dwelling accessibility, "bound per
 * parish … and scored", and the evaluator's other scored tables). Together
 * they are the 25 tables of the coverage gate. The scorecard publishes a
 * median only for the fitted person tables; the others are listed by name.
 */
export const FITTED_TABLES: Text[] = [
  { pt: 'Pessoas por agregado e núcleos familiares por agregado; agregados por número de pessoas empregadas, e por pessoas ativas e dependentes', en: 'People per household and family nuclei per household; households by number of employed people, and by active and dependent people' },
  { pt: 'Regime de ocupação, divisões, época de construção do edifício e acessibilidade a cadeira de rodas (BGRI)', en: 'Tenure, rooms, when the building was built and wheelchair accessibility (BGRI)' },
  { pt: 'Profissão, ramo de atividade, local de trabalho ou estudo e meio de transporte, depois da escolha dos agregados', en: 'Occupation, industry, place of work or study and means of transport, after the households are chosen' },
  {
    pt: `As 12 tabelas de pessoas do gráfico acima: ${listOf(FITTED_PERSON_KEYS.map(key => lower(CONSTRAINT_LABEL[key].pt)), 'e')}`,
    en: `The 12 person tables in the chart above: ${listOf(FITTED_PERSON_KEYS.map(key => lower(CONSTRAINT_LABEL[key].en)), 'and')}`,
  },
  { pt: 'Tipo de agregado, por sexo e por criança ou adulto', en: 'Household type, by sex and by child or adult' },
];

// v1.2: every one of the 25 coverage tables is bound (metadata.json
// checkpoint.bound_keys, 26 keys with single-year age, which is scored apart).
// The page shows this list only when a release has tables it scores without fitting.
export const SCORED_ONLY_TABLES: Text[] = [];

/** Words the trust pages use, with a reading a non-specialist can act on. */
export const GLOSSARY: Array<{ term: Text; body: Text }> = [
  {
    term: { pt: 'Erro típico (SRMSE)', en: 'Typical error (SRMSE)' },
    body: {
      pt: 'Compara, célula a célula, a contagem gerada com a que o INE publicou: é a raiz do desvio quadrático médio entre as duas, a dividir pela contagem média de uma célula dessa tabela. O site escreve-o em percentagem de uma célula média: 0% quer dizer igual; 10% quer dizer que, grosso modo, cada célula se afasta cerca de 10% do tamanho de uma célula média. Quanto mais baixo, mais perto. Numa tabela com uma categoria muito grande (nacionalidade, religião), o erro fica perto de zero mesmo que as categorias pequenas se afastem bastante: não leias um valor baixo como garantia para os grupos pequenos.',
      en: 'Compares, cell by cell, the generated count with the one INE published: it is the root-mean-square deviation between the two, divided by the average size of a cell in that table. The site writes it as a share of an average cell: 0% means identical; 10% means that, roughly, each cell is off by about 10% of an average cell’s size. The lower, the closer. In a table with one very large category (nationality, religion) the error stays near zero even when the small categories are well off: do not read a low value as a guarantee for the small groups.',
    },
  },
  {
    term: { pt: 'Erro típico da freguesia (erro do ajuste)', en: 'A parish’s typical error (fit error)' },
    body: {
      pt: 'A mediana dos 12 erros da freguesia, um por tabela de pessoas do ajuste, cada um medido em todas as células da tabela (person_srmse_median no ficheiro de qualidade). É o erro que a página de cada freguesia mostra, ao lado da mediana da sua dimensão; o gráfico por tamanho de freguesia mostra a mediana deste erro em cada classe, e é o número da ficha do modelo.',
      en: 'The median of the parish’s 12 errors, one per fitted person table, each measured over all the cells of its table (person_srmse_median in the quality file). It is the error each parish page shows, beside the median for its size; the chart by parish size shows the median of this error in each band, and it is the model card’s figure.',
    },
  },
  {
    term: { pt: 'Pior tabela', en: 'Worst table' },
    body: {
      pt: 'O maior erro típico entre as mesmas 12 tabelas de pessoas do ajuste (worst_constraint no ficheiro de qualidade). Desde a versão 1.2 já não conta a idade ano a ano, que é avaliada à parte.',
      en: 'The largest typical error among the same 12 fitted person tables (worst_constraint in the quality file). From release 1.2 it no longer counts single-year age, which is scored apart.',
    },
  },
  {
    // The producer's release gate (estimador-microsynthesis evaluation/release_gates.py, GATED_STRUCTURAL_CHECKS
    // and GATED_RELATIONAL_CHECKS), in words; the model card names the gate but does not define it (METH3-03).
    term: { pt: 'Violação estrutural', en: 'Structural violation' },
    body: {
      pt: 'Um registo que a lógica dos dados não permite, verificado registo a registo antes de publicar: por exemplo, uma criança com menos de 15 anos empregada ou com um meio de vida, um curso superior antes dos 18 anos, uma idade negativa ou acima de 115, uma pessoa sem agregado, ou um agregado cujo tamanho não é o número das suas pessoas. Esta versão tem zero. Não conta as pessoas que ficam numa combinação que o INE publica como zero para a sua freguesia: essas combinações são possíveis, só não aparecem nessa freguesia nas tabelas do INE; o modelo rejeita os agregados que lá caem, e esta versão não voltou a contá-las.',
      en: 'A record the logic of the data does not allow, checked record by record before release: for example a child under 15 who is employed or has a source of livelihood, a university degree before 18, an age below zero or above 115, a person without a household, or a household whose size is not the number of its people. This release has none. It does not count the people who sit in a combination INE publishes as zero for their parish: those combinations are possible, they just do not occur in that parish in INE’s tables; the model rejects the households that fall in them, and this release did not count them again.',
    },
  },
  {
    term: { pt: 'Ajuste de máxima entropia', en: 'Maximum-entropy fit' },
    body: {
      pt: 'A forma de aproximar os candidatos gerados das tabelas do INE, mudando o menos possível o peso de cada um.',
      en: 'The way the generated candidates are brought close to INE’s tables while changing each one’s weight as little as possible.',
    },
  },
  {
    term: { pt: 'AUC (inferência de pertença)', en: 'AUC (membership inference)' },
    body: {
      pt: 'Mede, de 0,5 (acaso) a 1 (certeza), se um teste consegue dizer quem estava na amostra. O valor publicado é o excesso sobre o acaso: perto de zero quer dizer que os dados não ajudam.',
      en: 'Measures, from 0.5 (chance) to 1 (certainty), whether a test can tell who was in the sample. The published figure is the excess over chance: near zero means the data do not help.',
    },
  },
  {
    term: { pt: 'Réplica SA/CO', en: 'SA/CO replay' },
    body: {
      pt: 'Um método de referência que monta a população copiando registos da amostra. Serve de termo de comparação para as coincidências: copia quase tudo, por conceção. A própria auditoria marca-o como não pronto para uso (not_ready); é só uma referência.',
      en: 'A reference method that builds the population by copying sample records. It is the yardstick for matches: by design it copies almost everything. The audit itself flags it as not ready for use (not_ready); it is a reference only.',
    },
  },
];

/**
 * The release history, written out (a historical fact, not read from the
 * current release's metadata). v1.2 replaces v1.0.3 with a population
 * generated anew; v1.1 was run (p14) but never published. v1.0.3 itself
 * replaced v1.0.0 to v1.0.2, all of 2026-10-05 (doc 206 §5–§7; ERRATA).
 */

/** The layer questions a release can add, by the section they open: origin and schooling (tilted to parish tables), and the modelled ones. */
const ORIGIN_RECIPES = ['lived_abroad', 'literate'] as const;
const MODELLED_RECIPES = ['income', 'birthplace', 'residence_2019', 'school_attendance'] as const;

/**
 * What a release's new parish questions are, read from its own recipe_order,
 * so a release that ships without a layer (income, or the census facts:
 * runbook §7) never claims it. Null when it adds none of them.
 */
export function newQuestions(recipeOrder: readonly string[]): Text | null {
  const has = (name: string) => recipeOrder.includes(name);
  const origin = ORIGIN_RECIPES.some(has);
  const modelled = MODELLED_RECIPES.filter(has);
  if (!origin && modelled.length === 0) return null;
  const list = (locale: Locale) => {
    const names = modelled.map(name => lower(RECIPE_COPY[name].short[locale]));
    const and = locale === 'pt' ? ' e ' : ' and ';
    return names.length > 1 ? `${names.slice(0, -1).join(', ')}${and}${names[names.length - 1]}` : names[0];
  };
  const parts: Text[] = [];
  if (origin) parts.push({
    pt: 'sobre a origem e a escolaridade (quem já viveu no estrangeiro, quem não sabe ler nem escrever), ajustadas a tabelas do INE por freguesia',
    en: 'on origin and schooling (who has lived abroad, who cannot read or write), tilted to INE’s parish tables',
  });
  if (modelled.length) parts.push({
    pt: `uma secção «Modelado» com números que nenhuma tabela de freguesia fixa por inteiro (${list('pt')}), cada um a dizer o que uma tabela publicada fixa e o que é do modelo`,
    en: `a “Modelled” section with figures no parish table fixes in full (${list('en')}), each saying what a published table fixes and what is the model’s`,
  });
  return {
    pt: `Novas perguntas em cada freguesia: ${parts.map(part => part.pt).join(', e ')}.`,
    en: `New questions in every parish: ${parts.map(part => part.en).join(', and ')}.`,
  };
}

/** The release history (see above), with the new questions only when the release carries them. */
export function superseded(recipeOrder: readonly string[]): Text {
  const layers = newQuestions(recipeOrder) !== null;
  return {
    pt: `A versão ${POPULATION_RELEASE}, de ${formatDay(POPULATION_PUBLISHED, 'pt')}, substituiu a versão 1.0.3. É uma população gerada de novo: as pessoas e os agregados não são os da 1.0.3, e as respostas das freguesias mudam por isso. Novidades: os campos de trabalho e de casa ajustados a cada freguesia${layers ? ', quem vive em alojamentos coletivos gerado com o resto da população, e novas perguntas em cada freguesia' : ' e quem vive em alojamentos coletivos gerado com o resto da população'}. A versão 1.1 não chegou a ser publicada. A 1.0.3 tinha substituído as versões 1.0.0, 1.0.1 e 1.0.2, todas de 5 de outubro de 2026, com a mesma população gerada.`,
    en: `Release ${POPULATION_RELEASE}, of ${formatDay(POPULATION_PUBLISHED, 'en')}, replaced release 1.0.3. It is a population generated anew: the people and households are not 1.0.3’s, so the parish answers change. New: the work and home fields fitted to each parish${layers ? ', residents of collective quarters generated with the rest of the population, and new questions in every parish' : ' and residents of collective quarters generated with the rest of the population'}. Release 1.1 was never published. Release 1.0.3 had replaced releases 1.0.0, 1.0.1 and 1.0.2, all of 5 October 2026, with the same generated population.`,
  };
}

/** The history in one sentence, for the pages that point to /dados#versao. */
export const REPLACED: Text = {
  pt: `Esta é a versão ${POPULATION_RELEASE}, de ${formatDay(POPULATION_PUBLISHED, 'pt')}, que substituiu a 1.0.3 com uma população gerada de novo (a 1.1 não chegou a ser publicada).`,
  en: `This is release ${POPULATION_RELEASE}, of ${formatDay(POPULATION_PUBLISHED, 'en')}, which replaced 1.0.3 with a population generated anew (1.1 was never published).`,
};

/**
 * When GitHub shows a release as published, where that differs from the
 * release's own date (release.json `published`, CITATION.cff): v1.0.3 was
 * uploaded at 00:01 UTC on 6 October 2026 (`gh api …/releases`). Add v1.2's
 * entry only if its upload date differs from POPULATION_PUBLISHED.
 */
export const GITHUB_PUBLISHED: Record<string, string> = { '1.0.3': '2026-10-06', '1.2.0': '2026-12-15' };

/**
 * Where the generated total and INE's resident count part (pt-synthpop
 * v1.2.0 quality.csv, `population` against `census_population`): 722 parishes
 * differ, from 112 people fewer to 11 more. Release columns, quoted; the
 * national totals are read from release.json and places.json where they are
 * rendered (`generatedGap`).
 */
export const GENERATED_VS_INE = { parishes: 722, fewest: 112, most: 11 } as const;

/** The generated total against INE's, in words, from the release's persons and the sum of places.json's INE residents. */
export function generatedGap(persons: number, ineResidents: number, locale: Locale): string {
  const gap = ineResidents - persons;
  const { parishes, fewest, most } = GENERATED_VS_INE;
  const fmt = (value: number) => formatCount(value, locale);
  if (locale === 'pt') {
    const national = gap === 0 ? 'no país, os totais coincidem' : `no país, são ${fmt(Math.abs(gap))} pessoas ${gap > 0 ? 'a menos' : 'a mais'} (${fmt(persons)} geradas, contra ${fmt(ineResidents)} residentes segundo o INE)`;
    return `O total gerado nem sempre é o do INE: em ${fmt(parishes)} freguesias difere, entre ${fmt(fewest)} pessoas a menos e ${fmt(most)} a mais; ${national}. A dimensão de cada freguesia usa a contagem do INE.`;
  }
  const national = gap === 0 ? 'nationally, the totals agree' : `nationally, there are ${fmt(Math.abs(gap))} people ${gap > 0 ? 'fewer' : 'more'} (${fmt(persons)} generated, against ${fmt(ineResidents)} residents according to INE)`;
  return `The generated total is not always INE’s: in ${fmt(parishes)} parishes it differs, from ${fmt(fewest)} people fewer to ${fmt(most)} more; ${national}. Each parish’s size uses INE’s count.`;
}

/** Novelty, verbatim from the handoff (scorecard.novelty, rounded by the producer). */
export const NOVELTY: Text = {
  pt: '10,8% das pessoas e 0,8% dos agregados coincidem com um registo da amostra em 13 atributos',
  en: '10.8% of people and 0.8% of households match a sample record on 13 attributes',
};

export const ACCIDENTAL_MATCHES: Text = {
  pt: 'Sintético não quer dizer que coincidências acidentais sejam impossíveis.',
  en: 'Synthetic does not mean that accidental attribute matches are impossible.',
};

/** The national privacy audit's findings, as the model card states them. */
export const PRIVACY_FINDINGS: Array<{ title: Text; body: Text }> = [
  {
    title: { pt: 'Coincidências exatas', en: 'Exact matches' },
    body: {
      pt: `${NOVELTY.pt}. Para comparação, uma réplica que reutiliza registos da amostra (o teste de referência SA/CO, que a própria auditoria marca como não pronto para uso) chega a 99,1% das pessoas e 99,9% dos agregados.`,
      en: `${NOVELTY.en}. For comparison, a replay that reuses sample records (the SA/CO benchmark, which the audit itself flags as not ready for use) reaches 99.1% of people and 99.9% of households.`,
    },
  },
  {
    title: { pt: 'Distância ao registo mais próximo', en: 'Distance to the closest record' },
    body: {
      pt: 'Numa amostra de 40 000 registos, as pessoas sintéticas estão mais longe da amostra do que as pessoas da amostra estão umas das outras: 10,9% das sintéticas coincidem exatamente com o registo mais próximo, contra 75,1% entre registos reais. É uma medida diferente da coincidência exata em 13 atributos (todas as pessoas).',
      en: 'In a sample of 40,000 records, synthetic persons are further from the sample than sample persons are from each other: 10.9% of the synthetic ones exactly match their closest record, against 75.1% real-to-real. It is a different measure from the exact match on 13 attributes (every person).',
    },
  },
  {
    title: { pt: 'Inferência de pertença', en: 'Membership inference' },
    body: {
      pt: 'Sem sinal em excesso: saber se alguém estava na amostra não fica mais fácil com estes dados (−0,061 AUC para pessoas).',
      en: 'No excess signal: telling whether someone was in the sample does not get easier with these data (−0.061 AUC for persons).',
    },
  },
  {
    title: { pt: 'Inferência de atributos', en: 'Attribute inference' },
    body: {
      pt: 'Sem vantagem: adivinhar um atributo de alguém a partir dos restantes não fica mais fácil do que com os próprios dados reais (−0,000).',
      en: 'No advantage: guessing someone’s attribute from the others does not get easier than with the real data themselves (−0.000).',
    },
  },
];

/** Intended uses, from the model card. */
export const INTENDED_USES: Text[] = [
  { pt: 'Exploração demográfica descritiva.', en: 'Descriptive demographic exploration.' },
  {
    pt: 'Análise de agregados e da população em áreas pequenas, dentro das regras de qualidade publicadas.',
    en: 'Small-area household and population analysis within the published quality rules.',
  },
  { pt: 'Jornalismo e aplicações de dados cívicos.', en: 'Journalism and civic-data applications.' },
  { pt: 'Ensino e investigação reprodutível.', en: 'Education and reproducible research.' },
  {
    pt: 'Cenários agregados e pós-estratificação (reponderar um inquérito para que bata com a população). Esta versão não publica incerteza (uma só execução): trata os números como pontuais.',
    en: 'Aggregate scenario and poststratification work (reweighting a survey so it matches the population). This release publishes no uncertainty (a single run): treat the figures as point values.',
  },
  {
    pt: 'Testar ferramentas que precisam de registos populacionais realistas, mas que não identificam ninguém.',
    en: 'Testing tools that require realistic but non-identifying population records.',
  },
];

/** Uses the release does not support, from the model card. */
export const NON_USES: Text[] = [
  {
    pt: 'Identificar, localizar ou tomar decisões sobre pessoas reais.',
    en: 'Identifying, locating, or making decisions about real people.',
  },
  {
    pt: 'Tratar uma linha sintética como uma pessoa, uma família ou uma morada.',
    en: 'Treating a synthetic row as an individual, family, or address.',
  },
  {
    pt: 'Cruzamentos sem restrições em freguesias muito pequenas ou de qualidade fraca.',
    en: 'Unrestricted cross-tabulation in tiny or weak-quality parishes.',
  },
  // v1.2's model card: "claims based on fields marked unvalidated" and "treating a synthetic parent or
  // partner link as a real relationship". From v1.2 the work and home fields are fitted per parish.
  {
    pt: 'Conclusões assentes no que nenhuma tabela de freguesia verifica: cruzamentos dos campos de trabalho com outros atributos, e as colunas que o dicionário marca como modeladas.',
    en: 'Claims based on what no parish table checks: combinations of the work fields with other attributes, and the columns the dictionary marks as modelled.',
  },
  {
    pt: 'Tratar uma ligação gerada entre pais e filhos ou entre cônjuges como uma relação real.',
    en: 'Treating a synthetic parent or partner link as a real relationship.',
  },
  { pt: 'Conclusões causais sobre efeitos de políticas.', en: 'Causal conclusions about policy effects.' },
  {
    pt: 'Prever comportamentos ou simular agentes sem um modelo próprio e validado.',
    en: 'Behavioural prediction or agent-based simulation without a separate validated model.',
  },
  { pt: 'Substituir as estatísticas oficiais dos Censos.', en: 'Replacing official Census statistics.' },
  {
    pt: 'Decisões jurídicas, de crédito, de seguros, de emprego, policiais ou de elegibilidade.',
    en: 'Legal, credit, insurance, employment, policing, or eligibility decisions.',
  },
];

/** Plain words for the scorecard's per-parish fit statistic. */
export const FIT_EXPLAINED: Text = {
  pt: 'Erro do ajuste face às tabelas do INE (SRMSE), em percentagem de uma célula média: 0% seria igual, e 10% quer dizer que cada célula se afasta, grosso modo, 10% do tamanho de uma célula média. Para cada freguesia, é a mediana dos erros das 12 tabelas de pessoas usadas no ajuste, cada um medido em todas as células da tabela, sobre a população residente: é o «erro típico» que a página de cada freguesia mostra. O gráfico por tamanho mostra a mediana entre as freguesias de cada classe. É reportado, não é um critério de publicação. Como estas tabelas entraram no ajuste, o erro mede quão perto o ajuste chegou, não quão bem o modelo prevê o que não viu.',
  en: 'Fit error against INE’s tables (SRMSE), as a share of an average cell: 0% would be identical, and 10% means each cell is off by roughly 10% of an average cell’s size. For each parish it is the median of the errors of the 12 person tables used in the fit, each measured over all the cells of its table, on the resident population: it is the “typical error” each parish page shows. The chart by size shows the median across the parishes of each band. It is reported, not used as a publication gate. Because these tables were in the fit, the error measures how close the fit came, not how well the model predicts what it did not see.',
};

/** Size bands, by the scorecard's stratum key, in words (the one wording, `SIZE_BAND_COPY` in labels.ts). */
export const SIZE_BAND: Record<string, Text> = Object.fromEntries(
  Object.entries(SIZE_BAND_COPY).map(([key, copy]) => [key, copy.label]),
);

export { formatCount };

/** A calendar date (YYYY-MM-DD) in words, e.g. "5 de outubro de 2026". */
export function formatDay(iso: string, locale: Locale): string {
  const [year, month, day] = iso.slice(0, 10).split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString(locale === 'pt' ? 'pt-PT' : 'en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}
