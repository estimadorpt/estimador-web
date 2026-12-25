/**
 * Reading a place's results by list: one of the eight parties, in the files' own order, or the place's
 * largest other list (JPP in Santa Cruz), whose shares the files keep apart under its name.
 */
import type { MunicipalityFile, ParishVote } from './types';

/** Who came first: one list, or each of those with the same number of votes ("AD=PS"). */
export const cameFirst = (first: string): string[] => first.split('=');

/** A list's share of a place's votes in one election, in tenths of a point; null for a list the file does not have. */
export function shareIn(file: Pick<MunicipalityFile, 'history' | 'other'>, lists: readonly string[], list: string, year: string): number | null {
  return (file.other?.name === list ? file.other.past[year] : file.history[year].share[lists.indexOf(list)]) ?? null;
}

/** The same in one of its parishes, at the last election. */
export function shareInParish(file: Pick<MunicipalityFile, 'other'>, lists: readonly string[], list: string, [code, , , share]: ParishVote): number | null {
  return (file.other?.name === list ? file.other.parishes[code] : share[lists.indexOf(list)]) ?? null;
}
