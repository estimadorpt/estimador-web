/**
 * When Liga Portugal posts, and what the posts say (the owner, 26 December 2026: "maybe also
 * end of jornada, beginning of next summary?").
 *
 * - The end of a round. The forecast file (mdNN) is rewritten after every game, so it is news
 *   once, when its round is over: one post, with every result beside the chance the forecast had
 *   given it and how the title race moved, and a second image of whatever moved most.
 * - The start of a round, on the morning of its first game: every game with its three chances
 *   and what the biggest one decides.
 * - A title duel (two clubs with 2% of the title or more) on its own day, one a round at most,
 *   and never on the day the round opens, when the preview already leads with it. Relegation
 *   duels are in the preview.
 */
import { teamDisplayName, teamWithArticle } from '@/lib/config/football';
import { formatPercent, kickoffInWords, matchLabel } from '@/lib/football-format';
import { clubStake, type ClubStake } from '@/lib/football-stakes';
import { forecastStatusInput, nextRoundTiming } from '@/lib/football-status';
import type { UpcomingFixture } from '@/lib/utils/football-data-loader';
import type { LigaPrediction } from '@/types/football';
import { bigGame, contenders, duelImage, featuredGame, fixturesImage, fixturesTitle, roundImages, roundTitle, stakeLines, type PlayedGame, type PostImage } from './images';
import { lisbonClock, lisbonInstant } from './schedule';
import type { Paragraph, SocialPost } from './post';

export const SITE = 'https://estimador.pt';
export const LIGA_PAGE = `${SITE}/pt/desporto/liga/`;

const HOUR = 3_600_000;
/** An after-round post that has not gone out two days after its forecast is not news any more. */
const ROUND_POST_LIFE_MS = 2 * 24 * HOUR;
/** Clubs in the same title race: both at 2% or more. */
export const TITLE_DUEL_MIN = 0.02;
/** Clubs in the same relegation fight: both at 10% or more (no post of its own). */
export const RELEGATION_DUEL_MIN = 0.1;
/** A preview goes out from 09:00 on the day and no later than 90 minutes before kickoff. */
const DUEL_LAST_CALL_MS = 1.5 * HOUR;
/** A title share that is no longer a race. */
const DECIDED = 0.9995;

const pct = (p: number) => formatPercent(p, 'pt');
/** A round's ledger id, which its preview's and its duel's ids begin with. */
const roundId = (season: string, round: number) => `liga-${season}-j${String(round).padStart(2, '0')}`;

/** "As hipóteses de título do Porto passaram de 63% para 66% e as do Benfica de 31% para 29%". */
function movesClause(moves: Array<{ team: string; before: number; now: number }>): string {
  const [first, ...rest] = moves;
  const head = `As hipóteses de título ${teamWithArticle(first.team, 'de')} passaram de ${pct(first.before)} para ${pct(first.now)}`;
  const tail = rest.map(m => `as ${teamWithArticle(m.team, 'de')} de ${pct(m.before)} para ${pct(m.now)}`);
  return [head, ...tail].reduce((text, part, i, all) => i === 0 ? part : `${text}${i === all.length - 1 ? ' e ' : ', '}${part}`, '');
}

const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * "O Benfica tem 39% de hipóteses de título se ganhar, 27% se empatar e 21% se perder."
 * The second club's sentence leaves out what the share is of, said once in the first.
 */
function duelStakeSentence(stake: Pick<ClubStake, 'team' | 'metric' | 'win' | 'draw' | 'lose'>, first: boolean): string {
  const what = !first ? '' : stake.metric === 'p_champion' ? ' de hipóteses de título' : ' de risco de despromoção';
  return `${capitalise(teamWithArticle(stake.team))} tem ${pct(stake.win)}${what} se ganhar, ${pct(stake.draw)} se empatar e ${pct(stake.lose)} se perder.`;
}

/** "O Porto continua com 66% de hipóteses de título, o Benfica com 29% e o Sporting com 4,6%". */
function holdsClause(rows: Array<{ team: string; now: number }>): string {
  const [first, ...rest] = rows;
  const parts = [`${capitalise(teamWithArticle(first.team))} continua com ${pct(first.now)} de hipóteses de título`, ...rest.map(r => `${teamWithArticle(r.team)} com ${pct(r.now)}`)];
  return parts.reduce((text, part, i, all) => i === 0 ? part : `${text}${i === all.length - 1 ? ' e ' : ', '}${part}`, '');
}

/**
 * The title race since the previous round: every club with 1% or more before
 * or after, the three largest moves when any printed share changed, else the
 * shares as they stand.
 */
export function titleMoves(current: LigaPrediction, previous: LigaPrediction | null) {
  const before = new Map((previous?.table ?? []).map(r => [r.team, r.p_champion]));
  const rows = current.table
    .map(r => ({ team: r.team, now: r.p_champion, before: before.get(r.team) }))
    .filter(r => r.now >= 0.01 || (r.before ?? 0) >= 0.01)
    .sort((a, b) => b.now - a.now);
  const moved = rows
    .filter((r): r is typeof r & { before: number } => typeof r.before === 'number' && pct(r.before) !== pct(r.now))
    .sort((a, b) => Math.abs(b.now - b.before) - Math.abs(a.now - a.before))
    .slice(0, 3)
    .sort((a, b) => b.now - a.now);
  return { rows, moved };
}

/**
 * The after-round post for the latest forecast, or null while its round is
 * still being played (or the title is decided, or it is the pre-season file).
 * `previous` is the forecast of the round before, as it stood when that round ended.
 */
export function afterRoundPost({ prediction, previous, upcoming, games }: {
  prediction: LigaPrediction;
  previous: LigaPrediction | null;
  upcoming: UpcomingFixture[];
  /** The round's games with the chances frozen before it; the forecast's own results stand in when there are none. */
  games?: readonly PlayedGame[];
}): SocialPost | null {
  if (prediction.matchday < 1) return null;
  const status = forecastStatusInput(prediction, upcoming);
  const seen = status.roundSeen;
  // Over when nothing of its round is left, or only postponed games are.
  const left = seen ? seen.total - seen.played : 0;
  if (seen && seen.postponed < left) return null;
  const leader = [...prediction.table].sort((a, b) => b.p_champion - a.p_champion)[0];
  if (!leader || leader.p_champion >= DECIDED) return null;

  const md = prediction.matchday;
  const postponedNote = left === 1 ? ' Foi adiado um jogo.' : left > 1 ? ` Foram adiados ${left} jogos.` : '';
  const { rows, moved } = titleMoves(prediction, previous);
  const race = moved.length > 0 ? movesClause(moved) : holdsClause(rows.slice(0, 3));
  const results: PlayedGame[] = games?.length ? [...games] : ((prediction.matchday_results ?? []) as Array<Omit<PlayedGame, 'kickoff' | 'p_home' | 'p_draw' | 'p_away'>>)
    .map(g => ({ ...g, kickoff: null, p_home: null, p_draw: null, p_away: null }));
  const paragraphs: Paragraph[] = [
    { text: `${roundTitle(contenders(prediction), results, md)}.${postponedNote}`, drop: null },
    { text: `${race}.`, drop: null },
  ];
  // The derby or the clássico of the next round, when there is one.
  const ahead = upcoming.find(f => !f.postponed && f.matchday === md + 1 && f.kickoff && f.kickoffConfirmed && bigGame(f));
  if (ahead) paragraphs.push({ text: `Na jornada ${md + 1} há ${bigGame(ahead)}. O ${matchLabel(teamDisplayName(ahead.home), teamDisplayName(ahead.away))} joga-se ${kickoffInWords(ahead.kickoff!, { date: true })}.`, drop: 1 });

  const published = Date.parse(prediction.timestamp);
  const nextStart = nextRoundTiming(prediction, upcoming).startsAt;
  const expires = Math.min(published + ROUND_POST_LIFE_MS, nextStart ? Date.parse(nextStart) : Infinity);
  return {
    id: roundId(prediction.season, md),
    kind: 'liga-round',
    paragraphs,
    link: LIGA_PAGE,
    images: results.length ? roundImages(prediction, previous, results) : [],
    notBefore: new Date(published).toISOString(),
    expiresAt: new Date(expires).toISOString(),
    keys: [],
    why: left > 0
      ? `Matchday ${md} is over except for ${left} postponed game${left === 1 ? '' : 's'}; forecast of ${prediction.timestamp.slice(0, 16).replace('T', ' ')} UTC.`
      : `Matchday ${md} is over; forecast of ${prediction.timestamp.slice(0, 16).replace('T', ' ')} UTC.`,
  };
}

/** Whether two clubs are in the same race, by the forecast's own shares. */
export function duelRace(prediction: LigaPrediction, home: string, away: string): 'title' | 'relegation' | null {
  const row = (team: string) => prediction.table.find(r => r.team === team);
  const [h, a] = [row(home), row(away)];
  if (!h || !a) return null;
  if (h.p_champion >= TITLE_DUEL_MIN && a.p_champion >= TITLE_DUEL_MIN) return 'title';
  if (h.p_relegation >= RELEGATION_DUEL_MIN && a.p_relegation >= RELEGATION_DUEL_MIN) return 'relegation';
  return null;
}

/** Kickoff as a preview says it: "hoje às 20:45", or its day when it is another. */
const clock = (ms: number) => { const { minutes } = lisbonClock(ms); return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`; };

/**
 * The round to come, on the morning of its first game; null while the round before it is being
 * played, or while a kickoff of its first day is not confirmed.
 */
export function roundPreviewPost({ prediction, upcoming }: { prediction: LigaPrediction; upcoming: UpcomingFixture[] }): SocialPost | null {
  const { round, startsAt } = nextRoundTiming(prediction, upcoming);
  if (round === null || !startsAt || round === prediction.matchday) return null;
  const games = upcoming.filter(f => f.matchday === round && !f.postponed && !f.played && f.p_home !== null);
  const first = games.filter(f => f.kickoffConfirmed && f.kickoff && Date.parse(f.kickoff) === Date.parse(startsAt));
  // Half a round priced is not a round: the feed is still being filled.
  if (first.length === 0 || games.length < 5) return null;
  const start = Date.parse(startsAt);
  const day = lisbonClock(start).day;
  const featured = featuredGame(games);
  const row = (team: string) => prediction.table.find(r => r.team === team);
  const stake = stakeLines(featured, (team, metric) => row(team)?.[metric] ?? 0);
  const label = (f: UpcomingFixture) => matchLabel(teamDisplayName(f.home), teamDisplayName(f.away));
  // The game of the round and its day: the weekday is enough inside a week, the date is added beyond it.
  const when = !featured?.kickoff || !featured.kickoffConfirmed ? ''
    : lisbonClock(Date.parse(featured.kickoff)).day === day ? `, hoje às ${clock(Date.parse(featured.kickoff))}` : `, ${kickoffInWords(featured.kickoff, { date: Date.parse(featured.kickoff) - start > 6 * 24 * HOUR })}`;
  const paragraphs: Paragraph[] = [{ text: `${fixturesTitle(featured, round)}${when}.`, drop: null }];
  if (stake.length) paragraphs.push({ text: stake.join(' '), drop: null });
  paragraphs.push({ text: `A jornada${stake.length ? '' : ` ${round}`} começa hoje às ${clock(start)} com o ${label(first[0])}.`, drop: stake.length ? 1 : null });
  return {
    id: `${roundId(prediction.season, round)}-antes`,
    kind: 'liga-preview',
    paragraphs,
    link: LIGA_PAGE,
    images: [fixturesImage(prediction, games, round)],
    notBefore: new Date(lisbonInstant(day, 9 * 60)).toISOString(),
    expiresAt: new Date(start - DUEL_LAST_CALL_MS).toISOString(),
    keys: [],
    why: `Matchday ${round} opens at ${startsAt} with ${label(first[0])}.`,
  };
}

/**
 * The title duels among the games to come: the one with most at stake of each round, on its own
 * day. None on the day its round opens (the round's preview leads with it).
 */
export function duelPosts({ prediction, upcoming }: { prediction: LigaPrediction; upcoming: UpcomingFixture[] }): SocialPost[] {
  const posts: SocialPost[] = [];
  const { startsAt } = nextRoundTiming(prediction, upcoming);
  const opening = startsAt ? lisbonClock(Date.parse(startsAt)).day : null;
  const best = new Map<number, number>();
  for (const fixture of upcoming) {
    if (fixture.postponed || !fixture.kickoffConfirmed || !fixture.kickoff || !fixture.scenario || fixture.played) continue;
    const race = duelRace(prediction, fixture.home, fixture.away);
    if (race !== 'title' || lisbonClock(Date.parse(fixture.kickoff)).day === opening) continue;
    const metric = 'p_champion';
    const stakes = [fixture.home, fixture.away]
      .map(team => clubStake(fixture.scenario, { only: team }))
      .filter((s): s is NonNullable<typeof s> => s !== null && s.metric === metric)
      .sort((a, b) => b.spread - a.spread);
    if (stakes.length === 0 || stakes[0].spread <= (best.get(fixture.matchday) ?? 0)) continue;
    const earlier = posts.findIndex(p => p.id.startsWith(roundId(prediction.season, fixture.matchday)));
    if (earlier >= 0) posts.splice(earlier, 1);
    best.set(fixture.matchday, stakes[0].spread);

    const kickoff = Date.parse(fixture.kickoff);
    const { day } = lisbonClock(kickoff);
    const time = clock(kickoff);
    const [home, away] = [teamDisplayName(fixture.home), teamDisplayName(fixture.away)];
    const paragraphs: Paragraph[] = [
      // A sentence names what the share is of unless the one before it already did.
      { text: stakes.map((s, i) => duelStakeSentence(s, i === 0 || stakes[i - 1].metric !== s.metric)).join(' '), drop: null },
      // The day and time stay: without them a preview reads as any day's.
      { text: `${capitalise(teamWithArticle(fixture.home))} recebe ${teamWithArticle(fixture.away)} hoje às ${time}.`, drop: null },
    ];
    if (fixture.p_home != null && fixture.p_draw != null && fixture.p_away != null) {
      paragraphs.push({ text: `O modelo dá ${pct(fixture.p_home)} ${teamWithArticle(fixture.home, 'a')}, ${pct(fixture.p_draw)} ao empate e ${pct(fixture.p_away)} ${teamWithArticle(fixture.away, 'a')}.`, drop: 1 });
    }
    posts.push({
      id: `${roundId(prediction.season, fixture.matchday)}-${fixture.slug}`,
      kind: 'liga-duel',
      paragraphs,
      link: `${SITE}/pt/desporto/liga/jogo/${fixture.slug}/`,
      images: [duelImage(prediction, fixture)].filter((i): i is PostImage => i !== null),
      notBefore: new Date(lisbonInstant(day, 9 * 60)).toISOString(),
      expiresAt: new Date(kickoff - DUEL_LAST_CALL_MS).toISOString(),
      keys: [],
      why: `${home} and ${away} are both in the ${race} race (chance ${pct(prediction.table.find(r => r.team === fixture.home)![metric])} and ${pct(prediction.table.find(r => r.team === fixture.away)![metric])}); kickoff ${fixture.kickoff}.`,
    });
  }
  return posts;
}
