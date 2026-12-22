import { setRequestLocale } from '@/i18n/request-locale';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { MDXRemote, type MDXRemoteProps } from 'next-mdx-remote/rsc';
import remarkGfm from 'remark-gfm';
import { Header } from '@/components/Header';
import { SiteFooter } from '@/components/SiteFooter';
import { PageHero } from '@/components/PageHero';
import { PopulationSectionNav } from '@/components/population/SectionNav';
import { PopulationUnavailable } from '@/components/population/quality/parts';
import { methodologyBlocks } from '@/components/population/quality/MethodologyBlocks';
import { MethodDetails } from '@/components/method/parts';
import { splitMethodSections } from '@/lib/method-sections';
import { NoMargin } from '@/components/instrument/NoMargin';
import { WhatComesOut } from '@/components/population/method/WhatComesOut';
import { methodFigureBlocks } from '@/components/population/method/blocks';
import { headingSlug } from '@/components/population/quality/anchors';
import { formatDay } from '@/components/population/quality/copy';
import { getMDXComponents } from '@/mdx-components';
import { POPULATION_PUBLISHED, POPULATION_RELEASE, POPULATION_ROUTES } from '@/lib/config/population';
import { HONESTY, type Locale } from '@/lib/population/labels';
import { loadPopulationMeta, loadPopulationPlaces, loadPopulationRelease, loadPopulationScorecard } from '@/lib/utils/population-data-loader';
import { createPageMetadata } from '@/lib/metadata';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const pt = locale === 'pt';
  return createPageMetadata({
    locale,
    path: POPULATION_ROUTES.methodology,
    title: pt ? 'Como foi feita a população sintética de Portugal' : 'How the synthetic population of Portugal was made',
    description: pt
      ? 'O que é uma população sintética, como foi gerada em cinco passos, a dimensão e o erro de cada freguesia, privacidade, usos, limitações e como citar.'
      : 'What a synthetic population is, how it was made in five steps, each parish’s size and error, privacy, suitable uses, limitations and how to cite it.',
  });
}

const MDX_OPTIONS: MDXRemoteProps['options'] = { mdxOptions: { remarkPlugins: [remarkGfm] } };
/** The story holds headings of its own (its why and its five steps): they are scenes, not sections. */
const STORY_BLOCKS = ['MethodStory'];
/** Shown open: what the figures may be used for, and where they are weakest. */
const OPEN_ANCHORS: Record<Locale, readonly string[]> = {
  pt: ['para-que-serve-e-para-que-nao-serve', 'onde-os-dados-sao-mais-fracos'],
  en: ['what-it-is-for-and-what-it-is-not-for', 'where-the-data-are-weakest'],
};

function readMethodology(locale: Locale): string {
  return readFileSync(path.join(process.cwd(), 'src/content/population-methodology', `${locale}.mdx`), 'utf8');
}

export default async function PopulationMethodology({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale: Locale = raw === 'en' ? 'en' : 'pt';
  setRequestLocale(locale);
  const pt = locale === 'pt';
  const [meta, release, scorecard, places] = await Promise.all([loadPopulationMeta(), loadPopulationRelease(), loadPopulationScorecard(), loadPopulationPlaces()]);
  const ineResidents = places?.parishes.reduce((sum, row) => sum + row[5], 0) ?? null;

  const source = readMethodology(locale);
  // The story is the page's opening, before the first section; the sections after it are rows.
  const { preface, sections } = splitMethodSections(source, STORY_BLOCKS);
  const story = preface.slice(Math.max(0, preface.indexOf('<MethodStory>')));
  const components = meta && release && scorecard
    ? getMDXComponents({
        h1: () => null,
        ...methodologyBlocks({ locale, meta, release, scorecard, ineResidents }),
        ...methodFigureBlocks({ locale, meta, release }),
      })
    : null;
  const millions = meta
    ? new Intl.NumberFormat(pt ? 'pt-PT' : 'en-GB', { maximumFractionDigits: 1 }).format(meta.counts.persons / 1e6)
    : null;
  const openTitles = sections.map(s => s.title).filter(title => OPEN_ANCHORS[locale].includes(headingSlug(title)));

  return (
    <div className="min-h-screen bg-paper">
      <Header />
      <main id="main-content" tabIndex={-1}>
      <PopulationSectionNav current="methodology" locale={locale} />
      <PageHero
        measure="reading"
        compact
        back={{ href: POPULATION_ROUTES.hub, label: pt ? 'População sintética' : 'Synthetic population', locale }}
        eyebrow={pt ? `População sintética, versão ${POPULATION_RELEASE}` : `Synthetic population, release ${POPULATION_RELEASE}`}
        title={millions
          ? (pt ? `Como se inventam ${millions} milhões de pessoas` : `How ${millions} million people were invented`)
          : (pt ? 'Como foi feita a população sintética' : 'How the synthetic population was made')}
        lede={pt
          ? 'Um modelo escreve casas com gente dentro. Depois escolhem-se, em cada freguesia, as que mais se aproximam das contagens dos Censos 2021. Segue uma freguesia inventada de 10 casas, do problema ao resultado.'
          : 'A model writes homes with people in them. Then, in each parish, we choose those that come closest to the 2021 Census counts. Follow one invented parish of 10 homes, from the problem to the result.'}
        meta={<><span>{pt ? 'Censos 2021 (INE)' : '2021 Census (INE)'}</span><span>{pt ? `Versão de ${formatDay(POPULATION_PUBLISHED, locale)}` : `Release dated ${formatDay(POPULATION_PUBLISHED, locale)}`}</span></>}
      />
      <div className="mx-auto w-full max-w-7xl px-4 pb-6 pt-8">
        {!components || !meta ? (
          <div className="max-w-3xl"><PopulationUnavailable locale={locale} /></div>
        ) : (
          <>
            <NoMargin locale={locale} className="mb-6">{HONESTY.synthetic[locale]}</NoMargin>
            <div className="mb-14"><MDXRemote source={story} components={components} options={MDX_OPTIONS} /></div>
            <WhatComesOut locale={locale} meta={meta} />
            <MethodDetails
              source={source}
              blocks={STORY_BLOCKS}
              components={components}
              options={MDX_OPTIONS}
              title={pt ? 'Em detalhe' : 'In detail'}
              lede={pt ? 'O que cada campo segue, a privacidade, os usos, as limitações e como citar.' : 'What each field follows, privacy, uses, limitations and how to cite.'}
              openTitles={openTitles}
            />
          </>
        )}
      </div>
      </main>
      <SiteFooter locale={locale} />
    </div>
  );
}
