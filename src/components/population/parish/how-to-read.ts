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
 * register already gives the size band with the release's note and the error;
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
  // The release's own words for the band (metadata quality_schema), verbatim.
  const note = bandNote(meta.size_bands, place.sizeBand, locale);
  const spread = meta.size_bands?.[place.sizeBand]?.run_to_run_spread;
  const items: Array<{ term: string; body: string }> = [];
  if (note) items.push({ term: band, body: note });
  items.push({
    term: pt ? 'O erro típico' : 'The typical error',
    body: place.error == null
      ? (pt
        ? 'Esta freguesia não foi avaliada nesta versão: não tem erro publicado.'
        : 'This parish was not scored in this release: it has no published error.')
      : (pt
        ? 'Compara a freguesia gerada com as 12 tabelas de pessoas do INE a que o modelo foi ajustado. É a mediana dos erros, por isso metade das tabelas pode ficar mais longe. A maior parte das perguntas desta página cruza dados que o INE não publica, e isso o erro não mede.'
        : 'It compares the generated parish with the 12 INE person tables the model was fitted to. It is the median of the errors, so half of the tables can be further off. Most of the questions on this page cross data INE does not publish, and the error does not measure that.'),
  });
  if (municipalityFigures) {
    items.push({
      term: pt ? 'Valores do concelho' : 'Municipality figures',
      body: pt
        ? `Aqui, os cartões mostram os valores do concelho de ${municipality}, que inclui esta freguesia. Cada cartão diz de onde vêm os seus números.`
        : `Here the cards show the figures for ${municipality} municipality, which includes this parish. Every card says where its numbers come from.`,
    });
  }
  items.push({ term: pt ? '«0,0%»' : '“0.0%”', body: HONESTY.zeroMeaning[locale] });
  // "Fewer than N" only when a minimum applies: contract 2.0 answers say 0, "no cell suppressed".
  if (suppressed && meta.minimum_cell > 0) {
    items.push({
      term: pt ? '«Suprimido»' : '“Suppressed”',
      body: pt
        ? `Menos de ${meta.minimum_cell} pessoas geradas nessa categoria, por isso o valor não é publicado. Não quer dizer zero.`
        : `Fewer than ${meta.minimum_cell} generated people in that category, so the value is not published. It does not mean zero.`,
    });
  }
  if (absent) {
    items.push({
      term: '«—»',
      body: pt ? 'A resposta não traz essa categoria. Não quer dizer zero.' : 'The answer does not carry that category. It does not mean zero.',
    });
  }
  // HONESTY.singleRun in words a first-time reader can act on.
  items.push({
    term: pt ? 'Uma só execução' : 'A single run',
    body: pt
      ? `Corremos o modelo uma vez e não calculámos margens de erro. Por isso esta página não compara categorias nem freguesias, e o erro típico não serve para as ordenar.${spread ? ` Num teste com uma versão anterior, repetir o treino mudou o erro de uma freguesia desta dimensão em cerca de ${formatErrorPoints(spread.median, locale)} (${formatCount(spread.parishes, locale)} freguesias).` : ''}`
      : `We ran the model once and did not calculate margins of error. So this page does not compare categories or parishes, and the typical error cannot rank them.${spread ? ` In a test with an earlier version, repeating the training moved the error of a parish of this size by about ${formatErrorPoints(spread.median, locale)} (${formatCount(spread.parishes, locale)} parishes).` : ''}`,
  });
  return items;
}
