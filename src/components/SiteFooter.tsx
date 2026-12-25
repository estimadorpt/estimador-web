import { cache } from 'react';
import { getTranslations } from 'next-intl/server';
import { getMDXArticlesByLocale } from '@/lib/mdx-articles';
import { ECONOMY_PUBLISHED } from '@/lib/config/economy-status';
import { brandDescriptor, brandLine } from '@/lib/brand/descriptor';
import { SiteFooterView, type FooterItem, type FooterLabels } from './SiteFooterView';

/**
 * The footer's copy and links in one language. Read once per page (`cache`):
 * a page's payload holds five footers, and the same objects are written once
 * and then referred to.
 */
const footerCopy = cache(async (locale: string) => {
  const t = await getTranslations({ locale });
  const year = new Date().getFullYear();

  // The articles link and the feed are offered only once this locale has
  // published something; the feed routes keep working either way.
  const hasArticles = getMDXArticlesByLocale(locale).length > 0;

  // Ordered by what is live, as in the header: population, the Liga, the
  // live nowcast, the election archive, then the economy once it publishes.
  const sections: FooterItem[] = [
    { href: '/populacao', label: t('nav.population') },
    // One public name for football, the league's own (CLAUDE.md).
    { href: '/desporto/liga', label: t('nav.liga') },
    { href: '/eleicoes/proximas-legislativas', label: t('elections.navNowcast') },
    // One entry for both archived forecasts, as the header groups them under
    // "Eleições": the archive's own page leads to each (CL3-06).
    { href: '/eleicoes/arquivo', label: t('footer.electionsArchive') },
    ...(ECONOMY_PUBLISHED ? [{ href: '/economia', label: t('sections.economics') }] : []),
  ];
  // The brand guide (/marca) is an internal, unindexed page: reachable by its
  // address, not listed here.
  const project: FooterItem[] = [
    { href: '/sobre', label: t('about.title') },
    { href: '/metodologia', label: t('nav.methodology') },
    // The reuse terms and the citation form for every page (PRO3-V02).
    { href: '/sobre#reutilizar', label: t('footer.reuse') },
    ...(hasArticles ? [{ href: '/artigos', label: t('articles.title') }] : []),
    { href: '/privacidade', label: t('footer.privacy') },
  ];

  const labels: FooterLabels = {
    line: brandLine(locale),
    descriptor: brandDescriptor(locale),
    products: t('footer.products'),
    project: t('footer.project'),
    contact: t('footer.contact'),
    developer: t('about.footerDeveloper'),
  };
  return { labels, sections, project, hasArticles, year };
});

/**
 * The one footer every page ends with. Paper ground, hairline rule, the
 * section index and the project links; nothing a page needs to configure.
 * This reads the copy and decides the links; SiteFooterView draws them.
 */
export async function SiteFooter({ locale }: { locale: string }) {
  return <SiteFooterView locale={locale} {...await footerCopy(locale)} />;
}
