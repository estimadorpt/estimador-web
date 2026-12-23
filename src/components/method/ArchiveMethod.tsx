import { ProbBar, Register, onScale } from '@/components/instrument';
import { TextLink } from '@/components/brand/TextLink';
import { Disclosure } from '@/components/viz/Disclosure';
import { ChartTable } from '@/components/viz/ChartTable';
import { partyColors } from '@/lib/config/colors';
import type { RunoffSimulations, TrendSeries } from '@/lib/election-aggregates';
import { electionMethodHref } from '@/lib/election-methodology';
import { formatElectionNumber, formatElectionProbability } from '@/lib/election-display';
import { partyName } from '@/lib/nowcast-copy';
import { hundredths } from '@/lib/method-liga';
import type { ArchiveStoryData } from './archive-scenes';
import { ArchiveStory } from './ArchiveStory';
import { Beat } from './Beat';
import { LeftOut, MethodStep, StepFigure } from './parts';

const colour = (p: string) => partyColors[p as keyof typeof partyColors] ?? '#5e5e5e';
const TREND_PARTIES = ['AD', 'PS', 'CH'];
/** Below this a party did not exist yet (Chega before 2019): its line starts where it does. */
const FOUNDED = 0.005;
const YEAR = 365.25 * 86_400_000;

/** The 2025 model's whole national trend, with its three time scales drawn as lengths on the same axis. */
function ThreeScales({ trend, locale }: { trend: TrendSeries; locale: string }) {
  const pt = locale !== 'en';
  const days = trend.dates.map(d => Date.parse(d));
  const [t0, t1] = [days[0], days[days.length - 1]];
  const top = Math.ceil(Math.max(...TREND_PARTIES.flatMap(p => (trend.parties[p]?.mean ?? []).map(v => (v ?? 0) * 100))) / 10) * 10;
  const X = (t: number) => ((t - t0) / (t1 - t0)) * 100;
  const scales = [
    { length: 4 * YEAR, text: pt ? 'cerca de 4 anos, sistema partidário' : 'about 4 years, party system' },
    { length: YEAR, text: pt ? 'cerca de 1 ano, ciclos políticos' : 'about 1 year, political cycles' },
    { length: 14 * 86_400_000, text: pt ? 'cerca de 14 dias, campanha' : 'about 14 days, campaign' },
  ];
  const years = Array.from({ length: 20 }, (_, i) => 2010 + i).filter(y => Date.parse(`${y}-01-01`) < t1 && y % 5 === 0);
  const yearly = trend.dates.map((d, i) => ({ d, i })).filter(({ d }, k, all) => k === all.length - 1 || d.slice(0, 4) !== all[k + 1].d.slice(0, 4));
  const pct = (v: number | null) => (v == null || v < FOUNDED ? '—' : `${formatElectionNumber(v * 100, locale, 1)}%`);
  return (
    <StepFigure
      title={pt ? 'Tendência nacional de AD, PS e Chega, 2009–2025 (%)' : 'National trend for AD, PS and Chega, 2009–2025 (%)'}
      source={pt ? 'Estimativa central de 16 de maio de 2025. As barras em baixo medem cada escala de tempo no mesmo eixo. A série da AD soma PSD e CDS nos anos em que foram separados.' : 'Central estimate from 16 May 2025. Each bar below shows one time scale on the same axis. AD combines PSD and CDS in years when they stood apart.'}
    >
      <p className="mb-2 flex flex-wrap gap-x-4 text-[13px] text-ink">
        {TREND_PARTIES.map(p => <span key={p} className="inline-flex items-center gap-1.5"><i aria-hidden="true" className="h-0.5 w-4" style={{ background: colour(p) }} />{partyName(p)}</span>)}
      </p>
      <div className="relative ml-8 h-[220px] md:h-[260px]" aria-hidden="true">
        {Array.from({ length: top / 10 + 1 }, (_, i) => i * 10).map(g => (
          <span key={g} className={`absolute inset-x-0 border-t ${g === 0 ? 'border-ink' : 'border-grid'}`} style={{ top: `${100 - (g / top) * 100}%` }}>
            <span className="absolute -left-8 -top-[9px] text-[12px] leading-[18px] text-graphite tnum">{g}%</span>
          </span>
        ))}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
          {TREND_PARTIES.map(p => (
            <polyline
              key={p}
              points={(trend.parties[p]?.mean ?? []).flatMap((v, i) => (v == null || v < FOUNDED ? [] : [`${X(days[i]).toFixed(2)},${(100 - (v * 100 / top) * 100).toFixed(2)}`])).join(' ')}
              fill="none" stroke={colour(p)} strokeWidth="2.5" vectorEffect="non-scaling-stroke"
            />
          ))}
        </svg>
      </div>
      <div className="relative ml-8 h-6" aria-hidden="true">
        {years.map(y => <span key={y} className="absolute top-1 -translate-x-1/2 text-[12px] text-graphite tnum" style={{ left: `${X(Date.parse(`${y}-01-01`))}%` }}>{y}</span>)}
      </div>
      <ul className="ml-8 mt-2 space-y-2">
        {scales.map(s => (
          <li key={s.text} className="flex items-center gap-3 text-[14px] leading-5 text-ink">
            <i aria-hidden="true" className="h-2.5 shrink-0 bg-ink" style={{ width: `${(s.length / (t1 - t0)) * 100}%`, minWidth: 2 }} />
            <span>{s.text}</span>
          </li>
        ))}
      </ul>
      <ChartTable
        caption={pt ? 'Tendência nacional no fim de cada ano' : 'National trend at the end of each year'}
        columns={[pt ? 'Data' : 'Date', ...TREND_PARTIES.map(partyName)]}
        align={['left', 'right', 'right', 'right']}
        rows={yearly.map(({ d, i }) => [d, ...TREND_PARTIES.map(p => pct(trend.parties[p]?.mean[i] ?? null))]).reverse()}
      />
    </StepFigure>
  );
}

/** Which two candidates came first, pair by pair. */
function Pairs({ pairs, locale }: { pairs: Array<{ candidate_a: string; candidate_b: string; probability: number }>; locale: string }) {
  const pt = locale !== 'en';
  const shown = [...pairs].sort((a, b) => b.probability - a.probability);
  return (
    <StepFigure
      title={pt ? 'Simulações com cada par nos dois primeiros lugares' : 'Simulations with each pair in the top two'}
      source={pt ? 'Previsão de 16 de janeiro de 2026 para a 1.ª volta.' : 'Forecast of 16 January 2026 for the first round.'}
    >
      <table className="w-full border-collapse border-t border-ink">
        <tbody>
          {shown.slice(0, 6).map(p => (
            <tr key={`${p.candidate_a}${p.candidate_b}`} className="border-b border-grid">
              <th scope="row" className="py-2 pr-3 text-left text-[15px] font-normal leading-5 text-ink">{p.candidate_a} {pt ? 'e' : 'and'} {p.candidate_b}</th>
              <td className="fig whitespace-nowrap py-2 text-right text-[17px] text-ink">{formatElectionProbability(p.probability, locale)}</td>
              <td className="w-[110px] py-2 pl-3 md:w-[250px]"><span className="md:hidden"><ProbBar p={p.probability} width={100} /></span><span className="hidden md:block"><ProbBar p={p.probability} width={236} /></span></td>
            </tr>
          ))}
        </tbody>
      </table>
    </StepFigure>
  );
}

/** The runoff: the leader's share of the valid vote across the drawn simulations, against 50%. */
function RunoffShare({ runoff, locale }: { runoff: RunoffSimulations; locale: string }) {
  const pt = locale !== 'en';
  const leader = runoff.candidates[0];
  const values = leader.sample.filter(Number.isFinite).map(v => v * 100);
  const counts = new Map<number, number>();
  for (const v of values) counts.set(Math.floor(v), (counts.get(Math.floor(v)) ?? 0) + 1);
  const from = Math.min(45, ...counts.keys());
  const to = Math.max(...counts.keys()) + 1;
  const bins = Array.from({ length: to - from }, (_, i) => ({ x: from + i, n: counts.get(from + i) ?? 0 }));
  const most = Math.max(...bins.map(b => b.n));
  const drawn = formatElectionNumber(values.length, locale);
  const total = formatElectionNumber(runoff.total, locale);
  const ticks = Array.from({ length: Math.floor(to / 5) - Math.ceil(from / 5) + 1 }, (_, i) => Math.ceil(from / 5) * 5 + i * 5);
  return (
    <StepFigure
      title={pt ? `Votos válidos de ${leader.name} em ${drawn} simulações` : `${leader.name}’s valid vote share in ${drawn} simulations`}
      source={pt ? `${drawn} das ${total} simulações de 6 de fevereiro de 2026, escolhidas a intervalos regulares.` : `${drawn} of the ${total} simulations from 6 February 2026, sampled at regular intervals.`}
    >
      <div className="relative h-[180px] border-b border-ink" aria-hidden="true">
        {bins.map(b => <i key={b.x} className="absolute bottom-0 border-x border-paper bg-ink" style={{ left: onScale(b.x, from, to), width: `${100 / (to - from)}%`, height: `${(b.n / most) * 88}%` }} />)}
        <span className="absolute inset-y-0 border-l border-dashed border-ink" style={{ left: onScale(50, from, to) }} />
        <span className="absolute top-0 pl-2 text-[13px] leading-[18px] text-ink" style={{ left: onScale(50, from, to) }}>{pt ? 'mais de 50% ganha' : 'over 50% wins'}</span>
      </div>
      <div className="relative h-6" aria-hidden="true">
        {ticks.map(v => <span key={v} className="absolute top-1 -translate-x-1/2 text-[12px] text-graphite tnum" style={{ left: onScale(v, from, to) }}>{v}%</span>)}
      </div>
      <p className="mt-3 text-[15px] leading-[22px] text-ink">
        {pt ? <>O voto válido passou os 50% em <b>{formatElectionProbability(leader.winShare, locale)}</b> das {total} simulações, proporção que deu a probabilidade de vitória.</> : <>The valid vote share passed 50% in <b>{formatElectionProbability(leader.winShare, locale)}</b> of the {total} simulations, giving the win probability.</>}
      </p>
      <ChartTable
        caption={pt ? 'Simulações por percentagem de votos válidos' : 'Simulations by valid vote share'}
        columns={pt ? ['Votos válidos', 'Simulações'] : ['Valid vote', 'Simulations']}
        rows={bins.filter(b => b.n > 0).map(b => [pt ? `${b.x} a ${b.x + 1}%` : `${b.x} to ${b.x + 1}%`, b.n])}
      />
    </StepFigure>
  );
}

/** The three archived forecasts side by side in kind: what each model read, how it worked and one figure from its own files. */
export function ArchiveMethod({ simulations, trend, pairs, runoff, locale }: {
  simulations: number;
  trend: TrendSeries;
  pairs: Array<{ candidate_a: string; candidate_b: string; probability: number; color_a?: string; color_b?: string }>;
  runoff: RunoffSimulations | null;
  locale: 'pt' | 'en';
}) {
  const pt = locale === 'pt';
  const count = (n: number) => formatElectionNumber(n, locale);

  const ranked = [...pairs].sort((a, b) => b.probability - a.probability);
  const short = (name: string) => name.replace('António José Seguro', 'Seguro').replace('André Ventura', 'Ventura');
  const named = ranked.slice(0, 5);
  const rest = ranked.slice(5).reduce((sum, p) => sum + p.probability, 0);
  const counts = hundredths([...named.map(p => p.probability), rest]);
  const leader = runoff?.candidates[0] ?? null;
  const story: ArchiveStoryData = {
    dates: trend.dates,
    parties: TREND_PARTIES.map(p => ({ name: partyName(p), color: colour(p), mean: (trend.parties[p]?.mean ?? []).map(v => (v == null || v < FOUNDED ? null : Math.round(v * 1000) / 10)) })),
    pairs: [
      ...named.map((p, k) => ({
        name: `${short(p.candidate_a)} ${pt ? 'e' : 'and'} ${short(p.candidate_b)}`,
        colors: [p.color_a ?? '#111111', p.color_b ?? '#5e5e5e'] as [string, string],
        count: counts[k],
        published: formatElectionProbability(p.probability, locale),
      })),
      ...(rest > 0 ? [{ name: pt ? 'Outros pares' : 'Other pairs', colors: ['#8a8a8a', '#8a8a8a'] as [string, string], count: counts[named.length], published: formatElectionProbability(rest, locale) }] : []),
    ],
    runoff: runoff && leader ? { name: leader.name, values: leader.sample.filter(Number.isFinite).map(v => v * 100), total: runoff.total, published: formatElectionProbability(leader.winShare, locale) } : null,
  };
  const runs = [
    { name: pt ? 'Legislativas de 2025' : 'Parliamentary 2025', href: '/eleicoes/legislativas', facts: [
      { label: pt ? 'Sondagens' : 'Polls', value: pt ? 'até 15 de maio de 2025' : 'up to 15 May 2025' },
      { label: pt ? 'Previsão' : 'Forecast', value: pt ? '16 de maio de 2025' : '16 May 2025' },
      { label: pt ? 'Simulações' : 'Simulations', value: count(simulations) },
    ] },
    { name: pt ? 'Presidenciais, 1.ª volta' : 'Presidential, first round', href: '/eleicoes/presidenciais', facts: [
      { label: pt ? 'Sondagens' : 'Polls', value: pt ? '20, de 8 de outubro de 2025 a 15 de janeiro de 2026' : '20, from 8 October 2025 to 15 January 2026' },
      { label: pt ? 'Previsão' : 'Forecast', value: pt ? '16 de janeiro de 2026' : '16 January 2026' },
    ] },
    ...(runoff ? [{ name: pt ? 'Presidenciais, 2.ª volta' : 'Presidential, second round', href: '/eleicoes/presidenciais', facts: [
      { label: pt ? 'Sondagens' : 'Polls', value: pt ? 'até 6 de fevereiro de 2026' : 'up to 6 February 2026' },
      { label: pt ? 'Previsão' : 'Forecast', value: pt ? '6 de fevereiro de 2026' : '6 February 2026' },
      { label: pt ? 'Simulações' : 'Simulations', value: count(runoff.total) },
    ] }] : []),
  ];

  return (
    <>
      <ArchiveStory data={story} locale={locale}>
        <Beat id="legislativas" long title={pt ? 'Três ritmos nas legislativas de 2025' : 'Three speeds in the 2025 parliamentary model'}>
          <p>{pt
            ? 'O apoio aos partidos muda a vários ritmos, e o modelo das legislativas de 2025 somava três curvas para os seguir. A mais lenta mexe-se à escala de cerca de quatro anos e apanha mudanças de fundo, como o crescimento do Chega e a perda de votos de PS e AD.'
            : 'Party support moves at more than one speed, so the 2025 parliamentary model added three curves together. The slowest turns over roughly four years, picking up lasting shifts such as the rise of Chega and the gradual loss of votes for PS and AD.'}</p>
        </Beat>
        <Beat id={pt ? 'curva-media' : 'medium-curve'} long title={pt ? 'Ciclos de cerca de um ano' : 'Cycles of about a year'}>
          <p>{pt ? 'A segunda curva mexe-se ao ritmo de um ano. É nela que entram os ciclos políticos habituais, quando um governo se desgasta ou um partido muda de líder.' : 'The second curve runs on a yearly scale. It catches medium-term political cycles, as a government wears down or a new leader takes over a party.'}</p>
        </Beat>
        <Beat id={pt ? 'curva-rapida' : 'fast-curve'} long title={pt ? 'As semanas da campanha' : 'The campaign weeks'}>
          <p>{pt
            ? 'A terceira curva responde em cerca de duas semanas para seguir os sobressaltos da campanha. Separar os três ritmos evitava que uma semana má nas sondagens arrastasse a tendência de fundo de um partido.'
            : 'The third curve reacts over roughly two weeks to follow campaign swings. Keeping the three speeds apart stopped a single bad week in the polls from dragging down a party’s underlying trend.'}</p>
          <p>{pt ? 'Depois de projetar os votos de cada distrito, cada simulação aplicava o método de Hondt para distribuir os deputados.' : 'From each simulation’s district votes, the D’Hondt method worked out the seat counts.'}</p>
        </Beat>
        {ranked.length > 0 && (
          <Beat id="presidenciais" long title={pt ? 'Os dois primeiros na 1.ª volta presidencial' : 'The top two in the presidential first round'}>
            <p>{pt
              ? 'Nenhum candidato se aproximava dos 50% necessários para vencer logo à primeira, pelo que a eleição se jogava nos dois lugares cimeiros. Em cada simulação, o modelo registava esse par.'
              : 'No candidate came near the 50% needed to win outright, so the first round hinged on which two candidates would go through. Each simulation recorded that top pair.'}</p>
            <p>{pt
              ? `O par mais frequente surgiu em ${formatElectionProbability(ranked[0].probability, locale)} das simulações.`
              : `The leading pair came up in ${formatElectionProbability(ranked[0].probability, locale)} of simulations.`}</p>
          </Beat>
        )}
        {runoff && (
          <Beat id="segunda-volta-2026" long title={pt ? 'Transferências de voto na 2.ª volta' : 'Second-round vote transfers'}>
            <p>{pt
              ? 'Com a corrida reduzida a dois candidatos, o modelo partia dos resultados da 1.ª volta e de um inquérito sobre o destino dos eleitores dos candidatos afastados. A cada nova sondagem, a estimativa ajustava-se.'
              : 'With only two candidates left, the model started from the first-round vote and a survey of where eliminated candidates’ voters might turn. Each new poll then updated the estimate.'}</p>
            <p>{pt ? 'Os boletins brancos e nulos entravam numa conta à parte, já que ficam fora dos 50%.' : 'Blank and spoilt ballots were estimated separately, since they do not count towards the 50% threshold.'}</p>
          </Beat>
        )}
      </ArchiveStory>

      <div className="mt-14">
        <section aria-labelledby="as-tres" className="mb-14 border-t border-ink pt-6">
          <h2 id="as-tres" className="mb-5 text-[24px] leading-[30px] text-ink">{pt ? 'As três previsões' : 'The three forecasts'}</h2>
          <div className="grid gap-x-10 gap-y-8 md:grid-cols-3">
            {runs.map(r => (
              <div key={r.name}>
                <h3 className="mb-2 text-[17px] text-ink">{r.name}</h3>
                <Register items={r.facts} />
                <p className="mt-2"><TextLink href={r.href} locale={locale}>{pt ? 'Ver previsão arquivada' : 'View archived forecast'}<span className="sr-only">: {r.name}</span></TextLink></p>
              </div>
            ))}
          </div>
        </section>
        <MethodStep
          id={pt ? 'simulador' : 'simulator'}
          title={pt ? 'O simulador de mandatos' : 'The seat simulator'}
          figure={
            <LeftOut items={pt ? [
              { title: 'Arranca de 2025', text: 'Antes de mexeres nos valores, vês os 230 deputados do resultado oficial.' },
              { title: 'Leva a mudança aos círculos', text: 'Metade da variação é proporcional ao peso que o partido já tinha no círculo e a outra metade muda os mesmos pontos em todo o país.' },
              { title: 'Reparte pelo método de Hondt', text: 'Aplica a regra em cada círculo, com o mapa de deputados de 2025.' },
              { title: 'Sem margem de erro', text: 'Mesmo com o voto nacional exato, esta regra falhou entre 3 e 8 dos 226 deputados do território nacional em cada eleição de 2019 a 2025.' },
            ] : [
              { title: 'Starts from 2025', text: 'Before you move anything, it shows the 230 seats from the official 2025 result.' },
              { title: 'Spreads changes to districts', text: 'Half the swing scales with each party’s 2025 share in the district, and half shifts every district by the same number of points.' },
              { title: 'Allocates seats by D’Hondt', text: 'Runs D’Hondt in every constituency on the 2025 seat map.' },
              { title: 'No margin of error', text: 'Even given the exact national vote, this rule misplaced 3 to 8 of the 226 domestic seats in each election from 2019 to 2025.' },
            ]} />
          }
        >
          <p>{pt ? 'Defines as percentagens dos partidos e vês logo quantos deputados elegeriam.' : 'Set each party’s vote share and see how many seats it would win.'}</p>
          <p className="flex flex-wrap gap-x-6">
            <TextLink href="/eleicoes/simulador" locale={locale}>{pt ? 'Abrir o simulador' : 'Open the simulator'}</TextLink>
            <TextLink href={electionMethodHref('simulator', locale)} locale={locale}>{pt ? 'Ler a regra completa' : 'Read the full rule'}</TextLink>
          </p>
        </MethodStep>
        <Disclosure className="mb-14" summary={pt ? 'Dados da animação em gráficos e tabelas' : 'Animation figures as charts and tables'}>
          <div className="space-y-12 py-6">
            <ThreeScales trend={trend} locale={locale} />
            <Pairs pairs={pairs} locale={locale} />
            {runoff && <RunoffShare runoff={runoff} locale={locale} />}
          </div>
        </Disclosure>
      </div>
    </>
  );
}
