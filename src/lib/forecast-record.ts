/**
 * What each archived forecast said and what happened: the seats of 2025 and the votes of the two rounds
 * of 2026, with the forecast's own 90% margin. Pure functions; the words follow the figures.
 */
import { summariseDraws, type SeatDraw } from '@/lib/election-aggregates';
import type { NowcastLocale } from '@/lib/nowcast-copy';

export interface RecordLine {
  name: string;
  color: string;
  forecast: number;
  low: number;
  high: number;
  result: number;
}

export interface PastForecast {
  id: 'parliamentary-2025' | 'presidential-2026-first' | 'presidential-2026-second';
  /** Election day and the day the forecast closed. */
  date: string;
  cutoff: string;
  unit: 'seats' | 'votes';
  /** Largest forecast first. */
  rows: RecordLine[];
  /** Results that are free to miss: the two shares of a runoff are one. */
  independent: number;
}

/** The margins are 90% ones. */
const RECORD_MARGIN = 0.9;

export const isInside = (r: RecordLine) => r.low <= r.result && r.result <= r.high;

const largestFirst = (rows: RecordLine[]) => rows.sort((a, b) => b.forecast - a.forecast);

/** Seats from the archived draws, rounded as the archive page prints them. */
export function seatLines(draws: readonly SeatDraw[], parties: readonly string[], results: Readonly<Record<string, number>>, color: (party: string) => string): RecordLine[] {
  return largestFirst(parties.map(party => {
    const { mean, p5, p95 } = summariseDraws(draws.map(d => Number(d[party] ?? 0)));
    return { name: party, color: color(party), forecast: Math.round(mean), low: Math.round(p5), high: Math.round(p95), result: results[party] };
  }));
}

/** The first round's election-day shares, in points: the last day of the archived trends. */
export function trendLines(candidates: Readonly<Record<string, { color: string; mean: number[]; ci_05: number[]; ci_95: number[] }>>, results: Readonly<Record<string, number>>): RecordLine[] {
  const last = (values: readonly number[]) => 100 * values[values.length - 1];
  return largestFirst(Object.entries(candidates).filter(([name]) => name in results).map(([name, c]) => ({
    name, color: c.color, forecast: last(c.mean), low: last(c.ci_05), high: last(c.ci_95), result: results[name],
  })));
}

/** The runoff's shares of the valid vote, in points. */
export function runoffLines(candidates: ReadonlyArray<{ name: string; color: string; summary: { mean: number; p5: number; p95: number } }>, results: Readonly<Record<string, number>>): RecordLine[] {
  return largestFirst(candidates.map(c => ({
    name: c.name, color: c.color, forecast: 100 * c.summary.mean, low: 100 * c.summary.p5, high: 100 * c.summary.p95, result: results[c.name],
  })));
}

/** How many results fell inside their margin, how many there were and how many a right margin would hold. */
export function recordCount(forecasts: readonly PastForecast[]): { inside: number; total: number; expected: number } {
  const total = forecasts.reduce((sum, f) => sum + f.independent, 0);
  return {
    // A runoff's two shares miss together, so its first `independent` rows speak for it.
    inside: forecasts.reduce((sum, f) => sum + f.rows.slice(0, f.independent).filter(isInside).length, 0),
    total,
    expected: Math.round(RECORD_MARGIN * total),
  };
}

export function recordTitle(forecasts: readonly PastForecast[], locale: NowcastLocale): string {
  const { inside, total } = recordCount(forecasts);
  if (inside === total) return locale === 'pt' ? `Todos os ${total} resultados ficaram dentro das nossas margens` : `All ${total} results fell within our margins`;
  return locale === 'pt' ? `${inside} dos ${total} resultados ficaram dentro das nossas margens` : `${inside} of the ${total} results fell within our margins`;
}
