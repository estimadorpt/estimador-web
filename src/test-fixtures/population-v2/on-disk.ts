/**
 * Test support: which release `public/data` holds. This code reads contract 2.0
 * (data release v1.1). Until the v1.1 handoff is synced, the directory still
 * holds v1.0.3 (contract 1.0), which the site refuses: validate-data and the
 * build fail on it, and so does one test (population-data.test.ts, "holds the
 * release this site reads"). The tests that check the synced release file by
 * file run only once it is there (`describe.runIf(RELEASE_2_ON_DISK)`); the
 * quality wording is tested on the fixtures beside this file.
 */
import fs from 'node:fs';
import path from 'node:path';
import { POPULATION_DATA_DIR } from '@/lib/config/population';

/** The contract version of the release under public/data (its manifest), or null when there is none. */
export function onDiskContract(): string | null {
  try {
    const manifest = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'public/data', POPULATION_DATA_DIR, 'manifest.json'), 'utf8')) as { contract_version?: string };
    return manifest.contract_version ?? null;
  } catch {
    return null;
  }
}

/** True once the v1.1 release (contract 2.0) is synced under public/data. */
export const RELEASE_2_ON_DISK = onDiskContract()?.startsWith('2.') ?? false;
