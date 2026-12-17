import { readCells } from '@/lib/population/compact';
import { HONESTY, SIZE_BAND_COPY, type Locale } from '@/lib/population/labels';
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
  const band = SIZE_BAND_COPY[place.sizeBand].label[locale].toLowerCase();
  const items: Array<{ term: string; body: string }> = [
    {
      term: pt ? 'O erro típico' : 'The typical error',
      body: place.error == null
        ? (pt
          ? 'Esta freguesia não foi avaliada nesta versão: não tem erro publicado.'
          : 'This parish was not scored in this release: it has no published error.')
        : (pt
          ? `Mede quão perto a freguesia ficou das 12 tabelas de pessoas que o INE publicou para ela e a que o modelo foi ajustado: é a mediana dos erros nessas tabelas, em percentagem de uma célula média, por isso metade delas pode ficar mais longe. Mostra-se ao lado da mediana das freguesias com ${band}. Não mede as combinações que o INE não publica, como a maior parte das perguntas desta página, e não muda de onde vêm os números.`
          : `It measures how close the parish came to the 12 person tables INE published for it and the model was fitted to: it is the median of the errors on those tables, as a share of an average cell, so half of them can be further off. It is shown beside the median for parishes of ${band}. It does not measure combinations INE does not publish, such as most of the questions on this page, and it does not change where the numbers come from.`),
    },
  ];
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
      ? 'Os números vêm de uma única execução do modelo e não têm margem de erro calculada; por isso esta página não compara categorias nem freguesias, e o erro típico não serve para as ordenar.'
      : 'The figures come from a single run of the model and have no computed margin of error; that is why this page does not compare categories or parishes, and the typical error cannot rank them.',
  });
  return items;
}
