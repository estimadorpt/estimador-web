import { teamDisplayName, teamWithArticle } from '@/lib/config/football';

/**
 * The finding as words people repeat: a title share stated as a share of the
 * simulations ("em metade das simulações"), never as an adjective.
 * Tenths, with "mais de" / "quase" when the share sits 2 points or more
 * from the tenth it is named after; the extremes have their own words.
 */
export function seasonShareWords(p: number, locale: string): string {
  const pt = locale !== 'en';
  if (p >= 0.995) return pt ? 'em quase todas as simulações' : 'in almost every simulation';
  if (p >= 0.95) return pt ? 'em mais de 9 de cada 10 simulações' : 'in over 9 out of 10 simulations';
  if (p < 0.05) return pt ? 'em menos de 1 de cada 20 simulações' : 'in under 1 out of 20 simulations';
  const k = Math.min(9, Math.max(1, Math.round(p * 10)));
  const diff = p - k / 10;
  const qualifier = Math.abs(diff) < 0.02 ? '' : diff > 0 ? (pt ? 'mais de ' : 'just over ') : (pt ? 'quase ' : 'nearly ');
  if (k === 5) return pt ? `em ${qualifier}metade das simulações` : `in ${qualifier}half the simulations`;
  return pt
    ? `em ${qualifier}${k} de cada 10 simulações`
    : `in ${qualifier}${k} out of 10 simulations`;
}

/** "O Porto é campeão em metade das simulações", without the full stop. */
export function titleFinding(team: string, pChampion: number, locale: string): string {
  if (locale === 'en') return `${teamDisplayName(team)} win the title ${seasonShareWords(pChampion, locale)}`;
  const name = teamWithArticle(team);
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} é campeão ${seasonShareWords(pChampion, locale)}`;
}

/**
 * The exact count of simulated seasons a club wins the title in: the
 * scenarios file's own count when it publishes one (victory_paths n_target),
 * else the share times the simulations, rounded.
 */
export function titleSeasons(team: string, pChampion: number, nSims: number, victoryPaths?: Record<string, { target?: string; n_target?: number; n_sims?: number }> | null): number {
  const path = victoryPaths?.[team];
  if (path && path.target === 'champion' && typeof path.n_target === 'number' && path.n_sims === nSims) return path.n_target;
  return Math.round(pChampion * nSims);
}
