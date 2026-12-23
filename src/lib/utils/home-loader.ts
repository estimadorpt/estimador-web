/**
 * Build-time data only the homepage needs, beside `loadLegislativeNowcast` and the football
 * and population loaders: the hundred possible results drawn from the nowcast's seat draws,
 * and the last forecast against what happened. Server components only.
 */
import type { SeatDraw } from '@/lib/election-aggregates';
import { PARLIAMENTARY_2025_SEATS } from '@/lib/config/elections';
import { NOWCAST_DIR } from '@/lib/legislative-nowcast';
import { NOWCAST_EMIGRATION_PATTERNS } from '@/lib/nowcast-summary';
import { forecastRecord, hundredOutcomes, type HundredOutcomes, type RecordRow } from '@/lib/nowcast-outcomes';
import type { AvailableNowcast } from '@/lib/nowcast-overview';
import { loadBuildOnlyJson, NOWCAST_HOUSE_ORDER } from '@/lib/utils/data-loader';

const SEATS = 'seat_forecast_simulations.json';

/**
 * The hundred, from the same draws the page's seat estimates use (the emigration patterns of
 * `NOWCAST_EMIGRATION_PATTERNS`). Null when they cannot give one hundred results in the right
 * proportions: the homepage then keeps its standard layout.
 */
export async function loadNowcastHundred(nowcast: AvailableNowcast): Promise<HundredOutcomes | null> {
  const all = await loadBuildOnlyJson<SeatDraw[]>(SEATS, NOWCAST_DIR);
  const kept = all.filter(d => NOWCAST_EMIGRATION_PATTERNS.includes(String(d.diaspora_scenario_applied)));
  const parties = NOWCAST_HOUSE_ORDER.filter(p => nowcast.file.parties.includes(p));
  const hundred = hundredOutcomes(kept, parties, nowcast.seats.first);
  if (!hundred) console.warn(`[homepage] ${kept.length} seat draws use the ${NOWCAST_EMIGRATION_PATTERNS.join(' and ')} emigration patterns; they do not give a hundred results in the published proportions.`);
  return hundred;
}

/** The 2025 forecast's three largest parties, in seats, beside what they won. Empty when the archive's draws are missing. */
export async function loadLastForecastRecord(): Promise<RecordRow[]> {
  try {
    return forecastRecord(await loadBuildOnlyJson<SeatDraw[]>(SEATS, 'elections/parliamentary-2025'), PARLIAMENTARY_2025_SEATS);
  } catch (error) {
    console.warn('[homepage] the 2025 seat draws could not be read; the sentence on the last forecast is left out.', error);
    return [];
  }
}
