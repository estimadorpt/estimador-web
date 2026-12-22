/**
 * The homepage's Liga block: for each club the one race it is in, matchday by matchday, in
 * sentences written once at build time. Pure functions over the published forecasts; the
 * client component only picks a club and draws the lines.
 */
import { ligaTeamSlugs, teamColorOnPaper, teamDisplayName, teamWithArticle } from '@/lib/config/football';
import { formatKickoffShort, formatPercent, formatShortDate, matchLabel } from '@/lib/football-format';
import { TITLE_DEFAULT_FROM } from '@/lib/football-scenarios';
import { clubStake, stakeSentence, type ClubStake } from '@/lib/football-stakes';
import { forecastCoverage, forecastStatusInput } from '@/lib/football-status';
import type { UpcomingFixture } from '@/lib/utils/football-data-loader';
import type { LigaPrediction } from '@/types/football';

/** A club out of the title race is read on relegation from this chance; the rest on a top-half finish. */
export const RELEGATION_STORY_FROM = 0.05;
/** The clubs drawn before the reader picks one. */
const LEADERS = 3;
const TOP_HALF = 9;

export type LigaRace = 'title' | 'relegation' | 'half';

export interface HomeGame {
  slug: string;
  /** "Porto – Benfica". */
  label: string;
  /** "sáb. 3 jan., 20:30"; the day alone while the hour is not confirmed. */
  when: string;
  kickoff: string;
  confirmed: boolean;
  stake: string;
}

export interface HomeClub {
  slug: string;
  name: string;
  colour: string;
  race: LigaRace;
  /** The chance in its race after each forecast, in `matchdays` order. */
  series: number[];
  /** The chance now, as printed. */
  now: string;
  title: string;
  /** "Previsão de 21 dez., com 7 dos 9 jogos da jornada 15 disputados. Na anterior tinha 63%." */
  note: string;
  link: string;
  game: HomeGame | null;
}

export interface HomeLiga {
  matchdays: number[];
  /** Every club, alphabetical. */
  clubs: HomeClub[];
  /** Slugs of the clubs drawn by default, the favourite first. */
  leaders: string[];
  /** The next game that moves the title most, for a reader with no club chosen. */
  game: HomeGame | null;
}

const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** The race that tells a club's season: the title from 1%, relegation from 5%, else the top half. */
export function clubRace(probs: { p_champion: number; p_relegation: number }): LigaRace {
  if (probs.p_champion >= TITLE_DEFAULT_FROM) return 'title';
  return probs.p_relegation >= RELEGATION_STORY_FROM ? 'relegation' : 'half';
}

function chanceIn(race: LigaRace, team: string, prediction: LigaPrediction): number | null {
  const row = prediction.table.find(r => r.team === team);
  if (!row) return null;
  if (race === 'title') return row.p_champion;
  if (race === 'relegation') return row.p_relegation;
  const places = prediction.position_probs?.[team];
  // The shares are rounded in the file, so a certain top half can add up to a hair over one.
  return places ? Math.min(1, places.slice(0, TOP_HALF).reduce((sum, p) => sum + p, 0)) : null;
}

/** A percentage inside a sentence: "66%", "mais de 99%", "menos de 0,1%". */
export function percentWords(p: number, locale: string): string {
  const text = formatPercent(p, locale);
  if (text.startsWith('>')) return `${locale === 'en' ? 'over' : 'mais de'} ${text.slice(1)}`;
  if (text.startsWith('<')) return `${locale === 'en' ? 'under' : 'menos de'} ${text.slice(1)}`;
  return text;
}

function raceTitle(team: string, race: LigaRace, p: number, locale: string): string {
  const chance = percentWords(p, locale);
  if (locale === 'en') {
    const what = { title: 'chance of the title', relegation: 'chance of going down', half: 'chance of a top-half finish' }[race];
    return `${teamDisplayName(team)}’s ${what} is ${chance}`;
  }
  const what = { title: 'ser campeão', relegation: 'descer', half: 'acabar na primeira metade' }[race];
  return `${cap(teamWithArticle(team))} tem ${chance} de hipóteses de ${what}`;
}

function game(fixture: UpcomingFixture, stake: ClubStake | null, locale: string, club?: string): HomeGame | null {
  if (!fixture.kickoff) return null;
  const quiet = club
    ? (locale === 'en' ? `Little at stake for ${teamDisplayName(club)}, whatever the result.` : `Pouco em jogo para ${teamWithArticle(club)}, seja qual for o resultado.`)
    : '';
  return {
    slug: fixture.slug,
    label: matchLabel(teamDisplayName(fixture.home), teamDisplayName(fixture.away)),
    when: formatKickoffShort(fixture.kickoff, locale, { confirmed: fixture.kickoffConfirmed }),
    kickoff: fixture.kickoff,
    confirmed: fixture.kickoffConfirmed,
    stake: stake ? stakeSentence(stake, locale) : quiet,
  };
}

/** Everything the block shows, from the season's forecasts (oldest first) and the games to come. Null without a forecast. */
export function homeLiga(history: readonly LigaPrediction[], fixtures: readonly UpcomingFixture[], locale: string): HomeLiga | null {
  const latest = history.at(-1);
  if (!latest || latest.table.length === 0) return null;
  const pt = locale !== 'en';
  const previous = history.at(-2);
  const coverage = forecastCoverage(forecastStatusInput(latest, [...fixtures]), locale);
  const made = pt ? `Previsão de ${formatShortDate(latest.timestamp, locale)}, ${coverage}.` : `Forecast of ${formatShortDate(latest.timestamp, locale)}, ${coverage}.`;
  const dated = fixtures.filter(f => f.kickoff).sort((a, b) => a.kickoff!.localeCompare(b.kickoff!));

  const clubs = latest.table
    .flatMap((row): HomeClub[] => {
      const slug = ligaTeamSlugs[row.team];
      if (!slug) return [];
      const race = clubRace(row);
      const chances = history.map(p => chanceIn(race, row.team, p));
      const p = chances.at(-1);
      if (p == null || chances.some(c => c == null)) return [];
      const now = formatPercent(p, locale);
      const before = previous ? chances.at(-2)! : null;
      const change = before == null ? ''
        : formatPercent(before, locale) === now ? (pt ? ' O mesmo que na anterior.' : ' The same as in the one before.')
        : (pt ? ` Na anterior, ${teamWithArticle(row.team)} tinha ${percentWords(before, locale)}.` : ` The one before gave ${teamDisplayName(row.team)} ${percentWords(before, locale)}.`);
      const next = dated.find(f => f.home === row.team || f.away === row.team);
      return [{
        slug,
        name: teamDisplayName(row.team),
        colour: teamColorOnPaper(row.team),
        race,
        series: (chances as number[]).map(c => Math.round(c * 1000) / 1000),
        now,
        title: raceTitle(row.team, race, p, locale),
        note: `${made}${change}`,
        link: pt ? `Ver tudo sobre ${teamWithArticle(row.team)}` : `Everything on ${teamDisplayName(row.team)}`,
        game: next ? game(next, clubStake(next.scenario, { only: row.team }), locale, row.team) : null,
      }];
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'pt'));

  const favourites = [...latest.table].sort((a, b) => b.p_champion - a.p_champion).slice(0, LEADERS);
  const leaders = favourites.filter((r, i) => i === 0 || r.p_champion >= TITLE_DEFAULT_FROM).map(r => ligaTeamSlugs[r.team]).filter(slug => clubs.some(c => c.slug === slug));
  if (leaders.length === 0) return null;

  const decisive = dated
    .map(f => ({ f, stake: clubStake(f.scenario) }))
    .filter(x => x.stake?.metric === 'p_champion')
    .sort((a, b) => b.stake!.spread - a.stake!.spread)[0];
  return {
    matchdays: history.map(p => p.matchday),
    clubs,
    leaders,
    game: decisive ? game(decisive.f, decisive.stake, locale) : null,
  };
}

/** Label heights near their lines' ends, in order and never closer than LABEL_GAP, inside the plot. */
export function spreadLabels(ends: readonly number[], gap: number, lowest: number): number[] {
  const order = ends.map((y, i) => ({ y, i })).sort((a, b) => a.y - b.y);
  for (let k = 1; k < order.length; k++) order[k].y = Math.max(order[k].y, order[k - 1].y + gap);
  for (let k = order.length - 1; k >= 0; k--) order[k].y = Math.min(order[k].y, k === order.length - 1 ? lowest : order[k + 1].y - gap);
  const out: number[] = [];
  for (const { y, i } of order) out[i] = y;
  return out;
}

/** Matchdays marked under the chart: the first, then every five (every ten once the season is long). */
export function matchdayTicks(last: number): number[] {
  const step = last > 20 ? 10 : 5;
  const ticks = [1];
  for (let j = step; j <= last; j += step) ticks.push(j);
  return ticks.filter(j => j <= last);
}
