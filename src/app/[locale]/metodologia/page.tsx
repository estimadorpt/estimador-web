import { createPageMetadata } from '@/lib/metadata';
import { Header } from "@/components/Header";
import { SiteFooter } from '@/components/SiteFooter';
import { getTranslations } from 'next-intl/server';
import { setRequestLocale } from '@/i18n/request-locale';
import { PageHero } from '@/components/PageHero';
import { RevisedDate } from '@/components/brand/RevisedDate';
import { Link } from '@/i18n/routing';
import type { Metadata } from 'next';
import { POPULATION_RELEASE } from '@/lib/config/population';
import { ECONOMY_PUBLISHED } from '@/lib/config/economy-status';

/** When this hub's wording was last checked against the sections it points to. */
const HUB_REVISED = '2026-10-06';

const DESCRIPTION = {
  pt: 'Os métodos de cada secção: população sintética, Liga Portugal, eleições e economia. Fontes, pressupostos e limites de cada uma.',
  en: 'The methods behind each section: the synthetic population, Liga Portugal, elections and the economy. The sources, assumptions and limits of each.',
};

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale });

  return createPageMetadata({
    locale,
    path: '/metodologia',
    title: t('methodology.title'),
    description: locale === 'en' ? DESCRIPTION.en : DESCRIPTION.pt,
  });
}

type Area = { label: string; title: string; description: string; href: string; extras?: Array<{ href: string; label: string }> };

/**
 * The methodology hub: one short, dated page that sends each reader to the
 * method of the section they are reading, in the order of what is live. Each
 * section's method lives with the section (the election methods under
 * /eleicoes/metodologia, with the archive they explain).
 */
export default async function MethodologyPage({
  params
}: {
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const pt = locale !== 'en';

  const areas: Area[] = pt ? [
    {
      label: 'População',
      title: 'Como geramos a população sintética',
      description: `Os dados de partida (Censos 2021), o ajuste às tabelas do INE, a dimensão e o erro de cada freguesia e a privacidade da versão ${POPULATION_RELEASE}.`,
      href: '/populacao/metodologia',
      // The quality page explains the measure and the size bands; each parish's own
      // band and error are on its page (METH3-V03). The files sit with each section (METH3-23).
      extras: [
        { href: '/populacao/qualidade', label: 'Como medimos a qualidade (dimensão e erro de cada freguesia)' },
        { href: '/populacao/dados', label: 'Dados abertos' },
      ],
    },
    {
      label: 'Liga Portugal',
      title: 'O modelo por trás das probabilidades da Liga Portugal',
      description: 'O modelo, as simulações da época e os pressupostos, atualizados a cada jornada.',
      href: '/desporto/liga/metodologia',
      extras: [
        { href: '/desporto/liga/modelo', label: 'Ver a avaliação publicada do modelo' },
        { href: '/desporto/liga/dados', label: 'Dados abertos' },
      ],
    },
    {
      label: 'Eleições · arquivo',
      title: 'Como foram feitas as previsões eleitorais',
      description: 'Como as sondagens foram combinadas e simuladas nas presidenciais de 2026 e nas legislativas de 2025. Previsões arquivadas, não atualizadas.',
      href: '/eleicoes/metodologia',
    },
    {
      label: ECONOMY_PUBLISHED ? 'Economia' : 'Economia · em preparação',
      title: 'A leitura que faríamos da economia',
      description: 'As fontes, os selos que vão distinguir dados oficiais de estimativas, e como o protótipo foi avaliado. Ainda não há leituras nem estimativas da economia publicadas; os números da página são de um teste interno do protótipo.',
      href: '/economia/metodologia',
    },
  ] : [
    {
      label: 'Population',
      title: 'How we generate the synthetic population',
      description: `The inputs (2021 Census), the fit to the INE tables, each parish’s size and error, and the privacy of release ${POPULATION_RELEASE}.`,
      href: '/populacao/metodologia',
      extras: [
        { href: '/populacao/qualidade', label: 'How we measure quality (each parish’s size and error)' },
        { href: '/populacao/dados', label: 'Open data' },
      ],
    },
    {
      label: 'Liga Portugal',
      title: 'The model behind the Liga Portugal probabilities',
      description: 'The model, the season simulations and the assumptions, updated every matchday.',
      href: '/desporto/liga/metodologia',
      extras: [
        { href: '/desporto/liga/modelo', label: 'See the published evaluation of the model' },
        { href: '/desporto/liga/dados', label: 'Open data' },
      ],
    },
    {
      label: 'Elections · archive',
      title: 'How the election forecasts were made',
      description: 'How the polls were combined and simulated for the 2026 presidential and 2025 parliamentary elections. Archived forecasts, not updated.',
      href: '/eleicoes/metodologia',
    },
    {
      label: ECONOMY_PUBLISHED ? 'Economy' : 'Economy · in preparation',
      title: 'How we would read the economy',
      description: 'The sources, the labels that will tell official data from estimates, and how the prototype was evaluated. No readings or estimates of the economy are published yet; the figures on that page come from an internal test of the prototype.',
      href: '/economia/metodologia',
    },
  ];

  const principles = pt ? [
    'Cada número diz a data a que se refere e a fonte de onde vem.',
    'A incerteza aparece como intervalo ou probabilidade; quando não foi calculada, dizemo-lo.',
    'As previsões arquivadas ficam como foram publicadas, sem serem reescritas com o resultado.',
  ] : [
    'Every number states the date it refers to and the source it comes from.',
    'Uncertainty is shown as an interval or a probability; where none was calculated, we say so.',
    'Archived forecasts stay as they were published, never rewritten with the outcome.',
  ];

  return (
    <div className="min-h-screen bg-paper">
      <Header />

      <main id="main-content" tabIndex={-1}>
        <PageHero
          measure="reading"
          compact
          eyebrow={pt ? 'Dados, modelos e limites' : 'Data, models and limits'}
          title={pt ? 'Os métodos de cada secção' : 'The methods behind each section'}
          lede={pt ? 'Cada secção tem fontes, pressupostos e formas de verificar diferentes. Escolhe a que estás a explorar.' : 'Each section has its own sources, assumptions and ways to check the results. Choose the one you are exploring.'}
          meta={<RevisedDate date={HUB_REVISED} locale={locale} />}
        />
        <div className="mx-auto w-full max-w-7xl px-4 pb-10 md:pb-16"><div className="max-w-3xl">
          <nav aria-label={pt ? 'Métodos por secção' : 'Methods by section'} className="mb-8 mt-3 divide-y divide-line border-b border-line">
            {areas.map(area => (
              <div key={area.href} id={area.href === '/eleicoes/metodologia' ? 'eleicoes' : undefined} className="py-5">
                {/* Old shared links (/metodologia#eleicoes, #segunda-volta-2026) land on the elections row. */}
                {area.href === '/eleicoes/metodologia' && <span id="segunda-volta-2026" className="block" />}
                <p className="text-[12px] font-semibold text-graphite">{area.label}</p>
                <Link href={area.href} locale={locale} className="mt-2 inline-flex min-h-11 items-center text-lg font-bold text-ink underline decoration-ink/40 underline-offset-4 hover:decoration-ink">
                  {/* One inline run, so a wrapped title keeps its arrow on its last line. */}
                  <span>{area.title}&nbsp;<span aria-hidden="true">→</span></span>
                </Link>
                <p className="mt-1 text-sm leading-relaxed text-graphite">{area.description}</p>
                {area.extras && (
                  <p className="mt-1 flex flex-wrap gap-x-6 text-sm">
                    {area.extras.map(extra => (
                      <Link key={extra.href} href={extra.href} locale={locale} className="inline-flex min-h-11 items-center font-semibold text-ink underline decoration-ink/40 underline-offset-4 hover:decoration-ink">{extra.label}</Link>
                    ))}
                  </p>
                )}
              </div>
            ))}
          </nav>
          <section aria-labelledby="methodology-principles">
            <h2 id="methodology-principles" className="text-xl md:text-2xl">{pt ? 'Três regras para todas as secções' : 'Three rules for every section'}</h2>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[15px] leading-relaxed text-ink">
              {principles.map(line => <li key={line}>{line}</li>)}
            </ul>
            <p className="mt-6 text-sm text-graphite">
              {pt ? 'Quem faz o site, o que está publicado hoje e como reutilizar e citar: ' : 'Who makes the site, what is published today and how to reuse and cite it: '}
              <Link href="/sobre" locale={locale} className="font-semibold text-ink underline decoration-ink/40 underline-offset-4 hover:decoration-ink">{pt ? 'sobre o estimador.pt' : 'about estimador.pt'}</Link>.
            </p>
          </section>
        </div></div>
      </main>

      <SiteFooter locale={locale} />
    </div>
  );
}
