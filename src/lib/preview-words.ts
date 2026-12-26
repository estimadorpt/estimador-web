/**
 * The headlines of the link previews that no page has as its own: a club, a game, a player and
 * the site itself. A preview is read at the width of a phone, beside a title and an address, so
 * each one is a short sentence. Everything else takes the headline of its page.
 */
import { teamDisplayName, teamWithArticle } from '@/lib/config/football';
import { formatOrdinal } from '@/lib/football-format';
import { percentWords, RELEGATION_STORY_FROM } from '@/lib/home-liga';

export type PreviewLocale = 'pt' | 'en';
/** "a 29% chance", but "an 84% chance". */
const aChance = (p: number) => { const words = percentWords(p, 'en'); return `${/^(8|11%|18%)/.test(words) ? 'an' : 'a'} ${words} chance`; };
const cap = (s: string) => `${s.charAt(0).toUpperCase()}${s.slice(1)}`;

/** From here the title is a club's story; under it, where it is likeliest to finish. */
const TITLE_STORY_FROM = 0.01;

/** A club's season in one sentence: the title, the drop or its likeliest place. */
export function clubHeadline(team: string, row: { p_champion: number; p_relegation: number }, places: readonly number[] | undefined, locale: PreviewLocale): string {
  const pt = locale === 'pt', name = pt ? cap(teamWithArticle(team)) : teamDisplayName(team);
  if (row.p_champion >= TITLE_STORY_FROM) return pt ? `${name} tem ${percentWords(row.p_champion, locale)} de hipóteses de ser campeão` : `${name} have ${aChance(row.p_champion)} of winning the title`;
  if (row.p_relegation >= RELEGATION_STORY_FROM) return pt ? `${name} tem ${percentWords(row.p_relegation, locale)} de risco de descer` : `${name} have ${aChance(row.p_relegation)} of going down`;
  if (!places?.length) return name;
  const place = places.indexOf(Math.max(...places)) + 1;
  return pt ? `O ${formatOrdinal(place, 'pt')} lugar é o mais provável para ${teamWithArticle(team)}` : `${name} are most likely to finish ${formatOrdinal(place, 'en')}`;
}

export type Chances = readonly [home: number, draw: number, away: number];

/** Two sides this close, or closer, have about the same chance. */
const LEVEL_WITHIN = 0.04;

/** A game to come: who is likelier to win it, and by how much. */
export function gameHeadline(home: string, away: string, [h, , a]: Chances, locale: PreviewLocale): string {
  const pt = locale === 'pt';
  if (Math.abs(h - a) <= LEVEL_WITHIN) {
    return pt
      ? `${teamDisplayName(home)} e ${teamDisplayName(away)} têm quase as mesmas hipóteses de ganhar`
      : `${teamDisplayName(home)} and ${teamDisplayName(away)} have almost the same chance of winning`;
  }
  const [better, other, p] = h > a ? [home, away, h] : [away, home, a];
  return pt
    ? `${cap(teamWithArticle(better))} tem ${percentWords(p, 'pt')} de hipóteses de ganhar ${teamWithArticle(other, 'a')}`
    : `${teamDisplayName(better)} have ${aChance(p)} of beating ${teamDisplayName(other)}`;
}

export interface PlayedOutcome { home_goals: number; away_goals: number }

/** What the forecast gave the result that happened, said under the score. */
export function gaveWords(home: string, away: string, played: PlayedOutcome, chances: Chances, locale: PreviewLocale): string {
  const diff = Math.sign(played.home_goals - played.away_goals), pt = locale === 'pt';
  if (diff === 0) return pt ? `Dávamos ${percentWords(chances[1], 'pt')} ao empate` : `We gave the draw ${percentWords(chances[1], 'en')}`;
  const [winner, p] = diff > 0 ? [home, chances[0]] : [away, chances[2]];
  return pt ? `Dávamos ${percentWords(p, 'pt')} à vitória ${teamWithArticle(winner, 'de')}` : `We gave ${teamDisplayName(winner)} ${aChance(p)} of winning`;
}
