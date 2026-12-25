/**
 * What moved in the polls lately, and how far a party is from a majority on its own: two readings of
 * figures the site already publishes, the nowcast's weekly trend and the 2025 result by circle.
 */
import { andList, Art, aArt, aboutPoints, art, partyName, type NowcastLocale } from '@/lib/nowcast-copy';
import type { TrendSeries } from '@/lib/election-aggregates';
import { PARTY_MAX_SHARE, presetShares, runScenario, sharesToVotes, type SimulatorData } from '@/lib/simulator/engine';

/** A party's change over some weeks, in points. */
export interface Move { party: string; change: number }

const DAY = 86_400_000;
/** A smaller change is not worth a sentence, however sure it is. */
const SMALLEST_MOVE = 1;

/**
 * The parties whose share changed over the last `weeks` by more than the 90% margin, the largest
 * change first; null when the trend does not go back that far. The margin is worked out from the two
 * weeks' published bands as if they had nothing in common. They share the pollsters' leans, so the true
 * one is a little narrower: over the 61 weeks of the run of 22 December 2026 this rule named no change
 * that the run's own paths did not.
 * Run on 150 dates from 2011 to 2026 with the polls known on each, it would have named 179 changes over
 * three and six months: the later polls turned round none of them and cut 5 to less than half.
 */
export function clearMoves(trend: TrendSeries, weeks: number): Move[] | null {
  const days = trend.dates.map(d => Date.parse(d) / DAY);
  const now = days.length - 1;
  const then = days.findIndex(d => Math.abs(d - (days[now] - 7 * weeks)) <= 3);
  if (now < 1 || then < 0) return null;
  const moves: Move[] = [];
  for (const [party, { mean, low, high }] of Object.entries(trend.parties)) {
    const at = [mean[now], low[now], high[now], mean[then], low[then], high[then]];
    if (at.some(v => v == null || !Number.isFinite(v))) continue;
    const [m, l, h, m0, l0, h0] = at as number[];
    const change = m - m0;
    const margin = change > 0 ? Math.hypot(m - l, h0 - m0) : Math.hypot(h - m, m0 - l0);
    if (Math.abs(change) > margin && 100 * Math.abs(change) >= SMALLEST_MOVE) moves.push({ party, change: 100 * change });
  }
  return moves.sort((a, b) => Math.abs(b.change) - Math.abs(a.change));
}

const moved = (m: Move, locale: NowcastLocale, start = false) =>
  locale === 'pt'
    ? `${start ? Art(m.party) : art(m.party)} ${m.change > 0 ? 'subiu' : 'caiu'} ${aboutPoints(m.change, 'pt')}`
    : `${partyName(m.party)} ${m.change > 0 ? 'rose' : 'fell'} ${aboutPoints(m.change, 'en')}`;

/** The poll chart's heading: the two largest clear changes in six months; '' when there is none. */
export function movesTitle(halfYear: readonly Move[], locale: NowcastLocale): string {
  if (halfYear.length === 0) return '';
  const said = andList(halfYear.slice(0, 2).map((m, i) => moved(m, locale, i === 0)), locale);
  return locale === 'pt' ? `${said} nas sondagens em seis meses` : `${said} in the polls in six months`;
}

/** What the last three months changed, or that nothing did; when six months changed nothing either, it says that instead. */
export function recentLine(quarter: readonly Move[], halfYear: readonly Move[], locale: NowcastLocale): string {
  const pt = locale === 'pt';
  if (quarter.length > 0) return pt ? `Nos últimos três meses, ${andList(quarter.map(m => moved(m, 'pt')), 'pt')}.` : `In the last three months, ${andList(quarter.map(m => moved(m, 'en')), 'en')}.`;
  const since = halfYear.length > 0 ? (pt ? 'Nos últimos três meses' : 'In the last three months') : (pt ? 'Nos últimos seis meses' : 'In the last six months');
  return pt ? `${since} nenhum partido mudou o suficiente para se notar.` : `${since}, no party has moved enough to notice.`;
}

export interface MajorityGap { points: number; seatsPerPoint: number }

/**
 * How many points `party` is short of `majority` seats on its own, and how many seats a point is worth
 * on the way. The party's share rises, the others give way in proportion, and the simulator's rule turns
 * the votes into seats, counted from the `seats` the page prints for it today. Null when it is already
 * there, or when the largest share the simulator takes would not be enough.
 */
export function majorityGap(data: SimulatorData, votes: Record<string, number>, party: string, seats: number, majority: number): MajorityGap | null {
  const total = data.movable.reduce((sum, p) => sum + (votes[p] ?? 0), 0);
  const now = (votes[party] ?? 0) / total;
  if (!data.movable.includes(party) || !(now > 0 && now < 1) || seats >= majority) return null;
  const others = presetShares(data, '2025')[data.others] ?? 0;
  const seatsAt = (share: number) => {
    const shares = Object.fromEntries(data.movable.map(p => [p, (1 - others) * (p === party ? share : ((votes[p] ?? 0) / total / (1 - now)) * (1 - share))]));
    return runScenario(data, sharesToVotes(data, { ...shares, [data.others]: others })).totals[party] ?? 0;
  };
  const start = seatsAt(now);
  for (let tenths = 1; now + tenths / 1000 <= PARTY_MAX_SHARE; tenths++) {
    if (seatsAt(now + tenths / 1000) - start >= majority - seats) return { points: tenths / 10, seatsPerPoint: (majority - seats) / (tenths / 10) };
  }
  return null;
}

const WORDS = { pt: ['zero', 'um', 'dois', 'três', 'quatro', 'cinco'], en: ['zero', 'one', 'two', 'three', 'four', 'five'] } as const;
/** "dois ou três" for 2,6; "cerca de três" for 2,9. */
function aFew(v: number, locale: NowcastLocale): string {
  const word = (n: number) => WORDS[locale][n] ?? String(n);
  if (Math.abs(v - Math.round(v)) < 0.2) return `${locale === 'pt' ? 'cerca de' : 'about'} ${word(Math.round(v))}`;
  return `${word(Math.floor(v))} ${locale === 'pt' ? 'ou' : 'or'} ${word(Math.floor(v) + 1)}`;
}

/** How far the party in front is from a majority on its own. */
export function majorityGapLine(party: string, gap: MajorityGap, locale: NowcastLocale): string {
  const n = Math.round(gap.points);
  const worth = aFew(gap.seatsPerPoint, locale);
  return locale === 'pt'
    ? `Nenhum partido está perto de uma maioria sozinho. Faltam cerca de ${n} pontos ${aArt(party)}, que vai à frente, e cada ponto vale ${worth} deputados.`
    : `No party is close to a majority on its own. ${partyName(party)}, in the lead, is about ${n} points short, and each point is worth ${worth} seats.`;
}
