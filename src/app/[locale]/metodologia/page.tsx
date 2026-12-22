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
  pt: 'Os dados que cada modelo usa, o que calcula e como é testado: população sintética, Liga Portugal, eleições e economia.',
  en: 'The data each model uses, what it calculates and how it is tested: synthetic population, Liga Portugal, elections and the economy.',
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
      title: 'Gera pessoas e casas a partir dos Censos',
      href: '/populacao/metodologia',
      facts: {
        input: 'As tabelas dos Censos 2021 de cada freguesia e a amostra pública do INE.',
        model: 'Gera casas com quem lá vive e escolhe, para cada freguesia, as que dão contagens mais próximas das do INE.',
        output: `Um ficheiro de pessoas e casas, e uma página por freguesia (versão ${POPULATION_RELEASE}).`,
        margin: { mark: 'tick', text: 'Não foi calculada, porque o modelo correu uma só vez.' },
        check: 'A página de cada freguesia diz a que distância ficou das tabelas do INE.',
      },
      extras: [{ href: '/populacao/qualidade', label: 'Qualidade' }, { href: '/populacao/dados', label: 'Dados' }],
    },
    {
      name: 'Liga Portugal',
      title: 'Joga o resto da época milhares de vezes',
      href: '/desporto/liga/metodologia',
      facts: {
        input: 'Resultados, remates à baliza e valor dos plantéis.',
        model: 'Estima a força do ataque e da defesa de cada clube e simula os jogos que faltam.',
        output: 'As probabilidades de título, de descida e de cada jogo, e os pontos no fim da época.',
        margin: { mark: 'band', text: 'Os pontos finais em 90% das simulações.' },
        check: 'As previsões são comparadas com os resultados e com as casas de apostas.',
      },
      extras: [{ href: '/desporto/liga/modelo', label: 'Avaliação' }, { href: '/desporto/liga/dados', label: 'Dados' }],
    },
    {
      name: 'Próximas legislativas',
      title: 'Junta as sondagens e distribui os deputados',
      href: '/eleicoes/proximas-legislativas/metodologia',
      facts: {
        input: 'As sondagens publicadas e os resultados das eleições passadas.',
        model: 'Desconta o desvio habitual de cada empresa de sondagens, estima a tendência e aplica o método de Hondt em cada círculo.',
        output: 'Os votos e os deputados de cada partido se a eleição fosse no dia da última sondagem.',
        margin: { mark: 'band', text: 'Um intervalo de 90% para os votos e para os deputados.' },
        check: 'Foi aplicado a seis eleições passadas, só com as sondagens de antes do voto.',
      },
    },
    {
      id: 'eleicoes',
      name: 'Eleições, arquivo',
      title: 'Três previsões, cada uma com o seu modelo',
      href: '/eleicoes/metodologia',
      facts: {
        input: 'Sondagens e resultados, até à véspera de cada eleição.',
        model: 'Um modelo para as legislativas de 2025 e um para cada volta das presidenciais de 2026.',
        output: 'As previsões publicadas antes de cada votação, sem alterações.',
        margin: { mark: 'band', text: 'O intervalo publicado com cada previsão.' },
        check: 'Não publicámos uma avaliação completa contra os resultados.',
      },
    },
    {
      name: ECONOMY_PUBLISHED ? 'Economia' : 'Economia, em preparação',
      title: 'Resume os indicadores oficiais e estima os que faltam',
      href: '/economia/metodologia',
      facts: {
        input: 'Cerca de 210 séries públicas.',
        model: 'Reúne os dados oficiais e estima os que ainda não saíram.',
        output: 'Ainda nada está publicado.',
        margin: { mark: 'none', text: 'Calculada a partir dos erros do protótipo no teste.' },
        check: 'O protótipo foi comparado com um método simples e nem sempre foi melhor.',
      },
    },
  ] : [
    {
      name: 'Synthetic population',
      title: 'Generates people and homes from the Census',
      href: '/populacao/metodologia',
      facts: {
        input: 'Each parish’s 2021 Census tables and INE’s public sample.',
        model: 'Generates homes with the people in them and picks, for each parish, those whose counts come closest to INE’s.',
        output: `A file of people and homes, and a page for each parish (release ${POPULATION_RELEASE}).`,
        margin: { mark: 'tick', text: 'Not calculated, because the model ran only once.' },
        check: 'Each parish’s page says how far it ended up from INE’s tables.',
      },
      extras: [{ href: '/populacao/qualidade', label: 'Quality' }, { href: '/populacao/dados', label: 'Data' }],
    },
    {
      name: 'Liga Portugal',
      title: 'Plays the rest of the season thousands of times',
      href: '/desporto/liga/metodologia',
      facts: {
        input: 'Results, shots on target and squad values.',
        model: 'Estimates how strong each club’s attack and defence are and simulates the games left.',
        output: 'The chances of the title, of relegation and in each game, and points at the end of the season.',
        margin: { mark: 'band', text: 'Final points in 90% of the simulations.' },
        check: 'The forecasts are compared with the results and with the bookmakers.',
      },
      extras: [{ href: '/desporto/liga/modelo', label: 'Evaluation' }, { href: '/desporto/liga/dados', label: 'Data' }],
    },
    {
      name: 'Next parliamentary election',
      title: 'Combines the polls and allocates the seats',
      href: '/eleicoes/proximas-legislativas/metodologia',
      facts: {
        input: 'The published polls and past election results.',
        model: 'Allows for each polling firm’s usual lean, estimates the trend and applies the D’Hondt method in each district.',
        output: 'Each party’s votes and seats if the election were on the day of the latest poll.',
        margin: { mark: 'band', text: 'A 90% range for votes and for seats.' },
        check: 'It was run on six past elections, using only the polls from before the vote.',
      },
    },
    {
      id: 'eleicoes',
      name: 'Elections, archive',
      title: 'Three forecasts, each with its own model',
      href: '/eleicoes/metodologia',
      facts: {
        input: 'Polls and results, up to the eve of each election.',
        model: 'One model for the 2025 parliamentary election and one for each round of the 2026 presidential.',
        output: 'The forecasts published before each vote, unchanged.',
        margin: { mark: 'band', text: 'The range published with each forecast.' },
        check: 'We have not published a full evaluation against the results.',
      },
    },
    {
      name: ECONOMY_PUBLISHED ? 'Economy' : 'Economy, in preparation',
      title: 'Summarises the official indicators and estimates the missing ones',
      href: '/economia/metodologia',
      facts: {
        input: 'About 210 public series.',
        model: 'Brings official data together and estimates what is not out yet.',
        output: 'Nothing is published yet.',
        margin: { mark: 'none', text: 'Calculated from the prototype’s errors in the test.' },
        check: 'The prototype was compared with a simple method and was not always better.',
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
          title={pt ? 'Como funciona cada modelo' : 'How each model works'}
          lede={pt ? 'Cada modelo tem uma página que o explica passo a passo. Aqui ficam os dados que usa, o que calcula e como é testado.' : 'Each model has a page that explains it step by step. Here are the data it uses, what it calculates and how it is tested.'}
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
              {pt ? 'Quem faz o site, o que está publicado hoje e como reutilizar e citar: ' : 'Who makes the site, what is published today and how to reuse and cite it: '}
              <Link href="/sobre" locale={locale} className="font-semibold text-ink underline decoration-ink/40 underline-offset-4 hover:decoration-ink">{pt ? 'sobre o estimador.pt' : 'about estimador.pt'}</Link>.
            </p>
          </div>
        </div>
      </main>

      <SiteFooter locale={locale} />
    </div>
  );
}
