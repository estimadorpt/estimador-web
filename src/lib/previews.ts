import fs from 'node:fs';
import path from 'node:path';
import { brandLine } from './brand/descriptor';

/**
 * Link previews: the image under a shared link. `npm run og` (scripts/generate-previews.mts, run
 * before every build) draws one for each page with a finding into `public/og/` and lists them in
 * `.previews.json`; neither is committed, so a preview is always as fresh as the page. A page
 * without one takes its section's, then the site's, which is committed and always there.
 */
export const PREVIEW_SIZE = { width: 1200, height: 630 } as const;
export const PREVIEWS_FILE = '.previews.json';

export interface PreviewEntry { file: string; version: string; alt: string }
/** Route (without its language) → its image, per language. */
export type PreviewManifest = Record<string, Record<string, PreviewEntry>>;
export interface PreviewImage { path: string; alt: string }

/**
 * Pages under a section that must not take the section's image: it says something about now (this
 * season's title odds, the released population) that is wrong on an archived season or on the
 * imagined miniature.
 */
const NOT_INHERITED = [/^\/desporto\/liga\/\d{4}-\d{2}$/, /^\/populacao\/miniatura$/];

/** The file the site's own preview is committed as. */
export const siteImage = (locale: string): PreviewImage => ({
  path: `/brand/preview-${locale === 'en' ? 'en' : 'pt'}.png`,
  alt: brandLine(locale).replace(/\.$/, ''),
});

/** A page's own image, else the nearest section's above it (whole segments: /desporto/liga2 is not under /desporto/liga), else the site's. */
export function resolvePreview(manifest: PreviewManifest | null, locale: string, pathname = ''): PreviewImage {
  const own = manifest?.[locale] ?? {};
  const segments = pathname.split('/').filter(Boolean);
  const inherits = !NOT_INHERITED.some(pattern => pattern.test(`/${segments.join('/')}`));
  for (let length = segments.length; length >= (inherits ? Math.min(1, segments.length) : segments.length); length -= 1) {
    const entry = own[`/${segments.slice(0, length).join('/')}`];
    if (entry) return { path: `/${entry.file}?v=${entry.version}`, alt: entry.alt };
  }
  return siteImage(locale);
}

let manifest: PreviewManifest | null | undefined;

/** Read once: a static export asks on every page it renders. Null before the previews have been drawn (`npm run dev`, tests). */
export function readPreviews(): PreviewManifest | null {
  if (manifest === undefined) {
    try {
      manifest = JSON.parse(fs.readFileSync(path.join(process.cwd(), PREVIEWS_FILE), 'utf8')) as PreviewManifest;
    } catch {
      manifest = null;
    }
  }
  return manifest;
}

/** The image a page declares, with its size and the words that describe the image, not the page. */
export function previewImage(locale: string, pathname: string): { url: string; width: number; height: number; alt: string } {
  const image = resolvePreview(readPreviews(), locale, pathname);
  return { url: `https://estimador.pt${image.path}`, ...PREVIEW_SIZE, alt: image.alt };
}
