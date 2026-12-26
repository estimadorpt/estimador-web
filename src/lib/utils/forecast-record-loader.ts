import { partyColors } from '@/lib/config/colors';
import { PARLIAMENTARY_2025, PARLIAMENTARY_2025_FORECAST_CUTOFF, PARLIAMENTARY_2025_SEATS, PRESIDENTIAL_2026, PRESIDENTIAL_2026_SECOND_ROUND_DATE, PRESIDENTIAL_2026_VOTES } from '@/lib/config/elections';
import { PARLIAMENTARY_PARTY_ORDER } from '@/lib/election-display';
import { runoffLines, seatLines, trendLines, type PastForecast } from '@/lib/forecast-record';
import { loadForecastData, loadPresidentialData, loadSecondRoundData } from './data-loader';

/** What each archived forecast said beside what happened: the archive page and its link preview. Empty while a file is missing. */
export async function loadForecastRecord(): Promise<PastForecast[]> {
  const [first, second, parliamentary] = await Promise.all([loadPresidentialData(), loadSecondRoundData(), loadForecastData()]);
  if (parliamentary.seatData.length === 0 || !first.available || !second.simulations) return [];
  return [
    {
      id: 'parliamentary-2025', date: PARLIAMENTARY_2025.date, cutoff: PARLIAMENTARY_2025_FORECAST_CUTOFF, unit: 'seats',
      rows: seatLines(parliamentary.seatData, PARLIAMENTARY_PARTY_ORDER, PARLIAMENTARY_2025_SEATS, party => partyColors[party as keyof typeof partyColors]),
      independent: PARLIAMENTARY_PARTY_ORDER.length,
    },
    {
      id: 'presidential-2026-first', date: PRESIDENTIAL_2026.date, cutoff: first.forecast.updated_at, unit: 'votes',
      rows: trendLines(first.trends.candidates, PRESIDENTIAL_2026_VOTES.first),
      independent: Object.keys(PRESIDENTIAL_2026_VOTES.first).length,
    },
    {
      id: 'presidential-2026-second', date: PRESIDENTIAL_2026_SECOND_ROUND_DATE, cutoff: second.forecast.updated_at, unit: 'votes',
      rows: runoffLines(second.simulations.candidates, PRESIDENTIAL_2026_VOTES.second),
      independent: 1,
    },
  ];
}
