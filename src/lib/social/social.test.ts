import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadLegislativeNowcast } from '@/lib/utils/data-loader';
import { pollOutlet } from '@/lib/nowcast-polls';
import { loadNowcastFigures, loadNowcastImages } from '@/lib/utils/social-loader';
import type { UpcomingFixture } from '@/lib/utils/football-data-loader';
import { kickoffInWords } from '@/lib/football-format';
import type { LigaPrediction } from '@/types/football';
import { afterRoundPost, duelPosts, duelRace, roundPreviewPost, titleMoves } from './liga';
import { newPolls, nowcastPost, pollKey, pollSentence } from './nowcast';
import { blueskyLength, fitTo, postHash, xLength, type SocialPost } from './post';
import { DRAFT_LEAD_MS, parseMode, plan, type Candidate, type LedgerEntry } from './plan';
import { inWindow, lisbonClock, lisbonInstant, nextSlot, SETTLE_MS, SPACING_MS } from './schedule';

const HOUR = 3_600_000;
const at = (iso: string) => Date.parse(iso);

/* ---------------------------------------------------------- the clock --- */

describe('the posting clock', () => {
  it('reads Lisbon time in winter and summer', () => {
    expect(lisbonClock(at('2026-12-24T09:00:00Z'))).toEqual({ day: '2026-12-24', minutes: 9 * 60 });
    expect(lisbonClock(at('2026-07-01T08:00:00Z'))).toEqual({ day: '2026-07-01', minutes: 9 * 60 });
    expect(lisbonInstant('2026-12-24', 9 * 60)).toBe(at('2026-12-24T09:00:00Z'));
    expect(lisbonInstant('2026-07-01', 9 * 60)).toBe(at('2026-07-01T08:00:00Z'));
  });

  it('posts only from 09:00 to 22:00 in Lisbon', () => {
    expect(inWindow(at('2026-12-24T08:59:00Z'))).toBe(false);
    expect(inWindow(at('2026-12-24T09:00:00Z'))).toBe(true);
    expect(inWindow(at('2026-12-24T22:00:00Z'))).toBe(true);
    expect(inWindow(at('2026-12-24T22:01:00Z'))).toBe(false);
  });

  it('moves a night draft to the morning, keeps three hours between posts and two a day', () => {
    expect(nextSlot(at('2026-12-23T23:30:00Z'), [])).toBe(at('2026-12-24T09:00:00Z'));
    expect(nextSlot(at('2026-12-24T09:00:00Z'), [at('2026-12-24T09:00:00Z')])).toBe(at('2026-12-24T12:00:00Z'));
    const two = [at('2026-12-24T09:00:00Z'), at('2026-12-24T12:00:00Z')];
    expect(nextSlot(at('2026-12-24T12:00:00Z'), two)).toBe(at('2026-12-25T09:00:00Z'));
    expect(nextSlot(at('2026-12-24T12:00:00Z'), two, at('2026-12-24T23:00:00Z'))).toBeNull();
  });
});

/* -------------------------------------------------------------- plans --- */

const post = (id: string, over: Partial<SocialPost> = {}): SocialPost => ({
  id,
  kind: 'liga-round',
  paragraphs: [{ text: 'O Porto é campeão em quase 7 de cada 10 simulações.', drop: null }],
  link: 'https://estimador.pt/pt/desporto/liga/',
  images: [],
  notBefore: '2026-12-22T23:04:00Z',
  expiresAt: '2026-12-27T15:30:00Z',
  keys: [],
  why: 'test',
  ...over,
});
const candidate = (p: SocialPost): Candidate => ({ post: p, hash: postHash(p) });
const entry = (id: string, over: Partial<LedgerEntry> = {}): LedgerEntry => ({
  number: 1, id, scheduled: true, open: true, kind: 'liga-round', keys: [], hold: false, approved: false, ...over,
});
const everything = new Set(['liga-round', 'liga-preview', 'liga-duel', 'nowcast']);

describe('the scheduler', () => {
  const now = at('2026-12-23T21:00:00Z');

  it('drafts a new post for the first free slot after the settle time, in posting hours', () => {
    const [action] = plan({ candidates: [candidate(post('a'))], ledger: [], now, mode: 'veto', evaluated: everything });
    expect(action).toMatchObject({ type: 'create', postAt: at('2026-12-24T09:00:00Z') });
    const [soon] = plan({ candidates: [candidate(post('a'))], ledger: [], now: at('2026-12-24T10:00:00Z'), mode: 'veto', evaluated: everything });
    expect(soon).toMatchObject({ type: 'create', postAt: at('2026-12-24T10:00:00Z') + SETTLE_MS });
  });

  it('does nothing when off, and never drafts a post twice', () => {
    expect(plan({ candidates: [candidate(post('a'))], ledger: [], now, mode: 'off', evaluated: everything })).toEqual([]);
    const closed = entry('a', { open: false, outcome: 'stopped' });
    expect(plan({ candidates: [candidate(post('a'))], ledger: [closed], now, mode: 'veto', evaluated: everything })).toEqual([]);
  });

  it('posts a due draft unless held, and in approve mode only once approved', () => {
    const c = candidate(post('a'));
    const due = entry('a', { hash: c.hash, postAt: at('2026-12-24T09:00:00Z'), expiresAt: at('2026-12-27T15:30:00Z') });
    const t = at('2026-12-24T09:20:00Z');
    expect(plan({ candidates: [c], ledger: [due], now: t, mode: 'veto', evaluated: everything })[0]).toMatchObject({ type: 'publish' });
    expect(plan({ candidates: [c], ledger: [{ ...due, hold: true }], now: t, mode: 'veto', evaluated: everything })[0]).toMatchObject({ type: 'wait', reason: 'on hold' });
    expect(plan({ candidates: [c], ledger: [due], now: t, mode: 'approve', evaluated: everything })[0]).toMatchObject({ type: 'wait', reason: 'waiting for approval' });
    expect(plan({ candidates: [c], ledger: [{ ...due, approved: true }], now: t, mode: 'approve', evaluated: everything })[0]).toMatchObject({ type: 'publish' });
    // A failed publish sets `hold`: no hourly retries, whatever the mode.
    expect(plan({ candidates: [c], ledger: [{ ...due, approved: true, hold: true }], now: t, mode: 'approve', evaluated: everything })[0]).toMatchObject({ type: 'wait', reason: 'on hold' });
  });

  it('posts in the minute the draft prints, not an hour later for a few seconds', () => {
    const c = candidate(post('a'));
    const due = entry('a', { hash: c.hash, postAt: at('2026-12-24T15:40:05Z') });
    const run = (now: string) => plan({ candidates: [c], ledger: [due], now: at(now), mode: 'veto', evaluated: everything });
    expect(run('2026-12-24T15:40:02Z')[0]).toMatchObject({ type: 'publish' });
    expect(run('2026-12-24T15:39:59Z')).toEqual([]);
  });
  it('waits outside posting hours, too close to the last post, and posts one a run', () => {
    const a = candidate(post('a'));
    const b = candidate(post('b'));
    const due = (id: string, hash: string, n: number) => entry(id, { number: n, hash, postAt: at('2026-12-24T09:00:00Z'), expiresAt: at('2026-12-27T15:30:00Z') });
    const late = plan({ candidates: [a], ledger: [due('a', a.hash, 1)], now: at('2026-12-24T23:30:00Z'), mode: 'veto', evaluated: everything });
    expect(late[0]).toMatchObject({ type: 'wait', reason: 'outside posting hours' });
    // A 21:30 slot is first seen by the 22:17 run, and still goes out.
    const evening = entry('a', { hash: a.hash, postAt: at('2026-12-24T21:30:00Z'), expiresAt: at('2026-12-27T15:30:00Z') });
    expect(plan({ candidates: [a], ledger: [evening], now: at('2026-12-24T22:17:00Z'), mode: 'veto', evaluated: everything })[0]).toMatchObject({ type: 'publish' });
    const posted = entry('z', { open: false, outcome: 'posted', postedAt: at('2026-12-24T08:00:00Z') });
    const soon = plan({ candidates: [a], ledger: [due('a', a.hash, 1), posted], now: at('2026-12-24T09:30:00Z'), mode: 'veto', evaluated: everything });
    expect(soon[0]).toMatchObject({ type: 'wait', reason: 'too soon after the last post' });
    const both = plan({ candidates: [a, b], ledger: [due('a', a.hash, 1), due('b', b.hash, 2)], now: at('2026-12-24T12:00:00Z'), mode: 'veto', evaluated: everything });
    expect(both.map(x => x.type)).toEqual(['publish', 'wait']);
  });

  it('redrafts when the figures change, and drops what expired or the data no longer make', () => {
    const c = candidate(post('a'));
    const stale = entry('a', { hash: 'old', postAt: at('2026-12-24T09:00:00Z'), expiresAt: at('2026-12-27T15:30:00Z') });
    const [update] = plan({ candidates: [c], ledger: [stale], now: at('2026-12-24T08:00:00Z'), mode: 'veto', evaluated: everything });
    expect(update).toMatchObject({ type: 'update', postAt: at('2026-12-24T10:00:00Z') });
    const gone = plan({ candidates: [], ledger: [stale], now: at('2026-12-24T08:00:00Z'), mode: 'veto', evaluated: everything });
    expect(gone[0]).toMatchObject({ type: 'close', reason: 'superseded' });
    const expired = plan({ candidates: [c], ledger: [stale], now: at('2026-12-27T16:00:00Z'), mode: 'veto', evaluated: everything });
    expect(expired[0]).toMatchObject({ type: 'close', reason: 'expired' });
    const legacy = plan({ candidates: [], ledger: [entry('liga-2026-27-md15', { scheduled: false, kind: undefined })], now, mode: 'veto', evaluated: everything });
    expect(legacy[0]).toMatchObject({ type: 'close', reason: 'legacy' });
  });

  it('leaves the drafts of a model whose data did not match the live site', () => {
    const waiting = entry('a', { hash: 'x', postAt: at('2026-12-24T09:00:00Z'), expiresAt: at('2026-12-27T15:30:00Z') });
    expect(plan({ candidates: [], ledger: [waiting], now, mode: 'veto', evaluated: new Set(['nowcast']) })).toEqual([]);
  });

  it('drafts a post no earlier than DRAFT_LEAD_MS before its first slot', () => {
    const later = post('duel', { notBefore: new Date(now + DRAFT_LEAD_MS + HOUR).toISOString(), expiresAt: new Date(now + 5 * 24 * HOUR).toISOString() });
    expect(plan({ candidates: [candidate(later)], ledger: [], now, mode: 'veto', evaluated: everything })).toEqual([]);
  });

  it('reads the mode the first flow called draft as approve', () => {
    expect(parseMode('draft', 'veto')).toBe('approve');
    expect(parseMode('AUTO', 'veto')).toBe('auto');
    expect(parseMode('', 'veto')).toBe('veto');
    expect(parseMode('nonsense', 'off')).toBe('off');
  });

  it('keeps the spacing when several drafts are planned at once', () => {
    const ids = ['a', 'b', 'c'].map(id => candidate(post(id)));
    const times = plan({ candidates: ids, ledger: [], now, mode: 'veto', evaluated: everything })
      .filter(a => a.type === 'create').map(a => (a as { postAt: number }).postAt).sort();
    for (let i = 1; i < times.length; i++) expect(times[i] - times[i - 1]).toBeGreaterThanOrEqual(SPACING_MS);
    expect(new Set(times.map(t => lisbonClock(t).day)).size).toBe(2);
  });
});

/* --------------------------------------------------------------- Liga --- */

const footballDir = path.join(process.cwd(), 'public', 'data', 'football');
const season = fs.readdirSync(footballDir).filter(n => /^liga-\d{4}-\d{2}$/.test(n)).sort().pop()!;
const ligaDir = path.join(footballDir, season);
const matchdays = fs.readdirSync(ligaDir).map(f => /^md(\d+)\.json$/.exec(f)?.[1]).filter(Boolean).map(Number).sort((a, b) => a - b);
const md = (n: number): LigaPrediction => JSON.parse(fs.readFileSync(path.join(ligaDir, `md${String(n).padStart(2, '0')}.json`), 'utf8'));

const VOICE = (text: string) => {
  expect(text).not.toMatch(new RegExp('\\p{Extended_Pictographic}', 'u'));
  expect(text).not.toMatch(/[!?·—]/);
  expect(text).not.toMatch(/(^|[\s(])-\d/);
  expect(text).not.toMatch(/\bvocê/i);
  expect(text).not.toMatch(/simulações[\s\S]*simulações/);
};

describe('the Liga posts', () => {
  const rounds = matchdays.filter(n => n >= 1).map(n => ({ n, post: afterRoundPost({ prediction: md(n), previous: n > 0 ? md(n - 1) : null, upcoming: [] }) }));

  it('make one post for every finished round of the season, which fits both networks in the site’s voice', () => {
    expect(rounds.length).toBeGreaterThan(0);
    for (const { n, post: p } of rounds) {
      // Every published file is the final state of its round, or a round left with postponed games.
      if (!p) continue;
      expect(p.id).toBe(`${season}-j${String(n).padStart(2, '0')}`);
      for (const text of [fitTo('x', p), fitTo('bluesky', p)]) VOICE(text);
      expect(xLength(fitTo('x', p))).toBeLessThanOrEqual(280);
      expect(blueskyLength(fitTo('bluesky', p))).toBeLessThanOrEqual(300);
      expect(fitTo('x', p).startsWith(p.paragraphs[0].text)).toBe(true);
      expect(p.images.map(i => i.kind)[0]).toBe('round');
      expect(p.images).toHaveLength(2);
      expect(() => postHash(p)).not.toThrow();
    }
    expect(rounds.filter(r => r.post).length).toBeGreaterThan(rounds.length / 2);
  });

  it('wait while a round is being played', () => {
    const latest = md(matchdays.at(-1)!);
    const midRound = { ...latest, matches_remaining: [{ home: 'A', away: 'B', matchday: latest.matchday }] } as unknown as LigaPrediction;
    expect(afterRoundPost({ prediction: midRound, previous: null, upcoming: [] })).toBeNull();
    // ... unless what is left of it was postponed.
    const postponed = [{ home: 'A', away: 'B', matchday: latest.matchday, postponed: true, kickoff: null }] as unknown as UpcomingFixture[];
    expect(afterRoundPost({ prediction: midRound, previous: null, upcoming: postponed })?.paragraphs[0].text).toContain('Foi adiado um jogo.');
    const twoLeft = { ...latest, matches_remaining: [{ home: 'A', away: 'B', matchday: latest.matchday }, { home: 'C', away: 'D', matchday: latest.matchday }] } as unknown as LigaPrediction;
    const bothPostponed = [...postponed, { home: 'C', away: 'D', matchday: latest.matchday, postponed: true, kickoff: null }] as unknown as UpcomingFixture[];
    expect(afterRoundPost({ prediction: twoLeft, previous: null, upcoming: bothPostponed })?.paragraphs[0].text).toMatch(/ Foram adiados 2 jogos\.$/);
  });

  it('say how the race moved, in the shares the card prints', () => {
    const latest = matchdays.at(-1)!;
    const { moved } = titleMoves(md(latest), md(latest - 1));
    for (const m of moved) expect(Math.abs(m.now - m.before)).toBeGreaterThan(0);
  });

  it('preview a game only between two clubs in the same race', () => {
    const latest = md(matchdays.at(-1)!);
    const ranked = [...latest.table].sort((a, b) => b.p_champion - a.p_champion);
    expect(duelRace(latest, ranked[0].team, ranked[1].team)).toBe('title');
    expect(duelRace(latest, ranked[0].team, ranked.at(-1)!.team)).toBeNull();
  });
});

describe('the posts before games', async () => {
  const { loadLigaData, loadUpcomingFixtures } = await import('@/lib/utils/football-data-loader');
  const prediction = (await loadLigaData()).prediction as LigaPrediction;
  const upcoming = await loadUpcomingFixtures();

  it('announce a round on the morning of its first game, with every game in the image', () => {
    const p = roundPreviewPost({ prediction, upcoming });
    if (!p) return;
    expect(lisbonClock(Date.parse(p.notBefore)).minutes).toBe(9 * 60);
    expect(Date.parse(p.expiresAt)).toBeGreaterThan(Date.parse(p.notBefore));
    for (const net of ['x', 'bluesky'] as const) VOICE(fitTo(net, p));
    expect(fitTo('x', p)).toMatch(/A jornada( \d+)? começa hoje às \d\d:\d\d com o .+ – .+\./);
    expect(p.images).toHaveLength(1);
    expect(p.images[0].kind).toBe('fixtures');
  });

  it('say the day of a game to come in words, never abbreviated', () => {
    expect(kickoffInWords('2026-12-29T20:45:00Z')).toBe('na terça-feira às 20:45');
    expect(kickoffInWords('2026-12-29T20:45:00Z', { date: true })).toBe('na terça-feira, 29 de dezembro, às 20:45');
    expect(kickoffInWords('2027-01-03T18:00:00Z')).toBe('no domingo às 18:00');
    const p = roundPreviewPost({ prediction, upcoming });
    if (p) expect(p.paragraphs.map(x => x.text).join(' ')).not.toMatch(/\b(dom|seg|ter|qua|qui|sex|sáb|dez|jan)\./);
  });

  it('wait for the round before to end', () => {
    const next = upcoming.find(f => !f.postponed);
    if (!next) return;
    const playing = { ...prediction, matchday: next.matchday, matches_remaining: [{ home: next.home, away: next.away, matchday: next.matchday }] } as unknown as LigaPrediction;
    expect(roundPreviewPost({ prediction: playing, upcoming })).toBeNull();
  });

  it('announce at most one title duel a round, on its day and never on the day the round opens', () => {
    const posts = duelPosts({ prediction, upcoming });
    const opens = roundPreviewPost({ prediction, upcoming });
    expect(new Set(posts.map(p => /-j\d+/.exec(p.id)![0])).size).toBe(posts.length);
    for (const p of posts) {
      expect(lisbonClock(Date.parse(p.notBefore)).minutes).toBe(9 * 60);
      expect(p.notBefore).not.toBe(opens?.notBefore);
      expect(Date.parse(p.expiresAt)).toBeGreaterThan(Date.parse(p.notBefore));
      VOICE(fitTo('x', p));
      expect(p.paragraphs[0].text).toMatch(/^(O|A) .+ tem \d.* de hipóteses de título se ganhar, .* se empatar e .* se perder\./);
      expect(p.paragraphs[1].text).toMatch(/^(O|A) .+ recebe (o|a) .+ hoje às \d\d:\d\d\.$/);
      if (p.paragraphs[2]) expect(p.paragraphs[2].text).toMatch(/^O modelo dá \S+ (ao|à) .+, \S+ ao empate e \S+ (ao|à) .+\.$/);
      expect(p.images.map(i => i.kind)).toEqual(['duel']);
    }
  });
});

/* ------------------------------------------------------------ nowcast --- */

describe('the nowcast post', async () => {
  const nowcast = await loadLegislativeNowcast();
  if (!nowcast.available) throw new Error('the nowcast files did not load');
  const figures = await loadNowcastFigures(nowcast);
  if (!figures) throw new Error('the published estimates did not load');
  const images = await loadNowcastImages(nowcast, figures, 0);
  const outletOf = (url: string | null) => pollOutlet(url)?.pt ?? null;

  it('names the latest poll only on the first post, and every poll not yet posted after that', () => {
    const first = newPolls(nowcast.file, new Set());
    expect(new Set(first.map(p => p.fieldwork_end)).size).toBe(1);
    const handled = new Set(nowcast.file.polls.map(pollKey));
    expect(newPolls(nowcast.file, handled)).toEqual([]);
    const [latest] = first;
    handled.delete(pollKey(latest));
    expect(newPolls(nowcast.file, handled)).toEqual([latest]);
    // Once posted, every poll behind the estimate counts as named.
    expect(new Set(nowcastPost({ file: nowcast.file, figures, images, handled: new Set(), outletOf })?.keys)).toEqual(new Set(nowcast.file.polls.map(pollKey)));
  });

  it('gives the poll and what changed in the estimate since the last one, and fits both networks', () => {
    const p = nowcastPost({ file: nowcast.file, figures, images, handled: new Set(), outletOf })!;
    expect(p.paragraphs[0].text).toBe(`${images[0].title}.`);
    expect(p.images).toHaveLength(2);
    if (figures.before) expect(fitTo('x', p)).toContain('Na nossa estimativa, ');
    for (const text of [fitTo('x', p), fitTo('bluesky', p)]) {
      VOICE(text);
      expect(text).toContain('sondagem');
    }
    // Every poll of the estimate, posted alone, fits too.
    for (const poll of nowcast.file.polls) {
      const handled = new Set(nowcast.file.polls.filter(q => q !== poll).map(pollKey));
      const one = nowcastPost({ file: { ...nowcast.file, run: { ...nowcast.file.run, as_of: poll.fieldwork_end } }, figures, images, handled, outletOf });
      if (one) expect(xLength(fitTo('x', one))).toBeLessThanOrEqual(280);
    }
  });

  it('names three or more new polls together', () => {
    // Three polls in the estimate's last week, whatever the live feed holds.
    const [base] = nowcast.file.polls;
    const day = nowcast.file.run.as_of.slice(0, 10);
    const polls = ['Pitagórica', 'Intercampus', 'CESOP'].map(pollster => ({ ...base, pollster, fieldwork_end: day }));
    const file = { ...nowcast.file, polls };
    const handled = new Set(['nothing posted yet|1900-01-01']);
    const p = nowcastPost({ file, figures, images, handled, outletOf })!;
    const texts = p.paragraphs.map(q => q.text);
    expect(texts[1]).toBe('Entraram na estimativa 3 novas sondagens, do CESOP, da Intercampus e da Pitagórica.');
    // Three releases of one tracker name it once.
    const tracker = [6, 3, 0].map(back => new Date(Date.parse(day) - back * 86_400_000).toISOString().slice(0, 10)).map(fieldwork_end => ({ ...base, pollster: 'Pitagórica', fieldwork_end }));
    const one = nowcastPost({ file: { ...nowcast.file, run: { ...nowcast.file.run, as_of: day }, polls: tracker }, figures, images, handled, outletOf })!;
    expect(one.paragraphs[1].text).toBe('Entraram na estimativa 3 novas sondagens, da Pitagórica.');
  });

  it('prints a poll as published', () => {
    const poll = { pollster: 'Pitagórica', fieldwork_start: '2026-11-23', fieldwork_end: '2026-12-18', sample_size: 804, shares: { PS: 0.287, AD: 0.263, CH: 0.256, IL: 0.054 }, source_url: null };
    expect(pollSentence(poll, ['PS', 'CH', 'AD', 'IL'], 'a CNN Portugal', { lead: 'A nova sondagem' }))
      .toBe('A nova sondagem da Pitagórica para a CNN Portugal dá 28,7% ao PS, 26,3% à AD e 25,6% ao Chega (23 nov. a 18 dez., 804 entrevistas).');
    expect(pollSentence({ ...poll, pollster: 'ICS/ISCTE', sample_size: 1004 }, ['PS'], null, { lead: 'A sondagem' }))
      .toBe('A sondagem do ICS/ISCTE dá 28,7% ao PS (23 nov. a 18 dez., 1\u00a0004 entrevistas).');
  });
});

describe('the X request signature', () => {
  it('matches the OAuth 1.0a worked example in X’s documentation', async () => {
    const { oauthHeader } = await import('../../../scripts/lib/social-networks.mjs');
    const header = oauthHeader('POST', 'https://api.twitter.com/1.1/statuses/update.json', {
      apiKey: 'xvz1evFS4wEEPTGEFPHBog',
      apiSecret: 'kAcSOqF21Fu85e7zjz7ZN2U4ZRhfV3WpwPAoE3Z7kBw',
      accessToken: '370773112-GmHxMAgYyLbNEtIKZeRNFsMKPR9EyMZeS9weJAEb',
      accessSecret: 'LswwdoUaIvS8ltyTt5jkRh4J50vUPVVHtR2YPi5kE',
    }, {
      nonce: 'kYjzVBB8Y0ZFabxSWbWovY3uYSQ2pTgmZeNu2VS4cg',
      timestamp: 1318622958,
      signed: { include_entities: 'true', status: 'Hello Ladies + Gentlemen, a signed OAuth request!' },
    });
    expect(header).toContain('oauth_signature="hCtSmYh%2BiHYCEqBWrE7C7hYmtUk%3D"');
  });
});

describe('fitting a long post', () => {
  it('drops the lowest paragraphs first and keeps the finding and the link', () => {
    const long = (n: number) => 'x'.repeat(n);
    const p = { id: 't', link: 'https://estimador.pt/pt/', paragraphs: [
      { text: 'Finding.', drop: null }, { text: `Keep ${long(150)}.`, drop: 2 }, { text: `Go ${long(150)}.`, drop: 1 },
    ] };
    expect(fitTo('x', p)).toBe(['Finding.', `Keep ${long(150)}.`, p.link].join('\n\n'));
    p.paragraphs[1].text = `Keep ${long(300)}.`;
    expect(fitTo('x', p)).toBe(['Finding.', p.link].join('\n\n'));
  });
});

describe('the network record on a post’s issue', async () => {
  const { postingLine, readNetworkRecord, writtenByScheduler } = await import('./record');
  it('tells posted, failed and unfinished calls apart', () => {
    expect(readNetworkRecord([postingLine('Bluesky'), 'Posted:\n- Bluesky: https://bsky.app/profile/x/post/1', postingLine('X')]))
      .toEqual({ done: new Set(['Bluesky']), unknown: new Set(['X']) });
    expect(readNetworkRecord([postingLine('X'), 'Summary:\n- Bluesky: skipped, no secret\n- X: failed, HTTP 402'])).toEqual({ done: new Set(), unknown: new Set() });
    expect(readNetworkRecord(['A note that mentions Posting to X... in the middle of a line'])).toEqual({ done: new Set(), unknown: new Set() });
  });
  it('is written by the workflow or by the owner’s own account (the Mac’s token), never by anyone else', () => {
    expect(writtenByScheduler('github-actions[bot]', 'bernardocaldas')).toBe(true);
    expect(writtenByScheduler('BernardoCaldas', 'bernardocaldas')).toBe(true);
    expect(writtenByScheduler('someone', 'bernardocaldas')).toBe(false);
    expect(writtenByScheduler(null, 'bernardocaldas')).toBe(false);
    expect(writtenByScheduler(undefined, '')).toBe(false);
  });
});
