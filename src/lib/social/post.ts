/**
 * A social post as the scheduler handles it (scripts/social.mts): its words in
 * paragraphs, the one link it carries, the images it attaches and the window in
 * which it is still true.
 *
 * Every fact comes from a template filled with the figures, findings and
 * headings the page it links to prints, read through the site's own loaders and
 * copy helpers; nothing is typed per run. A model may reword a post so posts of
 * a kind do not read the same (rewrite.ts), within checks that keep it to the
 * template's facts, and the template is the fallback.
 */
import { createHash } from 'node:crypto';
import type { PostImage } from './images';

export type SocialKind = 'liga-round' | 'liga-preview' | 'liga-duel' | 'nowcast' | 'opening';

/**
 * One paragraph. `drop` orders what goes when a network's limit is short:
 * the lowest number goes first; null is never dropped (the finding).
 */
export interface Paragraph {
  text: string;
  drop: number | null;
}

export interface SocialPost {
  /** The ledger id: one post per id, ever ("liga-2026-27-j15"). */
  id: string;
  kind: SocialKind;
  paragraphs: Paragraph[];
  /** The page the post links to, absolute. */
  link: string;
  /**
   * The images to draw and attach (images.ts), one or two, each with its own alt text. With
   * none, the network shows the linked page's own preview.
   */
  images: PostImage[];
  /** The earliest instant the post may go out (ISO). */
  notBefore: string;
  /** After this instant the post is no longer true or no longer timely (ISO). */
  expiresAt: string;
  /** What the post covers, for the next post to know (the polls it named). */
  keys: string[];
  /** Why it is due, in English, for the draft's reader (the owner). */
  why: string;
}

/** X shows two portrait images whole; it cuts three or four into strips. */
export const MAX_IMAGES = 2;

export type Network = 'x' | 'bluesky';

/** X counts every link as 23 characters; Bluesky counts graphemes up to 300. */
export const LIMITS: Record<Network, number> = { x: 280, bluesky: 300 };
const X_LINK_LENGTH = 23;

/** Length as X counts it: every URL is 23 characters. */
export function xLength(text: string): number {
  return [...text.replace(/https?:\/\/\S+/g, 'x'.repeat(X_LINK_LENGTH))].length;
}

/** Length as Bluesky counts it: graphemes. */
export function blueskyLength(text: string): number {
  const segmenter = new Intl.Segmenter('pt', { granularity: 'grapheme' });
  return [...segmenter.segment(text)].length;
}

/**
 * The text for one network: every paragraph if they fit, else without the
 * lowest `drop` first, then the next, and so on. The finding (drop null) and
 * the link always stay; a post that cannot fit even then is an error, never
 * a cut sentence.
 */
export function fitTo(network: Network, post: Pick<SocialPost, 'id' | 'paragraphs' | 'link'>): string {
  const measure = network === 'x' ? xLength : blueskyLength;
  const limit = LIMITS[network];
  const order = [...new Set(post.paragraphs.map(p => p.drop).filter((d): d is number => d !== null))].sort((a, b) => a - b);
  for (let cut = 0; cut <= order.length; cut++) {
    const dropped = new Set(order.slice(0, cut));
    const kept = post.paragraphs.filter(p => p.drop === null || !dropped.has(p.drop)).map(p => p.text);
    const text = [...kept, post.link].join('\n\n');
    if (measure(text) <= limit) return text;
  }
  throw new Error(`${post.id}: even the finding and the link exceed ${network}'s ${limit}`);
}

/** The full text, every paragraph, for the record and for networks posted by hand. */
export function fullText(post: Pick<SocialPost, 'paragraphs' | 'link'>): string {
  return [...post.paragraphs.map(p => p.text), post.link].join('\n\n');
}

/**
 * A fingerprint of what each network would receive and what the images
 * show: a draft whose fingerprint changes before it goes out is redrafted and
 * its clock restarted, so what was announced is what is posted.
 */
export function postHash(post: SocialPost): string {
  if (post.images.length > MAX_IMAGES) throw new Error(`${post.id}: ${post.images.length} images, ${MAX_IMAGES} at most`);
  const texts = { x: fitTo('x', post), bluesky: fitTo('bluesky', post), images: post.images };
  return createHash('sha256').update(JSON.stringify(texts)).digest('hex').slice(0, 16);
}

/** "Benfica – Sporting" as a URL- and id-safe slug. */
export function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}
