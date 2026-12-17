import type { ReactNode } from 'react';

/** A stable anchor from a heading's text ("Campos ajustados e campos derivados" → campos-ajustados-e-campos-derivados). */
export function headingSlug(node: ReactNode): string | undefined {
  const text = typeof node === 'string' ? node : Array.isArray(node) ? node.filter(n => typeof n === 'string').join('') : '';
  if (!text) return undefined;
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/**
 * The methodology's anchors other pages link to (MR2-10, PRO2-11): the
 * section that says which fields are fitted and which derived, per locale (the
 * headings are the slugs of the MDX's own "## " lines; a test keeps them in
 * step), and one id per field row, the same in both locales.
 */
export const METHODOLOGY_ANCHORS = {
  fitted: { pt: 'campos-ajustados-e-campos-derivados', en: 'fitted-fields-and-derived-fields' },
  sizeBands: { pt: 'todas-as-freguesias-respondem-com-a-sua-dimensao-e-o-seu-erro', en: 'every-parish-answers-with-its-size-and-its-error' },
  cite: { pt: 'como-citar', en: 'how-to-cite' },
} as const;

export function methodologyFieldAnchor(field: string): string {
  return `campo-${field.replace(/_/g, '-')}`;
}

/** The methodology row a card's "Como foi feito" should open: the field that card groups or derives. */
const RECIPE_FIELD: Record<string, string> = {
  age: 'age_5y',
  national_age: 'age_5y',
  education: 'education_level_coarse5',
  employment: 'employment_status_coarse3',
  household_size: 'hh_size_bin',
  household_type: 'hh_type_top',
  elders_alone: 'living_alone',
  who_lives_alone: 'living_alone',
  multigenerational: 'multigenerational',
  // v1.2's questions: each opens the row of the field it reads (meta.provenance.fields).
  nationality: 'nationality_group',
  marital: 'marital_status_code',
  income_source: 'income_source_code',
  sitprof: 'sitprof_code',
  occupation: 'occupation_major',
  industry: 'industry_section',
  work_place: 'work_location_type',
  transport: 'transport_mode',
  tenure: 'hh_tenure_code',
  rooms: 'hh_rooms_bin',
  building_period: 'building_period_code',
  accessibility: 'accessibility_code',
  lived_abroad: 'lived_abroad',
  literate: 'literate',
  birthplace: 'birthplace',
  residence_2019: 'residence_2019',
  school_attendance: 'school_attendance',
  income: 'income_band',
};

export function methodologyAnchorForRecipe(recipe: string, locale: 'pt' | 'en'): string {
  const field = RECIPE_FIELD[recipe];
  return field ? methodologyFieldAnchor(field) : METHODOLOGY_ANCHORS.fitted[locale];
}
