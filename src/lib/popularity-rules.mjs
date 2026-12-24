/**
 * What makes the ratings file fit to draw (`popularity.ts` describes it). Plain JavaScript, so the
 * page's loader and the release check (`scripts/validate-data.mjs`) apply the same rules.
 */

const sound = m => 0 <= m.lo && m.lo <= m.good && m.good <= m.hi && m.hi <= 100;

/**
 * What is wrong with `popularity.json`; empty when the page can draw it.
 * @param {any} p
 * @returns {string[]}
 */
export function popularityProblems(p) {
  if (p?.schema !== 1) return [`schema ${p?.schema}, not 1`];
  const out = [];
  if (!/^\d{4}-\d\d-\d\d$/.test(p.to)) out.push(`to: ${p.to}`);
  for (const name of ['governments', 'presidents']) {
    const { holders, ratings } = p[name];
    if (holders.length < 2) out.push(`${name}: fewer than two`);
    holders.forEach((h, i) => {
      if (h.line.length === 0 || !h.line.every(sound)) out.push(`${name}: ${h.person} has a level out of its margin or none`);
      if ((h.end === null) !== (i === holders.length - 1)) out.push(`${name}: ${h.person} ${h.end === null ? 'has no end' : 'has left'}`);
      if (h.line.some((l, k) => k > 0 && l.month <= h.line[k - 1].month)) out.push(`${name}: ${h.person}'s months are out of order`);
    });
    if (ratings.some(r => !(r.good >= 0 && r.good <= 100))) out.push(`${name}: a rating outside 0 to 100`);
  }
  if (!p.votes.length || !p.votes.every(v => sound(v) && Number.isFinite(v.change))) out.push('votes');
  if (!p.leaders.length || !p.leaders.every(sound)) out.push('leaders');
  return out;
}
