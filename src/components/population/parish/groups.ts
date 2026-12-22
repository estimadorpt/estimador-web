import { isPortraitRecipe, type Locale } from '@/lib/population/labels';
import type { ParishRecord, PopulationMeta, PortraitRecipe } from '@/types/population';

export interface ParishGroup {
  id: string;
  title: Record<Locale, string>;
  /** A paragraph under the heading (the modelled section says what "modelled" means). */
  lede?: Record<Locale, string>;
  recipes: PortraitRecipe[];
}

/**
 * People questions first, then origin, work and homes, then the modelled
 * questions apart, under their label; each group keeps the producer's order.
 * A group shows only the questions the release answers, and a group with none
 * is not drawn (v1.0.3 has only the first and the fourth).
 */
export const GROUPS: ParishGroup[] = [
  { id: 'pessoas', title: { pt: 'Pessoas', en: 'People' }, recipes: ['elders_alone', 'who_lives_alone', 'age', 'employment', 'education', 'literate', 'marital', 'income_source'] },
  { id: 'origem', title: { pt: 'Origem', en: 'Origin' }, recipes: ['nationality', 'lived_abroad'] },
  { id: 'trabalho-e-deslocacoes', title: { pt: 'Trabalho e deslocações', en: 'Work and commuting' }, recipes: ['sitprof', 'occupation', 'industry', 'work_place', 'transport'] },
  {
    id: 'casas',
    title: { pt: 'Casas e famílias', en: 'Homes and families' },
    lede: {
      pt: 'Só agregados privados. Quem vive em lares e noutros alojamentos coletivos não entra nestas perguntas.',
      en: 'Private households only. Residents of care homes and other collective quarters are not part of these questions.',
    },
    recipes: ['multigenerational', 'household_size', 'household_type', 'tenure', 'rooms', 'building_period', 'accessibility'],
  },
  {
    id: 'modelado',
    title: { pt: 'Modelado', en: 'Modelled' },
    lede: {
      pt: 'Nenhum quadro do INE dá estes números por inteiro para cada freguesia. Um modelo atribui uma resposta a cada pessoa gerada, e a fonte de cada cartão diz que parte vem do INE. As diferenças entre freguesias do mesmo concelho vêm, em boa parte, do modelo.',
      en: 'No INE table gives these figures in full for each parish. A model gives each generated person an answer, and each card’s source says which part comes from INE. Differences between parishes in the same municipality come largely from the model.',
    },
    recipes: ['income', 'birthplace', 'residence_2019', 'school_attendance'],
  },
];

/**
 * The page's sections for one parish: each group's questions in the
 * producer's order (`recipe_order`), only those this release answers for this
 * parish and that the site has words for, and no empty group.
 */
export function parishGroups(order: readonly string[], record: Pick<ParishRecord, 'responses'>, recipes: PopulationMeta['recipes']): ParishGroup[] {
  const answers = (recipe: PortraitRecipe) => Boolean(record.responses[recipe] && recipes[recipe]);
  return GROUPS
    .map(group => ({ ...group, recipes: order.filter((name): name is PortraitRecipe => isPortraitRecipe(name) && group.recipes.includes(name) && answers(name)) }))
    .filter(group => group.recipes.length > 0);
}
