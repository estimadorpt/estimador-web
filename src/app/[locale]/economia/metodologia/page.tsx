import { createPageMetadata } from '@/lib/metadata';
// Methodology page for the economy section, from its bilingual MDX in
// src/content/economics-methodology/{locale}.mdx. While the section is in
// preparation it describes the prototype tested up to July 2026, in the past
// or conditional tense: the sources, the four labels, how it was evaluated and
// what the internal backtest showed, in three steps with the full text in rows. Every HonestyNote "read more" and every
// StatusBadge on the dashboard links here — at launch, bring it back in step
// with what the tiles claim.

import { Header } from '@/components/Header';
import { PageHero } from '@/components/PageHero';
import { SiteFooter } from '@/components/SiteFooter';
import { getTranslations } from 'next-intl/server';
import { RevisedDate } from '@/components/brand/RevisedDate';
import type { Metadata } from 'next';
import { readFileSync } from 'fs';
import path from 'path';
import remarkGfm from 'remark-gfm';
import { EconomyMethod } from '@/components/method/EconomyMethod';
import { getMDXComponents } from '@/mdx-components';
import { ECONOMY_PUBLISHED } from '@/lib/config/economy-status';
import { setRequestLocale } from '@/i18n/request-locale';
import { headingSlug, headingText } from '@/lib/election-methodology';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale });
  return createPageMetadata({
    locale,
    path: '/economia/metodologia',
    title: t('meta.economicsMethodologyTitle'),
    description: t('meta.economicsMethodologyDescription'),
    // Out of search while the section is in preparation (economy-status.json).
    index: ECONOMY_PUBLISHED,
  });
}

function contentPath(locale: string): string {
  return path.join(process.cwd(), 'src/content/economics-methodology', `${locale === 'en' ? 'en' : 'pt'}.mdx`);
}

/** The month the prototype the page describes was last tested (no feed is shipped until launch). */
const PROTOTYPE_TESTED = '2026-07';

/** When this page's text was last checked (a day, like every methodology page). */
const REVISED = '2026-12-22';

export default async function EconomicsMethodologyPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'economics' });

  // In preparation, the page says so before anything else, dated by the month
  // the prototype it describes was last tested.
  const testedUntil = new Intl.DateTimeFormat(locale === 'pt' ? 'pt-PT' : 'en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(`${PROTOTYPE_TESTED}-01T00:00:00Z`));
  // The file's "## " sections become closed rows (MethodDetails), each with an id
  // from its title; a "### " inside one carries an id too (METH3-16).
  const components = getMDXComponents({
    h1: () => null,
    h3: ({ children }) => (
      <h3 id={headingSlug(headingText(children))} className="text-lg text-ink mt-8 mb-2">{children}</h3>
    ),
  });

  return (
    <div className="min-h-screen bg-paper">
      <Header />

      <main id="main-content" tabIndex={-1}>
      {/* One kicker (the way back to the section) and one statement of the
          status, the lede (M-5): the body does not repeat it. */}
      <PageHero
        measure="wide"
        // Compact like every other methodology page's hero (UXD3-09).
        compact
        back={{ href: "/economia", label: t(ECONOMY_PUBLISHED ? 'title' : 'preparingTitle') }}
        title={t('methodologyTitle')}
        lede={ECONOMY_PUBLISHED ? undefined : t('methodologyPreparingNotice', { date: testedUntil })}
        meta={<RevisedDate date={REVISED} locale={locale} />}
      />
      <div className="mx-auto w-full max-w-7xl px-4 pb-6">
        <EconomyMethod locale={locale} source={readFileSync(contentPath(locale), 'utf8')} components={components} options={{ mdxOptions: { remarkPlugins: [remarkGfm] } }} />
      </div>
      </main>
      <SiteFooter locale={locale} />
    </div>
  );
}
