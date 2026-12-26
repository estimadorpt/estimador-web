#!/usr/bin/env node
// Required-data gate.
//
// The site is a static export: a missing or malformed feed does not crash the
// build, it silently produces a page with a fallback or an empty chart. That is
// acceptable while developing and not acceptable for a public release, so this
// check runs before the release build and fails loudly instead.
//
//   node scripts/validate-data.mjs            # every required feed must be valid
//   node scripts/validate-data.mjs --warn     # report, exit 0 (local development)
//
// Optional feeds are reported but never fail the run.

import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { popularityProblems } from '../src/lib/popularity-rules.mjs';
import { placeProblems, transferProblems } from '../src/lib/vote-transfers-rules.mjs';

const WARN_ONLY = process.argv.includes('--warn');
const DATA = path.join(process.cwd(), 'public/data');
// Inputs the build reads and the export must not ship (raw simulation draws
// the pages reduce on the server). See loadBuildOnlyJson in data-loader.ts.
const BUILD_ONLY = path.join(process.cwd(), 'data/build-only');
const problems = [];
const notes = [];

function read(relative, root = DATA) {
  const file = path.join(root, relative);
  if (!fs.existsSync(file)) return { missing: true };
  try {
    return { value: JSON.parse(fs.readFileSync(file, 'utf8')) };
  } catch (error) {
    return { invalid: error.message };
  }
}

/**
 * @param {string} relative     path under public/data
 * @param {(value: unknown) => string | null} check returns a problem, or null
 * @param {{ required?: boolean }} options
 */
function feed(relative, check, { required = true, buildOnly = false } = {}) {
  const result = read(relative, buildOnly ? BUILD_ONLY : DATA);
  const label = buildOnly ? `data/build-only/${relative}` : relative;
  const report = message => (required ? problems : notes).push(`${label}: ${message}`);
  if (result.missing) return report('missing');
  if (result.invalid) return report(`not valid JSON — ${result.invalid}`);
  const problem = check(result.value);
  if (problem) report(problem);
}

const isObject = value => typeof value === 'object' && value !== null && !Array.isArray(value);
const nonEmptyArray = value => Array.isArray(value) && value.length > 0;

// ---- economics -------------------------------------------------------------
//
// Nothing to check while the section is in preparation: the economy feeds are
// not in public/data until launch (src/lib/config/economy-status.json, and the
// guard in scripts/sync-data.sh). Before setting `published: true`, sync them
// and restore a required check on economics/dashboard.json here.

// ---- football --------------------------------------------------------------

const ligaDir = path.join(DATA, 'football/liga-2026-27');
const matchdays = fs.existsSync(ligaDir)
  ? fs.readdirSync(ligaDir).filter(name => /^md\d+\.json$/.test(name)).sort()
  : [];

if (matchdays.length === 0) {
  problems.push('football/liga-2026-27: no md*.json matchday files');
} else {
  const latest = matchdays[matchdays.length - 1];
  feed(`football/liga-2026-27/${latest}`, value => {
    if (!isObject(value)) return 'expected an object';
    if (!nonEmptyArray(value.table)) return 'no forecast table rows';
    if (typeof value.matchday !== 'number') return 'no matchday number';
    if (typeof value.model !== 'string') return 'no model identifier — forecasts must name the model that produced them';
    return null;
  });
}

// ---- football: content checks ----------------------------------------------
// The per-matchday publish refreshes the md files; the game manifest and the
// player feeds are refreshed by separate steps that have fallen behind before
// (site review, 5 October 2026). These checks fail the build when the feeds
// disagree, instead of publishing the disagreement.

const readLiga = name => read(`football/liga-2026-27/${name}`).value;
const manifest = readLiga('game_fixtures.json');

if (matchdays.length > 0 && !isObject(manifest)) {
  problems.push('football/liga-2026-27/game_fixtures.json: missing or not valid JSON — the prediction game and the kickoff dates read it');
} else if (matchdays.length > 0) {
  const where = 'football/liga-2026-27/game_fixtures.json';
  const pair = (home, away) => `${home}|${away}`;
  const manifestFixtures = new Map();
  for (const md of manifest.matchdays ?? []) {
    for (const fx of md.fixtures ?? []) manifestFixtures.set(pair(fx.home, fx.away), { ...fx, matchday: md.matchday });
  }

  // 1. Every published result is in the manifest, with the same score.
  const mdFiles = matchdays.map(name => ({ name, value: readLiga(name) })).filter(f => isObject(f.value));
  const missing = [];
  const differing = [];
  for (const { name, value } of mdFiles) {
    for (const r of value.matchday_results ?? []) {
      if (typeof r.home_goals !== 'number' || typeof r.away_goals !== 'number') continue;
      const fx = manifestFixtures.get(pair(r.home, r.away));
      if (!fx) missing.push(`${r.home}–${r.away} (${name})`);
      else if (fx.home_goals !== r.home_goals || fx.away_goals !== r.away_goals) {
        differing.push(`${r.home}–${r.away} ${r.home_goals}-${r.away_goals} in ${name}, ${fx.home_goals}-${fx.away_goals} in the manifest`);
      }
    }
  }
  if (missing.length) problems.push(`${where}: ${missing.length} published result(s) not in the manifest: ${missing.slice(0, 5).join(', ')}`);
  if (differing.length) problems.push(`${where}: ${differing.length} result(s) with a different score: ${differing.slice(0, 5).join('; ')}`);

  // 2. Per club, the manifest holds one result per game played. A postponed
  //    game is neither played nor scored, so it drops out of both sides.
  const latest = mdFiles[mdFiles.length - 1]?.value;
  const resultsPerTeam = new Map();
  for (const fx of manifestFixtures.values()) {
    if (typeof fx.home_goals !== 'number' || typeof fx.away_goals !== 'number') continue;
    for (const team of [fx.home, fx.away]) resultsPerTeam.set(team, (resultsPerTeam.get(team) ?? 0) + 1);
  }
  const countMismatch = (latest?.actual_standings ?? [])
    .filter(s => (resultsPerTeam.get(s.team) ?? 0) !== s.played)
    .map(s => `${s.team} ${resultsPerTeam.get(s.team) ?? 0} results for ${s.played} played`);
  if (countMismatch.length) problems.push(`${where}: result counts disagree with actual_standings in ${mdFiles[mdFiles.length - 1].name}: ${countMismatch.join('; ')}`);

  // 3. The open round (the first one with no result at all) is priced, so
  //    the prediction game has the model's forecast to set picks against.
  const rounds = [...(manifest.matchdays ?? [])].sort((a, b) => a.matchday - b.matchday);
  const open = rounds.find(md => (md.fixtures ?? []).every(fx => typeof fx.home_goals !== 'number'));
  const priced = fx => [fx.p_home, fx.p_draw, fx.p_away].every(p => typeof p === 'number' && Number.isFinite(p));
  if (open && latest && open.matchday <= (latest.next_matchday?.matchday ?? latest.matchday + 1)) {
    const unpriced = (open.fixtures ?? []).filter(fx => !priced(fx));
    if (unpriced.length) problems.push(`${where}: open matchday ${open.matchday} has ${unpriced.length} fixture(s) without model probabilities — the prediction game would have nothing to score picks against`);
  }

  // 4. The manifest is at least as new as the newest forecast.
  const newest = latest?.timestamp ? Date.parse(latest.timestamp) : NaN;
  const generated = Date.parse(manifest.generated_at ?? '');
  if (Number.isFinite(newest) && (!Number.isFinite(generated) || generated < newest)) {
    problems.push(`${where}: generated_at ${manifest.generated_at ?? '(none)'} is older than ${mdFiles[mdFiles.length - 1].name} (${latest.timestamp}) — re-export the manifest with the forecast`);
  }
}

// The model's social-card input is not a published feed (sync-data.sh drops it).
if (fs.existsSync(path.join(DATA, 'football/liga-2026-27/cards.json'))) {
  problems.push('football/liga-2026-27/cards.json: not a published feed — remove it (scripts/sync-data.sh does)');
}

// The player pages read players_detail.json and /jogadores reads players.json;
// from different model runs they contradict each other (ranks, clubs, form).
{
  const ranking = readLiga('players.json');
  const detail = readLiga('players_detail.json');
  if (isObject(ranking) && isObject(detail)) {
    const a = JSON.stringify(ranking.generated_from ?? null);
    const b = JSON.stringify(detail.generated_from ?? null);
    if (a !== b) {
      problems.push(`football/liga-2026-27/players_detail.json: generated_from differs from players.json (${b} vs ${a}) — export both player files from the same run`);
    }
  }
}

feed('football/liga-2026-27/ask.json', value => (isObject(value) ? null : 'expected an object'), { required: false });
feed('football/liga-2026-27/market_scorecard.json', value => {
  if (!isObject(value)) return 'expected an object';
  if (typeof value.model !== 'string') return 'no model identifier — the evaluated model must be named';
  // /desporto/liga/modelo and the league table read every figure from here.
  if (!nonEmptyArray(value.checkpoints) || !value.checkpoints.every(c => isObject(c) && Number.isInteger(c.n) && c.n > 0)) {
    return 'checkpoints without a match count (n) — the chart states n per point';
  }
  if (!isObject(value.market_sources) || !Object.values(value.market_sources).every(n => Number.isInteger(n))) {
    return 'no market_sources — the page names the bookmakers whose prices were used';
  }
  const c = value.calibration;
  if (!isObject(c) || typeof c.coverage !== 'number' || typeof c.interval_mass !== 'number'
    || !Number.isInteger(c.n_seasons) || typeof c.first_season !== 'string' || typeof c.last_season !== 'string') {
    return 'no calibration block (coverage, interval_mass, n_seasons, first_season, last_season) — the league table quotes it';
  }
  return null;
}, { required: false });

// ---- elections (archives; they must keep resolving) ------------------------

feed('elections/parliamentary-2025/district_forecast.json', value => (nonEmptyArray(value) ? null : 'empty'));
// The trend rows go back to 2009 (1.4 MB); the page gets the two-year window
// in columns, so the file is read at build time only (SEO3-10).
feed('elections/parliamentary-2025/national_trends.json', value => (nonEmptyArray(value) ? null : 'empty'),
  { buildOnly: true });
feed('elections/parliamentary-2025/seat_forecast_simulations.json', value => {
  if (!nonEmptyArray(value)) return 'empty';
  // The dot plot keeps every scenario of a drawn model draw together
  // (drawnSeatIndices), which needs each row's draw id.
  return value.every(row => isObject(row) && row.original_sample_id != null) ? null : 'rows without original_sample_id';
}, { buildOnly: true });
feed('elections/parliamentary-2025/contested_summary.json', value =>
  isObject(value) && isObject(value.districts) ? null : 'no districts');
// The seat simulator and the last-seat table: the 2025 result by circle, on
// the 2025 seat map (22 circles, 230 seats), with each circle's last seat. The
// counts are fixed: this is a past election, and the seat map is the law's.
feed('elections/parliamentary-2025/simulator.json', value => {
  if (!isObject(value) || !nonEmptyArray(value.circles)) return 'no circles';
  if (value.circles.length !== 22) return `expected 22 circles, found ${value.circles.length}`;
  const seats = value.circles.reduce((a, c) => a + (Number.isInteger(c.seats) ? c.seats : 0), 0);
  if (seats !== 230) return `the circles hold ${seats} seats, not 230`;
  if (!value.circles.every(c => isObject(c.votes) && isObject(c.lastSeat) && typeof c.lastSeat.list === 'string')) {
    return 'a circle without votes or a last seat';
  }
  // The national circle takes its seats from the others by registered voters, and counts each small list on its own.
  const domestic = value.circles.filter(c => !c.fixed);
  const unregistered = domestic.find(c => !(Number.isInteger(c.registered) && c.registered > 0));
  if (unregistered) return `${unregistered.name}: no registered voters`;
  const small = Object.values(isObject(value.small) ? value.small : {}).reduce((sum, v) => sum + v, 0);
  if (small !== domestic.reduce((sum, c) => sum + c.votes[value.others], 0)) return 'the small lists do not add up to the other lists';
  return nonEmptyArray(value.movable) && isObject(value.presets) ? null : 'no movable lists or presets';
});
// "Por grupos": the 2025 result in the 20 domestic circles split by sex, age
// and education (42 groups) and by what each group did (12 options, abstention
// included). The engine adds the reader's moves to these cells.
feed('elections/parliamentary-2025/simulator-groups.json', value => {
  if (!isObject(value) || !nonEmptyArray(value.circles)) return 'no circles';
  if (value.circles.length !== 20) return `expected 20 domestic circles, found ${value.circles.length}`;
  if (!nonEmptyArray(value.options) || !nonEmptyArray(value.sex) || !nonEmptyArray(value.age) || !nonEmptyArray(value.edu)) {
    return 'no options or group dimensions';
  }
  const rows = value.sex.length * value.age.length * value.edu.length;
  const bad = value.circles.find(c => !Array.isArray(c.cells) || c.cells.length !== rows
    || !c.cells.every(r => Array.isArray(r) && r.length === value.options.length && r.every(n => Number.isFinite(n) && n >= 0)));
  if (bad) return `${bad.name}: expected ${rows} rows of ${value.options.length} counts`;
  // Version 2 holds the margins that open /eleicoes/quem-votou-em-quem (src/lib/voter-groups.ts).
  const p = value.precision;
  if (p === undefined) return null;
  if (!isObject(p) || !nonEmptyArray(p.bands) || !nonEmptyArray(p.parties) || !isObject(p.origins)) return 'margins without bands, parties or origins';
  const table = (t, height, width) => Array.isArray(t) && t.length === height && t.every(r => Array.isArray(r) && r.length === width && r.every(Number.isFinite));
  const groups = (value.sex.length + 1) * (p.bands.length + 1) * (value.edu.length + 1);
  if (![p.low, p.high].every(t => table(t, groups, value.options.length)) || !table(p.first, groups, p.parties.length)) return `margins are not ${groups} rows`;
  if (p.low.some((r, g) => r.some((v, o) => v > p.high[g][o]))) return 'a margin ends before it starts';
  if (![p.origins.low, p.origins.high].every(t => table(t, p.parties.length + 2, p.bands.length + 2))) return 'the margins of where votes come from have the wrong shape';
  if (!['parties', 'ABS', 'JPP'].every(o => ['sex', 'age', 'edu'].every(k => p.district_stray?.[o]?.[k] >= 0))) return 'no margins for single districts';
  return null;
});

// ---- elections: the replayed election nights --------------------------------
//
// Written by estimador-elections src/election_night/export_web.py. The rules of
// nightProblems in src/lib/election-night.ts, and columns of one length.

const NIGHT = 'elections/election-night';
const needle = lead => ['PS-AD', 'PS-CH', 'AD-CH'].every(pair => ['votes', 'seats'].every(view => {
  const row = lead?.[pair]?.[view];
  return Array.isArray(row) && row.length === 4 && row.every(Number.isFinite) && row[0] <= row[1] && row[1] <= row[2];
}));
const inMargins = parties => Object.values(parties).every(r => r.low <= r.share && r.share <= r.high && r.seatsLow <= r.seats && r.seats <= r.seatsHigh);
for (const year of [2025, 2024, 2022, 2019]) {
  feed(`${NIGHT}/replay-${year}.json`, value => {
    if (!isObject(value) || !nonEmptyArray(value.moments) || !isObject(value.result)) return 'no moments or no result';
    const held = rows => Object.values(rows).reduce((sum, r) => sum + r.seats, 0);
    if (held(value.result) !== value.seats) return `the result holds ${held(value.result)} seats, not ${value.seats}`;
    const wrong = value.moments.find((m, i) => held(m.parties) !== value.seats || (i > 0 && !(m.at > value.moments[i - 1].at)) || (m.at > 0 && !Object.values(m.parties).every(r => Number.isFinite(r.count))) || !needle(m.lead) || !inMargins(m.parties));
    if (wrong) return `moment ${wrong.at}: seats, order, count, needle or margins`;
    return value.moments.at(-1).at === 1 ? null : 'the night does not end with every vote counted';
  });
  feed(`${NIGHT}/replay-${year}-parishes.json`, value => {
    if (!isObject(value) || !nonEmptyArray(value.code) || !nonEmptyArray(value.parties)) return 'no parishes';
    const columns = [value.name, value.in, value.x, value.y, value.order, value.votes, ...value.parties.flatMap(p => [value.share?.[p], value.surprise?.[p]])];
    return columns.every(c => Array.isArray(c) && c.length === value.code.length) ? null : 'columns of different lengths';
  });
}
feed(`${NIGHT}/record.json`, value => {
  if (!isObject(value) || !nonEmptyArray(value.at) || !isObject(value.methods)) return 'no methods';
  return [value.hold, value.seats, ...Object.values(value.methods)].every(c => Array.isArray(c) && c.length === value.at.length) ? null : 'columns of different lengths';
});

// ---- elections: the live legislative nowcast -------------------------------
//
// Written every day by the job on the Mac (estimador-elections
// src/export_nowcast_web.py, scripts/nowcast_daily.sh). These are the same
// rules as nowcastProblems in src/lib/legislative-nowcast.ts: a file that
// breaks one would put a wrong page online, so the deploy stops instead.

const NOWCAST = 'elections/legislative-nowcast';
const isDay = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
let nowcastParties = null;
feed(`${NOWCAST}/nowcast.json`, value => {
  if (!isObject(value) || value.schema !== 1 || value.kind !== 'nowcast') return 'not a schema 1 nowcast';
  const run = value.run;
  if (!isObject(run) || !isDay(run.last_poll) || !isDay(run.as_of)) return 'run dates missing';
  if (run.diagnostics?.passes_gate !== true) return 'the run did not pass the convergence gate';
  if (run.bias_form !== 'none') return `bias form ${run.bias_form} is a scenario, not the published nowcast`;
  if (!nonEmptyArray(value.national)) return 'no national shares';
  const total = value.national.reduce((sum, r) => sum + r.mean, 0);
  if (Math.abs(total - 1) > 0.005) return `mean shares add up to ${total.toFixed(4)}`;
  const disorder = value.national.find(r => !(r.lo90 <= r.lo50 && r.lo50 <= r.median && r.median <= r.hi50 && r.hi50 <= r.hi90));
  if (disorder) return `${disorder.party}: ranges out of order`;
  const dates = value.trend?.dates;
  if (!nonEmptyArray(dates) || dates.at(-1) !== run.last_poll) return 'the trend does not end on the last poll';
  if (!isObject(value.previous?.shares) || !isDay(value.previous?.date)) return 'no previous election';
  if (!Array.isArray(value.polls) || value.polls.length === 0 || Math.abs(value.polls.length - run.polls_since_previous) > 3) return 'poll list and run disagree';
  nowcastParties = value.national.map(r => r.party);
  return null;
});
feed(`${NOWCAST}/seat_forecast_simulations.json`, value => {
  if (!nonEmptyArray(value)) return 'empty';
  if (!value.every(row => isObject(row) && row.original_sample_id != null)) return 'rows without original_sample_id';
  if (nowcastParties) {
    const bad = value.findIndex(row => nowcastParties.reduce((sum, p) => sum + (row[p] ?? 0), 0) !== 230);
    if (bad >= 0) return `draw ${bad} does not add up to 230 seats`;
  }
  return null;
}, { buildOnly: true });
// What the export writes beside the estimate (src/nowcast_context.py there). Optional, and only
// drawn for the run on show (contextProblems in src/lib/nowcast-context.ts): a file of another run
// is a note, a broken one stops the deploy.
if (fs.existsSync(path.join(DATA, NOWCAST, 'context.json'))) {
  feed(`${NOWCAST}/context.json`, value => {
    if (!isObject(value) || value.schema !== 1 || !isDay(value.run?.as_of)) return 'not schema 1 with its run';
    const house = seats => isObject(seats) && Math.abs(Object.values(seats).reduce((sum, v) => sum + v, 0) - 230) < 0.5;
    if (!nonEmptyArray(value.misses) || !value.misses.every(m => isObject(m.miss) && house(m.seats))) return 'misses that do not add up to 230 seats';
    if (!nonEmptyArray(value.lists) || !value.lists.every(l => nonEmptyArray(l.parties) && house(l.seats))) return 'joint lists that do not add up to 230 seats';
    if (!nonEmptyArray(value.polls) || !isObject(value.firms?.all?.first) || !nonEmptyArray(value.firms.without)) return 'polls or firms missing';
    if (!nonEmptyArray(value.governments) || value.governments.filter(g => g.end == null).length !== 1) return 'no government in office';
    const nowcast = JSON.parse(fs.readFileSync(path.join(DATA, NOWCAST, 'nowcast.json'), 'utf8')).run;
    if (value.run.id !== nowcast.id) notes.push(`${NOWCAST}/context.json is of ${value.run.as_of}, nowcast.json of ${nowcast.as_of}: its blocks are left out`);
    return null;
  });
}
// Every estimate published so far (src/nowcast_history.py there; historyProblems in src/lib/nowcast-history.ts),
// and the same figures as a CSV to download: one line a date and party.
if (fs.existsSync(path.join(DATA, NOWCAST, 'history.json'))) {
  feed(`${NOWCAST}/history.json`, value => {
    if (!isObject(value) || value.schema !== 1 || !nonEmptyArray(value.estimates)) return 'not a schema 1 history';
    let lines = 0;
    for (const [i, e] of value.estimates.entries()) {
      const rows = Object.values(e.parties ?? {});
      const add = which => rows.reduce((sum, r) => sum + r[which][0], 0);
      if (!isDay(e.date) || (i > 0 && e.date <= value.estimates[i - 1].date)) return `${e.date} is out of order`;
      if (add('seats') !== 230 || Math.abs(add('votes') - 100) > 0.05) return `${e.date} does not add up`;
      if (rows.some(r => [r.seats, r.votes].some(([v, low, high]) => !(low <= v && v <= high)))) return `${e.date} has a figure outside its margin`;
      lines += rows.length;
    }
    const csv = fs.readFileSync(path.join(DATA, NOWCAST, 'history.csv'), 'utf8').trim().split('\n').length - 1;
    return csv === lines ? null : `history.csv has ${csv} lines, history.json ${lines}`;
  });
}
feed(`${NOWCAST}/district_forecast.json`, value => (nonEmptyArray(value) ? null : 'empty'));
feed(`${NOWCAST}/contested_summary.json`, value =>
  isObject(value) && isObject(value.districts) ? null : 'no districts');

// ---- elections: the 308 municipalities --------------------------------------
//
// municipalities/ holds what does not change between elections (estimador-elections
// src/election_night/municipality_files.py), one file a place, named by its address;
// legislative-nowcast/municipalities.json holds today's estimate, written with the
// nowcast. Shares are tenths of a point of all votes cast.

const MUNICIPALITIES = 'elections/municipalities';
let municipalities = null;
feed(`${MUNICIPALITIES}/index.json`, value => {
  if (!isObject(value) || value.schema !== 1 || !nonEmptyArray(value.places) || !isObject(value.elections)) return 'not a schema 1 index';
  if (value.places.length !== 308) return `${value.places.length} places, expected 308`;
  if (new Set(value.places.map(p => p[0])).size !== 308 || new Set(value.places.map(p => p[2])).size !== 308) return 'a code or an address appears twice';
  if (!value.places.every(p => /^\d{4}$/.test(p[0]) && /^[a-z][a-z0-9-]+$/.test(p[2]))) return 'a code or an address is malformed';
  municipalities = value;
  return null;
});
if (municipalities) {
  const last = Object.keys(municipalities.elections).sort().at(-1);
  const whole = share => Math.abs(share.reduce((sum, v) => sum + v, 0) - 1000) <= 6;
  for (const [code, , slug] of municipalities.places) {
    feed(`${MUNICIPALITIES}/${slug}.json`, value => {
      if (!isObject(value) || value.code !== code) return `is not ${code}`;
      const years = Object.keys(value.history ?? {});
      if (years.length !== Object.keys(municipalities.elections).length) return 'an election is missing';
      const bad = years.find(y => !whole(value.history[y].share));
      if (bad) return `${bad} does not add up to 100%`;
      if (!nonEmptyArray(value.parishes) || !value.parishes.every(p => p[0].startsWith(code) && whole(p[3]))) return 'parishes missing or not adding up';
      // Who came first is a list the pages can show: one of the file's own, or the place's other list; both names in a tie ("AD=PS").
      const known = new Set([...municipalities.lists.slice(0, 8), ...(value.other ? [value.other.name] : [])]);
      const stranger = [...years.map(y => value.history[y].first), ...value.parishes.map(p => p[4])].find(first => !String(first).split('=').every(list => known.has(list)));
      if (stranger !== undefined) return `first place went to ${stranger}, which the file has no share for`;
      if (value.other && (years.some(y => !Number.isFinite(value.other.past?.[y])) || value.parishes.some(p => !Number.isFinite(value.other.parishes?.[p[0]])))) return `${value.other.name} has no share in an election or a parish`;
      const votes = value.parishes.reduce((sum, p) => sum + p[2], 0);
      return votes === value.history[last].votes ? null : `parishes hold ${votes} votes, the municipality ${value.history[last].votes}`;
    });
  }
  const extra = fs.readdirSync(path.join(DATA, MUNICIPALITIES)).filter(name => name.endsWith('.json')).length - 309;
  if (extra !== 0) problems.push(`${MUNICIPALITIES}: ${Math.abs(extra)} files ${extra > 0 ? 'too many' : 'missing'}`);
  // The estimate may lag behind nowcast.json (a job that does not write it yet): the page dates it by its own run, so that is only a warning.
  feed(`${NOWCAST}/municipalities.json`, value => {
    if (!isObject(value) || value.schema !== 1 || !isDay(value.run?.as_of) || !isDay(value.run?.last_poll)) return 'not a schema 1 estimate with its run';
    if (!isObject(value.places) || municipalities.places.some(([code]) => !value.places[code])) return 'a municipality has no estimate';
    const wrong = Object.entries(value.places).find(([, p]) => {
      const chances = Object.values(p.first).reduce((sum, v) => sum + v, 0);
      return chances < 0.97 || chances > 1.01 || p.share.some((v, k) => v < p.low[k] || v > p.high[k]);
    });
    return wrong ? `${wrong[0]}: chances or margins out of order` : null;
  });
  try {
    const run = file => JSON.parse(fs.readFileSync(path.join(DATA, NOWCAST, file), 'utf8')).run;
    if (run('municipalities.json').id !== run('nowcast.json').id) notes.push(`${NOWCAST}/municipalities.json is of ${run('municipalities.json').as_of}, nowcast.json of ${run('nowcast.json').as_of}`);
  } catch { /* the feeds above say what is wrong */ }
}

// Who switched (/eleicoes/proximas-legislativas/quem-mudou): written beside the
// nowcast once it is published. A missing file keeps the page unlisted; a broken
// one stops the release (the page's loader applies the same rules).
for (const [name, check] of [['vote_transfers.json', transferProblems], ['vote_transfers_places.json', placeProblems]]) {
  if (fs.existsSync(path.join(DATA, NOWCAST, name))) feed(`${NOWCAST}/${name}`, value => check(value).join('; ') || null);
}

// How governments, Presidents and leaders are rated (/eleicoes/popularidade), from
// estimador-elections src/popularity.py.
if (fs.existsSync(path.join(DATA, 'elections/popularity.json'))) feed('elections/popularity.json', value => popularityProblems(value).join('; ') || null);

for (const name of ['presidential_forecast.json', 'presidential_trends.json', 'presidential_win_probabilities.json']) {
  feed(`elections/presidential-2026/${name}`, value =>
    nonEmptyArray(value) || isObject(value) ? null : 'empty');
}
// The first-round archive dates itself by its last poll, so the polls file is
// required: without it the page could not say what the forecast had seen.
feed('elections/presidential-2026/presidential_polls.json', value =>
  isObject(value) && nonEmptyArray(value.polls) ? null : 'no polls');
// The runoff archive (the page's default view). The page summarises the
// trajectories on the server; a missing or empty file must fail the release
// rather than render a runoff with no simulations.
for (const name of ['second_round_forecast.json', 'second_round_valid_votes.json']) {
  feed(`elections/presidential-2026/${name}`, value =>
    isObject(value) && nonEmptyArray(value.candidates) && typeof value.updated_at === 'string' ? null : 'no candidates or no updated_at');
}
feed('elections/presidential-2026/second_round_win_probability.json', value =>
  isObject(value) && nonEmptyArray(value.candidates) ? null : 'no candidates');
feed('elections/presidential-2026/second_round_trends.json', value =>
  isObject(value) && nonEmptyArray(value.dates) && isObject(value.candidates) ? null : 'no dates');
feed('elections/presidential-2026/second_round_trajectories.json', value => {
  if (!isObject(value) || !isObject(value.candidates)) return 'no candidates';
  const runoff = Object.keys(value.candidates).filter(name => name !== 'Blank/Null');
  if (runoff.length !== 2) return `expected two runoff candidates, found ${runoff.length}`;
  return runoff.every(name => nonEmptyArray(value.candidates[name].trajectories)) ? null : 'empty trajectories';
}, { buildOnly: true });
// The raw draws must not drift back into the export (BL-12: 8.6 MB of the
// Azure size budget, read only at build time).
for (const relative of ['elections/presidential-2026/second_round_trajectories.json', 'elections/parliamentary-2025/seat_forecast_simulations.json', 'elections/parliamentary-2025/national_trends.json', 'elections/legislative-nowcast/seat_forecast_simulations.json']) {
  if (fs.existsSync(path.join(DATA, relative))) problems.push(`${relative}: build-only input is under public/data — keep it in data/build-only/`);
}
feed('elections/presidential-2026/second_round_blank_null.json', value =>
  isObject(value) && typeof value.mean === 'number' ? null : 'no mean');

// ---- population (synthetic population release) ----------------------------
// The compact files from scripts/sync-population.py. Every file must match the
// hash the sync recorded, so a hand edit or a half-finished sync fails here;
// fixture or draft data can never reach a release build. The site reads contract
// 2.0 (data release v1.1: size bands, no A/B/C grade); a contract 1.0 sync (the
// graded v1.0.x releases) is refused by name, because the site and the data switch
// together (DECISIONS §27).

const POPULATION_RELEASE = '1.2.0';
const populationDir = `population/v${POPULATION_RELEASE}`;
feed(`${populationDir}/manifest.json`, manifest => {
  if (!isObject(manifest) || !isObject(manifest.files)) return 'no file list';
  if (manifest.release_version !== POPULATION_RELEASE) return `release ${manifest.release_version}, site expects ${POPULATION_RELEASE}`;
  if (manifest.data_status !== 'release') return `data_status "${manifest.data_status}" cannot be published`;
  if (!String(manifest.contract_version).startsWith('2.')) {
    return `contract ${manifest.contract_version}: this site reads contract 2.0 (size bands and no A/B/C grade, from release v1.1 on); sync a contract 2.0 handoff (./scripts/sync-data.sh population) and set POPULATION_RELEASE to it`;
  }
  let bad = 0;
  for (const [relative, digest] of Object.entries(manifest.files)) {
    const file = path.join(DATA, populationDir, relative);
    if (!fs.existsSync(file) || createHash('sha256').update(fs.readFileSync(file)).digest('hex') !== digest) bad += 1;
  }
  return bad ? `${bad} file(s) missing or changed since the sync` : null;
});
feed(`${populationDir}/meta.json`, meta => {
  if (!isObject(meta) || !isObject(meta.counts)) return 'no counts';
  if (meta.counts.parishes !== 3092) return `${meta.counts.parishes} parishes, expected 3092`;
  if (!isObject(meta.size_bands) || !isObject(meta.counts.size_bands)) return 'no size bands (a contract 1.0 sync?)';
  return null;
});
feed(`${populationDir}/scorecard.json`, card => (isObject(card) && card.status === 'ok' ? null : 'scorecard status is not ok'));
// The site serves one release (DECISIONS §28). An earlier release's links are
// answered from v<current>/replaced/ (the sync builds it from the package's
// permalink map, and the manifest above covers it); the old folder itself is
// removed whole, never trimmed, because a release the site served never changes
// in place (scripts/check-published-data.mjs). Anything else here is a leftover.
for (const entry of fs.readdirSync(path.join(DATA, 'population'), { withFileTypes: true })) {
  if (entry.name === `v${POPULATION_RELEASE}`) continue;
  problems.push(`population/${entry.name}: only v${POPULATION_RELEASE} lives here; remove it whole (the sync does)`);
}

// The counts behind /populacao/casas (scripts/build-homes.py), from the same release.
feed(`homes/homes-v${POPULATION_RELEASE}.json`, file => {
  if (!isObject(file) || !Array.isArray(file.places) || !Array.isArray(file.kinds)) return 'not a homes file';
  if (file.release !== POPULATION_RELEASE) return `release ${file.release}, site expects ${POPULATION_RELEASE}`;
  if (file.places.length !== 308) return `${file.places.length} municipalities, expected 308`;
  const counted = file.places.reduce((sum, place) => sum + place[3].reduce((a, b) => a + b, 0), 0);
  return counted === file.homes ? null : `${counted} homes counted, the file says ${file.homes}`;
});

// The counts behind /populacao/cruzar (scripts/build-crosses.py): a file for each pair of questions and municipality.
feed(`crosses/v${POPULATION_RELEASE}/index.json`, index => {
  if (!isObject(index) || !Array.isArray(index.places) || !Array.isArray(index.questions)) return 'not a crosses index';
  if (index.release !== POPULATION_RELEASE) return `release ${index.release}, site expects ${POPULATION_RELEASE}`;
  if (index.places.length !== 308) return `${index.places.length} municipalities, expected 308`;
  const n = index.questions.length;
  const files = [...index.places.map(([code]) => code), ...Array.from({ length: n * n }, (_, k) => [Math.floor(k / n), k % n]).filter(([i, j]) => i < j).map(p => p.join('-'))];
  const missing = files.filter(file => !fs.existsSync(path.join(DATA, `crosses/v${POPULATION_RELEASE}/${file}.bin`)));
  return missing.length ? `${missing.length} files are missing: ${missing.slice(0, 3).join(', ')}` : null;
});

// ---- report ----------------------------------------------------------------

for (const note of notes) console.warn(`optional  ${note}`);

if (problems.length === 0) {
  console.log('Required launch data present and parseable.');
  process.exit(0);
}

console.error(`\n${problems.length} required feed problem(s):`);
for (const problem of problems) console.error(`  ${problem}`);
if (WARN_ONLY) {
  console.error('\n--warn given: not failing.');
  process.exit(0);
}
process.exit(1);
