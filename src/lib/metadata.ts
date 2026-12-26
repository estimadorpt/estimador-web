import type { Metadata } from 'next';
import { getMDXArticlesByLocale } from './mdx-articles';
import { previewImage } from './previews';
import { siteTitle } from './site-title';

export { siteTitle, TITLE_SUFFIX } from './site-title';

export const SITE_URL = 'https://estimador.pt';
export const SITE_LOCALES = ['pt', 'en'] as const;

export function localizedUrl(locale: string, pathname = '/'): string {
  const cleanPath = pathname.replace(/^\/+|\/+$/g, '');
  return `${SITE_URL}/${locale}/${cleanPath ? `${cleanPath}/` : ''}`;
}

/** Autodiscovery target for the per-locale RSS route. */
export function feedUrl(locale: string): string {
  return `${SITE_URL}/${locale}/feed.xml`;
}

const FEED_TITLE: Record<string, string> = {
  pt: 'estimador.pt, notas e explicadores',
  en: 'estimador.pt, notes and explainers',
};

/**
 * hreflang for every locale the page exists in, plus x-default for a reader
 * whose language is neither: the Portuguese page, the site's own language.
 * A page that exists only in English (a translation-only article) points
 * x-default at the locale it has, never at a page that was not exported.
 */
export function languageAlternates(pathname: string, availableLocales: readonly string[] = SITE_LOCALES) {
  const languages: Record<string, string> = Object.fromEntries(
    availableLocales.map(locale => [locale, localizedUrl(locale, pathname)]));
  const fallback = availableLocales.includes('pt') ? 'pt' : availableLocales[0];
  if (fallback) languages['x-default'] = localizedUrl(fallback, pathname);
  return languages;
}

/**
 * The RSS autodiscovery link, only once this locale has published an article:
 * the chrome hides the articles nav item, footer link and feed until then
 * (the /feed.xml routes keep working). Same list as the footer's, so drafts
 * count only under `npm run dev`. Every hand-built head uses this too.
 */
export function feedAlternates(locale: string): { 'application/rss+xml': { url: string; title: string }[] } | undefined {
  if (getMDXArticlesByLocale(locale).length === 0) return undefined;
  return { 'application/rss+xml': [{ url: feedUrl(locale), title: FEED_TITLE[locale] ?? FEED_TITLE.pt }] };
}

/** Lengths past which search results cut a title or a description. */
export const META_LIMITS = { title: 70, description: 160 } as const;

/** What is too long in a page's title (with its suffix) and description, if anything. */
export function metaLengthIssues(title: string, description: string): string[] {
  const issues: string[] = [];
  if (title.length > META_LIMITS.title) issues.push(`title is ${title.length} characters (keep to about 60, at most ${META_LIMITS.title})`);
  if (description.length > META_LIMITS.description) issues.push(`description is ${description.length} characters (keep to about 155, at most ${META_LIMITS.description})`);
  return issues;
}

const reportedLengths = new Set<string>();

/**
 * A build-log warning, once per page, for a title or description that search
 * results will truncate. A warning, not an error: the page is still correct,
 * and scripts/check-export-budget.mjs lists the same pages after an export.
 */
function warnMetaLength(url: string, title: string, description: string) {
  if (process.env.VITEST || reportedLengths.has(url)) return;
  const issues = metaLengthIssues(title, description);
  if (!issues.length) return;
  reportedLengths.add(url);
  console.warn(`[metadata] ${url}: ${issues.join('; ')}`);
}

interface PageMetadataOptions {
  locale: string;
  path: string;
  title: string;
  description: string;
  keywords?: string | string[];
  type?: 'website' | 'article';
  publishedTime?: string;
  modifiedTime?: string;
  authors?: string[];
  tags?: string[];
  availableLocales?: readonly string[];
  index?: boolean;
}

/** Use for each page: Next replaces nested metadata instead of merging it. */
export function createPageMetadata({
  locale, path: pathname, title: typedTitle, description, keywords, type = 'website',
  publishedTime, modifiedTime, authors, tags, availableLocales = SITE_LOCALES,
  index = true,
}: PageMetadataOptions): Metadata {
  const title = siteTitle(typedTitle);
  const url = localizedUrl(locale, pathname);
  const feedTypes = feedAlternates(locale);
  warnMetaLength(url, title, description);
  // By route: a page with a finding has a preview of its own, any other takes its section's.
  const socialImage = previewImage(locale, pathname);
  return {
    metadataBase: new URL(SITE_URL),
    title,
    description,
    ...(keywords ? { keywords } : {}),
    ...(authors ? { authors: authors.map(name => ({ name })) } : {}),
    alternates: {
      canonical: url,
      languages: languageAlternates(pathname, availableLocales),
      // Page metadata replaces the layout's rather than merging, so the feed
      // link has to be issued from here to appear on every page; and only
      // when the locale has an article to offer (feedAlternates).
      ...(feedTypes ? { types: feedTypes } : {}),
    },
    openGraph: {
      title, description, url, siteName: 'estimador.pt',
      locale: locale === 'pt' ? 'pt_PT' : 'en_GB',
      alternateLocale: availableLocales.filter(other => other !== locale).map(other => other === 'pt' ? 'pt_PT' : 'en_GB'),
      images: [socialImage],
      ...(type === 'article' ? { type, publishedTime, modifiedTime, authors, tags } : { type }),
    },
    // No twitter:creator or twitter:site until the owner confirms the
    // account (SEO3-07); add it then, with the footer link.
    twitter: {
      card: 'summary_large_image', title, description,
      images: [{ url: socialImage.url, alt: socialImage.alt }],
    },
    robots: { index, follow: true },
  };
}
