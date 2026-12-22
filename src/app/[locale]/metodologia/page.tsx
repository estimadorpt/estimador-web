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
  pt: 'O que entra em cada modelo, o que ele faz, o que sai e como o pomos à prova: população sintética, Liga Portugal, eleições e economia.',
  en: 'What goes into each model, what it does, what comes out and how we test it: synthetic population, Liga Portugal, elections and the economy.',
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
      title: 'Inventa pessoas e escolhe as que mais se aproximam dos Censos',
      href: '/populacao/metodologia',
      facts: {
        input: 'As tabelas dos Censos 2021 de cada freguesia e a amostra pública do INE.',
        model: 'Escreve agregados pessoa a pessoa e escolhe, em cada freguesia, os que mais se aproximam das contagens.',
        output: `Um ficheiro de pessoas e casas, e as respostas de cada freguesia (versão ${POPULATION_RELEASE}).`,
        margin: { mark: 'tick', text: 'Nenhuma: é uma só execução.' },
        check: 'Cada freguesia mostra quanto se afasta das tabelas do INE.',
      },
      extras: [{ href: '/populacao/qualidade', label: 'Qualidade' }, { href: '/populacao/dados', label: 'Dados' }],
    },
    {
      name: 'Liga Portugal',
      title: 'Joga o resto da época milhares de vezes',
      href: '/desporto/liga/metodologia',
      facts: {
        input: 'Resultados, remates à baliza e valor dos plantéis.',
        model: 'Mede o ataque e a defesa de cada clube e simula os jogos que faltam.',
        output: 'As probabilidades de título e de descida, os pontos finais e cada jogo.',
        margin: { mark: 'band', text: 'Os pontos finais em 90% das simulações.' },
        check: 'Cada jogo contra o que se disse antes, e contra as casas de apostas.',
      },
      extras: [{ href: '/desporto/liga/modelo', label: 'Avaliação' }, { href: '/desporto/liga/dados', label: 'Dados' }],
    },
    {
      name: 'Próximas legislativas',
      title: 'Junta as sondagens e reparte os deputados',
      href: '/eleicoes/proximas-legislativas/metodologia',
      facts: {
        input: 'As sondagens publicadas e os resultados das eleições passadas.',
        model: 'Corrige o desvio de cada empresa, segue a tendência e aplica o método de Hondt em cada círculo.',
        output: 'Votos e deputados se a eleição fosse no dia da última sondagem.',
        margin: { mark: 'band', text: 'Onde o valor cai em 90% dos casos.' },
        check: 'Repetido em seis eleições passadas, sem ver o resultado.',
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
        output: 'As previsões tal como foram publicadas.',
        margin: { mark: 'band', text: 'A de cada previsão, na sua página.' },
        check: 'Já não se atualizam nem se corrigem.',
      },
    },
    {
      name: ECONOMY_PUBLISHED ? 'Economia' : 'Economia, em preparação',
      title: 'Diria o que é oficial e o que é estimativa',
      href: '/economia/metodologia',
      facts: {
        input: 'Cerca de 210 séries públicas.',
        model: 'Resume os dados oficiais e estima o que ainda não saiu.',
        output: 'Nada publicado por agora.',
        margin: { mark: 'none', text: 'Tirada dos erros passados do protótipo.' },
        check: 'Contra uma conta simples, que nem sempre perdeu.',
      },
    },
  ] : [
    {
      name: 'Synthetic population',
      title: 'Invents people and keeps those closest to the Census',
      href: '/populacao/metodologia',
      facts: {
        input: 'Each parish’s 2021 Census tables and INE’s public sample.',
        model: 'Writes households person by person and picks, in each parish, those closest to the counts.',
        output: `A file of people and homes, and each parish’s answers (release ${POPULATION_RELEASE}).`,
        margin: { mark: 'tick', text: 'None: it is a single run.' },
        check: 'Each parish shows how far it is from INE’s tables.',
      },
      extras: [{ href: '/populacao/qualidade', label: 'Quality' }, { href: '/populacao/dados', label: 'Data' }],
    },
    {
      name: 'Liga Portugal',
      title: 'Plays the rest of the season thousands of times',
      href: '/desporto/liga/metodologia',
      facts: {
        input: 'Results, shots on target and squad values.',
        model: 'Measures each club’s attack and defence and simulates the games left.',
        output: 'The chances of the title and of relegation, final points and each game.',
        margin: { mark: 'band', text: 'Final points in 90% of the simulations.' },
        check: 'Each game against what was said before it, and against the bookmakers.',
      },
      extras: [{ href: '/desporto/liga/modelo', label: 'Evaluation' }, { href: '/desporto/liga/dados', label: 'Data' }],
    },
    {
      name: 'Next parliamentary election',
      title: 'Puts the polls together and shares out the seats',
      href: '/eleicoes/proximas-legislativas/metodologia',
      facts: {
        input: 'The published polls and past election results.',
        model: 'Corrects each firm’s lean, follows the trend and applies the D’Hondt method in each district.',
        output: 'Votes and seats if the election were on the day of the latest poll.',
        margin: { mark: 'band', text: 'Where the value falls in 90% of cases.' },
        check: 'Replayed on six past elections without seeing the result.',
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
        output: 'The forecasts as they were published.',
        margin: { mark: 'band', text: 'Each forecast’s own, on its page.' },
        check: 'No longer updated or corrected.',
      },
    },
    {
      name: ECONOMY_PUBLISHED ? 'Economy' : 'Economy, in preparation',
      title: 'Would say what is official and what is an estimate',
      href: '/economia/metodologia',
      facts: {
        input: 'About 210 public series.',
        model: 'Summarises official data and estimates what is not out yet.',
        output: 'Nothing published for now.',
        margin: { mark: 'none', text: 'Taken from the prototype’s past errors.' },
        check: 'Against a simple sum, which did not always lose.',
      },
    },
  ];
  const heads = pt
    ? { input: 'O que entra', model: 'O que faz', output: 'O que sai', margin: 'Margem', check: 'Como o pomos à prova' }
    : { input: 'What goes in', model: 'What it does', output: 'What comes out', margin: 'Margin', check: 'How we test it' };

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
          title={pt ? 'Como funciona cada modelo' : 'How each model works'}
          lede={pt ? 'As mesmas cinco perguntas a cada modelo. Cada um tem uma página que o explica passo a passo.' : 'The same five questions put to each model. Each has a page that explains it step by step.'}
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
          </div>
        </div>
      </main>

      <SiteFooter locale={locale} />
    </div>
  );
}
