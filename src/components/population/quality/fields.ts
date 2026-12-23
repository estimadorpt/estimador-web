import { DIMENSION_LABEL, MODELLED_ANCHOR, RECIPE_CAVEAT, RECIPE_PROVENANCE, RECIPE_TABLE, type Locale } from '@/lib/population/labels';
import type { PopulationMeta, PortraitRecipe } from '@/types/population';

/** The method page's field names: the cards' dimension labels and three of its own. */
export const FIELD_LABEL: Record<string, Record<Locale, string>> = {
  ...DIMENSION_LABEL,
  employment_status_code: { pt: 'Condição perante o trabalho (7 categorias)', en: 'Labour-force status (7 categories)' },
  is_institutional: { pt: 'Alojamento coletivo', en: 'Collective living quarters' },
  living_alone: { pt: 'Vive sozinho', en: 'Lives alone' },
  multigenerational: { pt: 'Criança e pessoa de 65+ no agregado', en: 'Child and someone 65+ in the household' },
};

export type Kind = 'fitted' | 'grouped' | 'derived' | 'flag' | 'tilted' | 'modelled';
export type FieldRow = { field: string; column: string | null; kind: Kind; rule: Record<Locale, string>; caveat?: Record<Locale, string> };

/** The census-facts columns, in their own file: the recipe each one answers. */
const LAYER_RECIPE: Record<string, PortraitRecipe> = {
  lived_abroad: 'lived_abroad',
  literate: 'literate',
  birthplace: 'birthplace',
  residence_2019: 'residence_2019',
  school_attendance: 'school_attendance',
};

const fitted = (pt: string, en: string, tablePt: string, tableEn: string): Record<Locale, string> => ({
  pt: `${pt} ${tablePt} entra no ajuste em cada freguesia.`,
  en: `${en} ${tableEn} is included in the parish fit.`,
});

/**
 * Every field the site's questions read (their dimensions and filters, in
 * recipe_order), in one vocabulary with the column dictionary on /dados: the
 * published column it is, with its letter (or the rule that builds it, for the
 * three that are not in the download), and whether an INE table fixes it in
 * each parish. The page shows only the rows of the questions the release
 * answers (v1.2 second pass, item 11: the producer's meta declares fields the
 * core release has no question for).
 */
const FIELDS: FieldRow[] = [
  { field: 'age_5y', column: 'age_5y (D)', kind: 'grouped', rule: { pt: 'Grupo de 5 anos da idade gerada. A tabela do INE por sexo e grupo de 5 anos entra no ajuste.', en: 'Five-year band of the generated age. INE’s sex × five-year-age table is in the fit.' } },
  { field: 'age_story_band', column: null, kind: 'grouped', rule: { pt: 'Menos de 45, 45 a 64 e 65 ou mais anos, calculado a partir de age. Cada faixa junta grupos de 5 anos inteiros, e a tabela por grupo de 5 anos entra no ajuste.', en: 'Under 45, 45 to 64 and 65 or over, computed from age. Each band joins whole five-year groups, and the five-year table is in the fit.' } },
  { field: 'education_level_coarse5', column: 'education_level_coarse5 (D)', kind: 'grouped', rule: { pt: 'Cinco níveis a partir do código de escolaridade gerado (11 níveis). A tabela de escolaridade entra no ajuste.', en: 'Five levels from the generated education code (11 levels). The education table is in the fit.' } },
  { field: 'employment_status_coarse3', column: 'employment_status_coarse3 (D)', kind: 'grouped', rule: { pt: 'Empregado, desempregado ou inativo, a partir do código gerado (7 categorias). A condição perante o trabalho entra no ajuste.', en: 'Employed, unemployed or inactive, from the generated code (7 categories). Labour-force status is in the fit.' } },
  { field: 'employment_status_code', column: 'employment_status_code (G)', kind: 'fitted', rule: { pt: 'A condição perante o trabalho gerada, em 7 categorias; as perguntas sobre o trabalho contam os empregados (código 11). A condição perante o trabalho entra no ajuste.', en: 'The generated labour-force status, in 7 categories; the questions on work count the employed (code 11). Labour-force status is in the fit.' } },
  { field: 'nationality_group', column: 'nationality_group (G)', kind: 'fitted', rule: fitted('Portuguesa ou estrangeira, gerada.', 'Portuguese or foreign, generated.', 'A tabela do INE por sexo e nacionalidade', 'INE’s sex × nationality table') },
  { field: 'marital_status_code', column: 'marital_status_code (G)', kind: 'fitted', rule: fitted('O estado civil legal, gerado a partir dos 12 anos.', 'Legal marital status, generated from age 12.', 'A tabela do INE por sexo, idade e estado civil', 'INE’s sex × age × marital status table') },
  { field: 'income_source_code', column: 'income_source_code (G)', kind: 'fitted', rule: fitted('O principal meio de vida, gerado a partir dos 15 anos.', 'Main source of livelihood, generated from age 15.', 'A tabela do INE por sexo, condição perante o trabalho e meio de vida', 'INE’s sex × labour status × source of livelihood table') },
  { field: 'sitprof_code', column: 'sitprof_code (G)', kind: 'fitted', rule: fitted('A situação na profissão dos empregados, gerada.', 'Status in employment of the employed, generated.', 'A tabela do INE por sexo, idade e situação na profissão', 'INE’s sex × age × status in employment table') },
  { field: 'occupation_major', column: 'occupation_major (G)', kind: 'fitted', rule: fitted('O grande grupo de profissões (CPP 2010) dos empregados, gerado e de novo sorteado depois da escolha dos agregados.', 'Major occupation group (CPP 2010) of the employed, generated and drawn again after the households are chosen.', 'O quadro 12306 do INE', 'INE table 12306') },
  { field: 'industry_section', column: 'industry_section (G)', kind: 'fitted', rule: fitted('A secção de atividade económica (CAE Rev. 3) dos empregados, gerada e de novo sorteada depois da escolha dos agregados.', 'Industry section (CAE Rev. 3) of the employed, generated and drawn again after the households are chosen.', 'O quadro 12370 do INE', 'INE table 12370') },
  { field: 'work_location_type', column: 'work_location_type (G)', kind: 'fitted', rule: fitted('Onde trabalham ou estudam os empregados e os estudantes, gerado e de novo sorteado depois da escolha dos agregados.', 'Where the employed and students work or study, generated and drawn again after the households are chosen.', 'O quadro 12369 do INE', 'INE table 12369') },
  { field: 'transport_mode', column: 'transport_mode (G)', kind: 'fitted', rule: fitted('O principal meio de transporte de quem sai de casa para trabalhar ou estudar, gerado e de novo sorteado depois da escolha dos agregados.', 'Main means of transport of those who leave home to work or study, generated and drawn again after the households are chosen.', 'O quadro 12371 do INE', 'INE table 12371') },
  { field: 'hh_size_bin', column: 'hh_size_bin (D)', kind: 'grouped', rule: { pt: 'O número de pessoas do agregado, com 5 ou mais juntos. A tabela de pessoas por agregado entra no ajuste.', en: 'The household’s number of people, 5 or more together. The household-size table is in the fit.' } },
  { field: 'hh_type_top', column: 'hh_type_top (D)', kind: 'grouped', rule: { pt: 'O número de núcleos familiares, contado a partir das pessoas do agregado. A tabela de núcleos por agregado entra no ajuste.', en: 'The number of family nuclei, counted from the household’s people. The nuclei-per-household table is in the fit.' }, caveat: RECIPE_CAVEAT.household_type },
  { field: 'hh_tenure_code', column: 'hh_tenure_code (G)', kind: 'fitted', rule: fitted('Casa própria, arrendada ou outra situação, gerada para os agregados privados em alojamentos clássicos de residência habitual.', 'Owned, rented or other, generated for private households in classic dwellings of usual residence.', 'O quadro 12498 do INE', 'INE table 12498') },
  { field: 'hh_rooms_bin', column: 'hh_rooms_bin (D)', kind: 'grouped', rule: { pt: 'O número de divisões gerado (n_divisions), em 1 a 2, 3 a 4 e 5 ou mais, o detalhe que a BGRI 2021 publica por freguesia. Essas contagens entram no ajuste.', en: 'The generated number of rooms (n_divisions), as 1 to 2, 3 to 4 and 5 or more, the detail BGRI 2021 publishes per parish. Those counts are in the fit.' } },
  { field: 'building_period_code', column: 'building_period_code (G)', kind: 'fitted', rule: fitted('A época de construção do edifício, em dez períodos, gerada.', 'When the building was built, in ten periods, generated.', 'O quadro 11541 do INE', 'INE table 11541') },
  { field: 'accessibility_code', column: 'accessibility_code (G)', kind: 'fitted', rule: fitted('Se a casa é acessível a quem anda em cadeira de rodas, gerado.', 'Whether a wheelchair user can reach the home, generated.', 'A contagem da BGRI 2021', 'The BGRI 2021 count') },
  { field: 'is_institutional', column: 'is_institutional (flag)', kind: 'flag', rule: { pt: '1 para quem vive num alojamento coletivo, gerado na conta que o INE publica, 0 para um agregado privado.', en: '1 for a resident of a collective living quarter, generated to INE’s published count, 0 for a private household.' } },
  { field: 'living_alone', column: null, kind: 'derived', rule: { pt: '«Sim» quando o agregado da pessoa tem uma só pessoa (hh_size = 1). Nenhuma tabela do ajuste o verifica.', en: '“Yes” when the person’s household has one person (hh_size = 1). No table in the fit checks it.' } },
  { field: 'multigenerational', column: null, kind: 'derived', rule: { pt: '«Sim» quando o agregado tem pelo menos uma pessoa com menos de 15 anos (age < 15) e outra com 65 ou mais (age ≥ 65). Nenhuma tabela do ajuste o verifica.', en: '“Yes” when the household has at least one person under 15 (age < 15) and another aged 65 or over (age ≥ 65). No table in the fit checks it.' } },
  // Line B's income layer: its own file, its own filter (adults only).
  { field: 'adult_18_plus', column: null, kind: 'derived', rule: { pt: '«Sim» para quem tem 18 ou mais anos (age ≥ 18). A pergunta sobre o rendimento conta apenas adultos.', en: '“Yes” for people aged 18 or over (age ≥ 18). The income question counts adults only.' } },
  { field: 'income_band', column: 'income_band', kind: 'modelled', rule: { pt: `Coluna do ficheiro do rendimento. Atribuído a cada pessoa por um modelo; ${MODELLED_ANCHOR.income?.pt}. A página mostra a média de cinco sorteios.`, en: `A column of the income file. Assigned to each person by a model; ${MODELLED_ANCHOR.income?.en}. The page shows the mean of five draws.` } },
  ...Object.entries(LAYER_RECIPE).map(([field, recipe]): FieldRow => {
    const tilted = RECIPE_PROVENANCE[recipe] === 'tilted';
    const file = { pt: 'Coluna do ficheiro dos factos dos Censos.', en: 'A column of the census facts file.' };
    const draws = { pt: 'O ficheiro traz um sorteio por pessoa e a página mostra a média de cinco.', en: 'The file holds one draw per person and the page shows the mean of five.' };
    const how = tilted
      ? { pt: `Atribuído a cada pessoa por um modelo da amostra pública dos Censos 2021 e ajustado em cada freguesia ${RECIPE_TABLE[recipe]?.pt ?? 'ao quadro do INE'}.`, en: `Drawn for each person by a model of the 2021 Census public-use sample and tilted per parish to ${RECIPE_TABLE[recipe]?.en ?? 'INE’s table'}.` }
      : { pt: `Atribuído a cada pessoa por um modelo; ${MODELLED_ANCHOR[recipe]?.pt ?? 'nenhum quadro de freguesia o fixa'}.`, en: `Assigned to each person by a model; ${MODELLED_ANCHOR[recipe]?.en ?? 'no parish table fixes it'}.` };
    return { field, column: field, kind: tilted ? 'tilted' : 'modelled', rule: { pt: `${file.pt} ${how.pt} ${draws.pt}`, en: `${file.en} ${how.en} ${draws.en}` } };
  }),
];

/** The fields the release's questions read: each recipe's dimensions and filters, in recipe_order. */
export function questionFields(meta: Pick<PopulationMeta, 'recipes' | 'recipe_order'>): string[] {
  const fields: string[] = [];
  for (const name of meta.recipe_order) {
    const recipe = meta.recipes[name];
    for (const field of [...(recipe?.dimensions ?? []), ...(recipe?.filters ?? []).map(filter => filter.field)]) {
      if (!fields.includes(field)) fields.push(field);
    }
  }
  return fields;
}

/** The rows the method page shows, in this table's order: a field no row describes is left out, and a test fails on it. */
export function fieldRows(meta: Pick<PopulationMeta, 'recipes' | 'recipe_order'>): FieldRow[] {
  const used = questionFields(meta);
  return FIELDS.filter(row => used.includes(row.field));
}

export const FIELD_ROWS_KNOWN = FIELDS.map(row => row.field);

export const KIND_LABEL: Record<Kind, Record<Locale, string>> = {
  fitted: { pt: 'Gerado e ajustado a uma tabela do INE', en: 'Generated and fitted to an INE table' },
  grouped: { pt: 'Agrupamento de coluna ajustada', en: 'Grouping of a fitted column' },
  derived: { pt: 'Derivado fora do ajuste', en: 'Derived outside the fit' },
  flag: { pt: 'Indicador', en: 'Flag' },
  tilted: { pt: 'Facto dos Censos ajustado à freguesia', en: 'Census fact adjusted to the parish' },
  modelled: { pt: 'Modelado', en: 'Modelled' },
};

