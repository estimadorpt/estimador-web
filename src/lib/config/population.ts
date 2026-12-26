/**
 * The synthetic population release the site publishes.
 *
 * Bumping the release means: run `./scripts/sync-data.sh population` against the
 * new handoff (it writes public/data/population/v<release>/), change RELEASE
 * here, and update the download links. The site serves one release (DECISIONS
 * §28): the sync drops an earlier release's data and keeps only its link lookup
 * (v<old>/q/), so an old link opens a "release replaced" page that points to
 * the same question in this release.
 */
export const POPULATION_RELEASE = '1.2.0';

/** Publication date of the release. */
export const POPULATION_PUBLISHED = '2026-12-11';

/**
 * Day 0 of Freguesia misteriosa (N.º 1, the curated parish 030857): the day the
 * site goes live, not the release date, so the public's first game is N.º 1.
 * scripts/sync-population.py reads this line and writes the same date into
 * game/index.json (a test checks they match). It must equal the first deploy
 * date: if the launch moves, change it here, re-run the sync, and only then
 * deploy. /data/population/v* is served immutable, so it cannot move after.
 *
 * The game left the site on 26 December 2026 (owner's call). The release still
 * carries its deck (game/*), which the sync writes and validates as part of the
 * bundle's contract; the site no longer reads it.
 */
export const POPULATION_GAME_EPOCH = '2026-10-06';

/** Where the compact files live, relative to the site root. */
export const POPULATION_DATA_PATH = `/data/population/v${POPULATION_RELEASE}`;

/** The same, as a directory under public/data for build-time loaders. */
export const POPULATION_DATA_DIR = `population/v${POPULATION_RELEASE}`;

const REPO = 'https://github.com/estimadorpt/pt-synthpop';
const ASSET = (name: string) => `${REPO}/releases/download/v${POPULATION_RELEASE}/${name}`;

/**
 * The microdata are too large for the website's host; they are published as a
 * GitHub release of a public data repository (Zenodo can mint a DOI from it).
 */
export const POPULATION_DOWNLOADS = {
  repository: REPO,
  release: `${REPO}/releases/tag/v${POPULATION_RELEASE}`,
  // Pinned to the release's tag, so the documents match the data the site serves.
  modelCard: `${REPO}/blob/v${POPULATION_RELEASE}/MODEL_CARD.md`,
  errata: `${REPO}/blob/v${POPULATION_RELEASE}/ERRATA.md`,
  /**
   * Every release on GitHub (v1.0.0, v1.0.1, v1.0.3 and the current one; v1.0.2
   * and v1.1 were never released there). The current one supersedes them.
   */
  releases: `${REPO}/releases`,
  issues: `${REPO}/issues`,
  files: ([
    // Sizes of the GitHub release assets; the four single files are also in
    // release.json's package list (tested), the zip only on GitHub. Each file
    // names its licence: from v1.2 the layer files beside the population carry
    // their sources' terms (EEP vote columns CC BY-NC, ESS attitude columns
    // CC BY-NC-SA), so /dados prints one licence per file. At the v1.2 bump,
    // add the layer files here (keys census_facts, income, vote, attitudes;
    // their words are in FILE_COPY on /dados) with the sizes release.json gives.
    // v1.2.0 with the census facts (final3, 15 December 2026): the two
    // census_attributes layer files; sizes from the bundle's
    // public_assets_list.txt (zip, sums) and release.json (the rest).
    { key: 'package', name: `pt-synthpop-v${POPULATION_RELEASE}.zip`, bytes: 269_773_538, licence: 'CC BY-NC 4.0' },
    { key: 'persons', name: `pt-synthpop-v${POPULATION_RELEASE}-persons.parquet`, bytes: 82_763_051, licence: 'CC BY-NC 4.0' },
    { key: 'households', name: `pt-synthpop-v${POPULATION_RELEASE}-households.parquet`, bytes: 8_230_656, licence: 'CC BY-NC 4.0' },
    { key: 'quality', name: `pt-synthpop-v${POPULATION_RELEASE}-quality.csv`, bytes: 2_806_845, licence: 'CC BY-NC 4.0' },
    { key: 'metadata', name: `pt-synthpop-v${POPULATION_RELEASE}-metadata.json`, bytes: 118_821, licence: 'CC BY-NC 4.0' },
    { key: 'census_facts', name: `pt-synthpop-v${POPULATION_RELEASE}-layer-census_attributes-census_attributes_v1.2.parquet`, bytes: 60_789_352, licence: 'CC BY-NC 4.0' },
    { key: 'census_facts_parish', name: `pt-synthpop-v${POPULATION_RELEASE}-layer-census_attributes-census_attributes_v1.2_parish.parquet`, bytes: 2_260_223, licence: 'CC BY-NC 4.0' },
    { key: 'checksums', name: 'checksums.sha256', bytes: 7_820, licence: 'CC BY-NC 4.0' },
    { key: 'sums', name: 'SHA256SUMS', bytes: 860, licence: 'CC BY-NC 4.0' },
  ] satisfies Array<{ key: string; name: string; bytes: number; licence: PopulationLicence }>).map(file => ({ ...file, url: ASSET(file.name) })),
} as const;

/** The licences a population file can carry (Creative Commons 4.0). */
export type PopulationLicence = 'CC BY-NC 4.0' | 'CC BY-NC-SA 4.0';

export const LICENCE_URL: Record<PopulationLicence, { pt: string; en: string }> = {
  'CC BY-NC 4.0': { pt: 'https://creativecommons.org/licenses/by-nc/4.0/deed.pt', en: 'https://creativecommons.org/licenses/by-nc/4.0/' },
  'CC BY-NC-SA 4.0': { pt: 'https://creativecommons.org/licenses/by-nc-sa/4.0/deed.pt', en: 'https://creativecommons.org/licenses/by-nc-sa/4.0/' },
};

/** Site routes of the population section (locale-less, trailing slash added by links). */
export const POPULATION_ROUTES = {
  hub: '/populacao',
  homes: '/populacao/casas',
  crosses: '/populacao/cruzar',
  couples: '/populacao/casais',
  parish: (code: string) => `/populacao/freguesia/${code}`,
  region: (slug: string) => `/populacao/regiao/${slug}`,
  quality: '/populacao/qualidade',
  methodology: '/populacao/metodologia',
  data: '/populacao/dados',
  explainer: '/populacao/miniatura',
} as const;
