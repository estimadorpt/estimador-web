import { Header } from '@/components/Header';
import { SiteFooter } from '@/components/SiteFooter';
import { PageHero } from '@/components/PageHero';
import { Action } from '@/components/brand/Action';
import { TextLink } from '@/components/brand/TextLink';
import { ForecastRecord } from '@/components/ForecastRecord';
import { createPageMetadata } from '@/lib/metadata';
import { partyColors } from '@/lib/config/colors';
import { OFFICIAL_RESULTS, PRESIDENTIAL_2026, PRESIDENTIAL_2026_SECOND_ROUND_DATE, PRESIDENTIAL_2026_VOTES, PARLIAMENTARY_2025, PARLIAMENTARY_2025_FORECAST_CUTOFF, PARLIAMENTARY_2025_SEATS } from '@/lib/config/elections';
import { formatElectionLongDate, formatElectionProbability, PARLIAMENTARY_PARTY_ORDER } from '@/lib/election-display';
import { likeliestWinner, mostSeats, partyWithArticle } from '@/lib/election-findings';
import { NIGHTS } from '@/lib/election-night';
import { runoffLines, seatLines, trendLines, type PastForecast } from '@/lib/forecast-record';
import { loadSecondRoundData, loadPresidentialData, loadForecastData } from '@/lib/utils/data-loader';
import { setRequestLocale } from '@/i18n/request-locale';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return createPageMetadata({
    locale,
    path: '/eleicoes/arquivo',
    title: locale === 'pt' ? 'Arquivo das eleições' : 'Election archive',
    description: locale === 'pt'
      ? 'Previsões publicadas antes das presidenciais de 2026 e das legislativas de 2025, com ligação aos resultados oficiais.'
      : 'Forecasts published before Portugal’s 2026 presidential and 2025 parliamentary elections, with links to official results.',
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
        `${pt ? '1.ª volta a' : '1st round on'} ${date(PRESIDENTIAL_2026.date)}${forecastOf(first.forecast.updated_at) ? `, ${forecastOf(first.forecast.updated_at)}` : ''}`,
        `${pt ? '2.ª volta a' : '2nd round on'} ${date(PRESIDENTIAL_2026_SECOND_ROUND_DATE)}${forecastOf(second.forecast.updated_at) ? `, ${forecastOf(second.forecast.updated_at)}` : ''}`,
      ],
      finding: winner
        ? (pt ? `${winner.name} vencia a 2.ª volta em ${p(winner.win_probability)} das simulações` : `${winner.name} won the runoff in ${p(winner.win_probability)} of the simulations`)
        : null,
      results: OFFICIAL_RESULTS['presidential-2026'],
    },
    {
      href: '/eleicoes/legislativas',
      name: pt ? 'Legislativas 2025' : 'Parliamentary 2025',
      rounds: [`${pt ? 'Eleição a' : 'Election on'} ${date(PARLIAMENTARY_2025.date)}, ${forecastOf(PARLIAMENTARY_2025_FORECAST_CUTOFF)}`],
      finding: seatsLeader
        ? (pt ? `${partyWithArticle(seatsLeader.party, locale)} era o partido com mais deputados em ${p(seatsLeader.share)} das simulações` : `${seatsLeader.party} won the most seats in ${p(seatsLeader.share)} of the simulations`)
        : null,
      results: OFFICIAL_RESULTS['parliamentary-2025'],
    },
  ];
  // What each forecast said beside what happened; left out while a file is missing.
  const record: PastForecast[] = parliamentary.seatData.length > 0 && first.available && second.simulations ? [
    {
      id: 'parliamentary-2025', date: PARLIAMENTARY_2025.date, cutoff: PARLIAMENTARY_2025_FORECAST_CUTOFF, unit: 'seats',
      rows: seatLines(parliamentary.seatData, PARLIAMENTARY_PARTY_ORDER, PARLIAMENTARY_2025_SEATS, party => partyColors[party as keyof typeof partyColors]),
      independent: PARLIAMENTARY_PARTY_ORDER.length,
    },
    {
      id: 'presidential-2026-first', date: PRESIDENTIAL_2026.date, cutoff: first.forecast.updated_at, unit: 'votes',
      rows: trendLines(first.trends.candidates, PRESIDENTIAL_2026_VOTES.first),
      independent: Object.keys(PRESIDENTIAL_2026_VOTES.first).length,
    },
    {
      id: 'presidential-2026-second', date: PRESIDENTIAL_2026_SECOND_ROUND_DATE, cutoff: second.forecast.updated_at, unit: 'votes',
      rows: runoffLines(second.simulations.candidates, PRESIDENTIAL_2026_VOTES.second),
      independent: 1,
    },
  ] : [];
  const guide = pt
    ? [
      'Cada previsão fecha na data indicada e não entra nenhuma sondagem posterior. Percentagem de votos e probabilidade de vitória são coisas distintas. Um candidato com 30% dos votos pode ter mais de 90% de probabilidade de ficar em primeiro.',
      'Acertar no vencedor não chega para avaliar o modelo. Conta a distância ao resultado, e uma só eleição é pouco para julgar probabilidades.',
    ]
    : [
      'Each forecast closes on the date shown, with no later polls added. Vote share and win probability are separate things. A candidate on 30% of the vote can still have over a 90% chance of finishing first.',
      'Calling the winner is not enough to judge a model. Distance from the result matters too, and one election is too small a sample to test probabilities.',
    ];

  return <div className="min-h-screen bg-paper">
    <Header />
    <main id="main-content" tabIndex={-1}>
    <PageHero
      measure="wide"
      compact
      eyebrow={pt ? 'Eleições' : 'Elections'}
      title={pt ? 'Arquivo das previsões' : 'Archived election forecasts'}
      lede={pt ? 'O que publicámos antes das presidenciais de 2026 e das legislativas de 2025, sem alterações.' : 'What we published before Portugal’s 2026 presidential and 2025 parliamentary votes, kept unchanged.'}
    />
    <div className="mx-auto w-full max-w-7xl px-4 py-10"><div className="max-w-5xl">
      <section aria-labelledby="archive-choice-title" className="border-b border-rule pb-7">
        <h2 id="archive-choice-title" className="section-head text-xl">{pt ? 'Previsões publicadas' : 'Published forecasts'}</h2>
        <div className="mt-5 grid gap-x-10 gap-y-6 sm:grid-cols-2">
          {entries.map(entry => (
            <div key={entry.href} className="border-t border-rule pt-3">
              <h3 className="text-lg font-semibold text-ink">{entry.name}</h3>
              {entry.rounds.map(line => <p key={line} className="mt-1 text-sm text-ink-muted">{line}</p>)}
              {entry.finding && <p className="disp mt-3 text-xl">{entry.finding}</p>}
              <div className="mt-4">
                {/* Two equal choices, one style: a primary on the first card read as a recommendation. */}
                <Action href={entry.href} locale={locale} variant="secondary" arrow>
                  {pt ? 'Ver previsão' : 'View forecast'}
                </Action>
              </div>
              {/* The label on its own line and the links in a row under it, so
                  "2.ª volta" never drops alone to the margin on a phone
                  (UXM3-18). Each link is a 44px target (UXM2-09). */}
              <div className="mt-3 text-sm text-ink-muted">
                <p>{pt ? 'Resultados oficiais (SGMAI)' : 'Official results (SGMAI)'}</p>
                <ul className="flex list-none flex-wrap gap-x-5 pl-0">
                  {entry.results.map(r => (
                    <li key={r.href}>
                      <a href={r.href} className={`inline-flex min-h-11 items-center gap-1 ${linkClass}`} rel="noopener noreferrer">
                        <span className="sr-only">{entry.name}, {pt ? 'resultados oficiais' : 'official results'}, </span>
                        {r.round === 1 ? (pt ? '1.ª volta' : '1st round') : r.round === 2 ? (pt ? '2.ª volta' : '2nd round') : (pt ? `Eleição de ${date(PARLIAMENTARY_2025.date)}` : `${date(PARLIAMENTARY_2025.date)} election`)}
                        <span aria-hidden="true"> ↗</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ))}
        </div>
        <p className="mt-4 text-sm">
          <TextLink href="/eleicoes/noite-eleitoral" locale={locale}>
            {pt ? `Rever as noites eleitorais de ${NIGHTS.at(-1)} a ${NIGHTS[0]}` : `Replay the election nights from ${NIGHTS.at(-1)} to ${NIGHTS[0]}`}
          </TextLink>
        </p>
      </section>

      {record.length > 0 && <ForecastRecord id="resultados" forecasts={record} locale={pt ? 'pt' : 'en'} />}

      <section aria-labelledby="archive-guide-title" className="mt-10">
        <h2 id="archive-guide-title" className="section-head text-xl">{pt ? 'Como ler estas previsões' : 'How to read these forecasts'}</h2>
        <div className="mt-3 max-w-3xl space-y-3 leading-relaxed text-ink-muted">
          {guide.map(line => <p key={line}>{line}</p>)}
        </div>
      </section>

      <section className="mt-8 max-w-3xl border-t border-rule pt-6 text-sm leading-relaxed text-ink-muted">
        <p>{pt
          ? 'O modelo de futebol conta com muitos mais resultados e tem uma avaliação completa.'
          : 'The football model has many more results and a full evaluation.'}</p>
        <div className="mt-2 flex flex-wrap gap-x-6">
          <Action href="/eleicoes/metodologia" locale={locale} variant="text" arrow>{pt ? 'Metodologia das eleições' : 'Election methodology'}</Action>
          <Action href="/desporto/liga/modelo" locale={locale} variant="text" arrow>{pt ? 'Avaliação do modelo de futebol' : 'Football model evaluation'}</Action>
        </div>
      </section>
    </div></div>
    </main>
    <SiteFooter locale={locale} />
  </div>;
}
