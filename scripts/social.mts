#!/usr/bin/env -S npx tsx
/**
 * The social scheduler: reads what the site publishes, decides which posts are
 * due (src/lib/social), keeps the record in GitHub issues labelled `social`
 * and posts to Bluesky and X. Run hourly on the owner's Mac by
 * scripts/social-reword-mac.sh, which posts to X through a browser there
 * (SOCIAL_X_BROWSER=1, scripts/lib/social-x-browser.mjs): X's API is paid and
 * the owner chose not to pay (24 Dec 2026). .github/workflows/social.yml runs
 * the dry run only.
 *
 *   npx tsx scripts/social.mts [--at 2026-12-24T09:00:00Z] [--out dir] [--no-live-check]
 *       Dry run: the posts the data make now, their texts and what the
 *       scheduler would do. Reads the ledger only when GITHUB_TOKEN is set.
 *   npx tsx scripts/social.mts --tick
 *       The same, then does it: drafts, redrafts, drops and posts.
 *   npx tsx scripts/social.mts --reword
 *       On the owner's Mac (scripts/social-reword-mac.sh, hourly, after --tick): asks Gemini
 *       Neon to reword each open draft that has no rewrite yet and to write its
 *       images' headlines, and puts what passes the checks into its issue. The
 *       scheduler uses it if it still passes at posting time, else the template.
 *
 * Env: GITHUB_TOKEN, GITHUB_REPOSITORY (owner/name), SOCIAL_MODE
 * (off|approve|veto|auto), SOCIAL_APPROVER (default bernardocaldas: the Mac's
 * token is his too, so his issues and comments are read as the ledger), the
 * networks' secrets (scripts/lib/social-networks.mjs) and, for --reword
 * and --rewrite, the agy CLI and SOCIAL_LLM_MODEL (scripts/lib/social-rewrite.mts).
 *   --all       in a dry run, also the posts that wait for the opening one.
 *   --rewrite   in a dry run, also ask the model for each post's rewrite and headlines.
 */

import fs from 'node:fs';
import path from 'node:path';
import { teamDisplayName } from '@/lib/config/football';
import { partyName } from '@/lib/nowcast-copy';
import { loadLegislativeNowcast } from '@/lib/utils/data-loader';
import { loadGameFixtures, loadLigaData, loadUpcomingFixtures } from '@/lib/utils/football-data-loader';
import { loadNowcastFigures, loadNowcastImages } from '@/lib/utils/social-loader';
import { pollOutlet } from '@/lib/nowcast-polls';
import { seatsImage, votesImage, type PlayedGame, type PostImage } from '@/lib/social/images';
import { afterRoundPost, duelPosts, roundPreviewPost } from '@/lib/social/liga';
import { nowcastPost } from '@/lib/social/nowcast';
import { gateOnOpening, OPENING } from '@/lib/social/opening';
import { fitTo, fullText, postHash, type SocialPost } from '@/lib/social/post';
import { postingLine, readNetworkRecord, writtenByScheduler } from '@/lib/social/record';
import { checkHeadline, RECENT_HEADLINES, withHeadlines } from '@/lib/social/headlines';
import { checkRewrite, recentText, RECENT_POSTS, withWords } from '@/lib/social/rewrite';
import { markerLine, parseMode, plan, readMarker, type Action, type Candidate, type LedgerEntry, type SocialMode } from '@/lib/social/plan';
import type { LigaPrediction } from '@/types/football';
import { POST as IMAGE_SIZE, render } from './lib/images/canvas.mts';
import { drawPostImage } from './lib/images/posts.mts';
import { configuredNetworks, postToBluesky, postToX } from './lib/social-networks.mjs';
import { postToXBrowser, xBrowserConfigured } from './lib/social-x-browser.mjs';
import { rewriteModel, rewritePost, writeHeadlines } from './lib/social-rewrite.mts';

/** The mode when the SOCIAL_MODE variable is not set. */
// The owner's choice (23 December 2026, "Post unless I stop it"): posts go out at their time unless
// he closes the issue or adds `hold`. The repository variable SOCIAL_MODE overrides it.
const DEFAULT_MODE: SocialMode = 'veto';
const SITE = 'https://estimador.pt';
const LABEL = 'social';
/** The freshness check's issue (.github/workflows/site-freshness.yml): while it is open, nothing is drafted or posted. */
const STALE_ALERT_TITLE = 'estimador.pt has stopped updating';
/** Bluesky refuses a blob near 1 MB: an image goes at half the size when the 2× one is larger. */
const BLUESKY_MAX_BYTES = 950_000;

const args = process.argv.slice(2);
const arg = (name: string) => { const i = args.indexOf(name); return i === -1 ? null : args[i + 1]; };
const has = (name: string) => args.includes(name);
const tick = has('--tick');
const rewordRun = has('--reword');
const now = arg('--at') ? Date.parse(arg('--at')!) : Date.now();
const mode = parseMode(process.env.SOCIAL_MODE, DEFAULT_MODE);
const approver = process.env.SOCIAL_APPROVER || 'bernardocaldas';
const lisbon = (ms: number) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Lisbon', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(ms));

/* ------------------------------------------------------------- GitHub --- */

async function github(method: string, route: string, body?: unknown) {
  const response = await fetch(`https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}${route}`, {
    method,
    headers: { authorization: `Bearer ${process.env.GITHUB_TOKEN}`, accept: 'application/vnd.github+json', 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) throw new Error(`GitHub ${method} ${route}: ${response.status} ${await response.text()}`);
  return response.status === 204 ? null : response.json();
}

interface Issue {
  number: number;
  title: string;
  body: string | null;
  state: 'open' | 'closed';
  state_reason: string | null;
  closed_at: string | null;
  labels: Array<{ name: string }>;
  user: { login: string } | null;
  pull_request?: unknown;
}

async function socialIssues(): Promise<Issue[]> {
  const all: Issue[] = [];
  for (let page = 1; page <= 10; page++) {
    const issues = await github('GET', `/issues?labels=${LABEL}&state=all&per_page=100&page=${page}`) as Issue[];
    all.push(...issues.filter(i => !i.pull_request));
    if (issues.length < 100) break;
    if (page === 10) console.log('The social ledger has over 1 000 issues; only the newest 1 000 are read.');
  }
  return all;
}

/**
 * The ledger, from the issues the scheduler opened (its marker, author and
 * title must agree). A closed issue labelled `posted` went out; one labelled
 * `dropped` was closed here; any other closed one was stopped by a person.
 */
function readLedger(issues: Issue[]): LedgerEntry[] {
  const entries: LedgerEntry[] = [];
  for (const issue of issues) {
    // The marker is the body's last line, written here; a hand-edited one that no longer parses is skipped.
    if (!writtenByScheduler(issue.user?.login, approver)) continue;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const marker = readMarker(issue.body ?? '') as any;
    if (marker === undefined) continue;
    if (marker === null) { console.log(`#${issue.number}: its marker does not parse; skipped.`); continue; }
    if (issue.title !== `Social post: ${marker.id}`) continue;
    const labels = new Set(issue.labels.map(l => l.name));
    const scheduled = marker.v === 2;
    entries.push({
      number: issue.number,
      id: marker.id,
      scheduled,
      open: issue.state === 'open',
      outcome: issue.state === 'open' ? undefined : labels.has('posted') ? 'posted' : labels.has('dropped') ? 'dropped' : 'stopped',
      postedAt: labels.has('posted') && issue.closed_at ? Date.parse(issue.closed_at) : undefined,
      hash: marker.hash,
      postAt: typeof marker.postAt === 'string' ? Date.parse(marker.postAt) : undefined,
      expiresAt: typeof marker.expiresAt === 'string' ? Date.parse(marker.expiresAt) : undefined,
      kind: marker.kind,
      keys: Array.isArray(marker.keys) ? marker.keys : [],
      hold: labels.has('hold'),
      approved: labels.has('approved'),
      words: Array.isArray(marker.words) ? marker.words.map(String) : undefined,
      // A draft made before the marker held them has its headlines in the "Images:" line.
      titles: Array.isArray(marker.titles) ? marker.titles.map(String)
        : [...(issue.body ?? '').match(/^Images: (".*"(?: and ".*")*)\. To see them/m)?.[1].matchAll(/"([^"]+)"/g) ?? []].map(m => m[1]),
    });
  }
  return entries;
}

/** Whether the `approved` label on an issue was last added by the approver. */
async function approvedByApprover(issueNumber: number): Promise<boolean> {
  type Event = { event: string; label?: { name: string }; actor?: { login: string } };
  const events: Event[] = [];
  for (let page = 1; page <= 10; page++) {
    const batch = await github('GET', `/issues/${issueNumber}/events?per_page=100&page=${page}`) as Event[];
    events.push(...batch);
    if (batch.length < 100) break;
  }
  const last = events.filter(e => e.event === 'labeled' && e.label?.name === 'approved').at(-1);
  return last?.actor?.login === approver;
}

async function staleAlertOpen(): Promise<boolean> {
  for (let page = 1; page <= 10; page++) {
    const issues = await github('GET', `/issues?state=open&per_page=100&page=${page}`) as Issue[];
    if (issues.some(i => i.title === STALE_ALERT_TITLE)) return true;
    if (issues.length < 100) return false;
  }
  return false;
}

/* --------------------------------------------------------------- data --- */

/** Every club, party and pollster the data know: a rewrite may name only those its template names. */
const entities = new Set<string>();

/** A file as the live site serves it, or null when the site does not answer. */
async function liveJson(sitePath: string) {
  if (has('--no-live-check')) return undefined;
  try {
    const response = await fetch(`${SITE}${sitePath}`, { signal: AbortSignal.timeout(20_000), headers: { 'cache-control': 'no-cache' } });
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}

function previousForecast(dir: string, matchday: number): LigaPrediction | null {
  const files = fs.readdirSync(dir).map(f => /^md(\d+)\.json$/.exec(f)).filter(Boolean).map(m => Number(m![1])).filter(n => n < matchday).sort((a, b) => a - b);
  const md = files.at(-1);
  return md === undefined ? null : JSON.parse(fs.readFileSync(path.join(dir, `md${String(md).padStart(2, '0')}.json`), 'utf8'));
}

/** The posts the data make now, by kind, and the kinds whose data matched the live site. */
async function candidates(ledger: LedgerEntry[]): Promise<{ posts: SocialPost[]; evaluated: Set<string>; notes: string[] }> {
  // Polls a post named, or a person stopped: never posted again.
  const handled = new Set(ledger.filter(e => e.kind === 'nowcast' && (e.outcome === 'posted' || e.outcome === 'stopped')).flatMap(e => e.keys));
  const nowcastsPosted = ledger.filter(e => e.kind === 'nowcast' && e.outcome === 'posted').length;
  const posts: SocialPost[] = [];
  entities.clear();
  const evaluated = new Set<string>();
  const notes: string[] = [];

  const liga = await loadLigaData();
  if (liga.prediction) {
    const prediction = liga.prediction as LigaPrediction;
    for (const row of prediction.table) entities.add(teamDisplayName(row.team));
    const file = `md${String(liga.matchday).padStart(2, '0')}.json`;
    const live = await liveJson(`/data/football/liga-${prediction.season}/${file}`);
    if (live === undefined || live?.timestamp === prediction.timestamp) {
      const upcoming = await loadUpcomingFixtures();
      const dir = path.join(process.cwd(), 'public', 'data', 'football', `liga-${prediction.season}`);
      const record = (await loadGameFixtures())?.matchdays.find(m => m.matchday === prediction.matchday);
      const games = (record?.fixtures ?? []).filter(g => typeof g.home_goals === 'number' && typeof g.away_goals === 'number')
        .map(g => ({ home: g.home, away: g.away, home_goals: g.home_goals!, away_goals: g.away_goals!, kickoff: g.kickoff, p_home: g.p_home ?? null, p_draw: g.p_draw ?? null, p_away: g.p_away ?? null }) satisfies PlayedGame);
      const round = afterRoundPost({ prediction, previous: previousForecast(dir, prediction.matchday), upcoming, games });
      if (round) posts.push(round);
      const next = roundPreviewPost({ prediction, upcoming });
      if (next) posts.push(next);
      posts.push(...duelPosts({ prediction, upcoming }));
      evaluated.add('liga-round').add('liga-preview').add('liga-duel');
    } else {
      notes.push(`Liga: the live site serves ${file} of ${live?.timestamp ?? '(no answer)'}, this checkout ${prediction.timestamp}; Liga waits for the deploy.`);
    }
  }

  const nowcast = await loadLegislativeNowcast();
  if (nowcast.available) {
    for (const party of nowcast.file.parties) entities.add(partyName(party));
    for (const poll of nowcast.file.polls) entities.add(poll.pollster);
    const live = await liveJson('/data/elections/legislative-nowcast/nowcast.json');
    if (live === undefined || live?.run?.id === nowcast.file.run.id) {
      const figures = await loadNowcastFigures(nowcast);
      if (figures) {
        const post = nowcastPost({ file: nowcast.file, figures, images: await loadNowcastImages(nowcast, figures, nowcastsPosted), turn: nowcastsPosted, handled, outletOf: url => pollOutlet(url)?.pt ?? null });
        if (post) posts.push(post);
        evaluated.add('nowcast');
      } else notes.push('Nowcast: the published estimates (history.json) did not load; the nowcast waits.');
    } else {
      notes.push(`Nowcast: the live site serves run ${live?.run?.id ?? '(no answer)'}, this checkout ${nowcast.file.run.id}; the nowcast waits for the deploy.`);
    }
  }
  // Nothing past its time, nothing a network cannot take.
  return { posts: posts.filter(p => now < Date.parse(p.expiresAt)), evaluated, notes };
}

/** The opening post's images: the seats and the votes of the estimate its words quote. */
async function openingImages(): Promise<PostImage[]> {
  const nowcast = await loadLegislativeNowcast();
  const figures = OPENING && nowcast.available ? await loadNowcastFigures(nowcast, OPENING.estimate) : null;
  if (OPENING && !figures) throw new Error(`the estimate of ${OPENING.estimate} the opening post draws did not load`);
  // The quieter of the two headlines about the seats is the change since the election, which the words lead with.
  return figures ? [seatsImage(figures, 1), votesImage(figures)] : [];
}

/* ------------------------------------------------------------- images --- */

const ASPECT = { width: IMAGE_SIZE.width, height: IMAGE_SIZE.height };
const renderImages = (post: SocialPost, scale = 2) => post.images.map(image => ({ png: render(drawPostImage(image), scale), alt: image.alt, aspect: ASPECT }));

/** Whether an image can be drawn with this headline: a long one that would break badly throws. */
function fits(post: SocialPost, image: number, title: string): boolean {
  try { drawPostImage({ ...post.images[image], title }); return true; } catch { return false; }
}

/* -------------------------------------------------------------- texts --- */

/** What the model gave a post: its words, its images' headlines, either, or neither. */
interface Rewrite { paragraphs: string[] | null; titles: string[] | null; note: string }

const titlesOf = (post: SocialPost) => post.images.map(i => i.title);
const rewritten = (template: SocialPost, { paragraphs, titles }: Rewrite) => {
  const post = paragraphs ? withWords(template, paragraphs) : template;
  return titles ? withHeadlines(post, titles) : post;
};

function marker(post: SocialPost, hash: string, postAt: number, words: string[] | null, titles: string[]) {
  return markerLine({ v: 2, id: post.id, kind: post.kind, hash, postAt: new Date(postAt).toISOString(), expiresAt: post.expiresAt, keys: post.keys, ...(words ? { words } : {}), titles });
}

/** The networks this run can post to, in words ("Bluesky and X"); both while none is set up. */
function targets(): string {
  const { bluesky, x } = configuredNetworks();
  const names = [...(bluesky ? ['Bluesky'] : []), ...(x || xBrowserConfigured() ? ['X'] : [])];
  return names.length ? names.join(' and ') : 'Bluesky and X';
}

function issueBody(template: SocialPost, hash: string, postAt: number, rewrite: Rewrite | null): string {
  const post = rewrite ? rewritten(template, rewrite) : template;
  const when = mode === 'approve'
    ? `**Ready from ${lisbon(postAt)} (Lisbon).** Add the \`approved\` label to post it to ${targets()}; close the issue to drop it.`
    : `**Goes out ${lisbon(postAt)} (Lisbon)** to ${targets()}, unless you close this issue or add the \`hold\` label.`;
  const images = post.images.length === 0 ? 'No image: the networks show the linked page\'s own preview.'
    : `Images: ${post.images.map(i => `"${i.title}"`).join(' and ')}. To see them: \`npx tsx scripts/social.mts --out social-out\`, or the artifacts of the latest "Social posts (dry run)".`;
  return [
    when,
    '',
    `Why: ${post.why} It stops being timely at ${lisbon(Date.parse(post.expiresAt))}; if it has not gone out by then it is dropped.`,
    '',
    '**Bluesky**', '```text', fitTo('bluesky', post), '```',
    '**X**', '```text', fitTo('x', post), '```',
    '**Full text** (LinkedIn or anywhere by hand)', '```text', fullText(post), '```',
    ...(rewrite?.paragraphs
      ? [`Text ${rewrite.note}, checked against the template's figures and names. The template, which goes out instead if a check fails at posting time:`, '```text', fitTo('x', template), '```']
      : rewrite ? [`Template text: ${rewrite.note}.`]
        : post.kind === 'opening' ? ['The text you approved, word for word: it is never reworded.']
          : ['Template text. A reworded version may replace it within the hour (Gemini Neon, run on the owner\'s Mac); the template goes out if it does not.']),
    images,
    ...(rewrite?.titles ? [`Image headlines by ${rewriteModel()}. The rules' own, used if a check fails at posting time: ${titlesOf(template).map(t => `"${t}"`).join(' and ')}.`] : []),
    ...post.images.map(i => `Alt text: ${i.alt}`),
    '',
    marker(template, hash, postAt, rewrite?.paragraphs ?? null, titlesOf(post)),
  ].join('\n');
}

/* ------------------------------------------------------------ actions --- */

async function closeEntry(entry: LedgerEntry, why: string) {
  await github('POST', `/issues/${entry.number}/comments`, { body: why });
  await github('POST', `/issues/${entry.number}/labels`, { labels: ['dropped'] });
  await github('PATCH', `/issues/${entry.number}`, { state: 'closed', state_reason: 'not_planned' });
}

/**
 * What earlier runs did on this issue, from its own comments: the networks it
 * went out to, and the ones a run started posting to without recording how it ended.
 */
async function networkRecord(issueNumber: number) {
  const comments: Array<{ body?: string; user?: { login: string } | null }> = [];
  for (let page = 1; page <= 10; page++) {
    const batch = await github('GET', `/issues/${issueNumber}/comments?per_page=100&page=${page}`) as typeof comments;
    // Only the scheduler's own comments count.
    comments.push(...batch.filter(c => writtenByScheduler(c.user?.login, approver)));
    if (batch.length < 100) break;
  }
  return readNetworkRecord(comments.map(c => c.body ?? ''));
}

async function publish(entry: LedgerEntry, post: SocialPost) {
  // Read the issue again: a `hold` or a close in the last hour may not have had a run of its own
  // (GitHub keeps one pending run per concurrency group).
  const fresh = await github('GET', `/issues/${entry.number}`) as Issue;
  if (fresh.state !== 'open' || fresh.labels.some(l => l.name === 'hold') || (mode === 'approve' && !fresh.labels.some(l => l.name === 'approved'))) {
    console.log(`#${entry.number} changed since the ledger was read (closed, on hold or not approved); not posted.`);
    return;
  }
  const { done, unknown } = await networkRecord(entry.number);
  if (unknown.size > 0) {
    // A run died between a network call and its record: posting again could post twice.
    await github('POST', `/issues/${entry.number}/comments`, { body: `An earlier run started posting to ${[...unknown].join(' and ')} and did not record the result. Check the account${unknown.size > 1 ? 's' : ''}; if the post is not there, delete the line "Posting to …" above and remove \`hold\` to try again.` });
    await github('POST', `/issues/${entry.number}/labels`, { labels: ['hold'] });
    return;
  }
  // The words the draft showed, when they still pass every check against the template (same hash, same facts).
  if (entry.words) {
    // Without the names (a loader that did not load), the name check could not see a swapped club or party.
    const problems = entities.size ? checkRewrite(post, entry.words, entities) : ['no club, party or pollster names were loaded'];
    if (problems.length === 0) post = withWords(post, entry.words);
    else console.log(`#${entry.number}: its rewrite fails a check (${problems.join('; ')}); the template goes out.`);
  }
  post = withHeadlines(post, post.images.map((image, i) => {
    const title = entry.titles?.[i];
    // The opening post's images are the ones the owner saw.
    if (!title || title === image.title || entry.titles!.length !== post.images.length || post.kind === 'opening') return image.title;
    const problems = entities.size ? checkHeadline(post, i, title, [], entities) : ['no club, party or pollster names were loaded'];
    if (!problems.length && !fits(post, i, title)) problems.push('it does not fit the image');
    if (problems.length) console.log(`#${entry.number}: the headline "${title}" fails a check (${problems.join('; ')}); the rule's own is used.`);
    return problems.length ? image.title : title;
  }));
  const images = renderImages(post);
  const small = images.some(i => i.png.length > BLUESKY_MAX_BYTES) ? renderImages(post, 1) : images;
  const networks: Array<['Bluesky' | 'X', () => Promise<{ url?: string; skipped?: string }>]> = [
    ['Bluesky', () => postToBluesky({ text: fitTo('bluesky', post), images: small, link: post.link })],
    // On the owner's Mac, X goes through its browser (scripts/lib/social-x-browser.mjs), not the paid API.
    ['X', () => (xBrowserConfigured() ? postToXBrowser : postToX)({ text: fitTo('x', post), images })],
  ];
  const lines: string[] = [];
  let failed = false;
  for (const [network, send] of networks) {
    if (done.has(network)) { lines.push(`- ${network}: already posted, see above`); continue; }
    try {
      const configured = network === 'X' ? configuredNetworks().x || xBrowserConfigured() : configuredNetworks().bluesky;
      // Recorded before the call, so a run that dies half-way never leads to a second post.
      if (configured) await github('POST', `/issues/${entry.number}/comments`, { body: postingLine(network) });
      const result = await send();
      const line = result.url ? `- ${network}: ${result.url}` : `- ${network}: skipped, ${result.skipped}`;
      lines.push(line);
      // Recorded at once, so a retry after a later failure never posts this network twice.
      if (result.url) await github('POST', `/issues/${entry.number}/comments`, { body: `Posted:\n${line}` })
        .catch(error => console.error(`Posted to ${network} but could not record it on #${entry.number}: ${error.message}`));
    } catch (error) {
      failed = true;
      lines.push(`- ${network}: failed, ${(error as Error).message}`);
    }
  }
  if (failed) {
    // No hourly retries into a failing network: the draft waits on hold for a person.
    await github('POST', `/issues/${entry.number}/comments`, { body: `Summary:\n${lines.join('\n')}\n\nA network failed, so this draft is now on \`hold\`. Remove the label to try again; networks already posted are skipped.` });
    await github('POST', `/issues/${entry.number}/labels`, { labels: ['hold'] });
  } else {
    await github('POST', `/issues/${entry.number}/comments`, { body: `Summary:\n${lines.join('\n')}` });
    await github('POST', `/issues/${entry.number}/labels`, { labels: ['posted'] });
    await github('PATCH', `/issues/${entry.number}`, { state: 'closed', state_reason: 'completed' });
  }
  console.log(lines.join('\n'));
  if (failed) process.exitCode = 1;
}

const CLOSE_WHY: Record<string, string> = {
  expired: 'Dropped: the time when this post was news has passed.',
  superseded: 'Dropped: the data no longer make this post (a newer forecast or estimate replaced it). Whatever the new data make is drafted as a new post, under its own name.',
  legacy: 'Dropped: drafts are now scheduled per round and per poll (scripts/social.mts), not per forecast file. This draft was made after the first game of its round, so its figures went out of date within the weekend.',
  'no-slot': 'Dropped: the figures changed and no posting slot was left before the post stopped being timely.',
};

/** The texts of the last posts of a kind, for a rewrite to differ from. */
function recentOf(ledger: LedgerEntry[], post: SocialPost): string[] {
  return ledger
    .filter(e => e.kind === post.kind && e.id !== post.id && e.words && (e.open || e.outcome === 'posted'))
    .sort((a, b) => b.number - a.number)
    .slice(0, RECENT_POSTS)
    .map(e => recentText({ paragraphs: e.words!.map(text => ({ text, drop: null })), link: '' }));
}

/** The headlines on the last posts' images, of any kind: a reader of the account sees them in one list. */
function recentHeadlines(ledger: LedgerEntry[], post: SocialPost): string[] {
  return ledger
    .filter(e => e.id !== post.id && e.titles && (e.open || e.outcome === 'posted'))
    .sort((a, b) => b.number - a.number)
    .slice(0, RECENT_HEADLINES)
    .flatMap(e => e.titles!);
}

/** The model's words and headlines for a post; what `have` already holds is kept. */
async function askModel(post: SocialPost, ledger: LedgerEntry[], have: { words?: string[]; titles?: string[] } = {}): Promise<Rewrite> {
  const text = have.words ? { paragraphs: have.words, note: `rewritten by ${rewriteModel()}` } : await rewritePost(post, { recent: recentOf(ledger, post), entities });
  const heads = have.titles ? { titles: have.titles, note: 'kept' }
    : await writeHeadlines(text.paragraphs ? withWords(post, text.paragraphs) : post, { recent: recentHeadlines(ledger, post), entities, fits: (i, title) => fits(post, i, title) });
  console.log(`${post.id}: text ${text.note}; headlines ${heads.note}`);
  return { paragraphs: text.paragraphs, titles: heads.titles, note: text.note };
}

/** The line only the scheduler's own run knows (the mode's "when" line), taken from the body it wrote. */
function keepRunLines(body: string, written: string): string {
  return [written.split('\n')[0], ...body.split('\n').slice(1)].join('\n');
}

/**
 * --reword: each open draft whose figures are still the data's and which has no
 * rewrite, or no headline of the model's on its images, gets one. The issue is read again just before it is written, so a
 * redraft made meanwhile by the scheduler is never overwritten.
 */
async function reword(list: Candidate[], ledger: LedgerEntry[]) {
  for (const { post, hash } of list) {
    const entry = ledger.find(e => e.open && e.scheduled && e.id === post.id);
    // The opening post's words are the owner's own, never reworded.
    if (post.kind === 'opening') continue;
    if (!entry || entry.hash !== hash || entry.postAt === undefined) continue;
    // A draft starts with the rules' headlines; different ones are the model's.
    const titles = entry.titles?.some((title, i) => title !== post.images[i]?.title) ? entry.titles : undefined;
    if (entry.words && (titles || !post.images.length)) continue;
    if (entry.postAt - now < 15 * 60_000) { console.log(`#${entry.number}: due within 15 minutes; left as the template.`); continue; }
    const rewrite = await askModel(post, ledger, { words: entry.words, titles });
    // Nothing the draft does not already have.
    if ((!rewrite.paragraphs || entry.words) && (!rewrite.titles || titles)) continue;
    const fresh = await github('GET', `/issues/${entry.number}`) as Issue;
    const marker = readMarker(fresh.body ?? '') as { hash?: string; words?: unknown; titles?: unknown } | null | undefined;
    const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
    if (fresh.state !== 'open' || marker?.hash !== hash || !same(marker.words, entry.words) || !same(marker.titles, entry.titles)) { console.log(`#${entry.number}: changed meanwhile; not written.`); continue; }
    await github('PATCH', `/issues/${entry.number}`, { body: keepRunLines(issueBody(post, hash, entry.postAt, rewrite), fresh.body ?? '') });
    // The next draft of this run differs from this one too.
    Object.assign(entry, { words: rewrite.paragraphs ?? undefined, titles: titlesOf(rewritten(post, rewrite)) });
    console.log(`#${entry.number}: reworded.`);
  }
}

async function execute(actions: Action[]) {
  const networks = configuredNetworks();
  // Until a network has its secrets nothing could go out, so nothing is drafted
  // either (drafts that could only expire would be noise in the owner's issues);
  // the old flow's drafts are still closed.
  const live = Boolean(networks.bluesky || networks.x || xBrowserConfigured());
  if (!live) console.log('No network has its secrets: nothing is drafted or posted (see the plan above).');
  for (const action of actions) {
    if (!live && action.type !== 'close') continue;
    // One failing action (a GitHub call) never stops the others of this run.
    try {
      if (action.type === 'create') {
        const issue = await github('POST', '/issues', {
          title: `Social post: ${action.post.id}`,
          body: issueBody(action.post, action.hash, action.postAt, null),
          labels: [LABEL],
          ...(mode === 'auto' ? {} : { assignees: [approver] }),
        }) as Issue;
        console.log(`Drafted #${issue.number} ${action.post.id} for ${lisbon(action.postAt)}`);
      } else if (action.type === 'update') {
        await github('PATCH', `/issues/${action.entry.number}`, { body: issueBody(action.post, action.hash, action.postAt, null) });
        await github('POST', `/issues/${action.entry.number}/comments`, { body: `The figures changed, so the text above is new and the post moved to ${lisbon(action.postAt)} (Lisbon).` });
        console.log(`Redrafted #${action.entry.number} ${action.post.id} for ${lisbon(action.postAt)}`);
      } else if (action.type === 'close') {
        await closeEntry(action.entry, CLOSE_WHY[action.reason]);
        console.log(`Dropped #${action.entry.number} ${action.entry.id} (${action.reason})`);
      } else if (action.type === 'publish') {
        await publish(action.entry, action.post);
      } else {
        console.log(`${action.id}: waits, ${action.reason}`);
      }
    } catch (error) {
      console.error(`${action.type} failed: ${(error as Error).message}`);
      process.exitCode = 1;
    }
  }
}

/* --------------------------------------------------------------- main --- */

async function main() {
  const withGitHub = Boolean(process.env.GITHUB_TOKEN && process.env.GITHUB_REPOSITORY);
  if ((tick || rewordRun) && !withGitHub) throw new Error('--tick and --reword need GITHUB_TOKEN and GITHUB_REPOSITORY');
  if (tick && rewordRun) throw new Error('--tick and --reword are separate runs');
  console.log(`Mode: ${mode}. Now: ${lisbon(now)} (Lisbon).`);
  if (mode === 'off') return;
  if (withGitHub && await staleAlertOpen()) {
    console.log(`"${STALE_ALERT_TITLE}" is open: nothing is drafted or posted while the site is stale.`);
    return;
  }

  let ledger: LedgerEntry[] = [];
  if (withGitHub) {
    ledger = readLedger(await socialIssues());
    for (const entry of ledger) if (entry.open && entry.approved && mode === 'approve') entry.approved = await approvedByApprover(entry.number);
  }
  const found = await candidates(ledger);
  for (const note of found.notes) console.log(note);
  // Nothing goes out before the opening post (src/lib/social/opening.ts).
  const gated = gateOnOpening(found, ledger, OPENING, now, await openingImages());
  const { evaluated, note: gate } = gated;
  // A dry run may look past the gate; a run that posts never does.
  const posts = has('--all') && !tick && !rewordRun ? [...new Set([...gated.posts, ...found.posts])] : gated.posts;
  if (gate) console.log(gate);

  // A post that cannot fit a network is left out (and logged), never allowed to stop the others.
  const list: Candidate[] = posts.flatMap(post => {
    try {
      return [{ post, hash: postHash(post) }];
    } catch (error) {
      console.log(`${post.id}: left out, ${(error as Error).message}`);
      return [];
    }
  });
  const outDir = arg('--out');
  // The ledger as the model sees it: what this run wrote counts too.
  const written = [...ledger];
  for (const { post } of list) {
    let shown = post;
    console.log(`\n=== ${post.id} (${post.kind}), from ${lisbon(Date.parse(post.notBefore))} to ${lisbon(Date.parse(post.expiresAt))}\n${post.why}`);
    console.log(`--- Bluesky\n${fitTo('bluesky', post)}\n--- X\n${fitTo('x', post)}\n--- images\n${post.images.map(i => `${i.kind}: ${i.alt}`).join('\n')}`);
    if (has('--rewrite') && post.kind !== 'opening') {
      const rewrite = await askModel(post, written);
      shown = rewritten(post, rewrite);
      console.log(`--- as ${rewriteModel()} writes it\n${fitTo('x', shown)}\nImage headlines: ${titlesOf(shown).join(' | ')}`);
      // The next post of this run differs from this one too.
      written.push({ number: Number.MAX_SAFE_INTEGER, id: post.id, kind: post.kind, scheduled: false, open: true, keys: [], hold: false, approved: false, words: rewrite.paragraphs ?? undefined, titles: titlesOf(shown) });
    }
    if (outDir) {
      fs.mkdirSync(outDir, { recursive: true });
      renderImages(shown).forEach(({ png }, i) => fs.writeFileSync(path.join(outDir, `${post.id}-${i + 1}.png`), png));
    }
  }

  if (rewordRun) { await reword(list, ledger); return; }

  const actions = plan({ candidates: list, ledger, now, mode, evaluated });
  console.log(`\nPlan (${actions.length}):`);
  for (const a of actions) {
    const id = a.type === 'create' ? a.post.id : a.type === 'wait' ? a.id : a.entry.id;
    const when = a.type === 'create' || a.type === 'update' ? ` for ${lisbon(a.postAt)}` : '';
    console.log(`- ${a.type} ${id}${when}${a.type === 'close' ? ` (${a.reason})` : a.type === 'wait' ? ` (${a.reason})` : ''}`);
  }
  if (tick) await execute(actions);
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
