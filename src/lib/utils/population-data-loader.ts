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
import { readyFile, readyTables, unpack } from '@/lib/crosses/count';
import { CROSSES_DATA, indexProblem, type CrossesIndex, type QuestionId } from '@/lib/crosses/questions';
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

/** A ready table of the whole country, such as the one /populacao/cruzar opens on. A bad file stops the build. */
export async function loadCross(rows: readonly QuestionId[], columns: readonly QuestionId[]): Promise<number[]> {
  const folder = path.join(process.cwd(), 'public', CROSSES_DATA);
  const index = JSON.parse(await fs.readFile(path.join(folder, 'index.json'), 'utf8')) as CrossesIndex;
  const problem = indexProblem(index);
  if (problem) throw new Error(`${CROSSES_DATA}: ${problem}`);
  const cross = { rows, columns, only: [] }, ready = readyFile(cross, index.ready);
  if (!ready) throw new Error(`${CROSSES_DATA}: no table of ${[...rows, ...columns].join(', ')}`);
  return [...readyTables(unpack(gunzipSync(await fs.readFile(path.join(folder, ready.file)))), ready.order, cross)[0]];
}
