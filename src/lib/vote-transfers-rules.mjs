/**
 * What makes the vote-transfer files fit to draw (`vote-transfers.ts` describes them). Plain
 * JavaScript, so the page's loader and the release check (`scripts/validate-data.mjs`) apply the
 * same rules: a file the page would refuse always stops the release.
 */

const isObject = value => typeof value === 'object' && value !== null && !Array.isArray(value);
const isRange = v => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite) && v[1] <= v[0] && v[0] <= v[2];
/** People interviewed in all the polls together; the file leaves a smaller group out. */
const MIN_PEOPLE = 100;
const isDay = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

/** @returns {string[]} */
function rowProblems(name, rows, groups, columns) {
  if (!isObject(rows)) return [`${name}: missing`];
  return groups.flatMap(g => {
    const row = rows[g];
    if (!isObject(row)) return [`${name}: no ${g}`];
    if (!columns.every(c => isRange(row[c]))) return [`${name}: ${g} has a figure missing or outside its range`];
    const total = columns.reduce((sum, c) => sum + row[c][0], 0);
    return Math.abs(total - 100) > 1 ? [`${name}: ${g} adds up to ${total.toFixed(1)}`] : [];
  });
}

/** @returns {string[]} */
function monthProblems(file, now) {
  const { dates, to, change } = isObject(file.months) ? file.months : {};
  const large = file.parties.slice(0, 3);
  if (!Array.isArray(dates) || dates.length < 2 || !dates.every(isDay) || dates.some((d, i) => i > 0 && d <= dates[i - 1])) return ['months: dates missing or out of order'];
  if (dates.at(-1) !== file.run.as_of) return ['months: the last date is not the estimate\'s'];
  if (!large.every(p => isObject(to?.[p]) && now.every(c => Array.isArray(to[p][c]) && to[p][c].length === dates.length))) return ['months: a party without a figure for each date'];
  return [
    ...dates.flatMap((d, i) => rowProblems(`months ${d}`, Object.fromEntries(large.map(p => [p, Object.fromEntries(now.map(c => [c, to[p][c][i]]))])), large, now)),
    ...(large.every(p => now.every(c => isRange(change?.[p]?.[c]))) ? [] : ['months: a change is missing or outside its range']),
  ];
}

/**
 * What is wrong with `vote_transfers.json`; empty when the page can draw it.
 * @param {any} file
 * @returns {string[]}
 */
export function transferProblems(file) {
  if (!isObject(file) || file.schema !== 2 || file.kind !== 'vote-transfers') return ['not a schema 2 vote-transfers file'];
  if (![file.run?.as_of, file.run?.last_poll, file.run?.previous].every(isDay)) return ['run dates missing'];
  if (!Array.isArray(file.parties) || file.parties.length < 3) return ['no parties'];
  if (!Array.isArray(file.surveys) || file.surveys.length === 0) return ['no surveys'];
  if (!file.surveys.every(s => isDay(s?.fieldwork_start) && isDay(s?.fieldwork_end) && s.fieldwork_start <= s.fieldwork_end)) return ['surveys: a fieldwork date is missing'];
  if (!(file.run.new_voters > 0 && file.run.new_voters < 1)) return ['run: no share of new voters'];
  if (!isObject(file.people) || !file.parties.slice(0, 3).every(p => file.people[p] >= MIN_PEOPLE)) return [`people: fewer than ${MIN_PEOPLE} for a large party`];
  const now = [...file.parties, 'OBN'];
  const before = [...now, 'ABST'];
  const asked = Object.keys(file.people);
  const problems = [...rowProblems('to', file.to, asked, now), ...rowProblems('from', file.from, file.parties, before)];
  if (!asked.every(g => before.includes(g) && file.people[g] >= MIN_PEOPLE) || Object.keys(file.to ?? {}).length !== asked.length) problems.push(`to: a group with fewer than ${MIN_PEOPLE} people interviewed`);
  if (!Array.isArray(file.net) || !file.net.every(n => isRange(n?.points))) problems.push('net: a figure is missing or outside its range');
  if (!file.parties.slice(0, 3).every(p => Number.isFinite(file.if_nobody_forgot?.[p]?.[p]))) problems.push('if_nobody_forgot: a party has no figure');
  if (file.run.memory !== undefined && !isRange(file.run.memory)) problems.push('run: the share who forget is outside its range');
  if (file.months !== undefined) problems.push(...monthProblems(file, now));
  if (file.least_changed !== undefined && !(Array.isArray(file.least_changed) && file.least_changed.length > 0 && file.least_changed.every(l => Number.isInteger(l?.from) && Number.isInteger(l?.to) && l.people >= 1 && l.people < 100))) problems.push('least_changed: a pair without its years or its figure');
  if (!Array.isArray(file.history ?? [])) return [...problems, 'history: not a list'];
  for (const pair of file.history ?? []) {
    if (!isObject(pair) || !Number.isInteger(pair.from) || !Number.isInteger(pair.to)) return [...problems, 'history: a pair without its years'];
    const name = `${pair.from} to ${pair.to}`;
    problems.push(...rowProblems(name, pair.again, file.parties, now));
    if (!Array.isArray(pair.net) || !pair.net.every(f => isRange(f?.votes))) problems.push(`${name}: a balance is missing or outside its range`);
    if (pair.came !== undefined) problems.push(...rowProblems(`${name}, where they came from`, pair.came, file.parties, before));
  }
  return problems;
}

/**
 * What is wrong with `vote_transfers_places.json`; empty when the page can draw it.
 * @param {any} file
 * @returns {string[]}
 */
export function placeProblems(file) {
  if (!isObject(file) || file.schema !== 1 || file.kind !== 'vote-transfers-places' || !isObject(file.places)) return ['not a schema 1 vote-transfers-places file'];
  const places = Object.entries(file.places);
  if (places.length === 0) return ['no places'];
  const bad = places.find(([code, flows]) => !/^\d{4}$/.test(code) || !Array.isArray(flows) || flows.length === 0 || !flows.every(f => isRange(f?.votes)));
  return bad ? [`${bad[0]}: a balance is missing or outside its range`] : [];
}
