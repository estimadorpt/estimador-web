import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { createPageMetadata } from '@/lib/metadata';
import { setRequestLocale } from '@/i18n/request-locale';
import { loadElectionNight } from '@/lib/utils/data-loader';
import { countedText, nightClock, nightFinding, nightProblems, nightTitle, nightUrl, NIGHTS, type NightRecord } from '@/lib/election-night';
import { formatElectionLongDate, formatElectionNumber } from '@/lib/election-display';
import { aPercent } from '@/lib/typography';
import { Header } from '@/components/Header';
import { PageHero } from '@/components/PageHero';
import { SiteFooter } from '@/components/SiteFooter';
import { TextLink } from '@/components/brand/TextLink';
import { LIVE_NIGHT_URL } from '@/lib/config/live-night';
import { LiveHero } from '@/components/night/LiveHero';
import { NightReplay } from '@/components/night/NightReplay';

/**
 * Past election nights replayed: what the count said, what the projection would have said and what
 * happened, moment by moment. The projection is estimador-elections `src/election_night`; its files are
 * `public/data/elections/election-night/`.
 */
const PATH = '/eleicoes/noite-eleitoral';
/** The first count of a night, at 20:00: the moment the page opens on, and the one its title is about. */
const OPENS_AT = 0.08;
/** The shares counted that the record is shown at. */
const SHOWN = [0.05, 0.1, 0.2, 0.5];

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);
  const pt = locale === 'pt';
  return createPageMetadata({
    locale,
    path: PATH,
    title: pt ? 'Projeção da noite eleitoral' : 'Election night projection',
    description: pt
      ? `Revê ${NIGHTS.length} noites eleitorais. A projeção do estimador.pt mostra quem ganhava e por quanto, da primeira contagem à última freguesia.`
      : `Replay ${NIGHTS.length} election nights. The estimador.pt projection shows who was winning and by how much, from the first count to the last parish.`,
  });
}

function RecordTable({ record, seats, pt, locale }: { record: NightRecord; seats: number; pt: boolean; locale: string }) {
  const at = SHOWN.map(share => record.at.indexOf(share));
  const f = (v: number) => formatElectionNumber(v, locale, 1);
  const rows: Array<{ name: string; values: number[]; strong?: boolean }> = [
    { name: pt ? 'Contagem simples' : 'Plain count', values: record.methods.count },
    { name: pt ? 'Mesma variação em todo o país' : 'Same swing everywhere', values: record.methods.swing },
    { name: pt ? 'Regressão por tipo de freguesia' : 'Regression by parish type', values: record.methods.regression },
    { name: pt ? 'A nossa projeção' : 'Our projection', values: record.methods.projection, strong: true },
  ];
  return (
      <table className="mt-3 w-full border-collapse text-sm">
        <caption className="sr-only">{pt ? 'Maior erro entre os maiores partidos, em pontos, consoante a parte dos votos apurada.' : 'Largest error among the main parties, in points, by share of votes counted.'}</caption>
        <thead>
          <tr className="border-b border-ink text-xs text-graphite">
            <th scope="col" className="pb-1 text-left font-normal">{pt ? 'Votos contados' : 'Votes counted'}</th>
            {SHOWN.map(share => <th key={share} scope="col" className="w-[2.6rem] pb-1 text-right font-normal">{countedText(share, locale)}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map(row => (
            <tr key={row.name} className="border-b border-grid">
              <th scope="row" className={`py-2 text-left text-ink ${row.strong ? 'font-bold' : 'font-normal'}`}>{row.name}</th>
              {at.map((k, j) => <td key={SHOWN[j]} className={`py-2 text-right tabular-nums text-ink ${row.strong ? 'font-bold' : ''}`}>{f(row.values[k])}</td>)}
            </tr>
          ))}
          <tr>
            <th scope="row" className="py-2 text-left font-normal text-graphite">{pt ? `Deputados mal atribuídos, em ${seats}` : `Seats given to the wrong party, out of ${seats}`}</th>
            {at.map((k, j) => <td key={SHOWN[j]} className="py-2 text-right tabular-nums text-graphite">{f(record.seats[k])}</td>)}
          </tr>
        </tbody>
      </table>
  );
}

export default async function ElectionNightPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale });
  const pt = locale === 'pt';
  const loc = pt ? 'pt' : 'en';
  const { replay, record } = await loadElectionNight();
  const problems = [...nightProblems(replay), ...SHOWN.filter(share => !record.at.includes(share)).map(share => `the record has nothing at ${share} of the votes`)];
  const finding = nightFinding(replay, OPENS_AT);
  if (problems.length > 0 || !finding) throw new Error(`election night: ${problems.join('; ') || 'no finding'}`);
  const date = formatElectionLongDate(replay.election, locale);
  const n = (v: number, digits = 0) => formatElectionNumber(v, locale, digits);
  const first = record.at.indexOf(SHOWN[0]);
  const { clock } = record;
  const nights = record.nights.map(String);
  const nightList = `${nights.slice(0, -1).join(', ')}${pt ? ' e ' : ' and '}${nights.at(-1)}`;
  const lede = pt
    ? 'As freguesias pequenas fecham a contagem primeiro e não votam como as grandes. A projeção compara cada freguesia apurada com o previsto e ajusta a estimativa para as que faltam.'
    : 'Small parishes report first and do not vote like large ones. The projection compares each counted parish with expectations and adjusts the estimate for those still to report.';
  const steps = pt
    ? [
      ['Antes da noite', 'Cada freguesia parte de uma expectativa baseada na última eleição, ajustada pelas sondagens e pelas europeias ou presidenciais entretanto realizadas.'],
      ['Fecha uma freguesia', 'Comparamos o resultado com o previsto para aquela freguesia. A diferença é a surpresa.'],
      ['A surpresa espalha-se', 'Essa diferença ajusta a estimativa das freguesias por apurar, com maior peso nas vizinhas, nas do mesmo concelho e nas que têm perfil parecido em idade, escolaridade, dimensão e voto anterior. A força desse efeito foi medida em eleições passadas.'],
      ['Somam-se os votos', 'Juntamos os votos já apurados às estimativas do que falta, em 4\u00a0000 resultados possíveis, e distribuímos os deputados de cada distrito pelo método de Hondt.'],
    ]
    : [
      ['Before the night', 'Each parish starts with a baseline from the last election, adjusted for opinion polls and any European or presidential election held since.'],
      ['A parish reports', 'We compare the result with what was expected. The difference is the surprise.'],
      ['The surprise spreads', 'It updates the uncounted parishes, with more weight on neighbours, the same municipality and places with a similar profile in age, education, size and past vote. The strength of that link was measured in earlier elections.'],
      ['The votes add up', 'We combine the votes already counted with estimates for the rest across 4,000 possible results, then allocate each district’s seats using the D’Hondt method.'],
    ];

  return (
    <div className="min-h-screen bg-paper">
      <Header />
      <main id="main-content" tabIndex={-1}>
        {LIVE_NIGHT_URL ? <LiveHero back={t('nav.elections')} lede={lede} locale={loc} /> : (
          <PageHero
            compact
            back={{ href: '/eleicoes/arquivo', label: t('nav.elections'), locale }}
            eyebrow={pt ? 'Noite eleitoral' : 'Election night'}
            title={nightTitle(finding, loc)}
            lede={lede}
            meta={<span>{pt ? `Legislativas de ${date}.` : `Parliamentary election of ${date}.`}</span>}
          />
        )}
        <div className="mx-auto max-w-7xl px-4 pb-12">
          <NightReplay
            years={NIGHTS}
            first={replay}
            start={OPENS_AT}
            locale={loc}
            record={(
              <section aria-labelledby="noite-provas" className="min-w-0 border-t border-ink pt-3">
                <h2 id="noite-provas" className="text-xl text-ink">
                  {pt
                    ? `Com ${countedText(SHOWN[0], locale)} dos votos apurados, a projeção falha por ${n(record.methods.projection[first], 1)} pontos e a contagem por ${n(record.methods.count[first], 1)}`
                    : `At ${countedText(SHOWN[0], locale)} of the vote, the projection misses by ${n(record.methods.projection[first], 1)} points and the count by ${n(record.methods.count[first], 1)}`}
                </h2>
                <p className="mt-1 text-sm text-graphite">{pt ? `Maior erro entre os maiores partidos, em pontos, na média das noites de ${nightList}.` : `Largest error among the main parties, in points, averaged across the nights of ${nightList}.`}</p>
                <RecordTable record={record} seats={replay.seats} pt={pt} locale={locale} />
                <p className="mt-3 text-base text-ink">
                  {pt
                    ? `Em 2019, a única noite com registo de horas, a projeção das ${nightClock({ time: clock.time[0] }, loc)} falhava por ${n(clock.projection[0], 1)} pontos e a contagem por ${n(clock.count[0], 1)}, com ${countedText(clock.counted[0], locale)} dos votos apurados.`
                    : `In 2019, the only night with recorded times, the projection at ${clock.time[0]} was off by ${n(clock.projection[0], 1)} points and the count by ${n(clock.count[0], 1)}, with ${countedText(clock.counted[0], locale)} of the vote counted.`}
                </p>
                <p className="mt-3 text-base text-ink">
                  {pt
                    ? `Em ${record.worstCall.night}, com a AD e o PS quase empatados, a projeção chegou a dar ${n(record.worstCall.chance * 100)}% de hipóteses de vitória ao partido que acabou em 2.º.`
                    : `In ${record.worstCall.night}, with AD and PS nearly level, the projection at one point gave ${aPercent(Math.round(record.worstCall.chance * 100))} chance of winning to the party that finished second.`}
                </p>
              </section>
            )}
            method={(
              <>
                <section aria-labelledby="noite-metodo" className="min-w-0 border-t border-ink pt-3">
                  <h2 id="noite-metodo" className="text-xl text-ink">{pt ? 'Como funciona a projeção' : 'How the projection works'}</h2>
                  <ol className="mt-3 border-t border-ink">
                    {steps.map(([name, text], k) => (
                      <li key={name} className="grid grid-cols-[1.75rem_minmax(0,1fr)] border-b border-grid py-3 text-base text-ink">
                        <span className="font-bold tabular-nums">{k + 1}</span>
                        <span><strong className="font-semibold">{name}.</strong> {text}</span>
                      </li>
                    ))}
                  </ol>
                </section>
                <section aria-labelledby="noite-limites" className="min-w-0 border-t border-ink pt-3">
                  <h2 id="noite-limites" className="text-xl text-ink">{pt ? 'Limites da projeção' : 'Limits of the projection'}</h2>
                  <ul className="mt-2 space-y-2 text-base text-ink">
                    <li>{pt
                      ? 'Em 2019, as freguesias entram à hora real, reconstruída a partir dos totais distritais guardados de cinco em cinco minutos. Nas restantes noites não existe registo da ordem de apuramento, pelo que a simulámos das mais pequenas para as maiores, com um desvio máximo de meio ponto face às contagens noticiadas em 2024 e 2025.'
                      : 'In 2019, parishes enter at their actual reporting times, rebuilt from district totals saved every five minutes. Nobody recorded the order on the other nights, so we simulate it from smallest to largest. That matches the counts reported in the news in 2024 and 2025 to within half a point.'}</li>
                    <li>{pt
                      ? `As margens foram afinadas com base nestas mesmas ${nights.length} noites, pelo que na próxima eleição a projeção pode falhar mais.`
                      : `The width of the margin was set on these same ${nights.length} nights, so the projection may be less accurate next time.`}</li>
                    <li>{pt
                      ? 'As noites passadas não incluem sondagens à boca das urnas. Em 2019 e 2022, PSD e CDS concorreram separados e aparecem somados.'
                      : 'The past nights do not use exit polls. In 2019 and 2022, PSD and CDS stood separately and are shown combined.'}</li>
                  </ul>
                  <p className="mt-6 text-xs leading-[19px] text-graphite">
                    {pt
                      ? 'Modelo estimador.pt, com resultados oficiais por freguesia (SGMAI), Censos 2021 (INE) e sondagens publicadas até dois dias antes de cada eleição. Os horários de 2019 vêm do registo de Nuno Moniz (UCI Machine Learning Repository, CC BY 4.0). Percentagens sobre o total de votos, com brancos e nulos, sem os votos da emigração.'
                      : 'estimador.pt model, using official parish results (SGMAI), the 2021 Census (INE) and polls published up to two days before each election. The 2019 reporting times come from Nuno Moniz’s record (UCI Machine Learning Repository, CC BY 4.0). Shares are of all votes cast, blank and spoilt included, excluding emigrant votes.'}
                    <span className="mt-1 flex flex-wrap gap-x-5">
                      {NIGHTS.map(year => <a key={year} href={nightUrl(year)} className="text-ink underline underline-offset-2">{year} (JSON)</a>)}
                    </span>
                  </p>
                  <p className="mt-4"><TextLink href="/eleicoes/proximas-legislativas" locale={locale}>{pt ? 'Estimativa para as próximas legislativas' : 'Estimate for the next parliamentary election'}</TextLink></p>
                </section>
              </>
            )}
          />
        </div>
      </main>
      <SiteFooter locale={locale} />
    </div>
  );
}
