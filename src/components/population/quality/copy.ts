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
    pt: 'Foram avaliadas as 25 tabelas em todas as 3 092 freguesias e nos 308 concelhos.',
    en: 'All 25 tables were scored in all 3,092 parishes and all 308 municipalities.',
  },
  // What a "structural violation" is: the glossary (METH3-03).
  { pt: 'Não há nenhum registo impossível, como uma criança empregada (ver «Violação estrutural» no glossário).', en: 'There are no impossible records, such as an employed child (see “Structural violation” in the glossary).' },
  {
    // v1.2.0 scorecard headline.child_deficit = +0.00019254: the worst stratum sits above the published share.
    pt: 'A proporção de crianças não pode ficar mais de 10% abaixo da do INE em nenhuma região nem dimensão. No pior caso ficou 0,02% acima.',
    en: 'The share of children cannot fall more than 10% below INE’s in any region or size band. In the worst case it was 0.02% above.',
  },
  {
    pt: 'O número de menores de 15 anos coincide com o do INE em todas as 3 092 freguesias (1 331 188 crianças).',
    en: 'The number of under-15s matches INE in all 3,092 parishes (1,331,188 children).',
  },
  {
    pt: 'O número de pessoas em alojamentos coletivos coincide com o do INE em todas as freguesias (146 008 pessoas).',
    en: 'The number of people in collective quarters matches INE in every parish (146,008 people).',
  },
  {
    pt: 'Os ficheiros de todas as freguesias foram verificados sem erros.',
    en: 'Every parish file was verified without errors.',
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
  pt: 'As pessoas que vivem em lares e noutros alojamentos coletivos são geradas e ajustadas com o resto da população, seguindo a tabela do INE que as conta por freguesia, sexo, grupo etário e tipo de alojamento. As suas colunas pessoais, incluindo trabalho, vêm do mesmo modelo que as restantes, mas não têm núcleo familiar nem tipo de agregado. As tabelas de pessoas do ajuste incluem-nas, enquanto as perguntas sobre agregados e casas contam apenas agregados privados.',
  en: 'People living in care homes and other collective quarters are generated and fitted with the rest of the population to INE’s table by parish, sex, age group and type of quarters. Their personal columns, work included, come from the same model as everyone else’s, but they have no family nucleus and no household type. Fitted person tables include them, whereas household and home questions count private households only.',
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
    title: { pt: 'O trabalho é ajustado depois da escolha dos agregados', en: 'Work is fitted after households are chosen' },
    body: {
      pt: 'A profissão, o ramo de atividade, o local de trabalho ou estudo e o meio de transporte são ajustados em cada freguesia desde a versão 1.2, mas apenas depois de escolhidos os agregados. Para acertar estas tabelas alteram-se as colunas de trabalho das pessoas, mantendo os agregados fixos. A ficha do modelo indica a distância de cada tabela ao INE.',
      en: 'Occupation, industry, place of work or study and means of transport have been fitted per parish since release 1.2, but only after households are chosen. To match these tables, people’s work columns change while households stay fixed. The model card reports how far each table sits from INE.',
    },
  },
  {
    // v1.2's model card (be325b27), "Known limitations of v1.2": family structure, measured by the release gates.
    title: { pt: 'Algumas famílias têm estruturas raras', en: 'Some families have rare structures' },
    body: {
      pt: 'Nos agregados privados, 855 em 3,13 milhões de núcleos familiares não têm ninguém com 15 ou mais anos, 1 508 não têm um casal nem alguém em idade de ser pai ou mãe, e 563 em 1,28 milhões de pares mãe e filho têm mais de 50 anos de diferença. A amostra do INE apresenta menos casos destes. As ligações entre pais, filhos e cônjuges são modeladas e nenhuma tabela do INE as fixa.',
      en: 'In private households, 855 of 3.13 million family nuclei have no member aged 15 or over, 1,508 have neither a couple nor anyone of parent age, and 563 of 1.28 million mother-child pairs are more than 50 years apart. INE’s sample has fewer such cases. Links between parents, children and spouses are modelled and fixed by no INE table.',
    },
  },
  {
    title: { pt: 'Quem vive em alojamentos coletivos não tem núcleo familiar', en: 'Residents of collective quarters have no family nucleus' },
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
    title: { pt: 'Os factos dos Censos não foram validados em alojamentos coletivos', en: 'Census facts are not validated for collective quarters' },
    body: {
      pt: 'Os factos dos Censos (origem, migração e frequência escolar) vêm de um modelo ajustado apenas a agregados privados e não foram validados para as 146 008 pessoas em lares e noutros alojamentos coletivos. Duas respostas são pouco plausíveis para quem vive em lares. Entre estas pessoas com 80 ou mais anos, 94% aparecem na mesma casa que em 2019 (face a 92% na mesma idade em agregados privados), quando muitos terão entrado no lar depois dessa data. Além disso, 54% aparecem como nascidos na freguesia do lar (44% nos agregados privados). Os cartões «Onde nasceram» e «Onde viviam em 2019» das páginas de freguesia incluem estas pessoas e assinalam-no quando representam pelo menos 3 em cada 100 habitantes da freguesia.',
      en: 'The census facts (origin, migration and schooling) come from a model fitted only to private households and were not validated for the 146,008 people in care homes and other collective quarters. Two answers look implausible for care-home residents. Among those aged 80 or over, 94% appear in the same home as in 2019 (against 92% of the same age in private households), although many will have moved into a care home after that date. In addition, 54% appear as born in the parish of the care home (44% in private households). The “Where people were born” and “Where people lived in 2019” cards on parish pages include these residents and flag it where they make up at least 3 in every 100 residents of the parish.',
    },
  },
  {
    // v1.2: the four home tables are bound per parish (contract §2c). The v1.0
    // line on single-member nuclei waits for v1.2's model card (ask (d)).
    title: { pt: 'As colunas de habitação cobrem só alojamentos clássicos habituais', en: 'Housing columns cover conventional usual dwellings only' },
    body: {
      pt: 'O regime de ocupação, as divisões, a época de construção e o acesso em cadeira de rodas seguem as tabelas do INE de cada freguesia, mas apenas para agregados privados em alojamentos clássicos de residência habitual. Nos restantes agregados privados e em quem vive em alojamentos coletivos, estas colunas ficam vazias.',
      en: 'Tenure, rooms, building construction period and wheelchair access follow each parish’s INE tables, but only for private households in a conventional dwelling used as their usual residence. For other private households and residents of collective quarters, these columns are empty.',
    },
  },
  {
    // v1.2.0's model card (final3, dec827e7), "Combinations no published table fixes":
    // pairs of attributes against the census sample (private households, 15 Dec 2026).
    title: { pt: 'Combinações que nenhuma tabela do INE fixa', en: 'Combinations fixed by no INE table' },
    body: {
      pt: 'Nos agregados privados, comparámos a população com a amostra do INE em pares de características que nenhuma tabela publicada fixa. A maioria mantém a relação observada na amostra, mas três ficam mais fracas. Ter casa própria ou arrendada está pouco ligado à escolaridade e à profissão, sendo a associação entre haver alguém com curso superior no agregado e ter casa própria cerca de um terço da observada na amostra. Nos casais, a diferença de idades é ligeiramente maior do que na amostra, sobretudo a partir dos 65 anos, e há cerca de 10% menos casais de nacionalidades diferentes. Nos factos dos Censos, o percurso de uma criança não está ligado ao dos pais, pelo que 10 908 agregados têm uma criança nascida no estrangeiro sem nenhum adulto que tenha nascido ou vivido no estrangeiro, quando pela amostra seriam cerca de 1 700.',
      en: 'In private households, we compared the population with INE’s sample on pairs of attributes fixed by no published table. Most keep the relationship seen in the sample, while three are weaker. Owning or renting is only loosely tied to education and occupation, with the link between having a degree holder in the household and owning the home at about a third of the sample’s level. Among couples, age gaps are slightly wider than in the sample, mostly from age 65 up, and there are about 10% fewer mixed-nationality couples. In the census facts, a child’s history is not linked to the parents’, leaving 10,908 households with a child born abroad and no adult who was born or has lived abroad, against about 1,700 at the sample’s rate.',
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
  { pt: 'Pessoas por agregado e núcleos familiares por agregado; agregados por número de pessoas empregadas e por pessoas ativas e dependentes.', en: 'People per household and family nuclei per household; households by number of employed people and by active and dependent people.' },
  { pt: 'Regime de ocupação, divisões, época de construção do edifício e acessibilidade a cadeira de rodas (BGRI).', en: 'Tenure, rooms, building construction period and wheelchair accessibility (BGRI).' },
  { pt: 'Profissão, ramo de atividade, local de trabalho ou estudo e meio de transporte, ajustados depois da escolha dos agregados.', en: 'Occupation, industry, place of work or study and means of transport, fitted after households are chosen.' },
  {
    pt: `As 12 tabelas de pessoas do gráfico acima: ${listOf(FITTED_PERSON_KEYS.map(key => lower(CONSTRAINT_LABEL[key].pt)), 'e')}.`,
    en: `The 12 person tables in the chart above: ${listOf(FITTED_PERSON_KEYS.map(key => lower(CONSTRAINT_LABEL[key].en)), 'and')}.`,
  },
  { pt: 'Tipo de agregado por sexo e por criança ou adulto.', en: 'Household type by sex and by child or adult.' },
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
      pt: 'Compara a contagem gerada com a do INE célula a célula. É a raiz do erro quadrático médio entre as duas, a dividir pela contagem média de uma célula da tabela. Um valor de 0% indica igualdade; 10% significa que cada célula se afasta, em média, cerca de 10% do tamanho de uma célula média. Em tabelas dominadas por uma categoria muito grande (nacionalidade ou religião), o erro fica perto de zero mesmo quando as categorias pequenas falham bastante.',
      en: 'Compares the generated count with INE’s cell by cell. It is the root-mean-square deviation divided by the mean cell count of the table. At 0% the counts match; at 10% each cell is off by roughly 10% of an average cell’s size. In tables dominated by one large category (nationality, religion), the error stays near zero even when small categories are far off.',
    },
  },
  {
    term: { pt: 'Erro típico da freguesia (erro do ajuste)', en: 'Parish typical error (fit error)' },
    body: {
      pt: 'Mediana dos erros da freguesia nas 12 tabelas de pessoas (person_srmse_median no ficheiro de qualidade). É o número mostrado no topo da página de cada freguesia.',
      en: 'Median of the parish’s errors across the 12 person tables (person_srmse_median in the quality file). This is the figure at the top of each parish page.',
    },
  },
  {
    term: { pt: 'Pior tabela', en: 'Worst table' },
    body: {
      pt: 'A tabela, entre as mesmas 12, em que a freguesia tem o maior erro (worst_constraint no ficheiro de qualidade). Desde a versão 1.2 exclui a idade ano a ano.',
      en: 'The table, among the same 12, where the parish has its largest error (worst_constraint in the quality file). From release 1.2 this excludes single-year age.',
    },
  },
  {
    // The producer's release gate (estimador-microsynthesis evaluation/release_gates.py, GATED_STRUCTURAL_CHECKS
    // and GATED_RELATIONAL_CHECKS), in words; the model card names the gate but does not define it (METH3-03).
    term: { pt: 'Violação estrutural', en: 'Structural violation' },
    body: {
      pt: 'Registo impossível segundo a lógica dos dados, verificado linha a linha antes da publicação. Inclui casos como uma criança com menos de 15 anos empregada ou com meio de vida próprio, um curso superior antes dos 18 anos, uma idade negativa ou acima de 115 anos, uma pessoa sem agregado ou um agregado cujo tamanho não coincide com o número de pessoas. Esta versão não tem nenhum caso. Uma combinação plausível mas com contagem zero no INE numa freguesia não conta como violação estrutural; o modelo rejeita esses agregados, mas esta versão não os voltou a contar no fim.',
      en: 'A record forbidden by the logic of the data, checked row by row before release. Examples include a child under 15 who is employed or has a source of livelihood, a university degree before 18, an age below zero or above 115, a person without a household, or a household whose size does not match its member count. This release has none. A valid combination that INE counts as zero in a parish is not a structural violation; the model rejects households that fall into it, though this release did not recount them at the end.',
    },
  },
  {
    term: { pt: 'Ajuste de máxima entropia', en: 'Maximum-entropy fit' },
    body: {
      pt: 'Método que aproxima os agregados candidatos das tabelas do INE alterando o menos possível o peso de cada candidato.',
      en: 'Method that brings generated candidate households close to INE’s tables while changing each candidate’s weight as little as possible.',
    },
  },
  {
    term: { pt: 'AUC (inferência de pertença)', en: 'AUC (membership inference)' },
    body: {
      pt: 'Mede, entre 0,5 (acaso) e 1 (certeza), se um teste consegue distinguir quem estava na amostra original. O valor publicado é o excesso acima do acaso, pelo que números perto de zero significam que os dados não ajudam.',
      en: 'Measures, from 0.5 (chance) to 1 (certainty), whether a test can tell who was in the original sample. The published figure is the excess over chance, so values near zero mean the data do not help.',
    },
  },
  {
    term: { pt: 'Réplica SA/CO', en: 'SA/CO replay' },
    body: {
      pt: 'Método de referência que constrói a população copiando registos da amostra. Como copia quase tudo, serve de termo de comparação para as coincidências exatas. A auditoria classifica-o como não pronto para uso (not_ready).',
      en: 'A reference method that builds the population by copying sample records. Because it copies almost everything, it serves as a benchmark for exact matches. The audit flags it as not ready for use (not_ready).',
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
    pt: 'duas perguntas ajustadas a tabelas do INE por freguesia (quem já viveu no estrangeiro e quem não sabe ler nem escrever)',
    en: 'two questions adjusted to INE’s parish tables (who has lived abroad and who cannot read or write)',
  });
  if (modelled.length) parts.push({
    pt: `uma secção «Modelado» com números que nenhuma tabela de freguesia confirma por inteiro (${list('pt')})`,
    en: `a “Modelled” section with figures no parish table confirms in full (${list('en')})`,
  });
  return {
    pt: `Cada freguesia inclui ainda ${parts.map(part => part.pt).join(' e ')}.`,
    en: `Each parish adds ${parts.map(part => part.en).join(' and ')}.`,
  };
}

/** The release history (see above), with the new questions only when the release carries them. */
export function superseded(recipeOrder: readonly string[]): Text {
  const layers = newQuestions(recipeOrder) !== null;
  return {
    pt: `A versão ${POPULATION_RELEASE}, de ${formatDay(POPULATION_PUBLISHED, 'pt')}, substituiu a 1.0.3 e foi gerada de raiz, pelo que as pessoas, os agregados e as respostas das freguesias mudaram. As colunas de trabalho e de habitação passaram a ser ajustadas em cada freguesia, e quem vive em alojamentos coletivos passou a ser gerado com o resto da população.${layers ? ' Cada freguesia responde também a mais perguntas.' : ''} A 1.0.3 tinha substituído as versões 1.0.0, 1.0.1 e 1.0.2, todas de 5 de outubro de 2026 e com a mesma população. A 1.1 não chegou a ser publicada.`,
    en: `Release ${POPULATION_RELEASE}, dated ${formatDay(POPULATION_PUBLISHED, 'en')}, replaced 1.0.3 and was generated from scratch, so the people, households and parish answers all changed. The work and housing columns are now fitted to each parish, and residents of collective quarters are generated alongside the rest of the population.${layers ? ' Each parish also answers more questions.' : ''} Release 1.0.3 had replaced 1.0.0, 1.0.1 and 1.0.2, all dated 5 October 2026 with the same population. Release 1.1 was never published.`,
  };
}

/** The history in one sentence, for the pages that point to /dados#versao. */
export const REPLACED: Text = {
  pt: `Esta é a versão ${POPULATION_RELEASE}, de ${formatDay(POPULATION_PUBLISHED, 'pt')}, que substituiu a 1.0.3.`,
  en: `This is release ${POPULATION_RELEASE}, dated ${formatDay(POPULATION_PUBLISHED, 'en')}, replacing 1.0.3.`,
};

/**
 * When GitHub shows a release as published, where that differs from the
 * release's own date (release.json `published`, CITATION.cff): v1.0.3 was
 * uploaded at 00:01 UTC on 6 October 2026 (`gh api …/releases`). Add v1.2's
 * entry only if its upload date differs from POPULATION_PUBLISHED.
 */
export const GITHUB_PUBLISHED: Record<string, string> = { '1.0.3': '2026-10-06', '1.2.0': '2026-12-17' };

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
    const national = gap === 0 ? 'no país os totais coincidem' : `no país são ${fmt(Math.abs(gap))} pessoas ${gap > 0 ? 'a menos' : 'a mais'} (${fmt(persons)} geradas contra ${fmt(ineResidents)} habitantes segundo o INE)`;
    return `O total gerado difere do INE em ${fmt(parishes)} freguesias, entre ${fmt(fewest)} pessoas a menos e ${fmt(most)} a mais; ${national}. A dimensão de cada freguesia usa a contagem do INE.`;
  }
  const national = gap === 0 ? 'nationally the totals match' : `nationally there are ${fmt(Math.abs(gap))} ${gap > 0 ? 'fewer' : 'more'} people (${fmt(persons)} generated against ${fmt(ineResidents)} residents counted by INE)`;
  return `The generated total differs from INE’s in ${fmt(parishes)} parishes, from ${fmt(fewest)} fewer people to ${fmt(most)} more; ${national}. Each parish’s size band uses INE’s count.`;
}

/** Novelty, verbatim from the handoff (scorecard.novelty, rounded by the producer). */
export const NOVELTY: Text = {
  pt: '10,8% das pessoas e 0,8% dos agregados coincidem com um registo da amostra em 13 atributos',
  en: '10.8% of people and 0.8% of households match a sample record on 13 attributes',
};

export const ACCIDENTAL_MATCHES: Text = {
  pt: 'Um registo gerado pode coincidir com uma pessoa real por acaso.',
  en: 'A generated record can match a real person by chance.',
};

/** The national privacy audit's findings, as the model card states them. */
export const PRIVACY_FINDINGS: Array<{ title: Text; body: Text }> = [
  {
    title: { pt: 'Coincidências exatas', en: 'Exact matches' },
    body: {
      pt: `${NOVELTY.pt}. Um método que copia registos da amostra (SA/CO, ver glossário) chega a 99,1% das pessoas e 99,9% dos agregados.`,
      en: `${NOVELTY.en}. A method that copies sample records (SA/CO, see the glossary) reaches 99.1% of people and 99.9% of households.`,
    },
  },
  {
    title: { pt: 'Distância ao registo mais próximo', en: 'Distance to the closest record' },
    body: {
      pt: 'Numa amostra de 40 000 registos, 10,9% das pessoas sintéticas coincidem exatamente com o registo real mais próximo, face a 75,1% dentro da própria amostra. Esta medida difere da anterior, que avalia 13 atributos sobre todas as pessoas.',
      en: 'In a sample of 40,000 records, 10.9% of synthetic persons are identical to their closest real record, compared with 75.1% within the sample itself. This differs from the measure above, which checks 13 attributes across all persons.',
    },
  },
  {
    title: { pt: 'Inferência de pertença', en: 'Membership inference' },
    body: {
      pt: 'Os dados não ajudam a identificar se alguém fazia parte da amostra (−0,061 AUC para pessoas).',
      en: 'The data do not help to tell whether someone was in the sample (−0.061 AUC for persons).',
    },
  },
  {
    title: { pt: 'Inferência de atributos', en: 'Attribute inference' },
    body: {
      pt: 'Os dados não permitem adivinhar um atributo de alguém a partir dos restantes melhor do que os dados reais (−0,000).',
      en: 'The data do not help to guess someone’s attribute from the others any better than the real data do (−0.000).',
    },
  },
];

/** Intended uses, from the model card. */
export const INTENDED_USES: Text[] = [
  { pt: 'Exploração demográfica descritiva.', en: 'Descriptive demographic exploration.' },
  {
    pt: 'Análise de agregados e da população em áreas pequenas, tendo em conta o erro publicado de cada freguesia.',
    en: 'Small-area household and population analysis, taking each parish’s published error into account.',
  },
  { pt: 'Jornalismo e aplicações de dados cívicos.', en: 'Journalism and civic-data applications.' },
  { pt: 'Ensino e investigação reprodutível.', en: 'Education and reproducible research.' },
  {
    pt: 'Cenários agregados e pós-estratificação (reponderar um inquérito para corresponder à população). Os números vêm de uma única execução e não trazem margem.',
    en: 'Aggregate scenario and poststratification work (reweighting a survey to match the population). The figures come from a single run and carry no margin.',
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
    pt: 'Conclusões baseadas no que nenhuma tabela de freguesia verifica, incluindo cruzamentos das colunas de trabalho com outros atributos e as colunas que o dicionário marca como modeladas.',
    en: 'Claims based on what no parish table checks, including cross-tabulations of work columns with other attributes and columns the dictionary marks as modelled.',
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
  pt: 'O erro do ajuste (SRMSE) mede a distância às tabelas do INE em percentagem de uma célula média. Um erro de 10% significa que cada célula se afasta cerca de 10% do tamanho de uma célula média. O erro típico de cada freguesia é a mediana dos erros nas 12 tabelas de pessoas usadas no ajuste, medidos em todas as células de cada tabela sobre a população residente. O gráfico por dimensão mostra a mediana das freguesias de cada faixa. Este erro não decide a publicação e mede apenas o ajuste às tabelas que o modelo viu.',
  en: 'Fit error (SRMSE) measures the gap to INE’s tables as a share of an average cell. An error of 10% means each cell is off by roughly 10% of an average cell’s size. A parish’s typical error is the median across the 12 fitted person tables, measured over all cells of each table on the resident population. The chart by size shows the median across parishes in each band. This figure does not decide publication and only measures how closely the model matched tables it saw.',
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
