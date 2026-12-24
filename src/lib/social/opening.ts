/**
 * The opening post. The accounts were silent from April to December 2026, so the
 * owner wants one post that reopens them before any automatic one (24 Dec 2026:
 * "we haven't posted in ages, we can't just start posting updates").
 *
 * OPENING holds the text he approved, word for word, or null while there is none.
 * Until the ledger shows it posted, the scheduler drafts nothing else: with a text
 * it drafts this post alone, with none it drafts nothing. Its words are never
 * reworded. Once it has gone out it stays here as the record.
 *
 * Stopping it (closing its issue) keeps everything else waiting, on purpose: the
 * accounts reopen only with a text the owner wants out. A new text needs a new id,
 * never one used before, since the ledger knows each id once.
 */
import type { SocialPost } from './post';

export interface OpeningText {
  /** The ledger id, one post ever ("opening-2026-12"). */
  id: string;
  paragraphs: string[];
  /** The page it links to, absolute; the network shows that page's own preview. */
  link: string;
}

export const OPENING: OpeningText | null = null;

/** A year: the post has no news in it to go stale. */
const OPENING_LIFETIME_MS = 365 * 24 * 3600_000;

export function openingPost(opening: OpeningText, now: number): SocialPost {
  return {
    id: opening.id,
    kind: 'opening',
    paragraphs: opening.paragraphs.map(text => ({ text, drop: null })),
    link: opening.link,
    alt: '',
    card: null,
    notBefore: new Date(now).toISOString(),
    expiresAt: new Date(now + OPENING_LIFETIME_MS).toISOString(),
    keys: [],
    why: 'The opening post, approved by the owner word for word: nothing else is posted before it.',
  };
}

/** Whether the opening post has gone out, by the ledger. */
export function openingPosted(ledger: Array<{ id: string; outcome?: string }>, opening: OpeningText | null): boolean {
  return opening !== null && ledger.some(e => e.id === opening.id && e.outcome === 'posted');
}
