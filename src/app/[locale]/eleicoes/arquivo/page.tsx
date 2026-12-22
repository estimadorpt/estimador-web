import { Header } from '@/components/Header';
import { SiteFooter } from '@/components/SiteFooter';
import { PageHero } from '@/components/PageHero';
import { Action } from '@/components/brand/Action';
import { createPageMetadata } from '@/lib/metadata';
import { OFFICIAL_RESULTS, PRESIDENTIAL_2026, PRESIDENTIAL_2026_SECOND_ROUND_DATE, PARLIAMENTARY_2025, PARLIAMENTARY_2025_FORECAST_CUTOFF } from '@/lib/config/elections';
import { formatElectionLongDate, formatElectionProbability } from '@/lib/election-display';
import { likeliestWinner, mostSeats, partyWithArticle } from '@/lib/election-findings';
import { loadSecondRoundData, loadPresidentialData, loadForecastData } from '@/lib/utils/data-loader';
import { setRequestLocale } from '@/i18n/request-locale';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return createPageMetadata({
    locale,
    path: '/eleicoes/arquivo',
    title: locale === 'pt' ? 'Eleições: previsões arquivadas' : 'Elections: archived forecasts',
    description: locale === 'pt'
      ? 'As previsões das presidenciais de 2026 e das legislativas de 2025, guardadas com a informação disponível à data, e como lê-las sem as confundir com resultados.'
      : 'The 2026 presidential and 2025 parliamentary forecasts, kept as published at the time, and how to read them without mistaking them for results.',
  });
}

const linkClass = 'text-ink underline underline-offset-4 hover:text-ink-muted';

export default async function Archive({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const pt = locale === 'pt';
  const date = (value: string) => formatElectionLongDate(value, locale);
  const [first, second, parliamentary] = await Promise.all([loadPresidentialData(), loadSecondRoundData(), loadForecastData()]);
  const forecastOf = (value?: string | null) => (value ? (pt ? `previsão de ${date(value)}` : `forecast of ${date(value)}`) : null);
  // Each archive's finding, read from its own files: the same sentences the
  // homepage states (src/lib/election-findings.ts).
  const winner = likeliestWinner(second.winProbability.candidates);
  const seatsLeader = mostSeats(parliamentary.seatData);
  const p = (value: number) => formatElectionProbability(value, locale);
  // One entry per archived forecast, naming its own election, round(s),
  // forecast date and the kind of question it answers — so a visitor can
  // tell "winner/runoff" and "seats/majority" apart before opening either
  // (product-usability-diagnosis-2026-09-17 §7, §12 "Election scope").
  const entries = [
    {
      href: '/eleicoes/presidenciais',
      name: pt ? 'Presidenciais 2026' : 'Presidential 2026',
      rounds: [
        `${pt ? '1.ª volta' : '1st round'} · ${date(PRESIDENTIAL_2026.date)}${forecastOf(first.forecast.updated_at) ? ` · ${forecastOf(first.forecast.updated_at)}` : ''}`,
        `${pt ? '2.ª volta' : '2nd round'} · ${date(PRESIDENTIAL_2026_SECOND_ROUND_DATE)}${forecastOf(second.forecast.updated_at) ? ` · ${forecastOf(second.forecast.updated_at)}` : ''}`,
      ],
      question: pt
        ? 'Pergunta de vencedor e segunda volta: quem venceria e se seria precisa uma segunda volta.'
        : 'A winner and runoff question: who would win, and whether a runoff would be needed.',
      finding: winner
        ? (pt ? `${winner.name} vencia a 2.ª volta em ${p(winner.win_probability)} das simulações` : `${winner.name} won the runoff in ${p(winner.win_probability)} of the simulations`)
        : null,
      results: OFFICIAL_RESULTS['presidential-2026'],
    },
    {
      href: '/eleicoes/legislativas',
      name: pt ? 'Legislativas 2025' : 'Parliamentary 2025',
      rounds: [`${pt ? 'Volta única' : 'Single round'} · ${date(PARLIAMENTARY_2025.date)} · ${forecastOf(PARLIAMENTARY_2025_FORECAST_CUTOFF)}`],
      question: pt
        ? 'Pergunta de mandatos e maioria: que partido teria mais mandatos e se um bloco atingiria a maioria. É uma pergunta diferente da de um vencedor.'
        : 'A seats and majority question: which party would win most seats and whether a bloc would reach a majority. It is a different question from a winner.',
      finding: seatsLeader
        ? (pt ? `${partyWithArticle(seatsLeader.party, locale)} elegia mais deputados do que qualquer outro partido em ${p(seatsLeader.share)} das simulações` : `${seatsLeader.party} won more seats than any other party in ${p(seatsLeader.share)} of the simulations`)
        : null,
      results: OFFICIAL_RESULTS['parliamentary-2025'],
    },
  ];
  const guide = pt
    ? [
      ['01 · Situa a previsão', 'De que data é?', 'Começa pela data da previsão e pela volta eleitoral. A informação disponível muda ao longo da campanha.'],
      ['02 · Lê a pergunta', 'Votos ou probabilidade de ganhar?', 'Uma estimativa de votos e uma probabilidade de vitória respondem a perguntas diferentes. Lê o título e a unidade antes de comparar.'],
      ['03 · Avalia com cuidado', 'Acertar no vencedor basta?', 'Não. Importam também a distância ao resultado e os intervalos de credibilidade. Uma só eleição não demonstra que as probabilidades estejam bem calibradas.'],
    ]
    : [
      ['01 · Place the forecast', 'Which date?', 'Start with the forecast date and election round. Available information changes throughout the campaign.'],
      ['02 · Read the question', 'Votes or winning probability?', 'A vote estimate and a winning probability answer different questions. Read the title and unit before comparing.'],
      ['03 · Assess carefully', 'Is naming the winner enough?', 'No. The distance to the result and the credible intervals matter too. A single election does not establish that probabilities are well calibrated.'],
    ];

  return <div className="min-h-screen bg-paper">
    <Header />
    <main id="main-content" tabIndex={-1}>
    <PageHero
      measure="wide"
      compact
      eyebrow={pt ? 'Eleições · arquivo' : 'Elections · archive'}
      title={pt ? 'As previsões eleitorais, como foram publicadas' : 'The election forecasts, as they were published'}
      lede={pt ? 'Um arquivo permite voltar à informação disponível na altura. Não é uma página de resultados oficiais. Não há eleição em curso.' : 'An archive lets you revisit the information available at the time. It is not a page of official results. There is no election under way.'}
    />
    <div className="mx-auto w-full max-w-7xl px-4 py-10"><div className="max-w-5xl">
      <section aria-labelledby="archive-choice-title" className="border-b border-line pb-7">
        <p className="text-[12px] text-graphite">{pt ? 'Começar por aqui' : 'Start here'}</p>
        <h2 id="archive-choice-title" className="mt-1 text-2xl">{pt ? 'Escolhe uma previsão' : 'Choose a forecast'}</h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-muted">{pt ? 'Abre a previsão que queres situar no tempo. Encontrarás a data, a volta e as estimativas então publicadas.' : 'Open the forecast you want to place in time. It contains the date, election round and estimates published then.'}</p>
        <div className="mt-5 grid gap-x-10 gap-y-6 sm:grid-cols-2">
          {entries.map(entry => (
            <div key={entry.href} className="border-t border-ink pt-3">
              <h3 className="text-lg font-semibold text-ink">{entry.name}</h3>
              {entry.rounds.map(line => <p key={line} className="mt-1 text-sm text-ink-muted">{line}</p>)}
              {entry.finding && <p className="disp mt-3 text-[22px] leading-[1.1] md:text-[24px]">{entry.finding}</p>}
              <p className="mt-3 text-sm leading-relaxed text-ink-muted">{entry.question}</p>
              <div className="mt-4">
                {/* Two equal choices, one style: a primary on the first card read as a recommendation. */}
                <Action href={entry.href} locale={locale} variant="secondary" arrow>
                  {pt ? 'Ver a previsão' : 'View the forecast'}
                </Action>
              </div>
              {/* The label on its own line and the links in a row under it, so
                  "2.ª volta" never drops alone to the margin on a phone
                  (UXM3-18). Each link is a 44px target (UXM2-09). */}
              <div className="mt-3 text-sm text-ink-muted">
                <p>{pt ? 'Resultados oficiais (SGMAI):' : 'Official results (SGMAI):'}</p>
                <ul className="flex list-none flex-wrap gap-x-5 pl-0">
                  {entry.results.map(r => (
                    <li key={r.href}>
                      <a href={r.href} className={`inline-flex min-h-11 items-center gap-1 ${linkClass}`} rel="noopener noreferrer">
                        <span className="sr-only">{entry.name}, {pt ? 'resultados oficiais' : 'official results'}: </span>
                        {r.round === 1 ? (pt ? '1.ª volta' : '1st round') : r.round === 2 ? (pt ? '2.ª volta' : '2nd round') : (pt ? 'resultados' : 'results')}
                        <span aria-hidden="true"> ↗</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="archive-guide-title" className="mt-10">
        <h2 id="archive-guide-title" className="text-2xl">{pt ? 'Antes de tirar conclusões' : 'Before drawing conclusions'}</h2>
        <div className="mt-5 grid gap-8 md:grid-cols-3">
          {guide.map(([label, title, body]) => <section key={label} className="border-t border-line pt-5">
            <p className="text-[12px] text-graphite">{label}</p>
            <h3 className="mt-3 text-xl">{title}</h3>
            <p className="mt-3 leading-relaxed text-ink-muted">{body}</p>
          </section>)}
        </div>
      </section>

      <section className="mt-8 max-w-3xl border-t border-line pt-6 text-sm leading-relaxed text-ink-muted">
        <p>{pt
          ? 'Enquanto houver uma estimativa para as próximas legislativas, a página inicial diz quantos deputados prevíamos em 2025 para os três maiores partidos e quantos elegeram. Não publicámos uma avaliação completa destas previsões contra os resultados oficiais, e não há data marcada para a publicar, por isso esta página não atribui uma pontuação ao modelo. A única avaliação publicada no site é a do modelo de futebol.'
          : 'While there is an estimate for the next parliamentary election, the homepage says how many seats we forecast in 2025 for the three largest parties and how many they won. We have not published a full evaluation of these forecasts against the official results, and none is scheduled, so this page does not score the model. The only published evaluation on the site is the football model’s.'}</p>
        <div className="mt-2 flex flex-wrap gap-x-6">
          <Action href="/eleicoes/metodologia" locale={locale} variant="text" arrow>{pt ? 'Como foram construídas as previsões' : 'How the forecasts were built'}</Action>
          <Action href="/desporto/liga/modelo" locale={locale} variant="text" arrow>{pt ? 'A avaliação do modelo de futebol' : 'The football model’s evaluation'}</Action>
        </div>
      </section>
    </div></div>
    </main>
    <SiteFooter locale={locale} />
  </div>;
}
