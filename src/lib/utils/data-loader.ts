import { promises as fs } from 'fs';
import path from 'path';
import {
  SeatData,
  TrendData,
  DistrictForecast,
  ContestedSummary,
  HouseEffect,
  PresidentialForecastData,
  PresidentialWinProbabilitiesData,
  PresidentialTrendsData,
  PresidentialSnapshotProbabilitiesData,
  PresidentialPollsData,
  PresidentialHouseEffectsData,
  PresidentialHeadToHeadData,
  PresidentialRunoffPairsData,
  SecondRoundForecastData,
  SecondRoundTrendsData,
  SecondRoundTrajectoriesData,
  SecondRoundValidVotesData,
  SecondRoundWinProbabilityData,
  SecondRoundBlankNullData
} from '@/types';

import { PRESIDENTIAL_2026, PRESIDENTIAL_2026_SECOND_ROUND_DATE } from '@/lib/config/elections';
import { leftBlocParties, rightBlocParties, majorityThreshold } from '@/lib/config/blocs';
import { calculateBlocMajorityProbability, calculatePartyMostSeatsProbability } from '@/lib/utils/probability-calculator';
import { compactTrendSeries, noBlocMajorityShare, recentTrendRows, seatSumArithmetic, summariseBlocs, summariseRunoff, summariseSeats, type RunoffSimulations } from '@/lib/election-aggregates';
import { PARLIAMENTARY_PARTY_ORDER } from '@/lib/election-display';
import { NOWCAST_DIR, nowcastProblems, seatSum, type NowcastFile } from '@/lib/legislative-nowcast';
import { parliamentsOf, sampleDraws } from '@/lib/method-nowcast';
import { contextProblems, type NowcastContext } from '@/lib/nowcast-context';
import { historyProblems, newestFirst, type NowcastHistory, type PastEstimate } from '@/lib/nowcast-history';
import { anyTwoReach, firstByPattern, leadHistogram, leaderChangeShare, NOWCAST_EMIGRATION_PATTERNS, pollsterGaps, summariseNowcastSeats, voteShares } from '@/lib/nowcast-summary';
import { circleDetails, placedCircles } from '@/lib/nowcast-seats';
import { placeProblems, PLACES_FILE, TRANSFERS_FILE, transferProblems, type PlaceTransfers, type VoteTransfers } from '@/lib/vote-transfers';
import type { EconomyDashboard } from '@/types/economy-dashboard';
import type { EconomyStories } from '@/types/economy-stories';
import type { SimulatorData } from '@/lib/simulator/engine';
import type { GroupData } from '@/lib/simulator/groups';
import { popularityProblems, type Popularity } from '@/lib/popularity';
import { voterGroups, type VoterGroups } from '@/lib/voter-groups';
import { NIGHT_DIR, type NightRecord, type NightReplay } from '@/lib/election-night';

// Load data from the public directory
export async function loadJsonData<T>(filename: string, subdirectory?: string): Promise<T> {
  const filePath = subdirectory
    ? path.join(process.cwd(), 'public', 'data', subdirectory, filename)
    : path.join(process.cwd(), 'public', 'data', filename);
  const fileContents = await fs.readFile(filePath, 'utf8');
  return JSON.parse(fileContents);
}

/**
 * Build-only inputs: raw simulation draws and long trend rows the pages reduce
 * on the server (summariseRunoff, summariseSeats, compactTrendSeries). They
 * live outside public/ so the static export never ships them; no page fetches
 * them at runtime.
 */
export async function loadBuildOnlyJson<T>(filename: string, subdirectory: string): Promise<T> {
  const filePath = path.join(process.cwd(), 'data', 'build-only', subdirectory, filename);
  return JSON.parse(await fs.readFile(filePath, 'utf8'));
}

const PRESIDENTIAL_DIR = 'elections/presidential-2026';
const PARLIAMENTARY_DIR = 'elections/parliamentary-2025';
const ECONOMICS_DIR = 'economics';

export async function loadEconomyStories(): Promise<EconomyStories | null> {
  try {
    return await loadJsonData<EconomyStories>('stories.json', ECONOMICS_DIR);
  } catch (error) {
    console.error('Error loading economy stories data:', error);
    return null;
  }
}

// "State of the economy" dashboard loader (schema estimador-economy-dashboard/v1).
// Returns null on any failure so the page renders an honest "unavailable" state
// rather than crash. Individual tiles are guarded separately at render time.
export async function loadEconomyDashboard(): Promise<EconomyDashboard | null> {
  try {
    return await loadJsonData<EconomyDashboard>('dashboard.json', ECONOMICS_DIR);
  } catch (error) {
    console.error('Error loading economy dashboard data:', error);
    return null;
  }
}

// Parliamentary forecast data loader. Returns the raw draws: the homepage only
// asks whether the archive has data. The archive page reads the aggregated
// loadParliamentaryArchive below instead, so no draw reaches a browser.
export async function loadForecastData() {
  try {
    const [seatData, nationalTrends, districtForecast, contestedSeats, houseEffects] = await Promise.all([
      loadBuildOnlyJson<SeatData[]>('seat_forecast_simulations.json', PARLIAMENTARY_DIR),
      // 1.4 MB of long rows back to 2009; the page receives the two-year
      // window in columns (compactTrendSeries), so the file is build-only (SEO3-10).
      loadBuildOnlyJson<TrendData[]>('national_trends.json', PARLIAMENTARY_DIR),
      loadJsonData<DistrictForecast[]>('district_forecast.json', PARLIAMENTARY_DIR),
      loadJsonData<ContestedSummary>('contested_summary.json', PARLIAMENTARY_DIR),
      loadJsonData<HouseEffect[]>('house_effects.json', PARLIAMENTARY_DIR).catch(() => [])
    ]);

    return {
      seatData,
      nationalTrends,
      districtForecast,
      contestedSeats,
      houseEffects
    };
  } catch (error) {
    console.error('Error loading forecast data:', error);
    return {
      seatData: [] as SeatData[],
      nationalTrends: [] as TrendData[],
      districtForecast: [] as DistrictForecast[],
      contestedSeats: { districts: {} } as ContestedSummary,
      houseEffects: [] as HouseEffect[]
    };
  }
}

/** Parties drawn by the archive's seat chart, in the archive's one order (AEE3-06). */
const PARLIAMENTARY_PARTIES = [...PARLIAMENTARY_PARTY_ORDER];

/**
 * The parliamentary 2025 archive, summarised on the server: probabilities,
 * bloc and party seat distributions from all 9000 draws, a fixed 800-draw
 * subsample for the dot plot, and the two-year trend window the chart shows,
 * in columns (compactTrendSeries) rather than the file's long rows.
 * `available` is false when a required file is missing, and the page then
 * says so instead of drawing zeros.
 */
export async function loadParliamentaryArchive() {
  const { seatData, nationalTrends, districtForecast, contestedSeats, houseEffects } = await loadForecastData();
  const trends = compactTrendSeries(recentTrendRows(nationalTrends));
  return {
    available: seatData.length > 0 && nationalTrends.length > 0,
    simulations: seatData.length,
    probabilities: {
      adMostSeats: calculatePartyMostSeatsProbability(seatData, 'AD', ['PS', 'CH']),
      psMostSeats: calculatePartyMostSeatsProbability(seatData, 'PS', ['AD', 'CH']),
      rightMajority: calculateBlocMajorityProbability(seatData, rightBlocParties, majorityThreshold),
      leftMajority: calculateBlocMajorityProbability(seatData, leftBlocParties, majorityThreshold),
      /** Neither bloc the page shows reaches 116: the methodology's "parlamento sem maioria". */
      noBlocMajority: noBlocMajorityShare(seatData, [rightBlocParties, leftBlocParties], majorityThreshold),
    },
    /** AD + CH, stated as seat arithmetic beside the blocs (not a government forecast). */
    adChArithmetic: seatSumArithmetic(seatData, ['AD', 'CH'], majorityThreshold),
    blocs: summariseBlocs(seatData, [
      { key: 'left', parties: leftBlocParties },
      { key: 'right', parties: rightBlocParties },
    ], majorityThreshold),
    seats: summariseSeats(seatData, PARLIAMENTARY_PARTIES),
    trends,
    /** Estimate dates inside the trend window (what the chart's caption counts). */
    trendDates: trends.dates.length,
    districtForecast,
    contestedSeats,
    houseEffects,
  };
}

export type ParliamentaryArchive = Awaited<ReturnType<typeof loadParliamentaryArchive>>;

/**
 * The 2025 result by circle for the seat simulator and the last-seat table
 * (written by estimador-elections `src/simulator_export.py`). Small (about 7 KB),
 * so the page passes it whole to the client component. Null when missing: the
 * page then leaves both sections out.
 */
export async function loadSimulatorData(): Promise<SimulatorData | null> {
  try {
    return await loadJsonData<SimulatorData>('simulator.json', PARLIAMENTARY_DIR);
  } catch (error) {
    // validate-data requires the file, so this is a malformed or unreadable one: say so in the
    // build log rather than drop both sections without a trace.
    console.warn('[elections] simulator.json could not be read; the last-seat and simulator sections are left out.', error);
    return null;
  }
}

/** The simulator's group table with its margins, for "Quem votou em quem"; null while the published file has none (voter-groups.ts). */
export async function loadVoterGroups(): Promise<VoterGroups | null> {
  return voterGroups(await loadJsonData<GroupData>('simulator-groups.json', PARLIAMENTARY_DIR));
}

/** The replayed election night and the errors of five replayed nights; validate-data requires both files. */
export async function loadElectionNight(): Promise<{ replay: NightReplay; record: NightRecord }> {
  const [replay, record] = await Promise.all([loadJsonData<NightReplay>('replay-2025.json', NIGHT_DIR), loadJsonData<NightRecord>('record.json', NIGHT_DIR)]);
  return { replay, record };
}

/**
 * Who could reach a majority without Chega, the question the page answers
 * (a government with Chega is not on the table, so its sums are folded and
 * never lead): the right without Chega, the left, and PS with AD.
 */
export const NOWCAST_MAJORITIES: ReadonlyArray<readonly string[]> = [
  ['AD', 'IL'],
  ['PS', 'L', 'CDU', 'BE', 'PAN'],
  ['PS', 'AD'],
];
/** The sums with Chega, stated as arithmetic in a fold. */
export const NOWCAST_OTHER_SUMS: ReadonlyArray<readonly string[]> = [
  ['AD', 'CH'],
  ['AD', 'IL', 'CH'],
];
/** The parliament bar's order, left to right. */
export const NOWCAST_HOUSE_ORDER = ['BE', 'CDU', 'L', 'PAN', 'PS', 'AD', 'IL', 'CH'] as const;
/** Two-thirds of the house: what a constitutional revision needs. */
export const TWO_THIRDS = 154;
/** The parties whose pollster gaps the Sondagens page shows. */
export const NOWCAST_GAP_PARTIES = ['PS', 'CH', 'AD', 'IL'] as const;

/**
 * What the export writes beside the estimate (`src/lib/nowcast-context.ts`). Optional: null when the
 * file is missing, broken or of another run, and the pages then leave its blocks out.
 */
async function loadNowcastContext(runId: string): Promise<NowcastContext | null> {
  let context: unknown;
  try {
    context = await loadJsonData<unknown>('context.json', NOWCAST_DIR);
  } catch {
    return null;
  }
  const problems = contextProblems(context, runId);
  if (problems.length > 0) {
    console.warn(`[nowcast] context.json left out: ${problems.join('; ')}`);
    return null;
  }
  return context as NowcastContext;
}

/**
 * The live legislative nowcast, summarised on the server like the archive:
 * the page gets the file's shares, trend and polls, and from the seat draws
 * (build-only) the most-seats shares, the party seat ranges, one parliament
 * to draw and the seat sums. `available` is false when a file is missing or
 * fails `nowcastProblems`, and the page then says so instead of drawing zeros.
 */
export async function loadLegislativeNowcast() {
  try {
    const [file, seatData, districtForecast, contestedSeats] = await Promise.all([
      loadJsonData<NowcastFile>('nowcast.json', NOWCAST_DIR),
      loadBuildOnlyJson<SeatData[]>('seat_forecast_simulations.json', NOWCAST_DIR),
      loadJsonData<DistrictForecast[]>('district_forecast.json', NOWCAST_DIR),
      loadJsonData<ContestedSummary>('contested_summary.json', NOWCAST_DIR),
    ]);
    const problems = nowcastProblems(file);
    if (problems.length > 0 || seatData.length === 0) {
      console.error(`[nowcast] not drawn: ${problems.join('; ') || 'no seat draws'}`);
      return { available: false as const };
    }
    // The headline seats use the emigration patterns the page names (NOWCAST_EMIGRATION_PATTERNS);
    // the table of patterns and the leader-change share read all of them.
    const kept = seatData.filter(d => NOWCAST_EMIGRATION_PATTERNS.includes(String(d.diaspora_scenario_applied)));
    const draws = kept.length > 0 ? kept : seatData;
    const order = NOWCAST_HOUSE_ORDER.filter(p => file.parties.includes(p));
    const summary = summariseNowcastSeats(draws, order, 230);
    const largest = [...summary.seats].sort((a, b) => b.seats - a.seats).slice(0, 3).map(r => r.party);
    const [recentA, recentB] = NOWCAST_EMIGRATION_PATTERNS;
    return {
      available: true as const,
      file,
      simulations: seatData.length,
      draws: draws.length,
      seats: summary,
      parliament: summary.seats,
      majorities: NOWCAST_MAJORITIES.map(parties => seatSum(draws, parties, majorityThreshold)),
      otherSums: NOWCAST_OTHER_SUMS.map(parties => seatSum(draws, parties, majorityThreshold)),
      twoThirds: {
        centre: seatSum(draws, ['PS', 'AD'], TWO_THIRDS),
        right: seatSum(draws, ['AD', 'CH', 'IL'], TWO_THIRDS),
        // A third plus one is enough to block a constitutional revision on its own.
        blocking: seatSum(draws, ['CH'], 230 - TWO_THIRDS + 1),
      },
      votes: voteShares(file.national),
      // The party most likely to reach 116 seats on its own, and how often it does.
      singleMajority: order.map(p => ({ party: p, reach: seatSum(draws, [p], majorityThreshold).reach })).sort((a, b) => b.reach - a.reach)[0] ?? { party: '', reach: 0 },
      patternYears: NOWCAST_EMIGRATION_PATTERNS.map(p => p.replace(/^S_/, '')),
      patterns: firstByPattern(seatData, order),
      leaderChange: recentA && recentB ? leaderChangeShare(seatData, recentA, recentB, order) : NaN,
      gaps: pollsterGaps(file.polls, file.trend, file.parties, NOWCAST_GAP_PARTIES),
      // The two parties most often first, and the simulations by the first's lead over the second.
      leadHistogram: (() => {
        const [a, b] = Object.entries(summary.first).sort((x, y) => y[1] - x[1]).map(([p]) => p);
        return a && b ? leadHistogram(draws, a, b, order) : null;
      })(),
      districtForecast,
      contestedSeats,
      // Every circle's seats, adding up to the ones above; null for a file without each seat's chance.
      circles: await (async () => {
        const totals = Object.fromEntries(summary.seats.map(s => [s.party, s.seats]));
        const placed = placedCircles(districtForecast, totals, NOWCAST_EMIGRATION_PATTERNS);
        if (!placed) console.warn('[nowcast] Círculos keeps its table: district_forecast.json has no chance for each seat, or the chances do not fill a district.');
        const simulator = placed && await loadSimulatorData();
        if (!placed || !simulator) return null;
        return circleDetails(placed, districtForecast, Object.fromEntries(simulator.circles.map(c => [c.name, c.seats2025])), NOWCAST_EMIGRATION_PATTERNS);
      })(),
      // How often any two of the three largest reach 116, enough to bring a government down.
      anyTwo: anyTwoReach(draws, largest, majorityThreshold),
      context: await loadNowcastContext(file.run.id),
    };
  } catch (error) {
    console.error('[nowcast] files missing or unreadable:', error);
    return { available: false as const };
  }
}

/**
 * Every estimate published so far, newest first, for the page that cites them. Today's comes from the
 * figures the other pages print, so this one never lags or contradicts them; the past ones from
 * `history.json`, left out when it is missing or fails its checks. Null when there is no estimate.
 */
export async function loadNowcastHistory(): Promise<PastEstimate[] | null> {
  const nowcast = await loadLegislativeNowcast();
  if (!nowcast.available) return null;
  const { file: { run, national }, seats, votes } = nowcast;
  const points = (share: number) => Math.round(1000 * share) / 10;
  const today: PastEstimate = {
    date: run.as_of,
    last_poll: run.last_poll,
    polls: run.polls_since_previous,
    run: run.id,
    house_reference: run.house_reference,
    parties: Object.fromEntries(national.map(r => [r.party, {
      seats: [seats.seats.find(s => s.party === r.party)?.seats ?? 0, Math.round(seats.range[r.party].lo), Math.round(seats.range[r.party].hi)],
      votes: [votes[r.party], points(r.lo90), points(r.hi90)],
      most_seats: seats.first[r.party] ?? 0,
    }])),
  };
  let past: PastEstimate[] = [];
  try {
    const file = await loadJsonData<NowcastHistory>('history.json', NOWCAST_DIR);
    const problems = historyProblems(file);
    if (problems.length > 0) throw new Error(problems.join('; '));
    past = file.estimates;
  } catch (error) {
    console.warn('[nowcast] the past estimates are left out:', error);
  }
  return newestFirst(past, today);
}

/** Parliaments the method page lets the reader count. */
const METHOD_PARLIAMENTS = 300;
/** The district its D'Hondt table works through; one of about five seats if the file ever lacks it. */
const METHOD_DISTRICT = 'Viana do Castelo';

/**
 * What the nowcast's method page needs besides the estimate itself: a sample of the
 * scenarios behind the seats and one district's shares with its seats. Null when the
 * estimate is not available.
 */
export async function loadNowcastMethod() {
  const nowcast = await loadLegislativeNowcast();
  if (!nowcast.available) return null;
  const [seatData, simulator] = await Promise.all([
    loadBuildOnlyJson<SeatData[]>('seat_forecast_simulations.json', NOWCAST_DIR),
    loadSimulatorData(),
  ]);
  const kept = seatData.filter(d => NOWCAST_EMIGRATION_PATTERNS.includes(String(d.diaspora_scenario_applied)));
  const sample = sampleDraws(kept.length > 0 ? kept : seatData, METHOD_PARLIAMENTS);
  const votes = sample.map(d => d.vote as unknown as Record<string, number> | undefined);
  const parliamentParties = NOWCAST_HOUSE_ORDER.filter(p => nowcast.file.parties.includes(p));
  const seatsOf = new Map((simulator?.circles ?? []).map(c => [c.name, c.seats] as const));
  const row = nowcast.districtForecast.find(d => d.district_name === METHOD_DISTRICT && seatsOf.has(d.district_name))
    ?? nowcast.districtForecast.find(d => { const n = seatsOf.get(d.district_name) ?? 0; return n >= 4 && n <= 6; });
  return {
    nowcast,
    parliamentParties,
    parliaments: parliamentsOf(sample, parliamentParties),
    /** The national vote each of those parliaments starts from; null in a file without it. */
    parliamentVotes: votes.every(v => v != null) ? votes as Array<Record<string, number>> : null,
    district: row ? { name: row.district_name, seats: seatsOf.get(row.district_name)!, shares: row.probs as Record<string, number> } : null,
  };
}

/** What the archive's method page draws: the 2025 run's whole trend, the first-round pairs and the runoff simulations. */
export async function loadArchiveMethod() {
  const [{ seatData, nationalTrends }, first, second] = await Promise.all([loadForecastData(), loadPresidentialData(), loadSecondRoundData()]);
  return {
    simulations: seatData.length,
    trend: compactTrendSeries(nationalTrends),
    pairs: first.runoffPairs?.pairs ?? [],
    runoff: second.simulations,
  };
}

export type LegislativeNowcast = Awaited<ReturnType<typeof loadLegislativeNowcast>>;

const EMPTY_PRESIDENTIAL_TRENDS = { election_date: PRESIDENTIAL_2026.date, dates: [] as string[], candidates: {} };

/**
 * Presidential 2026 first-round archive. `available` is false when a required
 * file is missing: the fallbacks carry no date and no probability, so nothing
 * can be shown as "updated" on the build date or as ">99%" by accident.
 */
export async function loadPresidentialData() {
  try {
    const [forecast, winProbabilities, trends, snapshotProbabilities, polls, houseEffects, headToHead, runoffPairs] = await Promise.all([
      loadJsonData<PresidentialForecastData>('presidential_forecast.json', PRESIDENTIAL_DIR),
      loadJsonData<PresidentialWinProbabilitiesData>('presidential_win_probabilities.json', PRESIDENTIAL_DIR),
      loadJsonData<PresidentialTrendsData>('presidential_trends.json', PRESIDENTIAL_DIR),
      loadJsonData<PresidentialSnapshotProbabilitiesData>('presidential_snapshot_probabilities.json', PRESIDENTIAL_DIR).catch(() => ({
        ...EMPTY_PRESIDENTIAL_TRENDS,
        metric: 'first_round_leader_probability',
      }) as PresidentialSnapshotProbabilitiesData),
      loadJsonData<PresidentialPollsData>('presidential_polls.json', PRESIDENTIAL_DIR),
      loadJsonData<PresidentialHouseEffectsData>('presidential_house_effects.json', PRESIDENTIAL_DIR).catch(() => ({
        pollsters: [],
        candidates: [],
        effects: {}
      })),
      loadJsonData<PresidentialHeadToHeadData>('presidential_head_to_head.json', PRESIDENTIAL_DIR).catch(() => ({
        election_date: PRESIDENTIAL_2026.date,
        candidate_a: '',
        candidate_b: '',
        color_a: '',
        color_b: '',
        dates: [],
        probability_a_leads: []
      })),
      // Runoff pairs for election day, the horizon the section's date line
      // names and the vote-share bars use. (The last-poll snapshot pairs and
      // the changes since the previous poll answered a different date; they
      // were never shown and their files were deleted.)
      loadJsonData<PresidentialRunoffPairsData>('presidential_runoff_pairs.json', PRESIDENTIAL_DIR).catch(() => ({
        election_date: PRESIDENTIAL_2026.date,
        pairs: [],
        matrix: { candidates: [], colors: [], probabilities: [] }
      })),
    ]);

    // The last poll the forecast saw
    const lastPollDate = polls.polls.reduce<string | null>((latest, poll) => (!latest || poll.date > latest ? poll.date : latest), null);

    return {
      available: forecast.candidates.length > 0,
      forecast,
      winProbabilities,
      trends,
      snapshotProbabilities,
      polls,
      houseEffects,
      headToHead,
      runoffPairs,
      lastPollDate
    };
  } catch (error) {
    console.error('Error loading presidential forecast data:', error);
    return {
      available: false,
      forecast: { election_date: PRESIDENTIAL_2026.date, updated_at: '', candidates: [] } as PresidentialForecastData,
      winProbabilities: { election_date: PRESIDENTIAL_2026.date, second_round_probability: NaN, candidates: [] } as PresidentialWinProbabilitiesData,
      trends: EMPTY_PRESIDENTIAL_TRENDS as PresidentialTrendsData,
      snapshotProbabilities: { ...EMPTY_PRESIDENTIAL_TRENDS, metric: 'first_round_leader_probability' } as PresidentialSnapshotProbabilitiesData,
      polls: { polls: [] } as PresidentialPollsData,
      houseEffects: { pollsters: [], candidates: [], effects: {} } as PresidentialHouseEffectsData,
      headToHead: { election_date: PRESIDENTIAL_2026.date, candidate_a: '', candidate_b: '', color_a: '', color_b: '', dates: [], probability_a_leads: [] } as PresidentialHeadToHeadData,
      runoffPairs: { election_date: PRESIDENTIAL_2026.date, pairs: [], matrix: { candidates: [], colors: [], probabilities: [] } } as PresidentialRunoffPairsData,
      lastPollDate: null as string | null
    };
  }
}

/**
 * Presidential 2026 runoff archive. The 8000 simulated trajectories are read
 * here and reduced to election-day valid-vote summaries plus an 800-draw
 * subsample (summariseRunoff), so the page no longer ships the raw file.
 */
export async function loadSecondRoundData() {
  try {
    const [forecast, trends, trajectories, validVotes, winProbability, blankNull] =
      await Promise.all([
        loadJsonData<SecondRoundForecastData>('second_round_forecast.json', PRESIDENTIAL_DIR),
        loadJsonData<SecondRoundTrendsData>('second_round_trends.json', PRESIDENTIAL_DIR),
        loadBuildOnlyJson<SecondRoundTrajectoriesData>('second_round_trajectories.json', PRESIDENTIAL_DIR),
        loadJsonData<SecondRoundValidVotesData>('second_round_valid_votes.json', PRESIDENTIAL_DIR),
        loadJsonData<SecondRoundWinProbabilityData>('second_round_win_probability.json', PRESIDENTIAL_DIR),
        loadJsonData<SecondRoundBlankNullData>('second_round_blank_null.json', PRESIDENTIAL_DIR),
      ]);

    const simulations = summariseRunoff(trajectories);
    return {
      available: forecast.candidates.length > 0 && simulations !== null,
      forecast,
      trends,
      simulations,
      validVotes,
      winProbability,
      blankNull: blankNull as SecondRoundBlankNullData | null,
    };
  } catch (error) {
    console.error('Error loading second round data:', error);
    const date = PRESIDENTIAL_2026_SECOND_ROUND_DATE;
    return {
      available: false,
      forecast: { election_type: 'presidential', election_date: date, updated_at: '', candidates: [] } as SecondRoundForecastData,
      trends: { election_type: 'presidential', election_date: date, dates: [], candidates: {} } as SecondRoundTrendsData,
      simulations: null as RunoffSimulations | null,
      validVotes: { election_type: 'presidential', election_date: date, updated_at: '', candidates: [] } as SecondRoundValidVotesData,
      winProbability: { election_date: date, candidates: [] } as SecondRoundWinProbabilityData,
      blankNull: null as SecondRoundBlankNullData | null,
    };
  }
}

export type SecondRoundArchive = Awaited<ReturnType<typeof loadSecondRoundData>>;

/**
 * Where the voters of the last election are now (`/eleicoes/proximas-legislativas/quem-mudou`):
 * the file the daily job writes beside the nowcast when it is told to (`TRANSFERS` in
 * estimador-elections `scripts/nowcast_daily.sh`). Null while it is not published or when it
 * fails its checks; the page, its tab and its sitemap entry all read this one answer.
 */
export const loadVoteTransfers = () => optionalFile<VoteTransfers>(TRANSFERS_FILE, NOWCAST_DIR, transferProblems);

/** The municípios' balances for the last pair of elections; the browser fetches the file, the page reads only which places it has. */
export const loadTransferPlaces = () => optionalFile<PlaceTransfers>(PLACES_FILE, NOWCAST_DIR, placeProblems);

/**
 * How governments, Presidents and party leaders have been rated (`/eleicoes/popularidade`). Null while
 * the file is not published; the page, its links and its sitemap entry all read this one answer.
 */
export const loadPopularity = () => optionalFile<Popularity>('popularity.json', 'elections', popularityProblems);

/** A file the site may be without: null while it is not there, or when it fails its checks. */
async function optionalFile<T>(name: string, dir: string, check: (file: T) => string[]): Promise<T | null> {
  let problems: string[];
  try {
    const file = await loadJsonData<T>(name, dir);
    problems = check(file);
    if (problems.length === 0) return file;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null; // Not published.
    problems = [String(error)];
  }
  console.error(`[data] ${name} not drawn: ${problems.join('; ')}`);
  return null;
}
