import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { createPageMetadata } from '@/lib/metadata';
import { setRequestLocale } from '@/i18n/request-locale';
import { loadElectionNight } from '@/lib/utils/data-loader';
import { countedText, nightClock, nightFinding, nightProblems, nightTitle, nightUrl, NIGHTS, type NightRecord } from '@/lib/election-night';
import { formatElectionLongDate, formatElectionNumber } from '@/lib/election-display';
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
    title: pt ? 'Projeção de noite eleitoral' : 'Election night projection',
    description: pt
      ? `${NIGHTS.length} noites eleitorais repetidas: quem ganhava e por quanto na projeção do estimador.pt, da primeira contagem à última freguesia.`
      : `${NIGHTS.length} election nights replayed: who was winning and by how much in the estimador.pt projection, from the first count to the last parish.`,
  });
}

function RecordTable({ record, seats, pt, locale }: { record: NightRecord; seats: number; pt: boolean; locale: string }) {
  const at = SHOWN.map(share => record.at.indexOf(share));
  const f = (v: number) => formatElectionNumber(v, locale, 1);
  const rows: Array<{ name: string; values: number[]; strong?: boolean }> = [
    { name: pt ? 'Contagem simples' : 'Plain count', values: record.methods.count },
    { name: pt ? 'A mesma mudança em todo o lado' : 'The same change everywhere', values: record.methods.swing },
    { name: pt ? 'Regressão por tipo de freguesia' : 'Regression by type of parish', values: record.methods.regression },
    { name: pt ? 'Esta projeção' : 'This projection', values: record.methods.projection, strong: true },
  ];
  return (
      <table className="mt-3 w-full border-collapse text-sm">
        <caption className="sr-only">{pt ? 'Maior erro entre os partidos grandes, em pontos, por parte dos votos contada.' : 'Largest error among the big parties, in points, by share of the votes counted.'}</caption>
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
            <th scope="row" className="py-2 text-left font-normal text-graphite">{pt ? `Deputados no partido errado, em ${seats}` : `Seats in the wrong party, of ${seats}`}</th>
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
    ? 'As freguesias pequenas chegam primeiro e não votam como as grandes. A projeção compara cada freguesia contada com o que se esperava dela e corrige as que faltam.'
    : 'Small parishes report first and do not vote like large ones. The projection compares each parish counted with what was expected of it and corrects the ones still out.';
  const steps = pt
    ? [
      ['Antes da noite', 'Cada freguesia tem um valor esperado: o voto da última eleição, mudado pelas sondagens e pelas europeias ou presidenciais que houve entretanto.'],
      ['Chega uma freguesia', 'Comparamos o que votou com o que se esperava dela. A diferença é a surpresa.'],
      ['A surpresa espalha-se', 'Passa para as freguesias por contar, mais para as vizinhas, as do mesmo concelho e as de gente parecida em idade, estudos, tamanho e voto anterior. Quanto passa foi medido em eleições anteriores.'],
      ['Somam-se os votos', 'Ao que está contado juntamos o que falta, em 4 000 resultados possíveis, e repartimos os deputados de cada distrito pelo método de Hondt.'],
    ]
    : [
      ['Before the night', 'Each parish has an expected value: its vote at the last election, moved by the polls and by any European or presidential election since.'],
      ['A parish reports', 'We compare how it voted with what was expected of it. The difference is the surprise.'],
      ['The surprise spreads', 'It carries over to the parishes still to count, more to neighbours, to the same municipality and to places alike in age, schooling, size and past vote. How much it carries was measured on earlier elections.'],
      ['The votes add up', 'To what is counted we add what is missing, in 4,000 possible results, and share out each district’s seats by the D’Hondt method.'],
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
                    ? `Com ${countedText(SHOWN[0], locale)} dos votos, a projeção erra ${n(record.methods.projection[first], 1)} pontos e a contagem ${n(record.methods.count[first], 1)}`
                    : `With ${countedText(SHOWN[0], locale)} of the votes, the projection is ${n(record.methods.projection[first], 1)} points off and the count ${n(record.methods.count[first], 1)}`}
                </h2>
                <p className="mt-1 text-sm text-graphite">{pt ? `Maior erro entre os partidos grandes, em pontos, em média nas noites de ${nightList}.` : `Largest error among the big parties, in points, averaged over the nights of ${nightList}.`}</p>
                <RecordTable record={record} seats={replay.seats} pt={pt} locale={locale} />
                <p className="mt-3 text-base text-ink">
                  {pt
                    ? `Em 2019, a única noite de que se sabem as horas, a projeção das ${nightClock({ time: clock.time[0] }, loc)} falhava por ${n(clock.projection[0], 1)} pontos e a contagem por ${n(clock.count[0], 1)}. Havia ${countedText(clock.counted[0], locale)} dos votos contados.`
                    : `In 2019, the only night whose timing is known, the projection at ${clock.time[0]} was ${n(clock.projection[0], 1)} points off and the count ${n(clock.count[0], 1)}, with ${countedText(clock.counted[0], locale)} of the votes counted.`}
                </p>
                <p className="mt-3 text-base text-ink">
                  {pt
                    ? `Em ${record.worstCall.night}, com a AD e o PS quase empatados, a projeção chegou a dar ${n(record.worstCall.chance * 100)}% de hipóteses ao partido que acabou em 2.º.`
                    : `In ${record.worstCall.night}, with AD and PS nearly tied, the projection at one point gave a ${n(record.worstCall.chance * 100)}% chance to the party that finished second.`}
                </p>
              </section>
            )}
            method={(
              <>
                <section aria-labelledby="noite-metodo" className="min-w-0 border-t border-ink pt-3">
                  <h2 id="noite-metodo" className="text-xl text-ink">{pt ? 'Como se faz a projeção' : 'How the projection is made'}</h2>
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
                  <h2 id="noite-limites" className="text-xl text-ink">{pt ? 'O que falta saber' : 'What is still unknown'}</h2>
                  <ul className="mt-2 space-y-2 text-base text-ink">
                    <li>{pt
                      ? 'Em 2019 as freguesias chegam à hora a que chegaram, reconstruída a partir dos totais de cada distrito guardados de cinco em cinco minutos. Das outras noites ninguém guardou a ordem: é simulada, das pequenas para as grandes, e bate certo com as contagens noticiadas em 2024 e 2025 com meio ponto de diferença.'
                      : 'In 2019 the parishes come in at the time they did, rebuilt from district totals saved every five minutes. Nobody kept the order on the other nights: it is simulated, small to large, and agrees with the counts reported in the news in 2024 and 2025 to within half a point.'}</li>
                    <li>{pt
                      ? `A largura da margem foi acertada nestas mesmas ${nights.length} noites, por isso a próxima pode correr pior.`
                      : `The width of the margin was set on these same ${nights.length} nights, so the next one may go worse.`}</li>
                    <li>{pt
                      ? 'Nas noites já passadas não entram sondagens à boca das urnas. Em 2019 e 2022, PSD e CDS concorreram separados e aparecem somados.'
                      : 'The past nights use no exit polls. In 2019 and 2022 PSD and CDS stood apart and are shown added up.'}</li>
                  </ul>
                  <p className="mt-6 text-xs leading-[19px] text-graphite">
                    {pt
                      ? 'Modelo estimador.pt, com os resultados oficiais por freguesia (SGMAI), os Censos 2021 (INE) e as sondagens publicadas até dois dias antes de cada eleição. As horas de 2019 vêm do registo de Nuno Moniz (UCI Machine Learning Repository, CC BY 4.0). Percentagens sobre todos os votos, com brancos e nulos, sem a emigração.'
                      : 'estimador.pt model, with the official results by parish (SGMAI), the 2021 Census (INE) and the polls published up to two days before each election. The times of 2019 come from Nuno Moniz’s record (UCI Machine Learning Repository, CC BY 4.0). Shares of all votes cast, blank and spoilt included, without emigration.'}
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
