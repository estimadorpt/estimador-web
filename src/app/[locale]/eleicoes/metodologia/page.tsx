import type { Metadata } from 'next';
import { ArchiveMethod } from '@/components/method/ArchiveMethod';
import { MethodDetails } from '@/components/method/parts';
import { TextLink } from '@/components/brand/TextLink';
import { Header } from '@/components/Header';
import { SiteFooter } from '@/components/SiteFooter';
import { PageHero } from '@/components/PageHero';
import { getMDXComponents } from '@/mdx-components';
import { createPageMetadata } from '@/lib/metadata';
import { loadArchiveMethod } from '@/lib/utils/data-loader';
import { setRequestLocale } from '@/i18n/request-locale';
import { RevisedDate } from '@/components/brand/RevisedDate';
import { ELECTION_METHODOLOGY_REVISED, electionMethodologySource, headingSlug, headingText } from '@/lib/election-methodology';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);
  const pt = locale === 'pt';
  return createPageMetadata({
    locale,
    path: '/eleicoes/metodologia',
    title: pt ? 'Os modelos das eleições de 2025 e 2026' : 'The 2025 and 2026 election models',
    description: pt
      ? 'Como foram construídas as previsões de 2025 e 2026, das sondagens às simulações, mais a regra do simulador de mandatos e os seus limites.'
      : 'How the archived 2025 parliamentary and 2026 presidential models worked, from polls to simulations, alongside the seat simulator and its limits.',
  });
}

/**
 * Every h3 carries an id from its text (headingSlug), so a chart can link to
 * its own method and a reader can share a section (METH3-16); the h2s are the
 * rows of MethodDetails, which gives them theirs.
 */
const headingsWithIds = getMDXComponents({
  h3: ({ children }) => (
    <h4 id={headingSlug(headingText(children))} className="text-lg text-ink mt-8 mb-2">{children}</h4>
  ),
});

/**
 * The election methods, moved out of /metodologia (which is now the hub of
 * every section's methods). Dated, with each model's poll cut-off in the
 * hero, and written in the past tense: both forecasts are archives.
 */
export default async function ElectionMethodologyPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: param } = await params;
  const locale = param === 'en' ? 'en' : 'pt';
  setRequestLocale(locale);
  const pt = locale === 'pt';
  const archive = await loadArchiveMethod();

  return (
    <div className="min-h-screen bg-paper">
      <Header />
      <main id="main-content" tabIndex={-1}>
        <PageHero
          compact
          back={{ href: '/eleicoes/arquivo', label: pt ? 'Eleições' : 'Elections', locale }}
          eyebrow={pt ? 'Arquivo' : 'Archive'}
          title={pt ? 'Os modelos das eleições de 2025 e 2026' : 'The 2025 and 2026 election models'}
          lede={pt
            ? 'As legislativas de 2025 e as duas voltas das presidenciais de 2026 correram em três modelos distintos, cada um montado para as regras dessa votação.'
            : 'The 2025 parliamentary election and both rounds of the 2026 presidential race each ran on a separate model, built for the rules of that ballot.'}
          meta={
            <>
              <RevisedDate date={ELECTION_METHODOLOGY_REVISED} locale={locale} />
              <TextLink href="/eleicoes/proximas-legislativas/metodologia" locale={locale}>{pt ? 'As próximas legislativas usam outro modelo' : 'The next parliamentary election uses a different model'}</TextLink>
            </>
          }
        />
        <div className="mx-auto w-full max-w-7xl px-4">
          <ArchiveMethod {...archive} locale={locale} />
          <MethodDetails
            source={electionMethodologySource(locale)}
            components={headingsWithIds}
            title={pt ? 'Os modelos em detalhe' : 'The models in full'}
            lede={pt ? '' : ''}
          />
        </div>
      </main>
      <SiteFooter locale={locale} />
    </div>
  );
}
