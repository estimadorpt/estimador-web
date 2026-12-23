import type { ReleaseColumn } from '@/types/population';
import { VALUES } from '@/lib/population/labels';

/**
 * Site-side wording for the columns whose release description points at the
 * producer's internal documents (doc numbers, script paths, rulings, a
 * CLAUDE.md section) or says something the model card and the data contradict
 * (industry and occupation as "per-parish INE targets"; a "6-digit" parish
 * code that has letters in Barcelos; município names from a "CAOP lookup" that
 * are INE 2021's). The meaning is kept, and so are the INE table numbers;
 * where the two differ, the site follows the model card. The metadata file in
 * the download keeps the producer's original text. Keyed by "table.column".
 */
const PARISH_CODE = '6-character DICOFRE parish code of residence (CAOP 2021). Eight Barcelos codes contain letters (0302FA to 0302FH): read the column as text.';
const MUNICIPALITY_NAME = 'Municipality name from INE’s 2021 Census geography (e.g. ‘Calheta (R.A.M.)’, ‘Lagoa (R.A.A.)’), CAOP 2024.1 where INE has none. The site shows CAOP 2021 names: join on municipio, not on the name.';

export const DESCRIPTION_OVERRIDES: Record<string, string> = {
  'households.freguesia': PARISH_CODE,
  'households.municipio_name': MUNICIPALITY_NAME,
  'persons.freguesia': PARISH_CODE,
  'persons.municipio_name': MUNICIPALITY_NAME,
  'households.accessibility_code': 'Dwelling accessible to a wheelchair user (Census PUF ACESSO): 1 yes, 2 no. Bound per parish to INE’s dwelling-accessibility table (BGRI) and scored. Null where hh_tenure_code is.',
  'households.hh_rooms_bin': 'n_divisions at the grain INE publishes per parish: 1_2, 3_4, 5+.',
  'households.hh_tenure_code': 'Tenure (regime de ocupação) in INE table 12498’s vocabulary: 1 owner or co-owner, 3 tenant or sub-tenant, 4 other (a one-to-one recode of the Census PUF’s COND_OCUP). Null outside habitual classical dwellings (a small share of private households) and for collective living quarters. Fitted per parish to INE’s tenure table (from v1.2).',
  'households.hh_type_top': 'Household type by number of family nuclei: 1 none, 2 one, 3 two, 4 three or more. Derived from n_nuclei when the release is packaged, so a household and its persons always agree. Null for collective living quarters.',
  'households.n_divisions': 'Rooms (divisões) of the dwelling, ‘1’..‘10’ where ‘10’ = 10 or more. Same universe and null set as hh_tenure_code. Fitted per parish through hh_rooms_bin, the grain INE publishes.',
  'persons.activity_sector_code': 'Activity sector in four groups (1–4); employed only. Derived from the generated activity; the activity-sector table is one of the tables the population was fitted to.',
  'persons.age': 'Age in completed years, generated as a single year for every person, residents of collective quarters included.',
  'persons.age_group': '‘0 - 14 anos’ if age < 15, else ‘15 e mais anos’, derived from age.',
  'persons.industry_section': 'CAE Rev. 3 section of the activity, A..U with S split into S_94_96 / S_95; employed only. Fitted per parish to INE’s employed × sex × industry table (12370) once the households are chosen (from v1.2; see the model card).',
  // v1.2 (DECISIONS §65; facts sheet (e), 10 Dec).
  'persons.is_institutional': '1 = resident of a collective living quarter. From v1.2 generated with the rest of the population as a one-person unit and fitted to INE table 12381 (parish × sex × age group × type of quarters); personal attributes, work included, come from the same model as everyone else’s. No family nucleus: the household’s hh_type_top and n_nuclei are null. The person tables of the fit count them; the household and home questions do not.',
  'persons.nucleus_id': 'Family-nucleus membership inside the household: ‘0’ = in no nucleus, ‘1’..‘5’ = the person’s nucleus (a label, numbered by first appearance in age-descending member order; not a rank). It does not identify couples by itself: spouse_index does.',
  'persons.occupation_code': 'CPP 2010 3-digit minor group; employed only. Derived inside the generated occupation_major from INE table 12306’s per-parish × sex shares (else the município’s, else the national ones), so it rolls up to occupation_major exactly.',
  'persons.parent_a_index': '0-based row position, within this person’s own household and in published row order, of their first parent living in the household; null when no parent lives there (and for residents of collective quarters). ‘a’ and ‘b’ are an order, not mother and father: parent_a is the parent at the earlier row (in the Census sample the first parent is a man about 95% of the time). A parent is always at an earlier row than the child. Modelled: generated jointly with the rest of the household and limited to relationships the Census sample shows; fitted to no INE table, and in a synthetic population there is no real person for it to be right or wrong about.',
  'persons.parent_b_index': '0-based row position of the person’s second parent living in the household, always at a later row than parent_a_index and an earlier row than the person; null when fewer than two parents live there. Modelled: generated jointly with the rest of the household and limited to relationships the Census sample shows; fitted to no INE table, and in a synthetic population there is no real person for it to be right or wrong about.',
  'persons.spouse_index': '0-based row position of the person’s spouse or de-facto partner living in the household; null when none does. Symmetric: if row i points at row j, row j points back at i; never the person’s own row. Both partners are 15 or over, married or in a de-facto union, and in the same nucleus_id. Modelled: generated jointly with the rest of the household and limited to relationships the Census sample shows; fitted to no INE table, and in a synthetic population there is no real person for it to be right or wrong about.',
  'households.building_period_code': 'Construction period of the building (Census PUF EPOCA_EDIF), in INE table 11541’s ten bands: 21 before 1919, 22 1919-1945, 23 1946-1960, 24 1961-1980, 25 1981-1990, 26 1991-2000, 27 2001-2005, 28 2006-2010, 29 2011-2015, 30 2016-2021 (code = 20 + INE’s band). Fitted per parish to INE table 11541 (private households in classic dwellings of usual residence, the universe of hh_tenure_code) and scored inside that universe. Never null where hh_tenure_code is set; outside it (a small share of private households) it may be null or set, as in the Census sample. Null for residents of collective quarters.',
  'households.is_institutional': '1 = one resident of a collective living quarter, as a one-person row: generated by the model as a resident of its type of quarters and fitted exactly to INE’s residents by parish × sex × age group × type (table 12381); 0 = a private household.',
  'persons.occupation_major': 'CPP 2010 major group (first digit of occupation_code); employed only. Fitted per parish to INE’s employed × sex × occupation table (12306) once the households are chosen (from v1.2; see the model card).',
};

/**
 * A note in the reader's language under a column's description, for something
 * the reader of that column must know about the site's own answers. Keyed by
 * "table.column" (the dictionary sets "Nota do site." before it). hh_type_top:
 * the site's "Núcleos familiares por agregado" answer was
 * computed before the release's final packaging and does not always reproduce
 * from this column (POP3-ACC-01); the producer will correct it.
 */
export const SITE_NOTES: Record<string, { pt: string; en: string }> = {
  // v1.0.3's hh_type_top note is gone: v1.2.0's household-type answers equal
  // this column's private-household shares in every parish.
};

/**
 * Code-to-label maps for code columns the release's `label_maps` leaves out
 * (PRO2-03), supplied by the site until the producer adds them.
 */
export const SITE_LABEL_MAPS: Record<string, Array<{ code: string; label: { pt: string; en: string } }>> = {
  // From v1.2.0 the release's label_maps carry activity_sector_code,
  // education_level_coarse5 and nuts2 (v1.0.3 left them out); occupation_code
  // has a map of 3-digit groups only, so the major group gets the site's words.
  'persons.occupation_major': VALUES.occupation_major.map(({ value, label }) => ({ code: value, label })),
};

/** A pattern for internal references a public description must not carry (tested on every column). */
export const INTERNAL_REFERENCE = /CLAUDE\.md|\bdoc \d|scripts\/|\bruling\b|\bspec \d|\.py\b|§|A′|\bR9\b|encoding\.|srmse_|\bD5\b/;

export function columnDescription(table: 'persons' | 'households', name: string, column: ReleaseColumn): { text: string; edited: boolean } {
  const override = DESCRIPTION_OVERRIDES[`${table}.${name}`];
  return override ? { text: override, edited: true } : { text: column.description, edited: false };
}


/**
 * Portuguese names for the multi-country groups of the census-facts layer's
 * 22 country groups (13 single countries named by INE's code list, these 8,
 * and OTHER), which INE's code list leaves unnamed; the producer publishes no
 * Portuguese names, so these are the site's. Members confirmed against
 * census_facts.py and the census tables doc (012d976a) on 10 Dec: EU is EU-27
 * less PT, DE, BE, NL, ES, FR, LU; AMER the rest of the Americas (Greenland and
 * South Georgia fall to OTHER); AFR the rest of Africa.
 */
export const COUNTRY_GROUP_LABELS: Record<string, { pt: string; en: string }> = {
  BENL: { pt: 'Bélgica e Países Baixos', en: 'Belgium and the Netherlands' },
  EU: { pt: 'Outros países da UE', en: 'Other EU countries' },
  EAST: { pt: 'Ucrânia, Moldávia e Rússia', en: 'Ukraine, Moldova and Russia' },
  USCA: { pt: 'Estados Unidos e Canadá', en: 'United States and Canada' },
  AMER: { pt: 'Outros países das Américas', en: 'Other countries of the Americas' },
  SASIA: { pt: 'Índia, Nepal, Bangladesh e Paquistão', en: 'India, Nepal, Bangladesh and Pakistan' },
  CHINA: { pt: 'China', en: 'China' },
  AFR: { pt: 'Outros países de África', en: 'Other African countries' },
  OTHER: { pt: 'Outros países', en: 'Other countries' },
};
