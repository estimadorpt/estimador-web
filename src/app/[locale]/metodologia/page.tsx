import { createPageMetadata } from '@/lib/metadata';
import { Header } from "@/components/Header";
import { SiteFooter } from '@/components/SiteFooter';
import { getTranslations } from 'next-intl/server';
import { setRequestLocale } from '@/i18n/request-locale';
import { PageHero } from '@/components/PageHero';
import { RevisedDate } from '@/components/brand/RevisedDate';
import { BandGlyph, TickGlyph } from '@/components/instrument/glyphs';
import { Link } from '@/i18n/routing';
import type { Metadata } from 'next';
import { POPULATION_RELEASE } from '@/lib/config/population';
import { ECONOMY_PUBLISHED } from '@/lib/config/economy-status';

/** When this hub's wording was last checked against the sections it points to. */
const HUB_REVISED = '2026-12-22';

const DESCRIPTION = {
  pt: 'De onde vêm os dados e como são testados os modelos de população sintética, Liga Portugal, eleições e economia no estimador.pt.',
  en: 'What goes into the estimador.pt models and how they are tested, across synthetic population, Liga Portugal, elections and the economy.',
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

type Row = {
  id?: string;
  name: string;
  /** What the model does, as a statement: the link's text. */
  title: string;
  href: string;
  facts: { input: string; model: string; output: string; margin: { mark: 'band' | 'tick' | 'none'; text: string }; check: string };
  extras?: Array<{ href: string; label: string }>;
};

/**
 * The methodology hub: the site's models side by side, each answering the
 * same five questions (what goes in, what the model does, what comes out, its
 * margin and how it is tested), in the order of what is live, with a link to
 * the page that explains it step by step.
 */
export default async function MethodologyPage({
  params
}: {
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const pt = locale !== 'en';

  const rows: Row[] = pt ? [
    {
      name: 'População sintética',
      title: 'Pessoas e casas inventadas a partir dos Censos',
      href: '/populacao/metodologia',
      facts: {
        input: 'Tabelas dos Censos 2021 por freguesia e a amostra pública do INE.',
        model: 'Monta casas com moradores e escolhe, em cada freguesia, o conjunto que mais se aproxima dos totais do INE.',
        output: `Uma página por freguesia e o ficheiro de pessoas e casas (versão ${POPULATION_RELEASE}).`,
        margin: { mark: 'tick', text: 'Sem margem, porque o modelo só foi executado uma vez.' },
        check: 'A página de cada freguesia mostra a diferença face às tabelas do INE.',
      },
      extras: [{ href: '/populacao/qualidade', label: 'Qualidade' }, { href: '/populacao/dados', label: 'Dados' }],
    },
    {
      name: 'Liga Portugal',
      title: 'Os jogos que faltam, repetidos milhares de vezes',
      href: '/desporto/liga/metodologia',
      facts: {
        input: 'Resultados dos jogos, remates à baliza e valor dos plantéis.',
        model: 'Mede a força ofensiva e defensiva de cada clube e simula os jogos por disputar.',
        output: 'Pontos no fim da época e probabilidades de título, de descida e de cada jogo.',
        margin: { mark: 'band', text: 'Faixa onde ficam os pontos finais em 90% das simulações.' },
        check: 'Cada previsão mede-se com os resultados em campo e com as casas de apostas.',
      },
      extras: [{ href: '/desporto/liga/modelo', label: 'Avaliação' }, { href: '/desporto/liga/dados', label: 'Dados' }],
    },
    {
      name: 'Próximas legislativas',
      title: 'Votos e deputados estimados a partir das sondagens',
      href: '/eleicoes/proximas-legislativas/metodologia',
      facts: {
        input: 'Sondagens publicadas e resultados de eleições anteriores.',
        model: 'Corrige o desvio habitual de cada empresa de sondagens para estimar a tendência e reparte os deputados por círculo pelo método de Hondt.',
        output: 'Votos e deputados por partido se as eleições fossem no dia da última sondagem.',
        margin: { mark: 'band', text: 'Faixa de 90% para os votos e os deputados.' },
        check: 'Passou por seis eleições passadas, usando apenas sondagens anteriores ao dia de voto.',
      },
    },
    {
      id: 'eleicoes',
      name: 'Arquivo de eleições',
      title: 'Legislativas de 2025 e presidenciais de 2026',
      href: '/eleicoes/metodologia',
      facts: {
        input: 'Sondagens e resultados disponíveis até à véspera de cada votação.',
        model: 'Três modelos distintos, um para as legislativas de 2025 e um para cada volta das presidenciais de 2026.',
        output: 'As três previsões guardadas tal como saíram antes de cada votação.',
        margin: { mark: 'band', text: 'O intervalo que acompanhou cada previsão.' },
        check: 'Não foi publicada uma avaliação completa face aos resultados.',
      },
    },
    {
      name: ECONOMY_PUBLISHED ? 'Economia' : 'Economia, em preparação',
      title: 'Protótipo para reunir indicadores oficiais e estimar o que falta',
      href: '/economia/metodologia',
      facts: {
        input: 'Cerca de 210 séries estatísticas públicas.',
        model: 'Juntaria os dados oficiais e estimaria os valores ainda por sair.',
        output: 'Ainda não publica nada.',
        margin: { mark: 'none', text: 'Baseada nos erros do protótipo no teste.' },
        check: 'Frente a um método simples, o protótipo nem sempre foi melhor.',
      },
    },
  ] : [
    {
      name: 'Synthetic population',
      title: 'Invented people and homes from the Census',
      href: '/populacao/metodologia',
      facts: {
        input: '2021 Census tables for each parish and INE’s public sample.',
        model: 'Builds homes and residents, then picks, parish by parish, the mix closest to INE’s totals.',
        output: `A page for each parish and a file of people and homes (release ${POPULATION_RELEASE}).`,
        margin: { mark: 'tick', text: 'None, because the model was only run once.' },
        check: 'Each parish page shows how far its totals sit from INE’s tables.',
      },
      extras: [{ href: '/populacao/qualidade', label: 'Quality' }, { href: '/populacao/dados', label: 'Data' }],
    },
    {
      name: 'Liga Portugal',
      title: 'The remaining matches, played out thousands of times',
      href: '/desporto/liga/metodologia',
      facts: {
        input: 'Match results, shots on target and squad values.',
        model: 'Rates each club’s attack and defence, then simulates the fixtures left to play.',
        output: 'Title, relegation and match probabilities, alongside end-of-season points.',
        margin: { mark: 'band', text: 'Where a club’s final points land in 90% of simulations.' },
        check: 'Each forecast is measured against match results and the bookmakers.',
      },
      extras: [{ href: '/desporto/liga/modelo', label: 'Evaluation' }, { href: '/desporto/liga/dados', label: 'Data' }],
    },
    {
      name: 'Next parliamentary election',
      title: 'Votes and seats estimated from the polls',
      href: '/eleicoes/proximas-legislativas/metodologia',
      facts: {
        input: 'Published polls and past election results.',
        model: 'Adjusts for each pollster’s usual lean to estimate the trend, then turns district votes into seats under D’Hondt.',
        output: 'Each party’s votes and seats if the election fell on the day of the latest poll.',
        margin: { mark: 'band', text: 'A 90% range for both votes and seats.' },
        check: 'Put through six past elections, using only polls published before voting day.',
      },
    },
    {
      id: 'eleicoes',
      name: 'Election archive',
      title: '2025 parliamentary and 2026 presidential forecasts',
      href: '/eleicoes/metodologia',
      facts: {
        input: 'Polls and past results up to the eve of each vote.',
        model: 'Three separate models, one for the 2025 parliamentary election and one for each round of the 2026 presidential.',
        output: 'The three forecasts as they stood before polling day, left untouched.',
        margin: { mark: 'band', text: 'The range that went out with each forecast.' },
        check: 'No full evaluation against the results has been published.',
      },
    },
    {
      name: ECONOMY_PUBLISHED ? 'Economy' : 'Economy, in preparation',
      title: 'Prototype to combine official indicators and estimate what is missing',
      href: '/economia/metodologia',
      facts: {
        input: 'About 210 public statistical series.',
        model: 'Would bring official data together and estimate figures not yet released.',
        output: 'Nothing yet.',
        margin: { mark: 'none', text: 'Based on the prototype’s errors in the test.' },
        check: 'The prototype went up against a simple method and did not always beat it.',
      },
    },
  ];
  const heads = pt
    ? { input: 'Dados', model: 'O que faz', output: 'O que publica', margin: 'Margem', check: 'Como é testado' }
    : { input: 'Data', model: 'What it does', output: 'What it publishes', margin: 'Margin', check: 'How it is tested' };

  return (
    <div className="min-h-screen bg-paper">
      <Header />

      <main id="main-content" tabIndex={-1}>
        <PageHero
          measure="reading"
          compact
          title={pt ? 'Os modelos' : 'The models'}
          lede={pt ? 'Abre qualquer modelo para seguir o método passo a passo.' : 'Open any model to follow the method step by step.'}
          meta={<RevisedDate date={HUB_REVISED} locale={locale} />}
        />
        <div className="mx-auto w-full max-w-7xl px-4 pb-10 pt-6 md:pb-16">
          <div className="border-b border-ink">
            {rows.map(row => (
              <section key={row.href} id={row.id} aria-labelledby={`modelo-${row.href}`} className="border-t border-ink pb-8 pt-4 lg:grid lg:grid-cols-12 lg:gap-x-12">
                <div className="lg:col-span-4">
                  {/* Old shared links (/metodologia#segunda-volta-2026) land on the elections row. */}
                  {row.id === 'eleicoes' && <span id="segunda-volta-2026" className="block" />}
                  <p className="text-[14px] leading-5 text-graphite">{row.name}</p>
                  <h2 id={`modelo-${row.href}`} className="mt-1 text-[23px] leading-7 md:text-[25px] md:leading-[30px]">
                    <Link href={row.href} locale={locale} className="tap-target text-ink underline decoration-ink/40 decoration-1 underline-offset-4 hover:decoration-ink">{row.title}</Link>
                  </h2>
                  {row.extras && (
                    <p className="mt-1 flex flex-wrap gap-x-6 text-[14px]">
                      {row.extras.map(extra => (
                        <Link key={extra.href} href={extra.href} locale={locale} className="inline-flex min-h-11 items-center font-semibold text-ink underline decoration-ink/40 underline-offset-4 hover:decoration-ink">{extra.label}</Link>
                      ))}
                    </p>
                  )}
                </div>
                <dl className="mt-4 grid gap-x-8 sm:grid-cols-2 lg:col-span-8 lg:mt-1 lg:grid-cols-6">
                  {(Object.keys(heads) as Array<keyof typeof heads>).map((key, i) => (
                    <div key={key} className={`border-t border-rule py-2.5 ${i < 3 ? 'lg:col-span-2 lg:border-t-0 lg:pt-0' : 'lg:col-span-3'}`}>
                      <dt className="text-[12.5px] leading-5 text-graphite">{heads[key]}</dt>
                      <dd className="text-[15px] leading-[22px] text-ink">
                        {key === 'margin' ? (
                          <>
                            {row.facts.margin.mark === 'band' && <BandGlyph className="mr-2" />}
                            {row.facts.margin.mark === 'tick' && <TickGlyph className="mr-2" />}
                            {row.facts.margin.text}
                          </>
                        ) : row.facts[key]}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            ))}
          </div>
          <div className="mt-10 max-w-3xl">
            <p className="text-sm text-graphite">
              {pt ? 'Para saber quem faz o site, o que está publicado hoje e como reutilizar e citar, consulta a página ' : 'For who makes the site, what is published today and how to reuse or cite it, see '}
              <Link href="/sobre" locale={locale} className="font-semibold text-ink underline decoration-ink/40 underline-offset-4 hover:decoration-ink">{pt ? 'sobre o estimador.pt' : 'about estimador.pt'}</Link>.
            </p>
          </div>
        </div>
      </main>

      <SiteFooter locale={locale} />
    </div>
  );
}
