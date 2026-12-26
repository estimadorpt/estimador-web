/** Fetching what a table needs, in the browser: each file once a visit, and one that failed again. */
import { count, readyFile, readyTables, unpack, whereIs, type Column, type Counts } from './count';
import { CROSSES_DATA, filtersOf, indexProblem, sizeOf, usedBy, type Cross, type CrossesIndex, type QuestionId } from './questions';

const kept = new Map<string, Promise<unknown>>();
function once<T>(key: string, make: () => Promise<T>): Promise<T> {
  let pending = kept.get(key) as Promise<T> | undefined;
  if (!pending) {
    pending = make();
    pending.catch(() => kept.delete(key));
    kept.set(key, pending);
  }
  return pending;
}
const ask = async (file: string) => {
  // A question is up to 2 MB, which a slow phone line takes its time over.
  const response = await fetch(`${CROSSES_DATA}/${file}`, { signal: AbortSignal.timeout(90_000) });
  if (!response.ok) throw new Error(`${response.status} ${file}`);
  return response;
};
const bytes = async (file: string) => new Uint8Array(await new Response((await ask(file)).body!.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
const readIndex = () => once('index.json', async () => {
  const index = await (await ask('index.json')).json() as CrossesIndex;
  const problem = indexProblem(index);
  if (problem) throw new Error(problem);
  return index;
});
const pause = () => new Promise<void>(resolve => { setTimeout(resolve); });

async function answersTo(cross: Cross): Promise<Map<QuestionId, Column>> {
  const questions = [...new Set(usedBy({ ...cross, only: filtersOf(cross) }))];
  return new Map(await Promise.all(questions.map(async q => [q, await once(q, () => bytes(`${q}.bin`))] as const)));
}

/** Tells one table from another; the same whatever the place. */
export const crossKey = (cross: Cross) =>
  `${cross.rows.join('-')}.${cross.columns.join('-')}~${filtersOf(cross).map(o => `${o.question}_${o.answers.join('')}`).sort().join('-')}`;

let last: { key: string; tables: Promise<Counts[]> } | null = null;
/** The country's table and then each municipality's. The last one is kept, for the reader who goes from place to place. */
function tablesOf(cross: Cross, index: CrossesIndex): Promise<Counts[]> {
  const key = crossKey(cross);
  if (last?.key === key) return last.tables;
  const make = async () => {
    const ready = readyFile(cross, index.ready);
    if (ready) return readyTables(await once(ready.file, async () => unpack(await bytes(ready.file))), ready.order, cross);
    const towns = await count(await answersTo(cross), cross, 0, index.places.map(p => p[2]), pause);
    const country = new Uint32Array(sizeOf([...cross.rows, ...cross.columns]));
    for (const town of towns) town.forEach((n, i) => { country[i] += n; });
    return [country, ...towns];
  };
  const tables = make();
  last = { key, tables };
  tables.catch(() => { if (last?.tables === tables) last = null; });
  return tables;
}

export interface Loaded {
  index: CrossesIndex;
  /** The country, then each municipality in the index's order. */
  tables: Counts[];
  /** The place on show. */
  here: Counts;
  named: { name: string; of?: string } | null;
  /** The parish asked for is too small, and its municipality is shown instead. */
  tooSmall: boolean;
}

export async function loadTable(cross: Cross, place: string | null): Promise<Loaded> {
  const index = await readIndex();
  const at = whereIs(index, place);
  const [tables, parish] = await Promise.all([
    tablesOf(cross, index),
    at?.parish ? answersTo(cross).then(columns => count(columns, cross, at.first, [at.people])) : null,
  ]);
  return {
    index, tables, here: parish?.[0] ?? tables[at ? at.town + 1 : 0],
    named: at && (at.of ? { name: at.name, of: at.of } : { name: at.name }), tooSmall: place?.length === 6 && at !== null && !at.parish,
  };
}
