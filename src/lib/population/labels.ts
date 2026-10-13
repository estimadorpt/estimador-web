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
import type { PopulationMeta, PortraitRecipe, ReasonCode, SizeBand } from '@/types/population';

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
      pt: 'Pessoas com 65 ou mais anos em agregados privados. Quem vive num lar ou noutro alojamento coletivo não entra nesta pergunta.',
      en: 'People aged 65 or over in private households. Residents of care homes and other collective living quarters are not part of this question.',
    },
    anchor: 'vivem-sozinhas',
    headline: { living_alone: 'yes' },
  },
  who_lives_alone: {
    short: { pt: 'Quem vive sozinho e o trabalho', en: 'Living alone and work' },
    population: {
      pt: 'Pessoas que vivem sozinhas num agregado privado. Em cada faixa etária, como se dividem entre empregadas, desempregadas e inativas; cada faixa etária soma 100% por si.',
      en: 'People who live alone in a private household. Within each age band, how they split between employed, unemployed and inactive; each age band adds up to 100% on its own.',
    },
    anchor: 'quem-vive-sozinho',
  },
  multigenerational: {
    short: { pt: 'Agregados com criança e pessoa de 65+', en: 'Households with a child and someone 65+' },
    population: {
      pt: 'Agregados privados com pelo menos uma pessoa com menos de 15 anos e outra com 65 ou mais. Não são necessariamente avós e netos.',
      en: 'Private households with at least one person under 15 and another aged 65 or over. They are not necessarily grandparents and grandchildren.',
    },
    anchor: 'varias-geracoes',
    headline: { multigenerational: 'yes' },
  },
  age: {
    short: { pt: 'Idades', en: 'Ages' },
    population: { pt: 'Todas as pessoas, por grupo de cinco anos de idade.', en: 'Everyone, in five-year age groups.' },
    anchor: 'idades',
  },
  employment: {
    short: { pt: 'Condição perante o trabalho', en: 'Employment status' },
    population: {
      pt: 'Todas as pessoas. Crianças, estudantes e reformados contam como inativos.',
      en: 'Everyone. Children, students and retired people count as inactive.',
    },
    anchor: 'trabalho',
  },
  education: {
    short: { pt: 'Escolaridade', en: 'Education' },
    population: {
      pt: 'Todas as pessoas, pelo nível mais alto que completaram. As crianças contam em «Nenhum» até completarem o 1.º ciclo.',
      en: 'Everyone, by the highest level completed. Children count under "None" until they complete the first cycle of basic education.',
    },
    anchor: 'escolaridade',
  },
  household_size: {
    short: { pt: 'Pessoas por agregado', en: 'People per household' },
    population: {
      pt: 'Agregados privados por número de pessoas. Os lares e outros alojamentos coletivos não entram nesta pergunta.',
      en: 'Private households by number of people. Care homes and other collective living quarters are not part of this question.',
    },
    anchor: 'pessoas-por-casa',
  },
  household_type: {
    short: { pt: 'Núcleos familiares por agregado', en: 'Family nuclei per household' },
    population: {
      pt: 'Agregados privados pelo número de núcleos familiares: um casal, com ou sem filhos, ou um pai ou uma mãe com filhos. Os lares e outros alojamentos coletivos não entram nesta pergunta.',
      en: 'Private households by number of family nuclei: a couple, with or without children, or a parent with children. Care homes and other collective living quarters are not part of this question.',
    },
    anchor: 'familias',
  },
};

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
  lt_500: { label: { pt: 'Menos de 500 residentes', en: 'Fewer than 500 residents' }, short: { pt: `<${NB}500`, en: `<${NB}500` } },
  '500_2k': { label: { pt: `500 a 1${NB}999 residentes`, en: '500 to 1,999 residents' }, short: { pt: `500–1${NB}999`, en: '500–1,999' } },
  '2k_10k': { label: { pt: `2${NB}000 a 10${NB}000 residentes`, en: '2,000 to 10,000 residents' }, short: { pt: `2${NB}000–10${NB}000`, en: '2,000–10,000' } },
  gt_10k: { label: { pt: `Mais de 10${NB}000 residentes`, en: 'More than 10,000 residents' }, short: { pt: `>${NB}10${NB}000`, en: `>${NB}10,000` } },
};

export function isSizeBand(value: unknown): value is SizeBand {
  return typeof value === 'string' && (SIZE_BAND_ORDER as readonly string[]).includes(value);
}

/** The release's note for a band, in the reader's language (verbatim from metadata.json `quality_schema`). */
export function bandNote(bands: Pick<PopulationMeta, 'size_bands'>['size_bands'] | null | undefined, band: SizeBand, locale: Locale): string | null {
  const entry = bands?.[band];
  if (!entry) return null;
  return locale === 'pt' ? entry.note_pt : entry.note_en;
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
    pt: 'A freguesia tem menos de 500 residentes; mostramos o concelho.',
    en: 'The parish has fewer than 500 residents; the municipality is shown instead.',
  },
  eval_incomplete: {
    pt: 'A avaliação necessária para publicar este resultado ainda não está completa.',
    en: 'The evaluation required to publish this result is not yet complete.',
  },
  joint_not_publication_grade: {
    pt: 'Nesta freguesia, este resultado não atingiu a qualidade necessária para ser publicado.',
    en: 'In this parish, this result did not reach the quality required for publication.',
  },
  cell_below_minimum: {
    pt: 'Menos de 10 pessoas geradas nesta categoria: o valor não é publicado.',
    en: 'Fewer than 10 generated people in this category: the value is not published.',
  },
  field_unvalidated: {
    pt: 'Uma das variáveis pedidas ainda não foi validada para utilização pública.',
    en: 'One of the requested fields has not been validated for public use.',
  },
  use_municipio_or_wait_for_v1_1: {
    pt: 'Nesta versão, esta pergunta não é publicada para esta freguesia. Poderá chegar com uma versão futura.',
    en: 'In this release, this question is not published for this parish. It may arrive with a future release.',
  },
};

/**
 * How a card's figures were made, in the one vocabulary the methodology uses:
 * five questions group a field whose INE table is among those the population
 * was fitted to; three are derived from the generated population by a fixed
 * rule (living alone = a household of one person; a child and someone 65+ in
 * the same household; age bands), so no table in the fit checks them.
 */
export const RECIPE_PROVENANCE: Record<PortraitRecipe, 'fitted' | 'derived'> = {
  age: 'fitted',
  education: 'fitted',
  employment: 'fitted',
  household_size: 'fitted',
  household_type: 'fitted',
  elders_alone: 'derived',
  multigenerational: 'derived',
  who_lives_alone: 'derived',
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
  household_type: {
    pt: 'Estes valores podem diferir ligeiramente dos que se obtêm a partir dos microdados para download. Vamos corrigi-los na próxima versão.',
    en: 'These figures can differ slightly from what you get from the downloadable microdata. We will correct them in the next release.',
  },
};

/**
 * Person questions whose field, for residents of collective living quarters,
 * was assigned after the fit (education imputed from similar records,
 * employment status filled in): the source line says so, since "fitted" is
 * not true of those rows (POP3-ACC-V02).
 */
const INSTITUTIONAL_AFTER_FIT: readonly PortraitRecipe[] = ['education', 'employment'];

/**
 * A card's source line. It ends with the recipe's caveat, if it has one, so a
 * surface that shows only the source (the game's clue) still carries it; the
 * parish card passes `withCaveat: false` and sets the caveat apart as a note.
 */
export function sourceLine(recipe: PortraitRecipe, locale: Locale, { withCaveat = true }: { withCaveat?: boolean } = {}): string {
  const derived = RECIPE_PROVENANCE[recipe] === 'derived';
  const institutional = INSTITUTIONAL_AFTER_FIT.includes(recipe)
    ? (locale === 'pt'
      ? '; quem vive em alojamentos coletivos entra com valores atribuídos depois do ajuste'
      : '; residents of collective quarters carry values assigned after the fit')
    : '';
  const caveat = withCaveat && RECIPE_CAVEAT[recipe] ? `. ${RECIPE_CAVEAT[recipe]![locale]}` : '';
  if (locale === 'pt') {
    return derived
      ? `População sintética v${POPULATION_RELEASE} · derivada da população gerada a partir dos Censos 2021 (INE); não é uma das tabelas usadas no ajuste${caveat}`
      : `População sintética v${POPULATION_RELEASE} · grupos de um campo ajustado às tabelas dos Censos 2021 (INE)${institutional}${caveat}`;
  }
  return derived
    ? `Synthetic population v${POPULATION_RELEASE} · derived from the population generated from the 2021 Census (INE); not one of the tables it was fitted to${caveat}`
    : `Synthetic population v${POPULATION_RELEASE} · groups of a field fitted to the 2021 Census tables (INE)${institutional}${caveat}`;
}

export const SUPPRESSED: Text ={ pt: 'Suprimido', en: 'Suppressed' };
export const NOT_PUBLISHED: Text = { pt: 'Sem valor publicado', en: 'No published value' };

/** Lines that travel with every population number. */
export const HONESTY = {
  synthetic: {
    pt: 'Pessoas e agregados gerados, não pessoas, famílias ou moradas reais.',
    en: 'Generated people and households, not real people, families, or addresses.',
  },
  singleRun: {
    pt: 'Esta versão publica uma única execução do modelo: não há amplitude entre execuções e nenhuma comparação direcional entre células é permitida.',
    en: 'This version publishes a single model run: there is no across-run range, and no directional comparison between cells is permitted.',
  },
  positioning: {
    pt: 'Tanto quanto nos foi possível apurar, a primeira população sintética de acesso aberto a cobrir todas as freguesias de Portugal, gerada a partir dos Censos 2021.',
    en: 'To the best of our knowledge, the first open-access synthetic population to cover every parish in Portugal, generated from the 2021 Census.',
  },
  /** The generic source line (a chart of several kinds of field, or a national figure). */
  source: {
    pt: `População sintética v${POPULATION_RELEASE} · a partir dos Censos 2021 (INE)`,
    en: `Synthetic population v${POPULATION_RELEASE} · from the 2021 Census (INE)`,
  },
  zero: {
    pt: '«0,0%»: nenhuma pessoa ou agregado gerado nessa categoria, ou tão poucos que a percentagem arredonda para zero.',
    en: '“0.0%”: no generated person or household in that category, or so few that the share rounds to zero.',
  },
  /** The same, for a list that already prints «0,0%» as its term. */
  zeroMeaning: {
    pt: 'Nenhuma pessoa ou agregado gerado nessa categoria, ou tão poucos que a percentagem arredonda para zero.',
    en: 'No generated person or household in that category, or so few that the share rounds to zero.',
  },
} satisfies Record<string, Text>;
