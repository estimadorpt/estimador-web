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
    { length: 4 * YEAR, text: pt ? 'cerca de 4 anos: o sistema partidário' : 'about 4 years: the party system' },
    { length: YEAR, text: pt ? 'cerca de 1 ano: os ciclos políticos' : 'about 1 year: political cycles' },
    { length: 14 * 86_400_000, text: pt ? 'cerca de 14 dias: a campanha' : 'about 14 days: the campaign' },
  ];
  const years = Array.from({ length: 20 }, (_, i) => 2010 + i).filter(y => Date.parse(`${y}-01-01`) < t1 && y % 5 === 0);
  const yearly = trend.dates.map((d, i) => ({ d, i })).filter(({ d }, k, all) => k === all.length - 1 || d.slice(0, 4) !== all[k + 1].d.slice(0, 4));
  const pct = (v: number | null) => (v == null || v < FOUNDED ? '—' : `${formatElectionNumber(v * 100, locale, 1)}%`);
  return (
    <StepFigure
      title={pt ? 'A tendência nacional de AD, PS e Chega de 2009 a 2025, em % dos votos' : 'The national trend for AD, PS and Chega from 2009 to 2025, % of the vote'}
      source={pt ? 'Estimativa central da previsão de 16 de maio de 2025. As barras em baixo têm o comprimento de cada escala de tempo, medido no mesmo eixo. «AD» junta o PSD e o CDS também nos anos em que concorreram separados.' : 'Central estimate of the 16 May 2025 forecast. The bars underneath are as long as each time scale, on the same axis. “AD” adds PSD and CDS together in the years they ran apart too.'}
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
        caption={pt ? 'A tendência nacional no fim de cada ano' : 'The national trend at the end of each year'}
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
      title={pt ? 'Em quantas simulações cada par ficava nos dois primeiros lugares' : 'How often each pair took the first two places'}
      source={pt ? 'Previsão de 16 de janeiro de 2026 para o dia da 1.ª volta.' : 'Forecast of 16 January 2026 for first-round day.'}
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
      title={pt ? `Percentagem de votos válidos de ${leader.name}, em ${drawn} simulações` : `${leader.name}’s share of the valid vote, in ${drawn} simulations`}
      source={pt ? `${drawn} das ${total} simulações da previsão de 6 de fevereiro de 2026, escolhidas a intervalos regulares.` : `${drawn} of the ${total} simulations in the forecast of 6 February 2026, picked at regular intervals.`}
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
        {pt ? <>Passava os 50% em <b>{formatElectionProbability(leader.winShare, locale)}</b> das {total} simulações. É essa a probabilidade de vitória.</> : <>The share passed 50% in <b>{formatElectionProbability(leader.winShare, locale)}</b> of the {total} simulations. That is the win probability.</>}
      </p>
      <ChartTable
        caption={pt ? 'Simulações por percentagem de votos válidos' : 'Simulations by share of the valid vote'}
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
    ...(runoff ? [{ name: pt ? 'Presidenciais, 2.ª volta' : 'Presidential, runoff', href: '/eleicoes/presidenciais', facts: [
      { label: pt ? 'Sondagens' : 'Polls', value: pt ? 'até 6 de fevereiro de 2026' : 'up to 6 February 2026' },
      { label: pt ? 'Previsão' : 'Forecast', value: pt ? '6 de fevereiro de 2026' : '6 February 2026' },
      { label: pt ? 'Simulações' : 'Simulations', value: count(runoff.total) },
    ] }] : []),
  ];

  return (
    <>
      <ArchiveStory data={story} locale={locale}>
        <Beat id="legislativas" long title={pt ? 'Legislativas de 2025: uma curva lenta' : 'Parliamentary 2025: a slow curve'}>
          <p>{pt
            ? 'A opinião de um país mexe-se a ritmos diferentes. O modelo somava três curvas. A mais lenta seguia o sistema partidário: o Chega a nascer, os dois maiores a perder.'
            : 'A country’s opinion moves at different speeds. The model added up three curves. The slowest followed the party system: Chega being born, the two largest losing.'}</p>
        </Beat>
        <Beat id={pt ? 'curva-media' : 'medium-curve'} long title={pt ? 'Uma média' : 'A medium one'}>
          <p>{pt ? 'Mais de perto vêem-se os ciclos políticos, de cerca de um ano: um governo que se gasta, um líder novo.' : 'Closer in, the political cycles show, about a year long: a government wearing out, a new leader.'}</p>
        </Beat>
        <Beat id={pt ? 'curva-rapida' : 'fast-curve'} long title={pt ? 'E uma rápida' : 'And a fast one'}>
          <p>{pt
            ? 'Nas últimas semanas, a campanha. Separar os ritmos evita confundir uma semana má com o fim de um partido.'
            : 'In the last weeks, the campaign. Keeping the speeds apart avoids mistaking a bad week for the end of a party.'}</p>
          <p>{pt ? 'De cada simulação saíam os votos de cada distrito, e o método de Hondt dava os deputados.' : 'Each simulation gave every district’s vote, and the D’Hondt method gave the seats.'}</p>
        </Beat>
        {ranked.length > 0 && (
          <Beat id="presidenciais" long title={pt ? 'Presidenciais, 1.ª volta: contar pares' : 'Presidential, first round: counting pairs'}>
            <p>{pt
              ? 'Ninguém chegava perto dos 50%. A pergunta era quem ficava nos dois primeiros lugares, e em cada simulação registávamos o par.'
              : 'No one was close to 50%. The question was who would take the first two places, and in each simulation we recorded the pair.'}</p>
            <p>{pt
              ? `O mais frequente saía em ${formatElectionProbability(ranked[0].probability, locale)} dos casos: muito estava ainda em aberto.`
              : `The most common came up ${formatElectionProbability(ranked[0].probability, locale)} of the time: much was still open.`}</p>
          </Beat>
        )}
        {runoff && (
          <Beat id="segunda-volta-2026" long title={pt ? '2.ª volta: para onde iam os votos' : 'Runoff: where the votes would go'}>
            <p>{pt
              ? 'Com dois candidatos, a conta começava nos votos da 1.ª volta e num inquérito sobre para onde iam os eleitores dos eliminados. As sondagens corrigiam-na dia a dia.'
              : 'With two candidates left, the sum started from the first-round votes and a survey on where the eliminated candidates’ voters would go. The polls corrected it day by day.'}</p>
            <p>{pt ? 'Brancos e nulos ficavam à parte: não contam para os 50%.' : 'Blank and spoiled ballots were kept apart: they do not count towards the 50%.'}</p>
          </Beat>
        )}
      </ArchiveStory>

      <div className="mt-14">
        <section aria-labelledby="as-tres" className="mb-14 border-t border-ink pt-6">
          <h2 id="as-tres" className="mb-5 text-[24px] leading-[30px] text-ink">{pt ? 'As três, tal como correram' : 'All three, as they ran'}</h2>
          <div className="grid gap-x-10 gap-y-8 md:grid-cols-3">
            {runs.map(r => (
              <div key={r.name}>
                <h3 className="mb-2 text-[17px] text-ink">{r.name}</h3>
                <Register items={r.facts} />
                <p className="mt-2"><TextLink href={r.href} locale={locale}>{pt ? 'A previsão arquivada' : 'The archived forecast'}<span className="sr-only">: {r.name}</span></TextLink></p>
              </div>
            ))}
          </div>
        </section>
        <MethodStep
          id={pt ? 'simulador' : 'simulator'}
          title={pt ? 'O simulador não é uma previsão' : 'The simulator is not a forecast'}
          figure={
            <LeftOut items={pt ? [
              { title: 'Começa em 2025', text: 'Sem mexer em nada, dá os 230 deputados do resultado oficial, círculo a círculo.' },
              { title: 'Leva a mudança a cada círculo', text: 'Metade na proporção do que o partido lá tinha, metade nos mesmos pontos em todo o lado.' },
              { title: 'Reparte pelo método de Hondt', text: 'Em cada círculo, com o mapa de deputados de 2025.' },
              { title: 'Não tem margem', text: 'Mesmo com o voto nacional certo, a regra troca 3 a 8 dos 226 deputados do território nacional.' },
            ] : [
              { title: 'It starts from 2025', text: 'With nothing moved, it gives the 230 seats of the official result, district by district.' },
              { title: 'It carries the change to each district', text: 'Half in proportion to what the party had there, half by the same points everywhere.' },
              { title: 'It shares out seats by D’Hondt', text: 'In each district, on the 2025 seat map.' },
              { title: 'It has no margin', text: 'Even with the national vote right, the rule misplaces 3 to 8 of the 226 domestic seats.' },
            ]} />
          }
        >
          <p>{pt ? '«Mover votos» responde a «e se?». Quem escolhe os votos és tu, e o simulador só faz a conta dos deputados.' : '“Move votes” answers “what if?”. You choose the votes, and the simulator only does the seat sum.'}</p>
          <p className="flex flex-wrap gap-x-6">
            <TextLink href="/eleicoes/simulador" locale={locale}>{pt ? 'Abrir o simulador' : 'Open the simulator'}</TextLink>
            <TextLink href={electionMethodHref('simulator', locale)} locale={locale}>{pt ? 'A regra completa' : 'The full rule'}</TextLink>
          </p>
        </MethodStep>
        <Disclosure className="mb-14" summary={pt ? 'Os números da animação, em gráficos e tabelas' : 'The animation’s figures, as charts and tables'}>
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
