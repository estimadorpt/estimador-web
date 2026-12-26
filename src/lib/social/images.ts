/**
 * What the posts' images say and show: the plain update of each model, with what changed since
 * the last one (the owner, 26 December 2026: "people want to see changes from last model runs").
 * Pure functions over the figures the pages print; every headline is a rule with a fallback,
 * and the drawing is scripts/lib/images/posts.mts.
 *
 * A post carries one image or two, never more: X shows two portrait images whole side by side
 * and crops three or four into strips.
 */
import { partyColors } from '@/lib/config/colors';
import { ligaTeamColors, teamDisplayName, teamWithArticle } from '@/lib/config/football';
import { formatElectionNumber, formatElectionShortDate } from '@/lib/election-display';
import { formatDateSpan, formatKickoffShort, formatPercent, formatSigned, matchLabel } from '@/lib/football-format';
import { clubStake } from '@/lib/football-stakes';
import { hundredTitle, type HundredOutcomes } from '@/lib/nowcast-outcomes';
import { aboutPoints, andList, Art, art, deArt, partyName, trendTitle, type NowcastLocale } from '@/lib/nowcast-copy';
import type { NowcastFile } from '@/lib/legislative-nowcast';
import type { PastEstimate } from '@/lib/nowcast-history';
import type { UpcomingFixture } from '@/lib/utils/football-data-loader';
import type { LigaPrediction } from '@/types/football';

interface Base { title: string; note: string; source: string; alt: string }
/** What the nowcast's figures are, over every table of them: an image travels without the post's words. */
const IF_TODAY = 'Se as legislativas fossem hoje';
export interface ChangeColumns { label: string; since: string | null; election: string }
export interface SeatRow { party: string; name: string; color: string; seats: number; lo: number; hi: number; before: number | null; change: string | null; sinceElection: string }
export interface VoteRow { party: string; name: string; color: string; votes: number; before: number | null; change: string | null; sinceElection: string }
export interface TrendLine { party: string; name: string; color: string; values: number[]; end: string; change: string }
export interface ClubRow { team: string; name: string; color: string; p: number; before: number | null; now: string; change: string }
export interface GameRow { home: string; away: string; homeGoals: number; awayGoals: number; gave: string | null }
export interface FixtureRow { label: string; when: string; p: [number, number, number]; featured: boolean }

export type PostImage =
  | Base & { kind: 'seats'; columns: ChangeColumns; rows: SeatRow[] }
  | Base & { kind: 'votes'; columns: ChangeColumns; rows: VoteRow[] }
  | Base & { kind: 'trend'; dates: string[]; lines: TrendLine[]; polls: Array<{ date: string; party: string; share: number }>; from: string; to: string; label: string }
  | Base & { kind: 'hundred'; groups: Array<{ name: string; color: string; count: number }> }
  | Base & { kind: 'map'; before: PartyMap; now: PartyMap }
  | Base & { kind: 'round'; clubs: ClubRow[]; clubsNote: string; games: GameRow[] }
  | Base & { kind: 'chances'; clubs: Array<ClubRow & { game: string | null }>; max: number }
  | Base & { kind: 'table'; rows: Array<{ team: string; name: string; color: string; points: number; end: number; change: string }> }
  | Base & { kind: 'fixtures'; games: FixtureRow[]; stake: string[] }
  | Base & { kind: 'duel'; label: string; outcomes: Array<{ label: string; shares: Array<{ name: string; color: string; p: number; value: string }> }> };

/** Every municipality's party (by its code in the site's map) and how many each party has. */
export interface PartyMap { label: string; places: Record<string, string>; counts: Array<{ name: string; color: string; count: number }> }

const PARTY_GREY = '#8a8a8a';
export const partyColor = (party: string) => (partyColors as Record<string, string>)[party] ?? PARTY_GREY;
const clubColor = (team: string) => ligaTeamColors[team] ?? PARTY_GREY;
const Club = (team: string) => { const s = teamWithArticle(team); return s.charAt(0).toUpperCase() + s.slice(1); };

/** "+3", "−1,8", "=": a change beside its figure. Votes and points carry one decimal. */
export function change(now: number, before: number, digits = 0): string {
  const scale = 10 ** digits;
  const diff = (Math.round(now * scale) - Math.round(before * scale)) / scale;
  return diff === 0 ? '=' : formatSigned(diff, 'pt', digits);
}

/** The change between two chances as they are printed: whole points from 10% up, one decimal when either is below. */
export function chanceChange(now: number, before: number): string {
  if (formatPercent(now, 'pt') === formatPercent(before, 'pt')) return '=';
  return Math.min(now, before) >= 0.0995 ? change(100 * now, 100 * before) : change(100 * now, 100 * before, 1);
}

const WORDS = ['zero', 'um', 'dois', 'três'] as const;
const WORDS_EN = ['zero', 'one', 'two', 'three'] as const;
const deputies = (n: number) => `${WORDS[n] ?? n} ${n === 1 ? 'deputado' : 'deputados'}`;

/* ----------------------------------------------------------- nowcast --- */

/** The latest published estimate made before the newest poll of `today` came in: what an update is compared with. */
export function lastEstimate(history: readonly PastEstimate[], today: PastEstimate): PastEstimate | null {
  const past = history.filter(e => e.date < today.date).sort((a, b) => b.date.localeCompare(a.date));
  return past.find(e => e.last_poll < today.last_poll) ?? past[0] ?? null;
}

const inOrder = (e: PastEstimate) => Object.entries(e.parties)
  .map(([party, f]) => ({ party, seats: f.seats[0], votes: f.votes[0] }))
  .sort((a, b) => b.seats - a.seats || b.votes - a.votes);

/** A party's move between two estimates that is worth the headline. */
export const SEATS_MOVED = 4;

/**
 * The seats' headline: a new party in front, a tie, a party that moved, how close the first two
 * are. `turn` alternates the quiet weeks between the distance and the change since the election.
 */
export function seatsTitle(now: PastEstimate, before: PastEstimate | null, election: Readonly<Record<string, number>>, year: string, locale: NowcastLocale = 'pt', turn = 0): string {
  const pt = locale === 'pt';
  const rows = inOrder(now);
  const [a, b] = rows;
  const gap = a.seats - b.seats;
  const old = before ? inOrder(before) : null;
  if (old && gap > 0 && old[0].seats > old[1].seats && old[0].party !== a.party) {
    return pt ? `${Art(a.party)} passa para a frente, com ${a.seats} deputados` : `${partyName(a.party)} takes the lead with ${a.seats} seats`;
  }
  const moved = old && rows
    .map(r => ({ ...r, by: r.seats - (before!.parties[r.party]?.seats[0] ?? r.seats) }))
    .sort((x, y) => Math.abs(y.by) - Math.abs(x.by))[0];
  if (moved && Math.abs(moved.by) >= SEATS_MOVED) {
    return pt
      ? `${Art(moved.party)} ${moved.by > 0 ? 'sobe' : 'desce'} para ${moved.seats} deputados`
      : `${partyName(moved.party)} ${moved.by > 0 ? 'rises' : 'falls'} to ${moved.seats} seats`;
  }
  const since = rows.map(r => ({ ...r, by: r.seats - (election[r.party] ?? r.seats) })).sort((x, y) => Math.abs(y.by) - Math.abs(x.by))[0];
  if (turn % 2 === 1 && since && Math.abs(since.by) >= 10) {
    return pt
      ? `${Art(since.party)} teria ${since.by > 0 ? 'mais' : 'menos'} ${Math.abs(since.by)} deputados do que em ${year}`
      : `${partyName(since.party)} would have ${Math.abs(since.by)} ${since.by > 0 ? 'more' : 'fewer'} seats than in ${year}`;
  }
  if (gap === 0) return pt ? `${partyName(a.party)} e ${partyName(b.party)} empatam com ${a.seats} deputados` : `${partyName(a.party)} and ${partyName(b.party)} are tied on ${a.seats} seats`;
  if (gap <= 3) return pt ? `${Art(b.party)} fica a ${deputies(gap)} ${deArt(a.party)}` : `${partyName(b.party)} is ${WORDS_EN[gap]} ${gap === 1 ? 'seat' : 'seats'} behind ${partyName(a.party)}`;
  return pt ? `${Art(a.party)} lidera com mais ${gap} deputados do que ${art(b.party)}` : `${partyName(a.party)} leads ${partyName(b.party)} by ${gap} seats`;
}

/** The votes' headline: the distance between the first two, as a newspaper rounds it. */
export function votesTitle(now: PastEstimate): string {
  const [a, b] = Object.entries(now.parties).map(([party, f]) => ({ party, votes: f.votes[0] })).sort((x, y) => y.votes - x.votes);
  const gap = Math.round(10 * (a.votes - b.votes)) / 10;
  if (gap === 0) return `${partyName(a.party)} e ${partyName(b.party)} estão empatados em votos`;
  const words = Math.abs(gap - Math.round(gap)) < 0.05 ? aboutPoints(Math.round(gap), 'pt') : aboutPoints(gap, 'pt');
  return `${words.charAt(0).toUpperCase()}${words.slice(1)} ${words.endsWith('ponto') ? 'separa' : 'separam'} ${art(a.party)} ${deArt(b.party)}`;
}

/** "o PS passou de 75 para 74 deputados, o Chega de 72 para 73 e a AD mantém 64": the three largest, for the text. */
export function seatChanges(now: PastEstimate, before: PastEstimate): string {
  let said = false;
  return andList(inOrder(now).slice(0, 3).map(r => {
    const old = before.parties[r.party]?.seats[0] ?? r.seats;
    const unit = said ? '' : ' deputados';
    said = true;
    return old === r.seats ? `${art(r.party)} mantém ${unit ? 'os ' : ''}${r.seats}${unit}` : `${art(r.party)} passou de ${old} para ${r.seats}${unit}`;
  }), 'pt');
}

export interface NowcastFigures {
  today: PastEstimate;
  before: PastEstimate | null;
  /** The last election: its year, the seats and the vote shares on the model's base (0 to 1). */
  year: string;
  seats2025: Readonly<Record<string, number>>;
  votes2025: Readonly<Record<string, number>>;
}

const shortDay = (iso: string) => formatElectionShortDate(iso, 'pt').replace(/ \d{4}$/, '');
const pollsSource = (e: PastEstimate) => `${formatElectionNumber(e.polls, 'pt')} sondagens, até ${formatElectionShortDate(e.last_poll, 'pt')}`;

export function seatsImage({ today, before, year, seats2025 }: NowcastFigures, turn = 0): PostImage {
  const rows = inOrder(today).map(({ party, seats }): SeatRow => {
    const [, lo, hi] = today.parties[party].seats;
    const old = before?.parties[party]?.seats[0];
    const then = seats2025[party] ?? null;
    return { party, name: partyName(party), color: partyColor(party), seats, lo, hi, before: then, change: old === undefined ? null : change(seats, old), sinceElection: then === null ? '' : change(seats, then) };
  });
  const title = seatsTitle(today, before, seats2025, year, 'pt', turn);
  return {
    kind: 'seats', title, columns: { label: IF_TODAY, since: before ? shortDay(before.date) : null, election: year }, rows,
    note: `Margem de 90%. O quadrado preto é ${year}. A maioria são 116.`,
    source: pollsSource(today),
    alt: `${title}. Deputados se as legislativas fossem hoje: ${andList(rows.map(r => `${r.name} ${r.seats}`), 'pt')}.${before ? ` A tabela mostra a mudança desde a estimativa de ${shortDay(before.date)} e desde as eleições de ${year}.` : ''}`,
  };
}

export function votesImage({ today, before, year, votes2025 }: NowcastFigures): PostImage {
  const rows = Object.entries(today.parties).map(([party, f]): VoteRow => {
    const votes = f.votes[0];
    const old = before?.parties[party]?.votes[0];
    const then = votes2025[party] === undefined ? null : 100 * votes2025[party];
    return { party, name: partyName(party), color: partyColor(party), votes, before: then, change: old === undefined ? null : change(votes, old, 1), sinceElection: then === null ? '' : change(votes, then, 1) };
  }).sort((a, b) => b.votes - a.votes);
  const title = votesTitle(today);
  return {
    kind: 'votes', title, columns: { label: IF_TODAY, since: before ? shortDay(before.date) : null, election: year }, rows,
    note: `Percentagens entre os oito maiores partidos. O traço preto é o resultado de ${year}.`,
    source: pollsSource(today),
    alt: `${title}. Votos se as legislativas fossem hoje: ${andList(rows.map(r => `${r.name} ${formatElectionNumber(r.votes, 'pt', 1)}%`), 'pt')}.`,
  };
}

/** The three largest parties' lines since the election, over every poll. */
export function trendImage({ today, year, votes2025 }: NowcastFigures, trend: NowcastFile['trend'], polls: ReadonlyArray<{ date: string; party: string; share: number }>, locale: NowcastLocale = 'pt'): PostImage {
  const largest = Object.entries(today.parties).sort((a, b) => b[1].votes[0] - a[1].votes[0]).slice(0, 3).map(([p]) => p);
  const lines = largest.map((party): TrendLine => {
    const votes = today.parties[party].votes[0];
    const diff = votes - 100 * (votes2025[party] ?? votes / 100);
    const rounded = Math.round(10 * diff) / 10;
    return { party, name: partyName(party), color: partyColor(party), values: trend.parties[party].mean, end: `${formatElectionNumber(votes, locale, 1)}%`, change: rounded === 0 ? '=' : formatSigned(rounded, locale, 1) };
  });
  const title = trendTitle(Object.entries(today.parties).map(([party, f]) => ({ party, change: f.votes[0] - 100 * (votes2025[party] ?? f.votes[0] / 100) })), year, locale);
  const month = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString(locale === 'pt' ? 'pt-PT' : 'en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  return {
    kind: 'trend', title, dates: [...trend.dates], lines, polls: polls.filter(p => largest.includes(p.party)),
    label: locale === 'pt' ? `${IF_TODAY}, em % dos votos` : 'If the election were today, % of the vote',
    from: month(trend.dates[0]), to: month(trend.dates.at(-1)!),
    note: `Cada quadrado claro é uma sondagem. Mudança em pontos desde ${year}.`,
    source: pollsSource(today),
    alt: `${title}. Linhas dos três maiores partidos desde as eleições de ${year}: ${andList(lines.map(l => `${l.name} ${l.end} (${l.change})`), locale)}.`,
  };
}

/** One hundred possible results, by who comes first. */
export function hundredImage(today: PastEstimate, hundred: HundredOutcomes): PostImage {
  const title = hundredTitle(hundred, 'pt');
  const groups = [
    ...hundred.first.map(f => ({ name: partyName(f.party), color: partyColor(f.party), count: f.count })),
    ...(hundred.tie > 0 ? [{ name: hundred.tie === 1 ? 'empate' : 'empates', color: '#c4c4c4', count: hundred.tie }] : []),
  ];
  return {
    kind: 'hundred', title, groups,
    note: 'Resultados possíveis das legislativas, consoante quem elege mais deputados.',
    source: pollsSource(today),
    alt: `${title}.`,
  };
}

/** Who won each municipality at the last election and who is ahead now. */
export function mapImage(today: PastEstimate, rows: ReadonlyArray<{ code: string; before: { party: string }; now: { party: string } | null }>, year: string, title: string): PostImage | null {
  if (rows.some(r => !r.now)) return null;
  const map = (label: string, pick: (r: (typeof rows)[number]) => string): PartyMap => {
    const count = new Map<string, number>();
    for (const r of rows) count.set(pick(r), (count.get(pick(r)) ?? 0) + 1);
    return {
      label,
      places: Object.fromEntries(rows.map(r => [r.code, partyColor(pick(r))])),
      counts: [...count].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([party, n]) => ({ name: partyName(party), color: partyColor(party), count: n })),
    };
  };
  const before = map(year, r => r.before.party);
  const now = map('Se fosse hoje', r => r.now!.party);
  return {
    kind: 'map', title, before, now, note: 'O partido mais votado nas legislativas em cada concelho.', source: pollsSource(today),
    alt: `${title}. Dois mapas dos concelhos. Hoje: ${andList(now.counts.map(c => `${c.name} em ${c.count}`), 'pt')}.`,
  };
}

/**
 * The second image of a nowcast post. Percentages come every other time; between them the drawings
 * take turns, so two posts in a row never look alike. `turn` counts the nowcast posts already made.
 */
export function secondImage<T>(options: { votes: T; trend: T; map: T | null; hundred: T | null }, turn: number): T {
  if (turn % 2 === 0) return options.votes;
  const others = [options.trend, options.map, options.hundred].filter((o): o is T => o !== null);
  return others[((turn - 1) / 2) % others.length];
}

/* -------------------------------------------------------------- Liga --- */

type Result = { home: string; away: string; home_goals: number; away_goals: number };
/** A game of the round, with the chances frozen before it when they were published in time. */
export type PlayedGame = Result & { kickoff: string | null; p_home: number | null; p_draw: number | null; p_away: number | null };
const gameOf = (results: readonly Result[], team: string) => results.find(g => g.home === team || g.away === team);
const outcomeOf = (g: Result, team: string) => {
  const diff = (g.home_goals - g.away_goals) * (g.home === team ? 1 : -1);
  return diff > 0 ? 'win' : diff < 0 ? 'loss' : 'draw';
};
const VERBS = { win: ['ganhou', 'ganharam'], draw: ['empatou', 'empataram'], loss: ['perdeu', 'perderam'] } as const;

/** The clubs a season's story is about: up to three with 1% or more of the title. */
export const contenders = (p: LigaPrediction) => [...p.table].sort((a, b) => b.p_champion - a.p_champion).filter(r => r.p_champion >= 0.01).slice(0, 3).map(r => r.team);

/** "Porto e Benfica ganharam, o Sporting empatou": what the contenders did in the round. */
export function roundTitle(teams: readonly string[], results: readonly Result[], matchday: number): string {
  const played = teams.flatMap(team => { const g = gameOf(results, team); return g ? [{ team, how: outcomeOf(g, team), game: g }] : []; });
  if (played.length === 0) return `Os resultados da jornada ${matchday}`;
  const said: string[] = [];
  // Two of them played each other: that game is the news.
  const duel = played.find(a => played.some(b => b !== a && b.game === a.game));
  let rest = played;
  if (duel) {
    const other = played.find(b => b !== duel && b.game === duel.game)!;
    const [winner, loser] = duel.how === 'loss' ? [other, duel] : [duel, other];
    said.push(duel.how === 'draw' ? `${teamDisplayName(duel.team)} e ${teamDisplayName(other.team)} empataram` : `${teamWithArticle(winner.team)} ganhou ${teamWithArticle(loser.team, 'a')}`);
    rest = played.filter(p => p !== duel && p !== other);
  }
  for (const how of ['win', 'draw', 'loss'] as const) {
    const group = rest.filter(p => p.how === how);
    if (group.length === 0) continue;
    const names = group.length === 1 ? teamWithArticle(group[0].team) : andList(group.map(g => teamDisplayName(g.team)), 'pt');
    // "O Porto ganhou ao Sporting e o Benfica também ganhou".
    const also = how === 'win' && duel && duel.how !== 'draw' ? 'também ' : '';
    said.push(`${names} ${also}${VERBS[how][group.length === 1 ? 0 : 1]}`);
  }
  const text = andList(said, 'pt');
  const tail = said.length === 1 ? ` na jornada ${matchday}` : '';
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}${tail}`;
}

function clubRows(prediction: LigaPrediction, previous: LigaPrediction | null, teams: readonly string[], metric: 'p_champion' | 'p_relegation'): ClubRow[] {
  const now = new Map(prediction.table.map(r => [r.team, r[metric]]));
  const old = new Map((previous?.table ?? []).map(r => [r.team, r[metric]]));
  return teams.map(team => {
    const p = now.get(team)!;
    const before = old.get(team) ?? null;
    return { team, name: teamDisplayName(team), color: clubColor(team), p, before, now: formatPercent(p, 'pt'), change: before === null ? '' : chanceChange(p, before) };
  });
}

const afterRound = (p: LigaPrediction) => `Liga Portugal, depois da jornada ${p.matchday}`;

/** A round in one image: the title race, every result and the chance the forecast had given it. */
export function roundImage(prediction: LigaPrediction, previous: LigaPrediction | null, games: readonly PlayedGame[]): PostImage {
  const md = prediction.matchday;
  const teams = contenders(prediction);
  const clubs = clubRows(prediction, previous, teams, 'p_champion');
  const title = roundTitle(teams, games, md);
  const rows = [...games].sort((a, b) => (a.kickoff ?? '').localeCompare(b.kickoff ?? '')).map((g): GameRow => {
    const p = g.home_goals > g.away_goals ? g.p_home : g.home_goals < g.away_goals ? g.p_away : g.p_draw;
    return { home: teamDisplayName(g.home), away: teamDisplayName(g.away), homeGoals: g.home_goals, awayGoals: g.away_goals, gave: p === null ? null : formatPercent(p, 'pt') };
  });
  return {
    kind: 'round', title, clubs, games: rows,
    clubsNote: previous ? `Hipóteses de ser campeão e mudança desde a jornada ${previous.matchday}, em pontos` : 'Hipóteses de ser campeão',
    note: '', source: games.some(g => g.kickoff) ? `Liga Portugal, ${formatDateSpan(games.map(g => g.kickoff), 'pt', { short: true })}` : `Liga Portugal, jornada ${md}`,
    alt: `${title}. Hipóteses de título: ${andList(clubs.map(c => `${c.name} ${c.now}`), 'pt')}. Resultados: ${rows.map(g => `${g.home} ${g.homeGoals}–${g.awayGoals} ${g.away}`).join(', ')}.`,
  };
}

const largest = (rows: readonly ClubRow[]) => [...rows].filter(r => r.before !== null).sort((a, b) => Math.abs(b.p - b.before!) - Math.abs(a.p - a.before!))[0];
/** A change that earns its own drawing after a round: three points. */
export const BIG_MOVE = 0.03;

export function titleRaceTitle(clubs: readonly ClubRow[]): string {
  const [leader] = clubs;
  const oldLeader = clubs.every(c => c.before !== null) ? [...clubs].sort((a, b) => b.before! - a.before!)[0] : leader;
  if (oldLeader.team !== leader.team) return `${Club(leader.team)} passa a favorito ao título, com ${leader.now}`;
  const moved = clubs.filter(c => c.change !== '=' && c.change !== '').sort((a, b) => Math.abs(b.p - b.before!) - Math.abs(a.p - a.before!)).slice(0, 2).sort((a, b) => b.p - a.p);
  if (moved.length === 0) return `${Club(leader.team)} continua com ${leader.now} de hipóteses de título`;
  const say = (c: ClubRow, first: boolean) => `${first ? Club(c.team) : teamWithArticle(c.team)} ${c.p > c.before! ? 'sobe' : 'desce'} para ${c.now}${first ? ' de hipóteses de título' : ''}`;
  return moved.map((c, i) => say(c, i === 0)).join(' e ');
}

/** The title race with each contender's game and the change since the round before. */
export function titleImage(prediction: LigaPrediction, previous: LigaPrediction | null): PostImage {
  const clubs = clubRows(prediction, previous, contenders(prediction), 'p_champion');
  const title = titleRaceTitle(clubs);
  const results = (prediction.matchday_results ?? []) as Result[];
  return {
    kind: 'chances', title, max: 1,
    clubs: clubs.map(c => { const g = gameOf(results, c.team); return { ...c, game: g ? `${teamDisplayName(g.home)} ${g.home_goals}–${g.away_goals} ${teamDisplayName(g.away)}` : null }; }),
    note: previous ? `Hipóteses de ser campeão. O traço preto é a jornada ${previous.matchday}.` : 'Hipóteses de ser campeão.',
    source: afterRound(prediction),
    alt: `${title}. Hipóteses de ser campeão: ${andList(clubs.map(c => `${c.name} ${c.now}${c.change && c.change !== '=' ? ` (${c.change})` : ''}`), 'pt')}.`,
  };
}

/** The clubs most at risk of finishing 17th or 18th. */
export function relegationImage(prediction: LigaPrediction, previous: LigaPrediction | null): PostImage {
  const teams = [...prediction.table].sort((a, b) => b.p_relegation - a.p_relegation).filter(r => r.p_relegation >= 0.01).slice(0, 7).map(r => r.team);
  const clubs = clubRows(prediction, previous, teams, 'p_relegation');
  const mover = largest(clubs);
  const title = mover && Math.abs(mover.p - mover.before!) >= BIG_MOVE
    ? `${Club(mover.team)} ${mover.p > mover.before! ? 'sobe' : 'baixa'} para ${mover.now} no risco de descer`
    : `${Club(clubs[0].team)} tem ${clubs[0].now} de hipóteses de descer`;
  return {
    kind: 'chances', title, max: Math.max(...clubs.map(c => Math.max(c.p, c.before ?? 0))), clubs: clubs.map(c => ({ ...c, game: null })),
    note: `Descer é acabar em 17.º ou 18.º.${previous ? ` O traço preto é a jornada ${previous.matchday}.` : ''}`,
    source: afterRound(prediction),
    alt: `${title}. Hipóteses de descer: ${andList(clubs.map(c => `${c.name} ${c.now}`), 'pt')}.`,
  };
}

/** The table as it should end, with the points each club has now. */
export function tableImage(prediction: LigaPrediction, previous: LigaPrediction | null): PostImage {
  const now = new Map((prediction.actual_standings ?? []).map(r => [r.team, r.points]));
  const old = new Map((previous?.table ?? []).map(r => [r.team, r.mean_pts]));
  const rows = [...prediction.table].sort((a, b) => b.mean_pts - a.mean_pts).map(r => ({
    team: r.team, name: teamDisplayName(r.team), color: clubColor(r.team), points: now.get(r.team) ?? 0, end: Math.round(r.mean_pts),
    change: old.has(r.team) ? change(r.mean_pts, old.get(r.team)!, 1) : '',
  }));
  const [a, b] = rows;
  const title = `${Club(a.team)} deve acabar com ${a.end} pontos e ${teamWithArticle(b.team)} com ${b.end}`;
  return {
    kind: 'table', title, rows,
    note: `Média de pontos no fim da época.${previous ? ` Mudança desde a jornada ${previous.matchday}.` : ''}`,
    source: afterRound(prediction),
    alt: `${title}. Classificação prevista: ${rows.map((r, i) => `${i + 1}.º ${r.name} ${r.end}`).join(', ')}.`,
  };
}

/** After a round: the round itself, then whatever moved most (the title, the relegation or, in a quiet round, the final table). */
export function roundImages(prediction: LigaPrediction, previous: LigaPrediction | null, games: readonly PlayedGame[]): PostImage[] {
  const move = (metric: 'p_champion' | 'p_relegation') => {
    const top = largest(clubRows(prediction, previous, prediction.table.map(r => r.team), metric));
    return top ? Math.abs(top.p - top.before!) : 0;
  };
  const second = move('p_champion') >= BIG_MOVE ? titleImage : move('p_relegation') >= BIG_MOVE ? relegationImage : tableImage;
  return [roundImage(prediction, previous, games), second(prediction, previous)];
}

const BIG_THREE = ['Porto', 'Benfica', 'Sporting CP'];
const isPair = (f: Pick<UpcomingFixture, 'home' | 'away'>, a: string, b: string) => (f.home === a && f.away === b) || (f.home === b && f.away === a);
/** "dérbi" (Benfica and Sporting), "clássico" (either of them and Porto), or neither. */
export const bigGame = (f: Pick<UpcomingFixture, 'home' | 'away'>): 'dérbi' | 'clássico' | null =>
  (isPair(f, 'Benfica', 'Sporting CP') ? 'dérbi' : BIG_THREE.includes(f.home) && BIG_THREE.includes(f.away) ? 'clássico' : null);

/** The game of the round that moves a club's title or relegation chance the most; a derby or a clássico comes first. */
export function featuredGame(games: readonly UpcomingFixture[]): UpcomingFixture | null {
  const weight = (f: UpcomingFixture) => (bigGame(f) ? 10 : 0) + (clubStake(f.scenario)?.spread ?? 0) + (clubStake(f.scenario)?.metric === 'p_champion' ? 0.1 : 0);
  const best = [...games].sort((a, b) => weight(b) - weight(a))[0];
  return best && weight(best) > 0 ? best : null;
}

export function fixturesTitle(featured: UpcomingFixture | null, matchday: number): string {
  if (!featured) return `Os jogos da jornada ${matchday}`;
  const big = bigGame(featured);
  if (big) return `O ${big} é o jogo da jornada ${matchday}`;
  const stake = clubStake(featured.scenario)!;
  return `O jogo ${teamWithArticle(stake.team, 'de')} é o que mais pesa ${stake.metric === 'p_champion' ? 'no título' : 'na descida'}`;
}

/** What the featured game does to the club it moves most, in two short lines: "Passa a ter 39% se ganhar, 27% se empatar e 21% se perder." */
export function stakeLines(featured: UpcomingFixture | null, chanceNow: (team: string, metric: 'p_champion' | 'p_relegation') => number): string[] {
  const stake = featured && clubStake(featured.scenario);
  if (!featured || !stake) return [];
  const pct = (p: number) => formatPercent(p, 'pt');
  const now = pct(chanceNow(stake.team, stake.metric));
  return [
    `${Club(stake.team)} tem ${now} de ${stake.metric === 'p_champion' ? 'hipóteses de título' : 'risco de descer'}.`,
    `Passa a ter ${pct(stake.win)} se ganhar, ${pct(stake.draw)} se empatar e ${pct(stake.lose)} se perder.`,
  ];
}

/** The round to come: every game with its three chances, and what the big one decides. */
export function fixturesImage(prediction: LigaPrediction, games: readonly UpcomingFixture[], matchday: number): PostImage {
  const featured = featuredGame(games);
  const title = fixturesTitle(featured, matchday);
  const rows = [...games].filter(f => f.p_home !== null && f.p_draw !== null && f.p_away !== null)
    .sort((a, b) => (a.kickoff ?? '9').localeCompare(b.kickoff ?? '9'))
    .map((f): FixtureRow => ({
      label: matchLabel(teamDisplayName(f.home), teamDisplayName(f.away)),
      when: formatKickoffShort(f.kickoff, 'pt', { confirmed: f.kickoffConfirmed }),
      p: [f.p_home!, f.p_draw!, f.p_away!], featured: f === featured,
    }));
  const row = (team: string) => prediction.table.find(r => r.team === team)!;
  return {
    kind: 'fixtures', title, games: rows, stake: stakeLines(featured, (team, metric) => row(team)[metric]),
    note: '', source: `Liga Portugal, jornada ${matchday}, em %`,
    alt: `${title}. Hipóteses de vitória em casa, empate e vitória fora: ${rows.map(g => `${g.label} ${g.p.map(p => formatPercent(p, 'pt')).join(', ')}`).join('; ')}.`,
  };
}

/** A title duel: who is champion after each result, for the contenders. Null when the forecast has no such figures. */
export function duelImage(prediction: LigaPrediction, game: UpcomingFixture): PostImage | null {
  const teams = [...new Set([...contenders(prediction), game.home, game.away])];
  const by = game.scenario?.conditionals;
  const outcomes = ([['H', `Se ganhar ${teamWithArticle(game.home)}`], ['D', 'Se empatarem'], ['A', `Se ganhar ${teamWithArticle(game.away)}`]] as const).map(([key, label]) => ({
    label,
    shares: teams.map(team => ({ name: teamDisplayName(team), color: clubColor(team), p: by?.[key]?.teams?.[team]?.p_champion ?? NaN })).map(s => ({ ...s, value: formatPercent(s.p, 'pt') })),
  }));
  if (outcomes.some(o => o.shares.some(s => !Number.isFinite(s.p)))) return null;
  const stake = clubStake(game.scenario);
  if (!stake || stake.metric !== 'p_champion') return null;
  const other = game.home === stake.team ? game.away : game.home;
  const title = `Se ganhar ${teamWithArticle(other, 'a')}, ${teamWithArticle(stake.team)} passa a ter ${formatPercent(stake.win, 'pt')} de hipóteses de título`;
  return {
    kind: 'duel', title, label: 'Hipóteses de ser campeão, conforme o resultado', outcomes, note: '',
    source: `${matchLabel(teamDisplayName(game.home), teamDisplayName(game.away))}, ${formatKickoffShort(game.kickoff, 'pt', { confirmed: game.kickoffConfirmed })}`,
    alt: `${title}. Hipóteses de ser campeão: ${outcomes.map(o => `${o.label.charAt(0).toLowerCase()}${o.label.slice(1)}, ${andList(o.shares.map(s => `${s.name} ${s.value}`), 'pt')}`).join('; ')}.`,
  };
}
