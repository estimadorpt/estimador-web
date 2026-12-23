/**
 * When Liga Portugal posts, and what they say.
 *
 * The forecast file of a round (mdNN) is rewritten after every game of it, so
 * a forecast is news once, when its round is over: one post per round, the
 * morning after its last game, with the title finding and how the race moved
 * since the round before. A post made after the first game (what the drafts
 * of November and December did) is out of date by the next evening.
 *
 * A game between two clubs in the same race (both with 2% of the title or
 * more, or both with 10% of relegation or more) gets a post of its own on the
 * day, before kickoff, with what each result does to the club it moves most
 * (the match page's stake). A favourite against a club outside its race also
 * moves the title by 20 points, so the stake alone would pick nearly every game.
 */
import { teamDisplayName, teamWithArticle } from '@/lib/config/football';
import { titleFinding } from '@/lib/football-finding';
import { formatPercent } from '@/lib/football-format';
import { clubStake } from '@/lib/football-stakes';
import { forecastStatusInput, nextRoundTiming } from '@/lib/football-status';
import type { UpcomingFixture } from '@/lib/utils/football-data-loader';
import type { LigaPrediction } from '@/types/football';
import { lisbonClock, lisbonInstant } from './schedule';
import type { Paragraph, SocialPost } from './post';

export const SITE = 'https://estimador.pt';
export const LIGA_PAGE = `${SITE}/pt/desporto/liga/`;

const HOUR = 3_600_000;
/** An after-round post that has not gone out four days after its forecast is not news any more. */
const ROUND_POST_LIFE_MS = 4 * 24 * HOUR;
/** Clubs in the same title race: both at 2% or more. */
export const TITLE_DUEL_MIN = 0.02;
/** Clubs in the same relegation fight: both at 10% or more. */
export const RELEGATION_DUEL_MIN = 0.1;
/** A preview goes out from 09:00 on the day and no later than 90 minutes before kickoff. */
const DUEL_LAST_CALL_MS = 1.5 * HOUR;
/** A title share that is no longer a race. */
const DECIDED = 0.9995;

const pct = (p: number) => formatPercent(p, 'pt');

/** "o Porto passou de 63% para 66% e o Benfica de 31% para 29%". */
function movesClause(moves: Array<{ team: string; before: number; now: number }>): string {
  const [first, ...rest] = moves;
  const head = `${teamWithArticle(first.team)} passou de ${pct(first.before)} para ${pct(first.now)}`;
  const tail = rest.map(m => `${teamWithArticle(m.team)} de ${pct(m.before)} para ${pct(m.now)}`);
  return [head, ...tail].reduce((text, part, i, all) => i === 0 ? part : `${text}${i === all.length - 1 ? ' e ' : ', '}${part}`, '');
}

const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * "O Benfica tem 39% de hipóteses de título se ganhar, 27% se empatar e 21% se perder."
 * The second club's sentence leaves out what the share is of, said once in the first.
 */
function duelStakeSentence(stake: { team: string; metric: 'p_champion' | 'p_relegation'; win: number; draw: number; lose: number }, first: boolean): string {
  const what = !first ? '' : stake.metric === 'p_champion' ? ' de hipóteses de título' : ' de risco de despromoção';
  return `${capitalise(teamWithArticle(stake.team))} tem ${pct(stake.win)}${what} se ganhar, ${pct(stake.draw)} se empatar e ${pct(stake.lose)} se perder.`;
}

/** "o Porto continua com 66%, o Benfica com 29% e o Sporting com 4,6%". */
function holdsClause(rows: Array<{ team: string; now: number }>): string {
  const [first, ...rest] = rows;
  const parts = [`${teamWithArticle(first.team)} continua com ${pct(first.now)}`, ...rest.map(r => `${teamWithArticle(r.team)} com ${pct(r.now)}`)];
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
export function afterRoundPost({ prediction, previous, upcoming }: {
  prediction: LigaPrediction;
  previous: LigaPrediction | null;
  upcoming: UpcomingFixture[];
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
  const when = seen && left > 0
    ? `Depois de ${seen.played} dos ${seen.total} jogos da jornada ${md}`
    : `Depois da jornada ${md}`;
  const postponedNote = seen && left > 0 ? (left === 1 ? ' Foi adiado um jogo.' : ` Foram adiados ${left} jogos.`) : '';
  const { rows, moved } = titleMoves(prediction, previous);
  const race = moved.length > 0 ? movesClause(moved) : holdsClause(rows.slice(0, 3));
  const finding = `${titleFinding(leader.team, leader.p_champion, 'pt')}.`;
  const paragraphs: Paragraph[] = [
    { text: finding, drop: null },
    { text: `${when}, ${race}.${postponedNote}`, drop: 1 },
  ];

  const published = Date.parse(prediction.timestamp);
  const nextStart = nextRoundTiming(prediction, upcoming).startsAt;
  const expires = Math.min(published + ROUND_POST_LIFE_MS, nextStart ? Date.parse(nextStart) : Infinity);
  return {
    id: `liga-${prediction.season}-j${String(md).padStart(2, '0')}`,
    kind: 'liga-round',
    paragraphs,
    link: LIGA_PAGE,
    alt: `${finding} O gráfico da Liga Portugal depois da jornada ${md} mostra a probabilidade de título de cada candidato, de 0 a 100%, e a variação desde a jornada anterior.`,
    card: { kind: 'liga', data: { matchday: md } },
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

/** The preview posts for the duels among the games still to play in the latest forecast. */
export function duelPosts({ prediction, upcoming }: { prediction: LigaPrediction; upcoming: UpcomingFixture[] }): SocialPost[] {
  const posts: SocialPost[] = [];
  for (const fixture of upcoming) {
    if (fixture.postponed || !fixture.kickoffConfirmed || !fixture.kickoff || !fixture.scenario || fixture.played) continue;
    const race = duelRace(prediction, fixture.home, fixture.away);
    if (!race) continue;
    const metric = race === 'title' ? 'p_champion' : 'p_relegation';
    const stakes = [fixture.home, fixture.away]
      .map(team => clubStake(fixture.scenario, { only: team }))
      .filter((s): s is NonNullable<typeof s> => s !== null && s.metric === metric)
      .sort((a, b) => b.spread - a.spread);
    if (stakes.length === 0) continue;

    const kickoff = Date.parse(fixture.kickoff);
    const { day, minutes } = lisbonClock(kickoff);
    const time = `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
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
      id: `liga-${prediction.season}-j${String(fixture.matchday).padStart(2, '0')}-${fixture.slug}`,
      kind: 'liga-duel',
      paragraphs,
      link: `${SITE}/pt/desporto/liga/jogo/${fixture.slug}/`,
      alt: `O gráfico do estimador.pt mostra ${race === 'title' ? 'as hipóteses de título' : 'o risco de despromoção'} ${teamWithArticle(fixture.home, 'de')} e ${teamWithArticle(fixture.away, 'de')} para cada resultado do jogo.`,
      card: null,
      notBefore: new Date(lisbonInstant(day, 9 * 60)).toISOString(),
      expiresAt: new Date(kickoff - DUEL_LAST_CALL_MS).toISOString(),
      keys: [],
      why: `${home} and ${away} are both in the ${race} race (chance ${pct(prediction.table.find(r => r.team === fixture.home)![metric])} and ${pct(prediction.table.find(r => r.team === fixture.away)![metric])}); kickoff ${fixture.kickoff}.`,
    });
  }
  return posts;
}
