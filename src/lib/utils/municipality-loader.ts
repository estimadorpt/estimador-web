/** Server-side reads of the municipalities' files, for the hub and the shell (the pages themselves fetch in the browser). */
import fs from 'node:fs/promises';
import path from 'node:path';
import type { MunicipalitiesEstimate, MunicipalityFile, MunicipalityIndex } from '@/lib/municipalities/types';

const ROOT = path.join(process.cwd(), 'public/data/elections');
const read = async <T>(file: string) => JSON.parse(await fs.readFile(path.join(ROOT, file), 'utf8')) as T;

export const loadMunicipalityIndex = () => read<MunicipalityIndex>('municipalities/index.json');
export const loadMunicipality = (slug: string) => read<MunicipalityFile>(`municipalities/${slug}.json`);

/** Today's estimate, or null when the job has not written one (an older checkout on the Mac, a failed export). */
export async function loadMunicipalitiesEstimate(): Promise<MunicipalitiesEstimate | null> {
  try {
    const file = await read<MunicipalitiesEstimate>('legislative-nowcast/municipalities.json');
    return file.schema === 1 && Object.keys(file.places).length > 0 ? file : null;
  } catch (error) {
    console.warn('[municipalities] no estimate:', error);
    return null;
  }
}
