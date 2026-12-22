/**
 * The homepage's parish block: four published answers about one parish, and where the place
 * sits in the live election estimate. Values are the release's own display strings, never
 * recomputed; an answer that is not published for the parish itself is left out.
 */
import { formatElectionPercent } from '@/lib/election-display';
import { art, partyName, type NowcastLocale } from '@/lib/nowcast-copy';
import type { DistrictRow } from '@/lib/nowcast-districts';
import { formatDisplay } from '@/lib/population/compact';
import type { Locale } from '@/lib/population/labels';
import type { ParishRecord, PortraitRecipe } from '@/types/population';

/** The parish a reader chose on the homepage, kept on their device (see /privacidade). */
export const PARISH_PREFERENCE_KEY = 'estimador:freguesia:v1';

/** Shown until the reader finds their own. */
export const DEFAULT_PARISH = '110658';

interface FactSpec { recipe: PortraitRecipe; cell: string; pt: string; en: string }

/** Each states who it counts: the questions' own universes (RECIPE_COPY) in a line's worth of words. */
const FACTS: readonly FactSpec[] = [
  { recipe: 'transport', cell: '02', pt: 'de quem sai para o trabalho ou a escola vai de carro, a conduzir', en: 'of those who travel to work or school drive there' },
  { recipe: 'tenure', cell: '3', pt: 'das casas habitadas são arrendadas', en: 'of occupied homes are rented' },
  { recipe: 'household_size', cell: '1', pt: 'das casas têm um só morador', en: 'of homes have one person living in them' },
  { recipe: 'education', cell: '5', pt: 'das pessoas têm ensino superior', en: 'of people have completed higher education' },
];

export interface ParishFact { value: string; text: string }

export function parishFacts(record: Pick<ParishRecord, 'responses'>, locale: Locale): ParishFact[] {
  return FACTS.flatMap(({ recipe, cell, ...text }) => {
    const answer = record.responses[recipe];
    const found = answer?.decision === 'publish' ? answer.cells.find(c => c[0].length === 1 && c[0][0] === cell) : undefined;
    return found && found.length === 3 ? [{ value: formatDisplay(found[2], locale), text: text[locale] }] : [];
  });
}

/** "no círculo de Lisboa" and "in the Lisboa district"; the names that take an article say it. */
const CIRCLE: Record<string, [pt: string, en: string]> = {
  Porto: ['do Porto', 'the Porto district'],
  Guarda: ['da Guarda', 'the Guarda district'],
  Madeira: ['da Madeira', 'Madeira'],
  Açores: ['dos Açores', 'the Azores'],
};

/**
 * For each district or autonomous region (by the population's region name), who would come
 * first and second there in votes in the live estimate: the district's figures, not the parish's.
 */
export function districtSentences(rows: readonly DistrictRow[], locale: NowcastLocale): Record<string, string> {
  return Object.fromEntries(rows.filter(r => r.lead.length === 2).map(({ district, lead: [a, b] }) => {
    const [first, second] = [a, b].map(x => formatElectionPercent(x.share, locale, 0));
    const [of, where] = CIRCLE[district] ?? [`de ${district}`, `the ${district} district`];
    return [district, locale === 'pt'
      ? `Nas legislativas, no círculo ${of}, ${art(a.party)} teria ${first} dos votos e ${art(b.party)} ${second}.`
      : `In a parliamentary election, ${partyName(a.party)} would get ${first} of the vote in ${where} and ${partyName(b.party)} ${second}.`];
  }));
}
