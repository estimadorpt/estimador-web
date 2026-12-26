/**
 * The scheduler's decisions, as a pure function: given the posts the live
 * data make now, the ledger (the `social` issues: one per post, open while it
 * waits, closed once it went out or was dropped) and the clock, what to draft,
 * redraft, drop and post. scripts/social.mts does the reading and the writing.
 */
import { canPublishAt, lisbonClock, nextSlot, PER_DAY, SETTLE_MS, SPACING_MS } from './schedule';
import type { SocialPost } from './post';

/**
 * The ledger marker is the issue body's last line, an HTML comment holding JSON. A model's
 * words go into it, so `<`, `>` and `&` are written as JSON escapes: no text can close the
 * comment early, and JSON.parse reads them back unchanged.
 */
export function markerLine(data: Record<string, unknown>): string {
  const json = JSON.stringify(data).replace(/[<>&]/g, c => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);
  return `<!-- social-post: ${json} -->`;
}

const MARKER = /<!-- social-post: (\{.*\}) -->\s*$/;

/** The marker's data, or undefined when there is none, or null when it does not parse. */
export function readMarker(body: string): Record<string, unknown> | null | undefined {
  const match = MARKER.exec(body.trimEnd());
  if (!match) return undefined;
  try { return JSON.parse(match[1]) as Record<string, unknown>; } catch { return null; }
}

/**
 * off: nothing is drafted or posted.
 * approve: a draft goes out only once the approver adds the `approved` label.
 * veto: a draft goes out at its time unless the approver closed it or added `hold`.
 * auto: as veto, without assigning the drafts to anyone.
 */
export type SocialMode = 'off' | 'approve' | 'veto' | 'auto';

export function parseMode(value: string | undefined | null, fallback: SocialMode): SocialMode {
  const v = (value ?? '').trim().toLowerCase();
  if (v === 'draft') return 'approve';
  return (['off', 'approve', 'veto', 'auto'] as const).find(m => m === v) ?? fallback;
}

export interface LedgerEntry {
  number: number;
  id: string;
  /** False for the drafts of the first flow (one per matchday file, no schedule). */
  scheduled: boolean;
  open: boolean;
  /** How a closed entry ended: posted, dropped by the scheduler, or stopped by a person. */
  outcome?: 'posted' | 'dropped' | 'stopped';
  /** When a posted entry went out (ms). */
  postedAt?: number;
  hash?: string;
  postAt?: number;
  expiresAt?: number;
  kind?: string;
  keys: string[];
  hold: boolean;
  approved: boolean;
  /** The reworded paragraphs the draft shows (rewrite.ts), when a model rewrote it. */
  words?: string[];
  /** The headlines on the draft's images, the rules' own or a model's (headlines.ts). */
  titles?: string[];
}

export interface Candidate {
  post: SocialPost;
  hash: string;
}

export type Action =
  | { type: 'create'; post: SocialPost; hash: string; postAt: number }
  | { type: 'update'; entry: LedgerEntry; post: SocialPost; hash: string; postAt: number }
  | { type: 'close'; entry: LedgerEntry; reason: 'expired' | 'superseded' | 'legacy' | 'no-slot' }
  | { type: 'publish'; entry: LedgerEntry; post: SocialPost }
  | { type: 'wait'; id: string; reason: string };

/**
 * How long before its first possible slot a post is drafted: a preview for a
 * Tuesday game is drafted on Monday, not a week ahead on figures that the
 * weekend's games will change.
 */
export const DRAFT_LEAD_MS = 18 * 3_600_000;
/** How far back the posts made count for spacing and the daily cap. */
const LOOKBACK_MS = 8 * 86_400_000;

export function plan({ candidates, ledger, now, mode, evaluated }: {
  candidates: Candidate[];
  ledger: LedgerEntry[];
  now: number;
  mode: SocialMode;
  /**
   * The kinds whose data were read this run and match what the live site
   * serves. A draft of another kind is left as it is: a deploy in progress or
   * a file that failed to load says nothing about whether its post still holds.
   */
  evaluated: ReadonlySet<string>;
}): Action[] {
  if (mode === 'off') return [];
  const actions: Action[] = [];
  const byId = new Map(candidates.map(c => [c.post.id, c]));
  const posted = ledger
    .filter(e => e.outcome === 'posted' && typeof e.postedAt === 'number' && now - e.postedAt! < LOOKBACK_MS)
    .map(e => e.postedAt!);
  // Slots already promised: posts made, and drafts that keep their time.
  const taken = [...posted];
  const known = new Set(ledger.map(e => e.id));
  let publishing = false;

  const open = ledger.filter(e => e.open).sort((a, b) => (a.postAt ?? 0) - (b.postAt ?? 0));
  const keeps: LedgerEntry[] = [];
  for (const entry of open) {
    if (entry.scheduled && !evaluated.has(entry.kind ?? '')) {
      if (entry.postAt !== undefined) taken.push(entry.postAt);
      continue;
    }
    if (!entry.scheduled) {
      actions.push({ type: 'close', entry, reason: 'legacy' });
      continue;
    }
    if (entry.expiresAt !== undefined && now >= entry.expiresAt) {
      actions.push({ type: 'close', entry, reason: 'expired' });
      continue;
    }
    const candidate = byId.get(entry.id);
    if (!candidate) {
      actions.push({ type: 'close', entry, reason: 'superseded' });
      continue;
    }
    keeps.push(entry);
  }
  for (const entry of keeps) if (entry.postAt !== undefined && entry.hash === byId.get(entry.id)!.hash) taken.push(entry.postAt);

  for (const entry of keeps) {
    const candidate = byId.get(entry.id)!;
    if (entry.hash !== candidate.hash) {
      // The figures changed under the draft: redraft, and the clock starts again.
      const postAt = nextSlot(Math.max(now + SETTLE_MS, Date.parse(candidate.post.notBefore)), taken, Date.parse(candidate.post.expiresAt));
      if (postAt === null) actions.push({ type: 'close', entry, reason: 'no-slot' });
      else {
        taken.push(postAt);
        actions.push({ type: 'update', entry, post: candidate.post, hash: candidate.hash, postAt });
      }
      continue;
    }
    // To the minute the draft prints: the hourly run that drafted it at 13:40:05 posts it at 15:40:02.
    const due = entry.postAt !== undefined && Math.floor(entry.postAt / 60_000) * 60_000 <= now;
    if (!due) continue;
    // `hold` stops a post in every mode (a failed publish sets it, so no network is retried hourly).
    const allowed = !entry.hold && (mode !== 'approve' || entry.approved);
    const today = lisbonClock(now).day;
    const postedToday = posted.filter(t => lisbonClock(t).day === today).length;
    const reason = !allowed ? (entry.hold ? 'on hold' : 'waiting for approval')
      : publishing ? 'one post per run'
        : !canPublishAt(now, entry.postAt!) ? 'outside posting hours'
          : posted.some(t => now - t < SPACING_MS) ? 'too soon after the last post'
            : postedToday >= PER_DAY ? 'daily limit reached'
              : null;
    if (reason) {
      actions.push({ type: 'wait', id: entry.id, reason });
      continue;
    }
    publishing = true;
    actions.push({ type: 'publish', entry, post: candidate.post });
  }

  // New posts, the one that expires first taking the first free slot.
  const fresh = candidates
    .filter(c => !known.has(c.post.id) && evaluated.has(c.post.kind))
    .sort((a, b) => Date.parse(a.post.expiresAt) - Date.parse(b.post.expiresAt));
  for (const candidate of fresh) {
    const expires = Date.parse(candidate.post.expiresAt);
    if (now >= expires) continue;
    if (Date.parse(candidate.post.notBefore) - now > DRAFT_LEAD_MS) continue;
    const postAt = nextSlot(Math.max(now + SETTLE_MS, Date.parse(candidate.post.notBefore)), taken, expires);
    if (postAt === null) {
      actions.push({ type: 'wait', id: candidate.post.id, reason: 'no free slot before it expires' });
      continue;
    }
    taken.push(postAt);
    actions.push({ type: 'create', post: candidate.post, hash: candidate.hash, postAt });
  }
  return actions;
}
