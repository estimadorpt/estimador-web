/**
 * Build-time loaders for the synthetic population (server components only).
 * They read the compact files scripts/sync-population.py writes and return
 * null when a file is missing, so a page can render an honest unavailable
 * state; a fixture or unknown contract fails the production build instead.
 */
import { promises as fs } from 'fs';
import path from 'path';
import { gunzipSync } from 'zlib';
import { POPULATION_DATA_DIR } from '@/lib/config/population';
import { CROSSES_DATA, indexProblem, pairFile, pairTables, unpack, type QuestionId, type Table } from '@/lib/crosses/questions';
import { COUPLES_DATA, couplesProblem, type CouplesFile } from '@/lib/couples/couples';
import { HOMES_DATA, homesProblem, type HomesFile } from '@/lib/homes/question';
import { assertPublishable } from '@/lib/population/contract';
import type {
  NationalRecord,
  ParishRecord,
  PopulationMeta,
  PopulationPlaces,
  PopulationReleaseInfo,
  PopulationScorecard,
} from '@/types/population';

async function read<T>(file: string): Promise<T | null> {
  try {
    const text = await fs.readFile(path.join(process.cwd(), 'public', 'data', POPULATION_DATA_DIR, file), 'utf8');
    return JSON.parse(text) as T;
  } catch (error) {
    console.error(`population data unavailable: ${file}`, error);
    return null;
  }
}

export async function loadPopulationMeta(): Promise<PopulationMeta | null> {
  const meta = await read<PopulationMeta>('meta.json');
  if (meta) assertPublishable(meta);
  return meta;
}

export const loadPopulationPlaces = () => read<PopulationPlaces>('places.json');
export const loadPopulationNational = () => read<NationalRecord>('national.json');
export const loadPopulationScorecard = () => read<PopulationScorecard>('scorecard.json');
export const loadPopulationRelease = () => read<PopulationReleaseInfo>('release.json');
export const loadParishRecord = (code: string) => read<ParishRecord>(`parish/${code}.json`);

/** The counts behind /populacao/casas. The page is nothing without them, so a bad file stops the build. */
export async function loadHomes(): Promise<HomesFile> {
  const file = JSON.parse(await fs.readFile(path.join(process.cwd(), 'public', HOMES_DATA), 'utf8')) as HomesFile;
  const problem = homesProblem(file);
  if (problem) throw new Error(`${HOMES_DATA}: ${problem}`);
  return file;
}

/** A pair of questions in the whole country, which /populacao/cruzar opens on. A bad file stops the build. */
export async function loadCross(rows: QuestionId, columns: QuestionId): Promise<Table> {
  const folder = path.join(process.cwd(), 'public', CROSSES_DATA);
  const problem = indexProblem(JSON.parse(await fs.readFile(path.join(folder, 'index.json'), 'utf8')));
  if (problem) throw new Error(`${CROSSES_DATA}: ${problem}`);
  return pairTables(unpack(gunzipSync(await fs.readFile(path.join(folder, pairFile(rows, columns))))), rows, columns)[0];
}

/** The counts behind /populacao/casais, which the page carries whole. A bad file stops the build. */
export async function loadCouples(): Promise<CouplesFile> {
  const file = JSON.parse(await fs.readFile(path.join(process.cwd(), COUPLES_DATA), 'utf8')) as CouplesFile;
  const problem = couplesProblem(file);
  if (problem) throw new Error(`${COUPLES_DATA}: ${problem}`);
  return file;
}
