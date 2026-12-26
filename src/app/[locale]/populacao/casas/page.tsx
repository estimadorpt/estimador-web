import type { Metadata } from 'next';
import { Header } from '@/components/Header';
import { PageHero } from '@/components/PageHero';
import { SiteFooter } from '@/components/SiteFooter';
import { TextLink } from '@/components/brand/TextLink';
import { NoMargin } from '@/components/instrument';
import { HomesExplorer } from '@/components/population/homes/HomesExplorer';
import { PopulationSectionNav } from '@/components/population/SectionNav';
import { Disclosure } from '@/components/viz/Disclosure';
import { setRequestLocale } from '@/i18n/request-locale';
import { POPULATION_ROUTES } from '@/lib/config/population';
import { METHOD, PAGE } from '@/lib/homes/copy';
import { READY, readQuestion } from '@/lib/homes/question';
import { createPageMetadata } from '@/lib/metadata';
import type { Locale } from '@/lib/population/labels';
import { loadHomes } from '@/lib/utils/population-data-loader';

const localeOf = (raw: string): Locale => (raw === 'en' ? 'en' : 'pt');

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale: raw } = await params;
  setRequestLocale(raw);
  const locale = localeOf(raw);
  return createPageMetadata({ locale, path: POPULATION_ROUTES.homes, title: PAGE.title[locale], description: PAGE.description[locale] });
}

/**
 * "In how many homes…?": the reader writes a question about the people who live together and their home,
 * and sees how many homes it is, in the country and by municipality. What a census table cannot answer
 * and the synthetic population can (owner's pick, 26 December 2026).
 */
export default async function HomesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  setRequestLocale(raw);
  const locale = localeOf(raw);
  const opening = readQuestion(await loadHomes(), READY.school).places;
  return (
    <div className="min-h-screen bg-paper">
      <Header />
      <main id="main-content" tabIndex={-1}>
        <PopulationSectionNav current="homes" locale={locale} />
        <PageHero
          compact
          eyebrow={locale === 'pt' ? 'População' : 'Population'}
          title={PAGE.title[locale]}
          lede={PAGE.lede[locale]}
          meta={<NoMargin locale={locale}>{PAGE.meta[locale]}</NoMargin>}
        />
        <div className="mx-auto max-w-7xl px-4 pb-14 pt-2">
          <HomesExplorer opening={opening.map(p => [p.code, p.name, p.homes, p.of] as const)} locale={locale} />
          <section id="metodo" aria-label={locale === 'pt' ? 'Método' : 'Method'} className="mt-10 border-t border-ink pt-2">
            <Disclosure summary={PAGE.method[locale]}>
              <div className="mt-2 max-w-3xl space-y-3 text-base text-ink">
                {METHOD[locale].map(p => <p key={p.slice(0, 24)}>{p}</p>)}
              </div>
            </Disclosure>
            <p className="mt-2 text-xs text-graphite">{PAGE.source[locale]} CC BY-NC 4.0.</p>
            <TextLink href={POPULATION_ROUTES.data} locale={locale}>{PAGE.link[locale]}</TextLink>
          </section>
        </div>
      </main>
      <SiteFooter locale={locale} />
    </div>
  );
}
