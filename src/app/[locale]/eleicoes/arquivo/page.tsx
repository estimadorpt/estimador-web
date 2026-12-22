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
      ? 'As previsões das presidenciais de 2026 e das legislativas de 2025, tal como as publicámos antes dos votos, e como as ler.'
      : 'The 2026 presidential and 2025 parliamentary forecasts, as we published them before the votes, and how to read them.',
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
        `${pt ? '1.ª volta' : '1st round'}, ${date(PRESIDENTIAL_2026.date)}${forecastOf(first.forecast.updated_at) ? `, ${forecastOf(first.forecast.updated_at)}` : ''}`,
        `${pt ? '2.ª volta' : '2nd round'}, ${date(PRESIDENTIAL_2026_SECOND_ROUND_DATE)}${forecastOf(second.forecast.updated_at) ? `, ${forecastOf(second.forecast.updated_at)}` : ''}`,
      ],
      question: pt
        ? 'Quem venceria e se seria precisa uma segunda volta.'
        : 'Who would win, and whether a runoff would be needed.',
      finding: winner
        ? (pt ? `${winner.name} vencia a 2.ª volta em ${p(winner.win_probability)} das simulações` : `${winner.name} won the runoff in ${p(winner.win_probability)} of the simulations`)
        : null,
      results: OFFICIAL_RESULTS['presidential-2026'],
    },
    {
      href: '/eleicoes/legislativas',
      name: pt ? 'Legislativas 2025' : 'Parliamentary 2025',
      rounds: [`${pt ? 'Volta única' : 'Single round'}, ${date(PARLIAMENTARY_2025.date)}, ${forecastOf(PARLIAMENTARY_2025_FORECAST_CUTOFF)}`],
      question: pt
        ? 'Que partido teria mais deputados e se algum bloco chegava à maioria.'
        : 'Which party would win most seats, and whether a bloc would reach a majority.',
      finding: seatsLeader
        ? (pt ? `${partyWithArticle(seatsLeader.party, locale)} elegia mais deputados do que qualquer outro partido em ${p(seatsLeader.share)} das simulações` : `${seatsLeader.party} won more seats than any other party in ${p(seatsLeader.share)} of the simulations`)
        : null,
      results: OFFICIAL_RESULTS['parliamentary-2025'],
    },
  ];
  const guide = pt
    ? [
      'Cada previsão usa só o que se sabia na data indicada. As sondagens publicadas depois não entram.',
      'Percentagem de votos e probabilidade de ganhar são coisas diferentes. Um candidato pode ter 30% dos votos e mais de 90% de probabilidade de ficar em primeiro.',
      'Acertar no vencedor não chega para dizer que o modelo é bom. Conta também a que distância ficou do resultado, e uma eleição é pouco para julgar probabilidades.',
    ]
    : [
      'Each forecast uses only what was known on the date shown. Polls published afterwards are not in it.',
      'A share of the vote and a chance of winning are different things. A candidate can have 30% of the vote and a chance above 90% of coming first.',
      'Naming the winner is not enough to call a model good. How far it was from the result counts too, and one election is too little to judge probabilities.',
    ];

  return <div className="min-h-screen bg-paper">
    <Header />
    <main id="main-content" tabIndex={-1}>
    <PageHero
      measure="wide"
      compact
      eyebrow={pt ? 'Eleições, arquivo' : 'Elections, archive'}
      title={pt ? 'As previsões eleitorais, como foram publicadas' : 'The election forecasts, as they were published'}
      lede={pt ? 'O que publicámos antes das presidenciais de 2026 e das legislativas de 2025. Os resultados oficiais estão no link de cada eleição.' : 'What we published before the 2026 presidential and the 2025 parliamentary elections. The official results are linked from each election.'}
    />
    <div className="mx-auto w-full max-w-7xl px-4 py-10"><div className="max-w-5xl">
      <section aria-labelledby="archive-choice-title" className="border-b border-line pb-7">
        <h2 id="archive-choice-title" className="text-2xl">{pt ? 'Escolhe uma previsão' : 'Choose a forecast'}</h2>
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
        <h2 id="archive-guide-title" className="text-2xl">{pt ? 'Como ler estas previsões' : 'How to read these forecasts'}</h2>
        <div className="mt-3 max-w-3xl space-y-3 leading-relaxed text-ink-muted">
          {guide.map(line => <p key={line}>{line}</p>)}
        </div>
      </section>

      <section className="mt-8 max-w-3xl border-t border-line pt-6 text-sm leading-relaxed text-ink-muted">
        <p>{pt
          ? 'Não publicámos uma avaliação completa destas previsões contra os resultados oficiais. A única avaliação publicada no site é a do modelo de futebol.'
          : 'We have not published a full evaluation of these forecasts against the official results. The only one published on the site is the football model’s.'}</p>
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
