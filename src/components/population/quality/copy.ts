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
    pt: 'As 25 tabelas avaliadas em todas as 3 092 freguesias e em todos os 308 concelhos.',
    en: 'The 25 tables scored in all 3,092 parishes and all 308 municipalities.',
  },
  // What a "structural violation" is: the glossary (METH3-03).
  { pt: 'Nenhum registo impossível, como uma criança empregada (ver «Violação estrutural» no glossário).', en: 'No impossible records, such as an employed child (see “Structural violation” in the glossary).' },
  {
    // v1.2.0 scorecard headline.child_deficit = +0.00019254: the worst stratum sits above the published share.
    pt: 'A proporção de crianças não pode ficar mais de 10% abaixo da do INE em nenhuma região nem dimensão. No pior caso ficou 0,02% acima.',
    en: 'The share of children cannot be more than 10% below INE’s in any region or size band. In the worst case it was 0.02% above.',
  },
  {
    pt: 'O número de menores de 15 anos igual ao do INE em todas as 3 092 freguesias (1 331 188 crianças).',
    en: 'The number of under-15s equal to INE’s in all 3,092 parishes (1,331,188 children).',
  },
  {
    pt: 'O número de residentes em alojamentos coletivos igual ao do INE em todas as freguesias (146 008 pessoas).',
    en: 'The number of residents of collective quarters equal to INE’s in every parish (146,008 people).',
  },
  {
    pt: 'Os ficheiros de cada freguesia verificados, sem erros.',
    en: 'The files of every parish checked, with no errors.',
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
      pt: 'A profissão, o ramo de atividade, o local de trabalho ou estudo e o meio de transporte são ajustados em cada freguesia desde a versão 1.2, mas só depois de escolhidos os agregados. Para acertar estas tabelas mudam os campos de trabalho das pessoas, não os agregados. A ficha do modelo diz a que distância cada uma fica do INE.',
      en: 'Occupation, industry, place of work or study and means of transport are fitted per parish from release 1.2, but only once the households have been chosen. To match these tables, people’s work fields change and the households stay. The model card says how far each one is from INE.',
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
    title: { pt: 'Casas: só os alojamentos clássicos de residência habitual', en: 'Homes: conventional dwellings used as the usual residence only' },
    body: {
      pt: 'O regime de ocupação, as divisões, a época de construção e o acesso em cadeira de rodas seguem as tabelas do INE de cada freguesia, mas só para os agregados privados em alojamentos clássicos de residência habitual. Nos outros agregados privados e em quem vive em alojamentos coletivos, estes campos ficam vazios.',
      en: 'Tenure, rooms, when the building was built and wheelchair access follow each parish’s INE tables, but only for private households in a conventional dwelling that is their usual residence. For other private households and residents of collective quarters, these fields are empty.',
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
      pt: 'Compara, célula a célula, a contagem gerada com a do INE: é a raiz do desvio quadrático médio entre as duas, a dividir pela contagem média de uma célula da tabela. Com 0% são iguais; com 10%, cada célula falha, grosso modo, em 10% do tamanho de uma célula média. Numa tabela com uma categoria muito grande (nacionalidade, religião), o erro fica perto de zero mesmo que as categorias pequenas falhem bastante.',
      en: 'Compares the generated count with INE’s, cell by cell: it is the root-mean-square deviation between the two, divided by the average count of a cell in the table. At 0% they are equal; at 10%, each cell is off, roughly, by 10% of an average cell’s size. In a table with one very large category (nationality, religion) the error stays near zero even when the small categories are well off.',
    },
  },
  {
    term: { pt: 'Erro típico da freguesia (erro do ajuste)', en: 'A parish’s typical error (fit error)' },
    body: {
      pt: 'A mediana dos erros da freguesia nas 12 tabelas de pessoas (person_srmse_median no ficheiro de qualidade). É o número no topo da página de cada freguesia.',
      en: 'The median of the parish’s errors in the 12 person tables (person_srmse_median in the quality file). It is the number at the top of each parish page.',
    },
  },
  {
    term: { pt: 'Pior tabela', en: 'Worst table' },
    body: {
      pt: 'A tabela, das mesmas 12, em que a freguesia tem o maior erro (worst_constraint no ficheiro de qualidade). Desde a versão 1.2 não conta a idade ano a ano.',
      en: 'The table, of the same 12, where the parish has its largest error (worst_constraint in the quality file). From release 1.2 it does not count single-year age.',
    },
  },
  {
    // The producer's release gate (estimador-microsynthesis evaluation/release_gates.py, GATED_STRUCTURAL_CHECKS
    // and GATED_RELATIONAL_CHECKS), in words; the model card names the gate but does not define it (METH3-03).
    term: { pt: 'Violação estrutural', en: 'Structural violation' },
    body: {
      pt: 'Um registo que a lógica dos dados não permite, verificado registo a registo antes de publicar: por exemplo, uma criança com menos de 15 anos empregada ou com um meio de vida, um curso superior antes dos 18 anos, uma idade negativa ou acima de 115, uma pessoa sem agregado, ou um agregado cujo tamanho não é o número das suas pessoas. Esta versão não tem nenhum. Uma combinação possível que o INE conta como zero numa freguesia não é uma violação estrutural: o modelo rejeita os agregados que lá caem, mas esta versão não voltou a contá-los no fim.',
      en: 'A record the logic of the data does not allow, checked record by record before release: for example a child under 15 who is employed or has a source of livelihood, a university degree before 18, an age below zero or above 115, a person without a household, or a household whose size is not the number of its people. This release has none. A possible combination that INE counts as zero in a parish is not a structural violation: the model rejects the households that fall in one, but this release did not count them again at the end.',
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
      pt: 'Um método de referência que monta a população copiando registos da amostra. Copia quase tudo, por isso serve de comparação para as coincidências. A auditoria marca-o como não pronto para uso (not_ready).',
      en: 'A reference method that builds the population by copying sample records. It copies almost everything, so it is the comparison for matches. The audit flags it as not ready for use (not_ready).',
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
    pt: 'quem já viveu no estrangeiro e quem não sabe ler nem escrever, ajustadas a tabelas do INE por freguesia',
    en: 'who has lived abroad and who cannot read or write, adjusted to INE’s parish tables',
  });
  if (modelled.length) parts.push({
    pt: `uma secção «Modelado», com números que nenhuma tabela de freguesia confirma por inteiro (${list('pt')})`,
    en: `a “Modelled” section, with figures no parish table confirms in full (${list('en')})`,
  });
  return {
    pt: `Há mais perguntas em cada freguesia: ${parts.map(part => part.pt).join(', e ')}.`,
    en: `There are more questions in every parish: ${parts.map(part => part.en).join(', and ')}.`,
  };
}

/** The release history (see above), with the new questions only when the release carries them. */
export function superseded(recipeOrder: readonly string[]): Text {
  const layers = newQuestions(recipeOrder) !== null;
  return {
    pt: `A versão ${POPULATION_RELEASE}, de ${formatDay(POPULATION_PUBLISHED, 'pt')}, substituiu a 1.0.3 e foi gerada de raiz, por isso as pessoas, os agregados e as respostas das freguesias mudaram. Os campos de trabalho e de casa passaram a ser ajustados a cada freguesia. Quem vive em alojamentos coletivos é gerado com o resto da população.${layers ? ' Cada freguesia responde a mais perguntas.' : ''} A 1.0.3 tinha substituído as versões 1.0.0, 1.0.1 e 1.0.2, todas de 5 de outubro de 2026 e com a mesma população. A 1.1 não chegou a ser publicada.`,
    en: `Release ${POPULATION_RELEASE}, of ${formatDay(POPULATION_PUBLISHED, 'en')}, replaced 1.0.3 and was generated from scratch, so the people, the households and the parish answers changed. The work and home fields are now fitted to each parish. Residents of collective quarters are generated with the rest of the population.${layers ? ' Every parish answers more questions.' : ''} 1.0.3 had replaced releases 1.0.0, 1.0.1 and 1.0.2, all of 5 October 2026 and with the same population. 1.1 was never published.`,
  };
}

/** The history in one sentence, for the pages that point to /dados#versao. */
export const REPLACED: Text = {
  pt: `Esta é a versão ${POPULATION_RELEASE}, de ${formatDay(POPULATION_PUBLISHED, 'pt')}, que substituiu a 1.0.3.`,
  en: `This is release ${POPULATION_RELEASE}, of ${formatDay(POPULATION_PUBLISHED, 'en')}, which replaced 1.0.3.`,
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
    const national = gap === 0 ? 'no país, os totais coincidem' : `no país, são ${fmt(Math.abs(gap))} pessoas ${gap > 0 ? 'a menos' : 'a mais'} (${fmt(persons)} geradas, contra ${fmt(ineResidents)} residentes segundo o INE)`;
    return `O total gerado difere do INE em ${fmt(parishes)} freguesias, entre ${fmt(fewest)} pessoas a menos e ${fmt(most)} a mais; ${national}. A dimensão de cada freguesia usa a contagem do INE.`;
  }
  const national = gap === 0 ? 'nationally, the totals agree' : `nationally, there are ${fmt(Math.abs(gap))} people ${gap > 0 ? 'fewer' : 'more'} (${fmt(persons)} generated, against ${fmt(ineResidents)} residents according to INE)`;
  return `The generated total differs from INE’s in ${fmt(parishes)} parishes, from ${fmt(fewest)} people fewer to ${fmt(most)} more; ${national}. Each parish’s size uses INE’s count.`;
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
      pt: `${NOVELTY.pt}. Um método que copia registos da amostra (SA/CO, ver o glossário) chega a 99,1% das pessoas e 99,9% dos agregados.`,
      en: `${NOVELTY.en}. A method that copies sample records (SA/CO, see the glossary) reaches 99.1% of people and 99.9% of households.`,
    },
  },
  {
    title: { pt: 'Distância ao registo mais próximo', en: 'Distance to the closest record' },
    body: {
      pt: 'Numa amostra de 40 000 registos, 10,9% das pessoas sintéticas são iguais ao registo real mais próximo. Entre as próprias pessoas da amostra são 75,1%. É uma medida diferente da anterior, que usa 13 atributos e todas as pessoas.',
      en: 'In a sample of 40,000 records, 10.9% of synthetic persons are identical to their closest real record. Among the sample’s own persons it is 75.1%. This is a different measure from the previous one, which uses 13 attributes and every person.',
    },
  },
  {
    title: { pt: 'Inferência de pertença', en: 'Membership inference' },
    body: {
      pt: 'Os dados não ajudam a saber se alguém estava na amostra (−0,061 AUC para pessoas).',
      en: 'The data do not help to tell whether someone was in the sample (−0.061 AUC for persons).',
    },
  },
  {
    title: { pt: 'Inferência de atributos', en: 'Attribute inference' },
    body: {
      pt: 'Os dados não ajudam a adivinhar um atributo de alguém a partir dos restantes mais do que os dados reais (−0,000).',
      en: 'The data do not help to guess someone’s attribute from the others any more than the real data do (−0.000).',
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
    pt: 'Cenários agregados e pós-estratificação (reponderar um inquérito para corresponder à população). Os números vêm de uma só execução e não trazem margem.',
    en: 'Aggregate scenario and poststratification work (reweighting a survey so it matches the population). The figures come from a single run and carry no margin.',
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
  pt: 'Erro do ajuste face às tabelas do INE (SRMSE), em percentagem de uma célula média: 10% quer dizer que cada célula se afasta cerca de 10% do tamanho de uma célula média. O «erro típico» de uma freguesia é a mediana dos erros das 12 tabelas de pessoas usadas no ajuste, medidos em todas as células de cada tabela, sobre a população residente. O gráfico por tamanho mostra a mediana das freguesias de cada classe. Este erro não decide a publicação. Como estas tabelas entraram no ajuste, diz a que distância delas a população ficou.',
  en: 'Fit error against INE’s tables (SRMSE), as a share of an average cell: 10% means each cell is off by about 10% of an average cell’s size. A parish’s “typical error” is the median of the errors of the 12 person tables used in the fit, measured over all the cells of each table, on the resident population. The chart by size shows the median of the parishes in each band. This error does not decide publication. Because these tables were in the fit, it says how far from them the population ended up.',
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
