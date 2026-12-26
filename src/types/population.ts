/**
 * Synthetic population of Portugal (estimador-microsynthesis), as the website
 * receives it.
 *
 * Two layers:
 * - the producer's public contract 2.0 (`PublicResponseV1` and friends; the
 *   type names keep the producer's "V1"), which is what every public number is.
 *   Contract 2.0 (data release v1.1, doc 221 §12) has no quality grade: a
 *   parish answer carries its size band and its error instead. And
 * - the compact files `scripts/sync-population.py` writes under
 *   `public/data/population/v<release>/`, which rebuild those responses
 *   exactly (`rebuildResponse` in src/lib/population/compact.ts).
 */

// ---- contract 2.0 (producer: portugal_synthpop.public_contract) -------------

export type ContractVersion = '2.0';
export type PublicDataStatus = 'fixture' | 'draft' | 'release';
export type PublicSurface = 'story' | 'scorecard' | 'portrait' | 'game' | 'tabulator';
export type StorageBackend = 'static_json' | 'duckdb_wasm';
export type GeographyLevel = 'freguesia' | 'municipio' | 'national';
export type PublicationDecision = 'publish' | 'fallback' | 'refuse';
/**
 * The release ruler's four size bands, by INE's residents (Censos 2021): a
 * parish's band says how far its figures can be read on their own. It replaced
 * the A/B/C grade in contract 2.0.
 */
export type SizeBand = 'lt_500' | '500_2k' | '2k_10k' | 'gt_10k';
export type ReasonCode =
  | 'population_below_500'
  | 'eval_incomplete'
  | 'joint_not_publication_grade'
  | 'cell_below_minimum'
  | 'field_unvalidated'
  | 'use_municipio_or_wait_for_v1_1';

export interface GeographyRef {
  level: GeographyLevel;
  code: string;
  name?: string | null;
}

export interface QueryFilter {
  field: string;
  operator: 'eq' | 'in';
  values: string[];
}

export interface PublicQueryV1 {
  contract_version: ContractVersion;
  release_version: string;
  geography: GeographyRef;
  unit: 'person' | 'household';
  dimensions: string[];
  filters: QueryFilter[];
  measure: 'count' | 'share';
  normalization: 'none' | 'grand_total' | 'row';
}

export interface PublicVariation {
  type: 'model_run' | 'calibrated_interval';
  lower: number;
  upper: number;
  runs: number | null;
  calibrated: boolean;
  interpretation_pt: string;
}

export interface PublicCell {
  coordinates: Record<string, string>;
  count: number | null;
  share: number | null;
  display_value: string;
  suppressed: boolean;
  suppression_reason: string | null;
  variation: PublicVariation | null;
}

export interface PublicProvenance {
  data_vintage: string;
  calibration_source: string;
  record_type: 'synthetic';
  method_version: string;
  model_sha256: string | null;
  pipeline_stages: string[];
  fields: Record<string, string>;
}

export interface PublicDisplay {
  rounding: 'exact' | 'nearest_10' | 'nearest_100' | 'whole_percent' | 'one_decimal_percent';
  locale: string;
  suppressed_label: string;
}

export interface PublicResponseV1 {
  contract_version: ContractVersion;
  data_status: PublicDataStatus;
  query: PublicQueryV1;
  query_id: string;
  resolved_geography: GeographyRef;
  quality: {
    decision: PublicationDecision;
    /** The requested parish's size band; null for a município or Portugal. */
    size_band: SizeBand | null;
    /**
     * The requested parish's error: the median of the 12 fitted person tables'
     * SRMSE (0 would match INE's tables). Null when not scored, and for a
     * município or Portugal.
     */
    person_srmse_median: number | null;
    reasons: string[];
    fallback_geography: GeographyRef | null;
    /** The cell minimum the query applied; 0 = no cell suppressed. */
    minimum_cell: number;
  };
  display: PublicDisplay;
  cells: PublicCell[];
  provenance: PublicProvenance;
  links: {
    canonical_path: string;
    methodology_path: string;
    quality_path: string;
    download_path?: string | null;
  };
}

export interface PublicBundleV1 {
  contract_version: ContractVersion;
  release_version: string;
  data_vintage: string;
  data_status: PublicDataStatus;
  storage_backends: StorageBackend[];
  responses: PublicResponseV1[];
  surfaces: Array<{ surface: PublicSurface; query_ids: string[] }>;
}

// ---- compact web files (scripts/sync-population.py) --------------------------

/** One approved query template ("recipe"), keyed by name in meta.json. */
export interface PopulationRecipe {
  unit: 'person' | 'household';
  dimensions: string[];
  filters: QueryFilter[];
  measure: 'share';
  normalization: 'grand_total' | 'row';
  surfaces: PublicSurface[];
}

/** The eight portrait recipes every release since v1.0.0 answers, in the producer's manifest order. */
export type CoreRecipe =
  | 'elders_alone'
  | 'who_lives_alone'
  | 'multigenerational'
  | 'age'
  | 'employment'
  | 'education'
  | 'household_size'
  | 'household_type';

/**
 * The questions v1.2 and its census-facts layer add to the parish page
 * (contract: docs/population/v1.2-parish-questions.md §2). Most are fixed per
 * parish by an INE table the population was fitted or tilted to; the last four
 * are modelled, anchored at município level at most (§2e). A release
 * that does not carry one simply has no card for it: the page, the sync and
 * the tests read them as optional.
 */
export type LayerRecipe =
  | 'nationality'
  | 'marital'
  | 'income_source'
  | 'sitprof'
  | 'occupation'
  | 'industry'
  | 'work_place'
  | 'transport'
  | 'tenure'
  | 'rooms'
  | 'building_period'
  | 'accessibility'
  | 'lived_abroad'
  | 'literate'
  // Modelled: no parish table fixes them; their own section, labelled (Bernardo, 18 Nov 2026).
  | 'income'
  | 'birthplace'
  | 'residence_2019'
  | 'school_attendance';

export type PortraitRecipe = CoreRecipe | LayerRecipe;

/** A parish's responses: the eight core ones always, the layer ones when the release carries them. */
export type ParishResponses = Record<CoreRecipe, CompactResponse> & Partial<Record<LayerRecipe, CompactResponse>>;

export type RecipeName = PortraitRecipe | 'national_age';

/**
 * A cell as written by the sync: [coordinate values in dimension order, share,
 * display_value] and, for a suppressed cell, the suppression reason. `share` is
 * null exactly when the cell is suppressed.
 */
export type CompactCell =
  | [values: string[], share: number, display: string]
  | [values: string[], share: null, display: string, reason: string];

/**
 * A response as the sync stores it. Its size band and error are the parish's,
 * stored once in the parish file (`ParishRecord.size_band` /
 * `person_srmse_median`), not per response; the sync checks every response
 * carries exactly those.
 */
export interface CompactResponse {
  id: string;
  decision: PublicationDecision;
  reasons: ReasonCode[];
  cells: CompactCell[];
  /** The município code (DDCC00) the response resolved to, on a fallback. */
  resolved?: string;
}

export interface ParishRecord {
  code: string;
  /** Upper-case CAOP name, as in the query (it is part of the query_id hash). */
  caop_name: string;
  /** The parish's size band (quality.csv `size_band`, by INE's residents), as every one of its answers states it. */
  size_band: SizeBand;
  /**
   * The parish's error, as every one of its answers states it (quality.csv
   * `person_srmse_median`: the median SRMSE of the 12 fitted person tables;
   * null = not scored).
   */
  person_srmse_median: number | null;
  status: 'publish' | 'fallback';
  fallback: { code: string; name: string } | null;
  /**
   * The parish's place facts, so its page can draw the hero from this one
   * file before places.json arrives (written by the sync from v1.0.3 on).
   */
  place?: ParishPlace;
  responses: ParishResponses;
}

export interface ParishPlace {
  /** The CAOP 2021 display name ("Aguada de Cima"). */
  name: string;
  /** Município code (DDCC). */
  municipality: string;
  municipality_name: string;
  /** Region id ("01"…"18", "azores", "madeira"). */
  region: string;
  region_name: string;
  level: 'p' | 'f';
  /** INE, Censos 2021: residents. */
  census_population: number;
  /** The generated population's private households. Not INE's. */
  generated_households: number;
  /** Generated residents of collective quarters (from v1.2 one row each in the household file; DECISIONS §65). */
  collective_residents?: number;
  /** quality.csv: the smaller of the generated and INE counts (from v1.1 it decides nothing; the band is INE's residents). */
  publication_population: number;
  /** quality.csv's worst of the same 12 fitted person tables (code, e.g. `srmse_p_educ`) and its SRMSE, verbatim; null when not scored. */
  worst_constraint?: string | null;
  worst_constraint_srmse?: number | null;
}

export interface NationalRecord {
  code: 'PT';
  name: string;
  recipe: 'national_age';
  response: CompactResponse;
}

/**
 * One size band as the release describes it (metadata.json
 * `quality_schema.size_bands[]`, copied by the sync): its note in both
 * languages, and the numbers the note quotes, measured on this release.
 */
export interface PopulationSizeBand {
  key: SizeBand;
  /** The producer's short label ("<500"); the site prints its own words (`SIZE_BAND`). */
  label: string;
  parishes: number;
  /** The band's reliability note, verbatim from the release (identical to quality.csv `reliability_note_*`). */
  note_pt: string;
  note_en: string;
  /** Median and quartiles of the band's published parishes' `person_srmse_median`; null without an evaluation. */
  person_srmse_median: { median: number; q25: number; q75: number } | null;
  /**
   * How much a parish's error moves when the model is trained again with
   * another seed (absolute, in the error's own units), measured on a 24-parish
   * test bed: stated once per band, never per parish.
   */
  run_to_run_spread: { parishes: number; median: number; q25: number; q75: number; max: number; typical_error: number };
}

export interface PopulationMeta {
  schema: 'estimador-population-web/v2';
  release_version: string;
  contract_version: ContractVersion;
  data_status: PublicDataStatus;
  data_vintage: string;
  published: string;
  provenance: PublicProvenance;
  display: PublicDisplay;
  links: { methodology_path: string; quality_path: string; download_path?: string | null };
  minimum_cell: number;
  recipes: Record<RecipeName, PopulationRecipe>;
  recipe_order: PortraitRecipe[];
  reasons: Record<ReasonCode, { pt: string; en: string }>;
  honesty: {
    portrait: { pt: string; en: string };
    game: { message_pt: string; message_en: string; ranking_claims: boolean };
  };
  coordinates: Record<string, string[]>;
  /** The four size bands, keyed by band, with the release's notes. */
  size_bands: Record<SizeBand, PopulationSizeBand>;
  /** The release is one run: no range per parish, no ranking by error (metadata `quality_schema.one_run`). */
  one_run: { pt: string; en: string };
  counts: {
    persons: number;
    /** Private households (what the site's household questions count). */
    households: number;
    /** Generated residents of collective quarters (from v1.2). */
    collective_residents?: number;
    /** Rows of the household file: private households plus one per collective quarters resident (from v1.2). */
    household_rows?: number;
    parishes: number;
    municipalities: number;
    /** Parishes per size band (quality.csv `size_band`): a count of places, not a statistic. */
    size_bands: Record<SizeBand, number>;
    /** Only the decisions the release takes (publish only since v1.0.1). */
    decisions: Partial<Record<PublicationDecision, number>>;
    responses: number;
    suppressed_cells: number;
  };
}

/**
 * [code, name, municipality (DDCC), size band, level ("p" parish figures, "f"
 * município), INE residents, generated households, lat, lon, publication
 * population]. The household
 * count is the generated population's private households, never INE's: only the residents carry "(INE)".
 */
export type PlaceRow = [
  code: string,
  name: string,
  municipality: string,
  sizeBand: SizeBand,
  level: 'p' | 'f',
  censusPopulation: number,
  generatedHouseholds: number,
  lat: number,
  lon: number,
  /** quality.csv: the smaller of the generated and INE counts (decides nothing from v1.1). */
  publicationPopulation: number,
];

export interface PopulationPlaces {
  release_version: string;
  geography: {
    vintage: string;
    source: string;
    source_url: string;
    license: string;
    license_url: string;
    points: string;
  };
  population_source: string;
  /** Where the household column comes from (the generated population, not INE). */
  households_source?: string;
  columns: string[];
  /** [regionId ("01"…"18", "azores", "madeira"), name] */
  regions: Array<[string, string]>;
  /** [code (DDCC), name, regionId] */
  municipalities: Array<[string, string, string]>;
  parishes: PlaceRow[];
}

export interface GameIndex {
  schema: string;
  release_version: string;
  /** Day 0 (Europe/Lisbon calendar date) of Freguesia misteriosa. The site retired the game on 26 Dec 2026 and no longer reads the deck; the release still carries it. */
  epoch: string;
  candidates: number;
  chunk_size: number;
  chunks: number;
  eligible_size_bands: SizeBand[];
  curation_rule: string;
  honesty: { message_pt: string; message_en: string; ranking_claims: boolean };
  geography: Record<string, unknown>;
}

export interface GameEntry {
  order: number;
  code: string;
  size_band: SizeBand;
  /** The game deck carries the core recipes only; its calendar never changes with a release. */
  responses: Record<CoreRecipe, CompactResponse>;
}

export interface ScorecardValue {
  value: number;
  lo: number | null;
  hi: number | null;
  n_replicates: number;
  measured?: boolean;
  calibrated: boolean;
  variation_type: string;
}

export interface PopulationScorecard {
  schema: string;
  status: 'ok' | 'preliminary';
  scope: string;
  scope_en: string;
  generated_at: string;
  headline: {
    person_srmse_own: ScorecardValue;
    person_srmse_common: ScorecardValue;
    marital_srmse: ScorecardValue;
    child_deficit: ScorecardValue;
    n_failures: number;
    passes_gate: boolean;
  };
  constraints: Array<{ key: string; label: string; label_en: string; srmse_median: ScorecardValue; was_constrained: boolean }>;
  /**
   * Size-band strata. The quality page shows each band's name (the site's own
   * `SIZE_BAND` label), its parish count and its `person_srmse_median`. From
   * v1.1 the strata carry nothing else (the July ranges and their verdicts left
   * the scorecard, DECISIONS §26 D6).
   */
  strata: Array<{
    key: string;
    kind: string;
    label: string;
    label_en: string;
    n_parishes: number;
    person_srmse_median: ScorecardValue;
  }>;
  retrodiction: { status: string; reason?: string };
  external_checks: unknown[];
  novelty: { household_novel_pct: number; person_verbatim_pct: number; [extra: string]: unknown };
  privacy: {
    status: string;
    person_membership_excess_auc: number;
    attribute_inference_excess: number;
    person_dcr?: Record<string, unknown>;
  };
  honesty_notes: Array<{ pt: string; en: string }>;
  provenance: {
    n_persons: number;
    n_households: number;
    n_parishes: number;
    n_replicates: number;
    model_sha256: string;
    code_commit: string;
    model_version: string;
    census_vintage: string;
    [extra: string]: unknown;
  };
}

export interface ReleaseColumn {
  description: string;
  label_map?: string | null;
  provenance: string;
}

export interface PopulationReleaseInfo {
  name: string;
  version: string;
  published: string;
  license: string;
  census_vintage: string;
  geography_vintage: Record<string, unknown>;
  run_started: string;
  engine: string;
  model_version: string;
  model_sha256: string;
  code_commit: string;
  counts: Record<string, number>;
  /** metadata.json `quality_schema` (version 2), verbatim: what the quality file's columns mean, stated once. */
  quality_schema: PopulationQualitySchema;
  attribution: { pt: string; en: string; cite_as: string };
  column_dictionary: { households: Record<string, ReleaseColumn>; persons: Record<string, ReleaseColumn> };
  label_maps: Record<string, Record<string, string>>;
  checksums_sha256: string;
  package_bytes: number;
  files: Array<{ path: string; bytes: number; sha256: string }>;
}

/**
 * metadata.json `quality_schema` (doc 221 §3.4): version 2 replaced the A/B/C
 * grade with each parish's size band, its band's note and its error.
 */
export interface PopulationQualitySchema {
  version: 2;
  error: {
    column: 'person_srmse_median';
    statistic: string;
    columns: string[];
    metric: string;
    worst_constraint: string;
    scope: string;
    [extra: string]: unknown;
  };
  size_bands: Array<Omit<PopulationSizeBand, 'parishes'> & {
    minimum_persons: number | null;
    maximum_persons: number | null;
    parishes: number;
    parishes_published: number;
    parishes_scored: number;
  }>;
  size_band_basis: Record<string, unknown>;
  run_to_run_spread: Record<string, unknown>;
  replicates: number;
  one_run: { pt: string; en: string };
  removed: Record<string, string>;
  [extra: string]: unknown;
}
