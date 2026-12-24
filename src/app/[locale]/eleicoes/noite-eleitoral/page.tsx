import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { createPageMetadata } from '@/lib/metadata';
import { setRequestLocale } from '@/i18n/request-locale';
import { loadElectionNight } from '@/lib/utils/data-loader';
import { countedText, nightFinding, nightProblems, nightTitle, type NightRecord } from '@/lib/election-night';
import { formatElectionLongDate, formatElectionNumber } from '@/lib/election-display';
import { Header } from '@/components/Header';
import { PageHero } from '@/components/PageHero';
import { SiteFooter } from '@/components/SiteFooter';
import { TextLink } from '@/components/brand/TextLink';
import { NightReplay } from '@/components/night/NightReplay';

/**
 * A past election night replayed: what the count said, what the projection would have said and what
 * happened, moment by moment. The projection is estimador-elections `src/election_night`; its files are
 * `public/data/elections/election-night/`.
 */
const PATH = '/eleicoes/noite-eleitoral';
/** The moment the page opens on, and the one its title is about. */
const OPENS_AT = 0.01;
/** The shares counted that the record is shown at. */
const SHOWN = [0.01, 0.05, 0.1, 0.2, 0.5];

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);
  const pt = locale === 'pt';
  return createPageMetadata({
    locale,
    path: PATH,
    title: pt ? 'Projeção de noite eleitoral' : 'Election night projection',
    description: pt
      ? 'A noite de 18 de maio de 2025 repetida: a contagem, a projeção do estimador.pt e o resultado, da primeira freguesia à última.'
      : 'The night of 18 May 2025 replayed: the count, the estimador.pt projection and the result, from the first parish to the last.',
  });
}

function RecordTable({ record, pt, locale }: { record: NightRecord; pt: boolean; locale: string }) {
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
            <th scope="row" className="py-2 text-left font-normal text-graphite">{pt ? 'Deputados no partido errado, em 226' : 'Seats in the wrong party, of 226'}</th>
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
  const problems = nightProblems(replay);
  const finding = nightFinding(replay, OPENS_AT);
  if (problems.length > 0 || !finding) throw new Error(`election night: ${problems.join('; ') || 'no finding'}`);
  const date = formatElectionLongDate(replay.election, locale);
  const n = (v: number, digits = 0) => formatElectionNumber(v, locale, digits);
  const first = record.at.indexOf(OPENS_AT);
  const nights = record.nights.map(String);
  const nightList = `${nights.slice(0, -1).join(', ')}${pt ? ' e ' : ' and '}${nights.at(-1)}`;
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
        <PageHero
          compact
          back={{ href: '/eleicoes/arquivo', label: t('nav.elections'), locale }}
          eyebrow={pt ? 'Noite eleitoral' : 'Election night'}
          title={nightTitle(finding, loc)}
          lede={pt
            ? 'As freguesias pequenas chegam primeiro e não votam como as grandes. A projeção compara cada freguesia contada com o que se esperava dela e corrige as que faltam.'
            : 'Small parishes report first and do not vote like large ones. The projection compares each parish counted with what was expected of it and corrects the ones still out.'}
          meta={<span>{pt ? `Legislativas de ${date}, repetidas do primeiro voto ao último.` : `Parliamentary election of ${date}, replayed from the first vote to the last.`}</span>}
        />
        <div className="mx-auto max-w-7xl px-4 pb-12">
          <NightReplay replay={replay} start={OPENS_AT} locale={loc}>
            <section aria-labelledby="noite-provas" className="min-w-0 border-t border-ink pt-3">
              <h2 id="noite-provas" className="text-xl text-ink">
                {pt
                  ? `Com ${countedText(OPENS_AT, locale)} dos votos, a projeção erra ${n(record.methods.projection[first], 1)} pontos e a contagem ${n(record.methods.count[first], 1)}`
                  : `With ${countedText(OPENS_AT, locale)} of the votes, the projection is ${n(record.methods.projection[first], 1)} points off and the count ${n(record.methods.count[first], 1)}`}
              </h2>
              <p className="mt-1 text-sm text-graphite">{pt ? `Maior erro entre os partidos grandes, em pontos, em média nas noites de ${nightList}.` : `Largest error among the big parties, in points, averaged over the nights of ${nightList}.`}</p>
              <RecordTable record={record} pt={pt} locale={locale} />
              <p className="mt-3 text-base text-ink">
                {pt
                  ? `Em ${record.worstCall.night}, com a AD e o PS quase empatados, a projeção chegou a dar ${n(record.worstCall.chance * 100)}% de hipóteses ao partido que acabou em 2.º. Nas outras quatro noites acertou no vencedor desde as primeiras freguesias.`
                  : `In ${record.worstCall.night}, with AD and PS nearly tied, the projection at one point gave a ${n(record.worstCall.chance * 100)}% chance to the party that finished second. On the other four nights it had the winner right from the first parishes.`}
              </p>
            </section>
          </NightReplay>

          <div className="mt-12 grid items-start gap-x-14 gap-y-10 lg:grid-cols-2">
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
                ? 'Ninguém guardou a ordem em que as freguesias chegaram. A desta página é simulada, das pequenas para as grandes, e fica a menos de meio ponto das contagens noticiadas às 20h14 e às 21h00.'
                : 'Nobody kept the order in which the parishes reported. The one here is simulated, small to large, and lands within half a point of the counts reported at 20:14 and 21:00.'}</li>
              <li>{pt
                ? 'A largura da margem foi acertada nestas mesmas cinco noites, por isso a próxima pode correr pior.'
                : 'The width of the margin was set on these same five nights, so the next one may go worse.'}</li>
              <li>{pt
                ? 'A projeção não usa sondagens à boca das urnas. Os 4 deputados da emigração são contados dias depois e não entram.'
                : 'The projection uses no exit polls. The 4 emigration seats are counted days later and are left out.'}</li>
            </ul>
            <p className="mt-6 text-xs leading-[19px] text-graphite">
              {pt
                ? 'Modelo estimador.pt, com os resultados oficiais por freguesia (SGMAI), os Censos 2021 (INE) e as sondagens publicadas até dois dias antes de cada eleição. Percentagens sobre todos os votos, com brancos e nulos, sem a emigração.'
                : 'estimador.pt model, with the official results by parish (SGMAI), the 2021 Census (INE) and the polls published up to two days before each election. Shares of all votes cast, blank and spoilt included, without emigration.'}
              <span className="mt-1 flex flex-wrap gap-x-5">
                <a href="/data/elections/election-night/replay-2025.json" className="text-ink underline underline-offset-2">{pt ? 'Descarregar JSON' : 'Download JSON'}</a>
                <a href="/data/elections/election-night/replay-2025-parishes.json" className="text-ink underline underline-offset-2">{pt ? 'Freguesias (JSON)' : 'Parishes (JSON)'}</a>
              </span>
            </p>
            <p className="mt-4"><TextLink href="/eleicoes/proximas-legislativas" locale={locale}>{pt ? 'Estimativa para as próximas legislativas' : 'Estimate for the next parliamentary election'}</TextLink></p>
          </section>
          </div>
        </div>
      </main>
      <SiteFooter locale={locale} />
    </div>
  );
}
