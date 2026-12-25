/**
 * The municipalities' files. `public/data/elections/municipalities/` holds what does not change
 * between elections (written by estimador-elections `src/election_night/municipality_files.py`);
 * `legislative-nowcast/municipalities.json` holds today's estimate, written by the daily job.
 * Every share is of all votes cast, blank and null included, in tenths of a percentage point:
 * 347 is 34.7%.
 */

/** One election in one place. `first` is the list that won there: a party, or another list by its own name; both names in a tie ("AD=PS"). */
export interface PastVote {
  votes: number;
  roll: number;
  first: string;
  /** In the index's `lists` order: the eight parties, the other lists added up, blank and null. */
  share: number[];
}

/** A parish in the last election: code, name, votes cast, shares, the list that won. */
export type ParishVote = [code: string, name: string, votes: number, share: number[], first: string];

export interface MunicipalityFile {
  schema: number;
  code: string;
  name: string;
  district: string;
  history: Record<string, PastVote>;
  parishes: ParishVote[];
  turnout: {
    /** Votes over the electoral roll: the official rate. */
    roll: number;
    /** Votes over the adult citizens who live there (Censos 2021). */
    residents: number;
    /** Names on the roll beyond those residents, as a part of them (0.15 is 15% more). */
    extra: number;
  };
  /** The three municipalities whose inhabitants are most like this one's: name, address and district. */
  alike: Array<[name: string, slug: string, district: string]>;
  /** The last vote minus what the inhabitants suggest, in tenths of a point. */
  beyond_people: Record<string, number>;
  /** The largest list outside the eight parties, where it had 5% or more: its share here at each election, in each parish at the last one, and in the country. */
  other?: { name: string; past: Record<string, number>; parishes: Record<string, number>; country: number };
}

export interface MunicipalityIndex {
  schema: number;
  /** The election's year and its date. */
  elections: Record<string, string>;
  lists: string[];
  /** The country's shares each year. */
  country: Record<string, number[]>;
  /** The list that won the country each year. */
  first: Record<string, string>;
  places: Array<[code: string, name: string, slug: string, district: string]>;
}

export interface PlaceEstimate {
  /** In the estimate's `lists` order; the last is the place's largest other list. */
  share: number[];
  low: number[];
  high: number[];
  /** The chance of coming first, by list, largest first. */
  first: Record<string, number>;
}

export interface MunicipalitiesEstimate {
  run: { id: string; as_of: string; last_poll: string };
  schema: number;
  lists: string[];
  draws: number;
  country: { share: number[]; low: number[]; high: number[] };
  /** In how many municipalities each list is the likeliest to come first, and the 90% range of its count. */
  firsts: Record<string, { likeliest: number; low: number; high: number }>;
  places: Record<string, PlaceEstimate>;
}
