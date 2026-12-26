import { readCells } from '@/lib/population/compact';
import { formatCount } from '@/lib/population/format';
import { bandNote, formatErrorPoints, HONESTY, SIZE_BAND_COPY, type Locale } from '@/lib/population/labels';
import type { ParishRecord, PopulationMeta, PortraitRecipe, SizeBand } from '@/types/population';

/** The facts about a place this list needs (from the parish file). */
export interface HowToReadPlace {
  /** The parish's size band (its file's `size_band`). */
  sizeBand: SizeBand;
  municipalityName: string;
  /** The parish's error (its file's `person_srmse_median`); null = not scored. */
  error: number | null;
}

export interface HowToReadInput {
  place: HowToReadPlace;
  record: ParishRecord;
  meta: PopulationMeta;
  locale: Locale;
  fallbackName: string | null;
  municipalityFigures: boolean;
}

/**
 * What a reader needs before the cards. It only describes what this parish's
 * record holds: município figures and «Suprimido» are explained when the
 * record has them (none do since v1.0.1), and «0,0%» always is. The hero's
 * register already gives the size band and the error;
 * this list says what the error measures and what it does not, and what one
 * run means.
 */
export function howToReadItems({ place, record, meta, locale, fallbackName, municipalityFigures }: HowToReadInput): Array<{ term: string; body: string }> {
  const pt = locale === 'pt';
  const municipality = fallbackName ?? place.municipalityName;
  const cells = Object.entries(record.responses).flatMap(([recipe, response]) =>
    response && meta.recipes[recipe as PortraitRecipe] ? readCells(response, meta.recipes[recipe as PortraitRecipe], locale) : []);
  const suppressed = cells.some(cell => cell.state === 'suppressed');
  const absent = cells.some(cell => cell.state === 'absent');
  const band = SIZE_BAND_COPY[place.sizeBand].label[locale];
  const note = bandNote(meta.size_bands, place.sizeBand, locale);
  const spread = meta.size_bands?.[place.sizeBand]?.run_to_run_spread;
  const items: Array<{ term: string; body: string }> = [];
  if (note) items.push({ term: band, body: note });
  items.push({
    term: pt ? 'Erro típico' : 'Typical error',
    body: place.error == null
      ? (pt
        ? 'Esta freguesia não tem erro medido nesta versão.'
        : 'This parish has no measured error in this release.')
      : (pt
        ? 'Mede a diferença habitual entre um número gerado pelo modelo e o mesmo número na tabela do INE, face ao tamanho médio dos números dessa tabela. Calcula-se como mediana nas 12 tabelas de pessoas a que o modelo foi ajustado. Como é uma mediana, metade das tabelas pode ficar mais longe. Não mede cruzamentos que o INE não publica nem os cartões modelados.'
        : 'Measures the typical gap between a number the model generated and the same number in INE’s table, compared with the average size of the numbers in that table. It is the median across the 12 person tables the model was fitted to. Because it is a median, half of the tables can be further off. It does not measure cross-tabulations INE does not publish or modelled cards.'),
  });
  if (municipalityFigures) {
    items.push({
      term: pt ? 'Números do concelho' : 'Municipality figures',
      body: pt
        ? `Os cartões mostram os números do concelho (${municipality}), que inclui esta freguesia.`
        : `The cards show figures for ${municipality} municipality, which includes this parish.`,
    });
  }
  items.push({ term: pt ? '«0,0%»' : '“0.0%”', body: HONESTY.zeroMeaning[locale] });
  // "Fewer than N" only when a minimum applies: contract 2.0 answers say 0, "no cell suppressed".
  if (suppressed && meta.minimum_cell > 0) {
    items.push({
      term: pt ? '«Suprimido»' : '“Suppressed”',
      body: pt
        ? `O valor foi omitido por haver menos de ${meta.minimum_cell} pessoas geradas nesta categoria. Não significa zero.`
        : `The value is withheld because there are fewer than ${meta.minimum_cell} generated people in this category. It does not mean zero.`,
    });
  }
  if (absent) {
    items.push({
      term: '«—»',
      body: pt ? 'Esta categoria não consta desta resposta. Não significa zero.' : 'This category is missing from this answer. It does not mean zero.',
    });
  }
  // One run of the model, in words a first-time reader can act on.
  items.push({
    term: pt ? 'Estimativa única, sem margem' : 'Single estimate, no margin',
    body: pt
      ? `O modelo correu uma única vez, sem margens de erro, por isso não serve para ordenar freguesias nem comparar diferenças pequenas.${spread ? ` Numa versão anterior, repetir o treino mudou o erro em cerca de ${formatErrorPoints(spread.median, locale)} (${formatCount(spread.parishes, locale)} freguesias desta dimensão).` : ''}`
      : `The model ran once with no margins of error, so you cannot rank parishes or read much into small differences.${spread ? ` On an earlier version, retraining shifted the error by about ${formatErrorPoints(spread.median, locale)} (${formatCount(spread.parishes, locale)} parishes of this size).` : ''}`,
  });
  return items;
}
