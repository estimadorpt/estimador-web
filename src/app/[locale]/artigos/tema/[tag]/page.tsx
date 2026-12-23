import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { setRequestLocale } from '@/i18n/request-locale';
import type { Metadata } from 'next';

import { Header } from '@/components/Header';
import { PageHero } from '@/components/PageHero';
import { SiteFooter } from '@/components/SiteFooter';
import { ArticleRow } from '@/components/articles/ArticleRow';
import { Link } from '@/i18n/routing';
import { buildTagIndex, findTagGroup } from '@/lib/article-discovery';
import { getMDXArticlesByLocale } from '@/lib/mdx-articles';
import { createPageMetadata, SITE_LOCALES } from '@/lib/metadata';
import { paramsOrPlaceholder } from '@/lib/static-params';

interface TagPageProps {
  params: Promise<{ locale: string; tag: string }>;
}

/**
 * A topic page exists only where that locale actually publishes the tag.
 *
 * The two catalogues are tagged in their own languages — "Sondagens" in
 * Portuguese, "Polling" in English — so the sets barely overlap, and generating
 * the union would export a page reading "no pieces" for most of it.
 */
export function generateStaticParams() {
  return paramsOrPlaceholder(
    SITE_LOCALES.flatMap(locale =>
      buildTagIndex(getMDXArticlesByLocale(locale)).map(group => ({ locale, tag: group.slug }))),
    'tag',
    'sem-temas',
  );
}

export async function generateMetadata({ params }: TagPageProps): Promise<Metadata> {
  const { locale, tag } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale });
  const group = findTagGroup(getMDXArticlesByLocale(locale), tag);

  if (!group) {
    return { title: t('notFound.title'), robots: { index: false, follow: false } };
  }

  const availableLocales = SITE_LOCALES.filter(candidate =>
    findTagGroup(getMDXArticlesByLocale(candidate), tag));

  const pt = locale === 'pt';

  return createPageMetadata({
    locale,
    path: `/artigos/tema/${tag}`,
    title: pt ? `Artigos sobre ${group.label}` : `Articles on ${group.label}`,
    description: pt ? `Notas e explicadores sobre ${group.label}.` : `Notes and explainers on ${group.label}.`,
    keywords: group.label,
    availableLocales,
  });
}

export default async function TagPage({ params }: TagPageProps) {
  const { locale, tag } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale });
  const group = findTagGroup(getMDXArticlesByLocale(locale), tag);

  if (!group) {
    notFound();
  }

  return (
    <div className="min-h-screen bg-paper">
      <Header />

      <main id="main-content" tabIndex={-1}>
        <PageHero
          measure="wide"
          compact
          back={{ href: '/artigos/tema', label: t('articles.topicsHeading'), locale }}
          eyebrow={t('articles.topicEyebrow')}
          title={group.label}
          meta={<span>{t('articles.topicCount', { count: group.articles.length })}</span>}
        />

        <div className="mx-auto w-full max-w-7xl px-4 pt-8 pb-12"><div className="max-w-4xl">
          <ul className="border-t border-ink">
            {group.articles.map(article => (
              <ArticleRow key={article.slug} article={article} locale={locale} titleAs="h2" />
            ))}
          </ul>

          <p className="mt-10 text-sm">
            <Link href="/artigos" locale={locale} className="inline-flex min-h-11 items-center font-semibold text-ink underline underline-offset-4">
              {t('articles.viewAll')}
            </Link>
          </p>
        </div></div>
      </main>
      <SiteFooter locale={locale} />
    </div>
  );
}
