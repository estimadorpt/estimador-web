import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import sitemap from '@/app/sitemap';
import { NOWCAST_DIR } from '@/lib/legislative-nowcast';
import { nowcastTabs } from '@/lib/nowcast-tabs';
import * as loader from '@/lib/utils/data-loader';
import { PLACES_FILE, TRANSFERS_FILE, type Range3, type VoteTransfers } from '@/lib/vote-transfers';

/** The page exists for readers only once its file is there and whole. Every figure here is invented. */
const SCRIPT = path.resolve('scripts/validate-data.mjs');
const row = (...v: number[]) => Object.fromEntries(['AD', 'PS', 'CH', 'OBN', 'ABST'].slice(0, v.length).map((p, i) => [p, [v[i], 0, 100] as Range3]));
const good = {
  schema: 2,
  kind: 'vote-transfers',
  run: { nowcast: 'run', as_of: '2030-01-10', last_poll: '2030-01-05', previous: '2029-10-07', draws: 10, new_voters: 0.1 },
  parties: ['AD', 'PS', 'CH'],
  surveys: [{ house: 'Casa', fieldwork_start: '2029-12-28', fieldwork_end: '2030-01-01' }],
  people: { AD: 900, PS: 800, CH: 700, OBN: 120 },
  to: { AD: row(70, 15, 10, 5), PS: row(10, 80, 5, 5), CH: row(5, 5, 85, 5), OBN: row(30, 30, 30, 10) },
  from: { AD: row(70, 10, 5, 5, 10), PS: row(10, 70, 5, 5, 10), CH: row(10, 10, 60, 5, 15) },
  net: [],
  if_nobody_forgot: { AD: { AD: 70 }, PS: { PS: 85 }, CH: { CH: 92 } },
} satisfies VoteTransfers;
const places = { schema: 1, kind: 'vote-transfers-places', from: 2025, to: 2029, places: { '1106': [{ from: 'AD', to: 'PS', votes: [10, -5, 30] }] } };

let root: string;
const write = (name: string, content: unknown) => fs.writeFileSync(path.join(root, 'public/data', NOWCAST_DIR, name), typeof content === 'string' ? content : JSON.stringify(content));
/** What the release check says about these two files, run on the same folder. */
const release = () => {
  const { stdout, stderr, status } = spawnSync(process.execPath, [SCRIPT, '--warn'], { cwd: root, encoding: 'utf8' });
  expect(status, stderr).toBe(0); // --warn reports and goes on.
  return `${stdout}${stderr}`.split('\n').filter(line => line.includes('vote_transfers'));
};

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'transfers-'));
  fs.mkdirSync(path.join(root, 'public/data', NOWCAST_DIR), { recursive: true });
  fs.symlinkSync(path.resolve('public/data/population'), path.join(root, 'public/data/population')); // The release check lists it.
});
afterEach(() => {
  vi.restoreAllMocks();
  fs.rmSync(root, { recursive: true });
});

describe('the vote-transfer files', () => {
  it.each([
    ['none', undefined, undefined, 0],
    ['whole', good, places, 0],
    ['a row that does not add up', { ...good, to: { ...good.to, AD: row(20, 15, 10, 5) } }, places, 1],
    ['another schema', { ...good, schema: 1 }, places, 1],
    ['a file cut short', JSON.stringify(good).slice(0, 200), places, 1],
    ['no places', good, { ...places, places: {} }, 1],
  ])('the page and the release check agree: %s', async (_name, transfers, municipalities, problems) => {
    if (transfers) write(TRANSFERS_FILE, transfers);
    if (municipalities) write(PLACES_FILE, municipalities);
    vi.spyOn(process, 'cwd').mockReturnValue(root);
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const loaded = [await loader.loadVoteTransfers(), await loader.loadTransferPlaces()];
    expect(loaded.filter(f => f === null)).toHaveLength(transfers ? problems : 2);
    expect(log).toHaveBeenCalledTimes(problems);
    expect(release()).toHaveLength(problems);
  });

  it.each([[null, false], [good, true]] as const)('the tab and the sitemap follow the file', async (file, listed) => {
    vi.spyOn(loader, 'loadVoteTransfers').mockResolvedValue(file as VoteTransfers | null);
    expect(nowcastTabs(file !== null).some(tab => tab.key === 'quem-mudou')).toBe(listed);
    expect((await sitemap()).some(entry => entry.url.includes('/quem-mudou/'))).toBe(listed);
  });
});
