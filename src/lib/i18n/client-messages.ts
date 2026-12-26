import type { AbstractIntlMessages } from 'next-intl';

/**
 * The message keys the browser may need on every page, and nothing else: the
 * header's, the one client component they all share.
 *
 * NextIntlClientProvider serialises whatever it is given into every page's
 * HTML and RSC payload. It used to get the whole catalogue (about 55 KB, the
 * dormant economy dashboard's model figures included) on all 236 pages,
 * although only a handful of client components call useTranslations; server
 * components read messages on the server and ship rendered text.
 *
 * client-messages.test.ts walks the import graph of every route and fails when
 * a client component reads a key that is listed neither here nor for its route
 * below, or when an entry no longer exists in the catalogues. A bare namespace
 * ("forecast") would pass the whole namespace; prefer keys.
 */
export const CLIENT_MESSAGE_KEYS = [
  'nav.home', 'nav.population', 'nav.economics', 'nav.economicsPreparing', 'nav.sport', 'nav.liga',
  'nav.elections', 'nav.about', 'nav.game',
  'nav.populationSearch', 'nav.populationHomes', 'nav.populationCrosses', 'nav.populationCouples', 'nav.populationData', 'nav.populationQuality', 'nav.populationMethodology',
  'elections.navNowcast', 'elections.navSimulator', 'elections.navVoters', 'elections.navRatings', 'elections.navPresidential', 'elections.navParliamentary', 'elections.navArchiveGuide',
  'elections.navMethodology',
  'articles.title', 'about.title', 'nav.methodology',
] as const;

/** The election charts: the parliamentary archive, and the articles that can embed them. */
const ELECTION_CHARTS = [
  'forecast.drawnSimulations', 'forecast.leftCoalition', 'forecast.rightCoalition',
  'forecast.majorityThresholdLabel', 'forecast.noSimulations', 'forecast.projectedSeats',
  'forecast.closeRace', 'forecast.districtsLoading', 'forecast.districtsUnit',
  'forecast.enscExplainer', 'forecast.enscTerm', 'forecast.likelyWinners',
  'forecast.likelyWinnersSubtitle', 'forecast.seatChangeBaseline', 'forecast.seatGain', 'forecast.seatLoss',
  'forecast.seatsInPlay', 'forecast.seatsInPlayLede', 'forecast.seatsInPlayTitle',
  'forecast.belowThreshold', 'forecast.belowThresholdWatch', 'forecast.totalDistricts', 'forecast.houseEffectsExplainer',
  'forecast.houseEffectsLoading', 'forecast.houseEffectsTerm', 'forecast.houseEffectsValuesNote',
  'forecast.pollsterHeader', 'forecast.voteShareLabel',
];

/** The economy's freshness notes and banners (templates, no figures). */
const ECONOMY_NOTES = [
  'economics.staleBanner', 'economics.staleBannerDetail',
  'economics.quarterEndedNote', 'economics.positionNowNote', 'economics.staleNarrativeNote',
];

/**
 * What one route's client components read besides: the page wraps itself in
 * `<RouteMessages route="…">` (src/components/RouteMessages.tsx). For a client
 * component that needs a new key, add it to its route here; only what the
 * header reads belongs in the list above, which travels with every page.
 */
export const ROUTE_MESSAGE_KEYS = {
  '/': [...ECONOMY_NOTES, 'economics.updated'],
  'artigos/[slug]': ELECTION_CHARTS,
  'economia': [...ECONOMY_NOTES, 'economics.howToRead', 'economics.honestyMethodologyLink'],
  'eleicoes/legislativas': ELECTION_CHARTS,
  'eleicoes/legislativas/mapa': ['map.topTwoGap', 'map.voteShareByParty'],
  'eleicoes/presidenciais': [
    'model.uncertainty.title', 'model.uncertainty.description',
    'model.uncertainty.based_on_polls', 'model.uncertainty.ci_explanation',
  ],
  'eleicoes/proximas-legislativas': ['forecast.voteShareLabel'],
  'eleicoes/proximas-legislativas/sondagens': ['forecast.voteShareLabel'],
} satisfies Record<string, readonly string[]>;

export type MessageRoute = keyof typeof ROUTE_MESSAGE_KEYS;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * A copy of `messages` holding only the given dotted paths (a namespace or a
 * single key). Paths that do not exist are skipped; the test reports them.
 */
export function pickMessages(messages: AbstractIntlMessages, keys: readonly string[]): AbstractIntlMessages {
  const picked: Record<string, unknown> = {};
  for (const key of keys) {
    const parts = key.split('.');
    let source: unknown = messages;
    for (const part of parts) source = isRecord(source) ? source[part] : undefined;
    if (source === undefined) continue;
    let target = picked;
    for (const part of parts.slice(0, -1)) {
      if (!isRecord(target[part])) target[part] = {};
      target = target[part] as Record<string, unknown>;
    }
    target[parts[parts.length - 1]] = source;
  }
  return picked as AbstractIntlMessages;
}
