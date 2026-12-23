/**
 * The Liga Portugal matchday post image, shared by generate-social-images.mjs
 * (writes the PNG) and social.mts (attaches it to the post).
 */

import fs from 'node:fs';
import path from 'node:path';
import { h, renderCard, ROOT_DIR, COLOR, formatPercent, formatCount, formatReadingTime } from './og-render.mjs';
import { shell, headline, probBar, label, CARD_WIDTH } from './og-cards.mjs';
import { teamName, teamColor, titleFinding, titleSeasons } from './football-brand.mjs';

export const CARD_HEIGHT = 675;

/** A change in percentage points as the site prints it (formatPp): one decimal under 10 pp, U+2212 for minus. */
export function formatPp(delta, locale = 'pt') {
  const pp = delta * 100;
  const abs = Math.abs(pp);
  if (abs < 0.05) return '0 pp';
  const digits = abs < 9.95 ? 1 : 0;
  const text = abs.toFixed(digits).replace('.', locale === 'en' ? '.' : ',');
  return `${pp > 0 ? '+' : '\u2212'}${text} pp`;
}
const CONTENDER_THRESHOLD = 0.0005;

export function seasonDir() {
  const footballDir = path.join(ROOT_DIR, 'public', 'data', 'football');
  const seasons = fs.readdirSync(footballDir).filter(name => /^liga-\d{4}-\d{2}$/.test(name)).sort();
  if (!seasons.length) throw new Error('No Liga season directory found');
  return path.join(footballDir, seasons[seasons.length - 1]);
}

export function loadJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

export function availableMatchdays(dir) {
  return fs.readdirSync(dir)
    .map(file => /^md(\d+)\.json$/.exec(file))
    .filter(Boolean)
    .map(match => Number(match[1]))
    .sort((a, b) => a - b);
}

/**
 * The matchday post: the finding as the headline (the homepage's words), the
 * count behind it, and the contenders' title shares as ink bars on a 0–100
 * ruler with their change since the previous forecast. Changes are words in
 * graphite with their sign; colour belongs to the clubs' swatches.
 */
export function buildCard(current, previous, scenarios) {
  const standings = Object.fromEntries((current.actual_standings ?? []).map(row => [row.team, row]));
  const previousTable = Object.fromEntries((previous?.table ?? []).map(row => [row.team, row]));

  const contenders = current.table
    .filter(team => team.p_champion >= CONTENDER_THRESHOLD)
    .sort((a, b) => b.p_champion - a.p_champion)
    .slice(0, 5)
    .map(team => {
      const before = previousTable[team.team];
      const played = standings[team.team];
      return {
        team: team.team,
        name: teamName(team.team),
        probability: team.p_champion,
        delta: before ? team.p_champion - before.p_champion : null,
        color: teamColor(team.team),
        note: played ? `${played.points} ${played.points === 1 ? 'ponto' : 'pontos'} em ${played.played} ${played.played === 1 ? 'jogo' : 'jogos'}` : null,
      };
    });

  const leader = contenders[0];
  const seasons = titleSeasons(leader.team, leader.probability, current.n_sims, scenarios?.victory_paths);
  const decisive = scenarios?.decisive_matches?.[0];
  const when = formatReadingTime(current.timestamp, 'pt');

  return shell({
    height: CARD_HEIGHT,
    head: { title: 'Liga Portugal', serial: `J${current.matchday}`, aside: when ? `previsão de ${when}` : current.season },
    footerLeft: decisive
      ? `${teamName(decisive.home_team)} \u2013 ${teamName(decisive.away_team)} (J${decisive.matchday}) é o jogo que mais pesa no título (${formatPp(decisive.title_swing).replace('+', '')})`
      : `Liga Portugal ${current.season}`,
    footerRight: 'estimador.pt/pt/desporto/liga',
  },
    h('div', { display: 'flex', flexDirection: 'column', marginTop: 20 },
      headline(titleFinding(leader.team, leader.probability, 'pt'), { lines: 2, size: 50 }),
      current.n_sims ? label(`Em ${formatCount(seasons)} das ${formatCount(current.n_sims)} simulações.`, { fontSize: 21, marginTop: 8 }) : null),
    // Centred in whatever is left: the contender list is five rows in
    // September and two in April.
    h('div', { display: 'flex', flexDirection: 'column', flexGrow: 1, justifyContent: 'center', paddingTop: 10, paddingBottom: 14 },
      h('div', { display: 'flex', justifyContent: 'space-between', borderBottom: `2px solid ${COLOR.ink}`, paddingBottom: 6 },
        label('Probabilidade de título (0–100%)', { fontSize: 16 }),
        previous ? label('Desde a previsão anterior', { fontSize: 16 }) : null),
      ...contenders.map(team => h('div', { display: 'flex', alignItems: 'center', height: 50, borderBottom: `1px solid ${COLOR.grid}` },
        h('div', { display: 'flex', alignItems: 'center', width: 380 },
          h('div', { width: 14, height: 14, backgroundColor: team.color, marginRight: 12 }),
          h('div', { fontSize: 25, fontWeight: 600 }, team.name),
          team.note ? label(team.note, { fontSize: 16, marginLeft: 12 }) : null),
        h('div', { display: 'flex', width: 120, justifyContent: 'flex-end', alignItems: 'baseline', paddingRight: 24 },
          h('div', { fontSize: 28, fontWeight: 700 }, formatPercent(team.probability)),
          h('div', { fontSize: 16, fontWeight: 600, marginLeft: 2 }, '%')),
        h('div', { display: 'flex', width: 360 }, probBar(team.probability, { width: 360 })),
        h('div', { display: 'flex', flexGrow: 1, justifyContent: 'flex-end', fontSize: 19, color: COLOR.muted }, team.delta === null ? '' : formatPp(team.delta))))));
}


const pad = (value) => String(value).padStart(2, '0');

/**
 * One forecast's files: the matchday, the one before it (for the changes) and
 * its scenarios. `matchday` null means the latest.
 */
export function loadForecast(matchday = null, dir = seasonDir()) {
  const available = availableMatchdays(dir);
  if (!available.length) throw new Error(`No matchday files in ${dir}`);
  const chosen = matchday ?? available[available.length - 1];
  if (!available.includes(chosen)) throw new Error(`md${chosen} not found. Available: ${available.join(', ')}`);
  const index = available.indexOf(chosen);
  const current = loadJson(path.join(dir, `md${pad(chosen)}.json`));
  const previous = index > 0 ? loadJson(path.join(dir, `md${pad(available[index - 1])}.json`)) : null;
  const scenariosPath = path.join(dir, `md${pad(chosen)}_scenarios.json`);
  const scenarios = fs.existsSync(scenariosPath) ? loadJson(scenariosPath) : null;
  return { dir, matchday: chosen, current, previous, scenarios };
}

/** The card as PNG bytes. `scale` 1 gives 1200×675 (Bluesky caps an image near 1 MB). */
export function renderMatchdayCard({ current, previous, scenarios }, { scale = 2 } = {}) {
  return renderCard(buildCard(current, previous, scenarios), { width: CARD_WIDTH, height: CARD_HEIGHT, scale });
}
