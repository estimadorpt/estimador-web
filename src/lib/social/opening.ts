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
import type { PostImage } from './images';
import type { SocialPost } from './post';

export interface OpeningText {
  /** The ledger id, one post ever ("opening-2026-12"). */
  id: string;
  paragraphs: string[];
  link: string;
  /** The published estimate its images draw (a date of history.json): the one its words quote. */
  estimate: string;
}

/**
 * Gemini Neon's option 1, chosen by the owner on 24 Dec 2026 (11:13 UTC), with
 * "cerca de" taken out before 74 so that it fits Bluesky's 300 with the full link.
 */
export const OPENING: OpeningText | null = {
  id: 'opening-2026-12',
  paragraphs: [
    'A AD cai de 91 deputados em 2025 para 64 na estimativa de 22 de dezembro (intervalo de 90%: 49 a 79). PS (74) e Chega (73) partilham o intervalo: 58 a 91. Nenhum partido chega aos 116 da maioria.',
    'Voltamos a publicar sempre que um modelo muda.',
  ],
  link: 'https://estimador.pt/pt/eleicoes/proximas-legislativas/',
  estimate: '2026-12-22',
};

/** A year: the post has no news in it to go stale. */
const OPENING_LIFETIME_MS = 365 * 24 * 3600_000;

export function openingPost(opening: OpeningText, now: number, images: PostImage[] = []): SocialPost {
  return {
    id: opening.id,
    kind: 'opening',
    paragraphs: opening.paragraphs.map(text => ({ text, drop: null })),
    link: opening.link,
    images,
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

/**
 * The gate: until the opening post has gone out, the posts to plan are the opening
 * post alone (or none, with no text), and only its kind is evaluated, so other
 * kinds' drafts are neither posted nor closed. `note` says why, for the run's log.
 */
export function gateOnOpening(
  found: { posts: SocialPost[]; evaluated: Set<string> },
  ledger: Array<{ id: string; outcome?: string }>,
  opening: OpeningText | null,
  now: number,
  images: PostImage[] = [],
): { posts: SocialPost[]; evaluated: Set<string>; note: string | null } {
  if (openingPosted(ledger, opening)) return { ...found, note: null };
  if (!opening) return { posts: [], evaluated: new Set(), note: 'No opening post yet (src/lib/social/opening.ts): nothing is drafted or posted.' };
  const stopped = ledger.some(e => e.id === opening.id && e.outcome !== undefined);
  return {
    posts: [openingPost(opening, now, images)],
    evaluated: new Set(['opening']),
    note: stopped
      ? `The opening post ${opening.id} was closed without going out: nothing is posted until opening.ts has a new text with a new id.`
      : `The opening post ${opening.id} has not gone out yet: it is the only post drafted.`,
  };
}
