// Election type definitions
export type ElectionType = 'parliamentary' | 'presidential' | 'european' | 'municipal';

export interface ElectionConfig {
  type: ElectionType;
  id: string;
  name: string;
  date: string;
  description: string;
  isActive: boolean;
  rounds?: number; // For presidential elections
  geographicLevel: 'national' | 'district' | 'municipality' | 'european';
}

// Candidate data for presidential and municipal elections
export interface CandidateData {
  id: string;
  name: string;
  party?: string;
  coalition?: string[];
  color: string;
  isIncumbent?: boolean;
}

// Flexible contest data that works for parties or candidates
export interface ContestantData {
  id: string;
  name: string;
  shortName?: string;
  type: 'party' | 'candidate' | 'coalition';
  color: string;
  party?: string; // For candidates
  coalition?: string[]; // For coalitions
  isIncumbent?: boolean;
}

// Updated seat data to be more flexible
export interface SeatData {
  [contestantId: string]: number;
}

export interface TrendData {
  date: string;
  party: string;
  metric: string;
  value: number;
}

// Geographic forecast data, as published in district_forecast.json
export interface DistrictForecast {
  district_name: string;
  winning_party: string;
  probs: Record<string, number>;
  /** The live nowcast's files, since 25 December 2026: the district's seats, and per party how often it elects at least one, two, three… of them. */
  seats?: number;
  at_least?: Record<string, number[]>;
}

// Per-district contested-seat summary, as published in contested_summary.json
export interface ContestedDistrict {
  ENSC: number;
  delta2024?: Record<string, number>;
  /** The live nowcast's files: the district's most frequent allocation minus its seats at the previous election. */
  delta_previous?: Record<string, number>;
  parties?: Record<string, Record<string, number>>;
}

export interface ContestedSummary {
  districts: Record<string, ContestedDistrict>;
}

// Pollster house effects, as published in house_effects.json
export interface HouseEffect {
  pollster: string;
  party: string;
  effect?: number;
  house_effect?: number;
}

// Presidential election specific types
export interface PresidentialRoundData {
  round: number;
  date: string;
  contestants: ContestantData[];
  polling: TrendData[];
  forecast?: {
    winner?: string;
    margin?: number;
    probability?: number;
  };
}

export interface PresidentialElection extends ElectionConfig {
  type: 'presidential';
  rounds: number;
  roundsData: PresidentialRoundData[];
}

// Presidential forecast data (from presidential_forecast.json)
export interface PresidentialCandidateForecast {
  name: string;
  color: string;
  mean: number;
  median: number;
  ci_lower: number;
  ci_upper: number;
  ci_10: number;
  ci_90: number;
}

export interface PresidentialForecastData {
  election_date: string;
  updated_at: string;
  candidates: PresidentialCandidateForecast[];
}

// Presidential win probabilities (from presidential_win_probabilities.json)
export interface PresidentialWinProbability {
  name: string;
  color: string;
  leading_probability: number;
  first_round_win_probability: number;
  mean_support: number;
}

export interface PresidentialWinProbabilitiesData {
  election_date: string;
  second_round_probability: number;
  candidates: PresidentialWinProbability[];
}

// Presidential trends (from presidential_trends.json)
export interface PresidentialCandidateTrend {
  color: string;
  mean: number[];
  ci_05: number[];
  ci_95: number[];
  ci_25: number[];
  ci_75: number[];
}

export interface PresidentialTrendsData {
  election_date: string;
  dates: string[];
  candidates: Record<string, PresidentialCandidateTrend>;
}

// Presidential snapshot leader probabilities over time
// (from presidential_snapshot_probabilities.json)
export interface PresidentialCandidateSnapshotProbabilities {
  color: string;
  leading_probability: number[];
}

export interface PresidentialSnapshotProbabilitiesData {
  election_date: string;
  dates: string[];
  metric: string;
  candidates: Record<string, PresidentialCandidateSnapshotProbabilities>;
}

// Presidential polls (from presidential_polls.json)
export interface PresidentialPoll {
  date: string;
  pollster: string;
  sample_size: number | null;
  [candidateName: string]: string | number | null;
}

export interface PresidentialPollsData {
  polls: PresidentialPoll[];
}

// Presidential house effects (from presidential_house_effects.json)
export interface PresidentialHouseEffect {
  mean: number;
  ci_lower: number;
  ci_upper: number;
  color: string;
}

export interface PresidentialHouseEffectsData {
  pollsters: string[];
  candidates: string[];
  effects: Record<string, Record<string, PresidentialHouseEffect>>;
}

// Presidential head-to-head data (from presidential_head_to_head.json)
export interface PresidentialHeadToHeadData {
  election_date: string;
  candidate_a: string;
  candidate_b: string;
  color_a: string;
  color_b: string;
  dates: string[];
  probability_a_leads: number[];
}

// Presidential runoff pairs data (from presidential_runoff_pairs.json)
export interface PresidentialRunoffPair {
  candidate_a: string;
  candidate_b: string;
  probability: number;
  color_a: string;
  color_b: string;
}

export interface PresidentialRunoffMatrix {
  candidates: string[];
  colors: string[];
  probabilities: number[][];
}

export interface PresidentialRunoffPairsData {
  election_date: string;
  pairs: PresidentialRunoffPair[];
  matrix: PresidentialRunoffMatrix;
}

// Municipal election types
export interface MunicipalElection extends ElectionConfig {
  type: 'municipal';
  municipalities: string[];
  positions: ('mayor' | 'assembly')[];
}

// European election types
export interface EuropeanElection extends ElectionConfig {
  type: 'european';
  constituencies: string[];
  politicalGroups: string[];
}

// Second Round Types
export interface SecondRoundCandidateForecast {
  name: string;
  color: string;
  mean: number;
  ci_lower: number;
  ci_upper: number;
  median: number;
}

export interface SecondRoundForecastData {
  election_type: string;
  election_date: string;
  updated_at: string;
  candidates: SecondRoundCandidateForecast[];
}

export interface SecondRoundCandidateTrend {
  color: string;
  mean: number[];
  ci_05: number[];
  ci_95: number[];
  ci_25: number[];
  ci_75: number[];
}

export interface SecondRoundTrendsData {
  election_type: string;
  election_date: string;
  dates: string[];
  candidates: Record<string, SecondRoundCandidateTrend>;
}

export interface SecondRoundCandidateTrajectories {
  color: string;
  trajectories: number[][];
}

// Raw runoff draws: a build-only input (data/build-only/elections/presidential-2026/),
// reduced on the server by summariseRunoff and never shipped to the browser.
export interface SecondRoundTrajectoriesData {
  election_type: string;
  election_date: string;
  dates: string[];
  n_samples: number;
  candidates: Record<string, SecondRoundCandidateTrajectories>;
}

export interface SecondRoundValidVotesData {
  election_type: string;
  election_date: string;
  updated_at: string;
  candidates: SecondRoundCandidateForecast[];
}

export interface SecondRoundWinProbabilityCandidate {
  name: string;
  color: string;
  win_probability: number;
}

export interface SecondRoundWinProbabilityData {
  election_date: string;
  candidates: SecondRoundWinProbabilityCandidate[];
}

export interface SecondRoundBlankNullData {
  election_date: string;
  name: string;
  color: string;
  mean: number;
  ci_lower: number;
  ci_upper: number;
}