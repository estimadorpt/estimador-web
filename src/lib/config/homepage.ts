import type { ElectionConfig } from '@/types';
import { getElectionById } from './elections';

export type HomepageMode = 'standard' | 'election' | 'nowcast' | 'night';
export type HomeSection = 'population' | 'football' | 'economy' | 'elections';

export interface HomepageConfig {
  /**
   * 'nowcast' leads with the live legislative nowcast (/eleicoes/proximas-legislativas);
   * 'election' leads with one configured election; 'standard' opens with the three blocks
   * (parish, Liga, daily game) and puts the elections after them. 'night' is for an election's
   * two days: the live night leads (src/lib/config/live-night.ts) and nothing on the page rests
   * on polls, which may not be on a homepage from midnight before the eve of the vote until
   * 20:00 on the day (Lei 10/2000).
   */
  mode: HomepageMode;
  /** The election that leads in election mode: an id from src/lib/config/elections.ts. */
  election?: string;
}

/**
 * Editorial setting for the homepage hierarchy.
 *
 * Since 4 December 2026 the live legislative nowcast leads (owner's call: "given that we
 * have a legislativa nowcast, I think we need to make it the hero"). When its files are
 * missing or fail the loader's checks, the build logs a warning and the page keeps the
 * standard layout; nothing else moves.
 *
 * To lead with an archived or configured election instead, change this to
 * `{ mode: 'election', election: 'presidential-2026' }` (an id that exists in
 * src/lib/config/elections.ts) and rebuild. Nothing else moves: the same four
 * sections are placed in a different order and size. If that election has no
 * published data, the build logs a warning and the page keeps the standard
 * layout, so an old archive is never dressed up as live coverage.
 *
 * For a local preview without editing this file:
 *   HOMEPAGE_MODE=election HOMEPAGE_ELECTION=presidential-2026 npm run build
 */
export const HOMEPAGE: HomepageConfig = { mode: 'nowcast' };

/** The configured setting, with the environment override used for previews. */
export function homepageConfig(env: Record<string, string | undefined> = process.env): HomepageConfig {
  const mode = env.HOMEPAGE_MODE;
  if (mode === 'election' || mode === 'standard' || mode === 'nowcast' || mode === 'night') {
    return { mode, election: env.HOMEPAGE_ELECTION ?? HOMEPAGE.election };
  }
  return HOMEPAGE;
}

export interface HomepageLayout {
  lead: HomeSection;
  secondary: HomeSection;
  support: [HomeSection, HomeSection];
  /** The election on the lead, only in election mode with published data. */
  election?: ElectionConfig;
  /** The live legislative nowcast leads, only in nowcast mode with its files there. */
  nowcast?: true;
  /** The live election night leads, and the page reads no poll. */
  night?: true;
  /** Why an election- or nowcast-mode request was not honoured. */
  fallback?: 'unknown-election' | 'no-data';
}

/**
 * The economy sits in the support row in both modes: while the section is in
 * preparation (src/lib/config/economy-status.json) its panel is the explainer
 * entry, labelled as such, and it must not move up to the lead or the rail
 * before the section launches.
 */
export const STANDARD_LAYOUT: HomepageLayout = {
  lead: 'population',
  secondary: 'football',
  support: ['economy', 'elections'],
};

/**
 * The nowcast leads; the parish, Liga and daily game blocks follow, and the economy once
 * it publishes. The election archive is reached from the menu and the footer.
 */
export const NOWCAST_LAYOUT: HomepageLayout = {
  lead: 'elections',
  secondary: 'football',
  support: ['population', 'economy'],
  nowcast: true,
};

/** An election's two days: the same order, with the night in the estimate's place. */
export const NIGHT_LAYOUT: HomepageLayout = {
  lead: 'elections',
  secondary: 'football',
  support: ['population', 'economy'],
  night: true,
};

/**
 * Placement only. Election mode needs an election that exists in the registry
 * and has data behind it, and nowcast mode needs the nowcast's files; anything
 * less falls back to the standard layout and says why, so the page never
 * invents a live election.
 */
export function resolveHomepageLayout(
  config: HomepageConfig,
  readiness: { electionHasData: (id: string) => boolean; nowcastAvailable?: boolean },
): HomepageLayout {
  if (config.mode === 'nowcast') return readiness.nowcastAvailable ? NOWCAST_LAYOUT : { ...STANDARD_LAYOUT, fallback: 'no-data' };
  if (config.mode === 'night') return NIGHT_LAYOUT;
  if (config.mode !== 'election') return STANDARD_LAYOUT;
  const election = config.election ? getElectionById(config.election) : undefined;
  if (!election) return { ...STANDARD_LAYOUT, fallback: 'unknown-election' };
  if (!readiness.electionHasData(election.id)) return { ...STANDARD_LAYOUT, fallback: 'no-data' };
  return { lead: 'elections', secondary: 'population', support: ['football', 'economy'], election };
}

/** Where each configured election lives on the site. */
export const ELECTION_ROUTES: Record<string, string> = {
  'presidential-2026': '/eleicoes/presidenciais',
  'parliamentary-2025': '/eleicoes/legislativas',
};
