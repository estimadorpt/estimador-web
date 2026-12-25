import { IntervalBand, Ruler, onScale } from '@/components/instrument';
import { TextLink } from '@/components/brand/TextLink';
import { Disclosure } from '@/components/viz/Disclosure';
import { ChartTable } from '@/components/viz/ChartTable';
import { Swatch } from '@/components/nowcast/parts';
import { majorityThreshold } from '@/lib/config/blocs';
import { partyColors } from '@/lib/config/colors';
import { formatElectionLongDate, formatElectionNumber, formatElectionProbability, formatElectionShortDate, pollsterDisplayName } from '@/lib/election-display';
import { onModelBase } from '@/lib/legislative-nowcast';
import { firstPlace, latestByFirm, quotientTable } from '@/lib/method-nowcast';
import { deArt, partyName } from '@/lib/nowcast-copy';
import type { AvailableNowcast } from '@/lib/nowcast-overview';
import { pollGaps } from '@/lib/nowcast-summary';
import { Beat } from './Beat';
import type { NowcastStoryData } from './nowcast-scenes';
import { NowcastStory } from './NowcastStory';
import { LeftOut, MethodStep, StepFigure } from './parts';

const colour = (p: string) => partyColors[p as keyof typeof partyColors] ?? '#5e5e5e';

/** Where on a scale each party's share falls: a dot per party, a little apart in height so equal shares both show. */
function DotRow({ values, min, max }: { values: Array<{ party: string; value: number }>; min: number; max: number }) {
  return (
    <span className="relative block h-8" aria-hidden="true">
      <span className="absolute inset-x-0 top-1/2 border-t border-rule" />
      {values.map((v, i) => <i key={v.party} className="absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 outline outline-1 outline-paper" style={{ left: onScale(v.value, min, max), top: `${50 + (i - (values.length - 1) / 2) * 26}%`, background: colour(v.party) }} />)}
    </span>
  );
}

export interface DistrictExample { name: string; seats: number; shares: Record<string, number> }

/**
 * How the live legislative estimate is made, as the path from the published
 * polls to a parliament. Every figure and date is read from the files the job
 * writes, so the page moves with each new poll.
 */
export function NowcastMethod({ nowcast, parliaments, parliamentVotes, parliamentParties, district, locale }: {
  nowcast: AvailableNowcast;
  /** A sample of the scenarios behind the seats, seats per party in `parliamentParties`' order. */
  parliaments: number[][];
  /** The national vote each of them starts from. */
  parliamentVotes: Array<Record<string, number>> | null;
  parliamentParties: readonly string[];
  district: DistrictExample | null;
  locale: 'pt' | 'en';
}) {
  const pt = locale === 'pt';
  const { file, seats, gaps, patternYears } = nowcast;
  const { trend, run, previous } = file;
  const count = (n: number) => formatElectionNumber(n, locale);
  const dec = (v: number, d = 1) => formatElectionNumber(v, locale, d);
  const pct = (v: number, d = 1) => `${dec(v * 100, d)}%`;
  const range = (lo: number, hi: number) => (pt ? `${dec(lo * 100, 0)} a ${dec(hi * 100, 0)}%` : `${dec(lo * 100, 0)} to ${dec(hi * 100, 0)}%`);
  const signed = (v: number) => `${v > 0.05 ? '+' : v < -0.05 ? '−' : ''}${dec(Math.abs(v))}`;
  const prevYear = previous.date.slice(0, 4);

  const top = [...file.national].sort((a, b) => b.mean - a.mean).slice(0, 3);
  const parties = top.map(r => r.party);
  const lead = top[0];
  const firms = latestByFirm(file.polls, file.parties);

  // 1. The firms' latest polls, on one scale.
  const pollValues = firms.flatMap(f => parties.map(p => f.shares[p] * 100));
  const pollMin = Math.floor(Math.min(...pollValues) / 5) * 5;
  const pollMax = Math.ceil(Math.max(...pollValues) / 5) * 5;
  const spread = parties.map(p => {
    const v = firms.map(f => f.shares[p] * 100);
    return { party: p, width: Math.max(...v) - Math.min(...v) };
  }).sort((a, b) => b.width - a.width)[0];

  // 2. The firms' usual lean.
  const leanRows = gaps.filter(g => g.polls >= 3);
  const leanParties = parties.filter(p => leanRows.some(g => Number.isFinite(g.gap[p])));
  const leanMax = Math.max(1, ...leanRows.flatMap(g => leanParties.map(p => Math.abs(g.gap[p] || 0))));

  // 3. The leader's line.
  const line = trend.parties[lead.party];
  const days = trend.dates.map(d => Date.parse(d));
  const dots = file.polls.map(p => ({ t: Date.parse(p.fieldwork_end), v: (onModelBase(p.shares, file.parties)[lead.party] ?? 0) * 100 })).filter(d => d.v > 0);
  const [t0, t1] = [Math.min(...days), Math.max(...days, ...dots.map(d => d.t))];
  const lineValues = [...line.low, ...line.high].map(v => v * 100).concat(dots.map(d => d.v));
  const [y0, y1] = [Math.floor(Math.min(...lineValues) / 5) * 5, Math.ceil(Math.max(...lineValues) / 5) * 5];
  const X = (t: number) => ((t - t0) / (t1 - t0)) * 100;
  const Y = (v: number) => 100 - ((v - y0) / (y1 - y0)) * 100;
  const path = (vs: readonly number[]) => vs.map((v, i) => `${X(days[i]).toFixed(2)},${Y(v * 100).toFixed(2)}`);
  const grid = Array.from({ length: (y1 - y0) / 5 + 1 }, (_, i) => y0 + i * 5);

  // 4. The margin before and after the error the polls share.
  const end = trend.dates.length - 1;
  const bands = top.map(r => {
    const s = trend.parties[r.party];
    return { party: r.party, polls: [s.low[end], s.mean[end], s.high[end]], full: [r.lo90, r.mean, r.hi90] };
  });
  const bandMin = Math.floor(Math.min(...bands.map(b => b.full[0] * 100)) / 5) * 5;
  const bandMax = Math.ceil(Math.max(...bands.map(b => b.full[2] * 100)) / 5) * 5;

  // 5. One district by D'Hondt.
  const table = district ? quotientTable(district.shares, district.seats) : null;

  // 6. Whole parliaments.
  const ranked = parliamentParties.map((p, i) => ({ p, i, share: seats.first[p] ?? 0 })).filter(r => r.share > 0 || parliaments.some(s => firstPlace(s) === r.i)).sort((a, b) => b.share - a.share);
  const outcomes = [
    ...ranked.map(r => ({ name: partyName(r.p), color: colour(r.p), published: formatElectionProbability(r.share, locale) })),
    { name: pt ? 'Empate' : 'Tie', color: '#8a8a8a', published: formatElectionProbability(seats.tie, locale) },
  ];
  const winners = parliaments.map(s => {
    const k = ranked.findIndex(r => r.i === firstPlace(s));
    return k < 0 ? outcomes.length - 1 : k;
  });

  const id = pt
    ? { polls: 'sondagens', lean: 'desvio', line: 'semana-a-semana', error: 'erro-comum', seats: 'deputados', count: 'parlamentos' }
    : { polls: 'polls', lean: 'lean', line: 'week-by-week', error: 'shared-error', seats: 'seats', count: 'parliaments' };
  const key = (
    <p className="mb-2 flex flex-wrap gap-x-4 text-sm text-ink">
      {parties.map(p => <span key={p} className="inline-flex items-center gap-1.5"><i aria-hidden="true" className="h-2.5 w-2.5" style={{ background: colour(p) }} />{partyName(p)}</span>)}
    </p>
  );

  // The scroll story's data: the same figures, in per cent.
  const perPoll = pollGaps(file.polls, trend, file.parties, parties);
  const firmOf = new Map(leanRows.map((g, i) => [`${g.pollster}|${g.tracking}`, i] as const));
  const story: NowcastStoryData = {
    parties: parties.map(p => ({ name: partyName(p), color: colour(p) })),
    polls: file.polls.map((p, i) => {
      const share = onModelBase(p.shares, file.parties);
      const g = perPoll[i];
      return {
        t: Date.parse(p.fieldwork_end),
        shares: parties.map(k => ((p.shares[k] ?? 0) > 0 ? share[k] * 100 : null)),
        firm: g ? firmOf.get(`${g.pollster}|${g.tracking}`) ?? -1 : -1,
        gaps: parties.map(k => g?.gap[k] ?? null),
      };
    }),
    firms: leanRows.map(g => ({ name: `${pollsterDisplayName(g.pollster)}${g.tracking ? ' (tracking)' : ''}`, means: parties.map(p => (Number.isFinite(g.gap[p]) ? g.gap[p] : null)) })),
    trend: {
      t: days,
      mean: parties.map(p => trend.parties[p].mean.map(v => v * 100)),
      low: parties.map(p => trend.parties[p].low.map(v => v * 100)),
      high: parties.map(p => trend.parties[p].high.map(v => v * 100)),
    },
    bands: bands.map(b => ({ polls: b.polls.map(v => v * 100) as [number, number, number], full: b.full.map(v => v * 100) as [number, number, number] })),
    votes: parliamentVotes?.map(v => parties.map(p => v[p] * 100)) ?? null,
    district: district && table ? { name: district.name, seats: district.seats, columns: table.columns, rows: table.rows.map(r => ({ ...r, name: partyName(r.party), color: colour(r.party) })) } : null,
    parliaments,
    house: parliamentParties.map(p => ({ name: partyName(p), color: colour(p) })),
    winners,
    outcomes,
    majority: majorityThreshold,
    draws: nowcast.draws,
  };
  const leader = [...ranked][0];

  return (
    <>
      <NowcastStory data={story} locale={locale}>
        <Beat id={id.polls} title={pt ? 'As sondagens raramente coincidem' : 'Polls rarely agree'}>
          <p>{pt
            ? `O modelo reúne todas as sondagens publicadas desde as legislativas de ${formatElectionLongDate(previous.date, locale)}. Só nas mais recentes, a distância entre a mais alta e a mais baixa para ${partyName(spread.party) === spread.party && ['AD', 'IL', 'CDU'].includes(spread.party) ? 'a' : 'o'} ${partyName(spread.party)} é de ${dec(spread.width, 0)} pontos.`
            : `The model takes every poll published since the ${formatElectionLongDate(previous.date, locale)} election. Among the latest polls alone, the highest and lowest figures for ${partyName(spread.party)} sit ${dec(spread.width, 0)} points apart.`}</p>
          <p>{pt ? 'Parte dessa distância vem da sorte da amostra e do método próprio de cada empresa. O resto é a própria opinião pública a mudar entre uma sondagem e outra.' : 'Some of that gap comes down to who happened to be sampled and how each firm runs its survey. The rest is opinion moving between one poll and the next.'}</p>
        </Beat>
        {leanRows.length > 0 && (
          <Beat id={id.lean} title={pt ? 'O desvio próprio de cada empresa' : 'How each pollster leans'}>
            <p>{pt
              ? 'Certas empresas dão quase sempre valores mais altos a um partido do que as restantes. Olhando para todas as sondagens desde 2009, o modelo mede esse desvio face à média das outras empresas e desconta-o.'
              : 'Some pollsters almost always put a party higher than the rest do. Drawing on every poll since 2009, the model measures each firm’s gap against the average of the others and strips it out.'}</p>
          </Beat>
        )}
        <Beat id={id.line} long title={pt ? 'A estimativa avança semana a semana' : 'Opinion moves week by week'}>
          <p>{pt
            ? 'As intenções de voto raramente mudam de um dia para o outro. Por isso, a estimativa de cada semana parte da posição da semana anterior e só se desloca à medida que entram sondagens novas.'
            : 'Voters rarely change their minds overnight. Each week’s estimate starts from where it stood the week before and shifts only as fresh polls pull it.'}</p>
          <p>{pt ? 'Uma sondagem isolada muito fora do padrão mal abana a linha, ao passo que vários resultados no mesmo sentido, vindos de empresas diferentes, já a levam consigo.' : 'A single outlier barely nudges the line, whereas several polls from different firms pointing the same way will carry it with them.'}</p>
        </Beat>
        <Beat id={id.error} long title={pt ? 'Quando todas as sondagens falham juntas' : 'When every poll misses together'}>
          <p>{pt
            ? 'Na última semana antes das legislativas de 2025, as sondagens davam em média 18,4% ao Chega, que teve 22,8% nas urnas (23,8% contando só os oito maiores partidos, sem a emigração).'
            : 'In the last week before the 2025 election, the polls put Chega at 18.4% on average. It finished on 22.8% (23.8% counting only the eight largest parties, without the emigration vote).'}</p>
          <p>{pt
            ? 'O modelo mede o tamanho desse erro coletivo nas seis legislativas de 2011 a 2025 e alarga a margem com ele. Como o desvio mudou de direção de umas eleições para as outras, entra apenas a dimensão do erro, sem empurrar nenhum partido para cima ou para baixo.'
            : 'To allow for collective misses like that, the model measures how big they were across six parliamentary elections from 2011 to 2025 and widens the margin accordingly. Because the miss went in different directions from one election to the next, only its size is added, without nudging any party up or down.'}</p>
        </Beat>
        {district && table && (
          <Beat id={id.seats} long title={pt ? 'Os deputados decidem\u2011se em cada círculo' : 'Seats are won district by district'}>
            <p>{pt
              ? `Partindo de como cada círculo votou em ${prevYear}, o modelo leva até lá a mudança nacional nos votos. Os mandatos distribuem-se depois pelo método de Hondt, que divide a votação de cada partido por 1, 2, 3 e assim sucessivamente, entregando cada deputado ao número mais alto.`
              : `Starting from how each district voted in ${prevYear}, the model carries the national shift in votes into it. Seats are then handed out under the D’Hondt method, dividing each party’s vote by 1, 2, 3 and so on, with each seat going to the highest number left.`}</p>
            <p><TextLink href="/eleicoes/simulador" locale={locale}>{pt ? 'Experimenta mexer nos votos' : 'Move the votes yourself'}</TextLink></p>
          </Beat>
        )}
        {parliaments.length > 0 && (
          <Beat id={pt ? 'um-parlamento' : 'one-parliament'} long title={pt ? 'Dos 22 círculos sai um parlamento' : '22 districts make one parliament'}>
            <p>{pt
              ? 'Esse é apenas um resultado possível. Bastam pequenas diferenças nos votos, ainda compatíveis com as sondagens e com os erros habituais, para sair outro parlamento.'
              : 'That is only one plausible outcome. Small shifts in the vote, still well within what the polls and their usual errors allow, produce a different parliament.'}</p>
          </Beat>
        )}
        {parliaments.length > 0 && (
          <Beat id={id.count} long title={pt ? 'Contamos milhares de parlamentos' : 'Counting thousands of parliaments'}>
            <p>{pt ? 'O modelo repete esta conta milhares de vezes e coloca cada parlamento na coluna do partido com mais deputados.' : 'The model runs that calculation thousands of times and drops each parliament into the column of the party with the most seats.'}</p>
            {leader && <p>{pt
              ? `Entre os ${count(nowcast.draws)} parlamentos, o maior número de deputados é ${deArt(leader.p)} em ${formatElectionProbability(leader.share, locale)} dos casos. É essa a probabilidade que publicamos.`
              : `Across the ${count(nowcast.draws)} parliaments, ${partyName(leader.p)} finishes with the most seats in ${formatElectionProbability(leader.share, locale)} of them. That share is the probability we publish.`}</p>}
          </Beat>
        )}
      </NowcastStory>

      <div className="mt-14">
        <MethodStep
          id={pt ? 'limites' : 'limits'}
          title={pt ? 'Os limites da estimativa' : 'Limits of the estimate'}
          figure={
            <LeftOut items={pt ? [
              { title: 'Sem eleições marcadas', text: 'A estimativa resume apenas o que as sondagens publicadas até hoje permitem calcular, e uma campanha pode alterar o resultado.' },
              { title: 'Erro na repartição por círculos', text: 'Nas eleições de 2019 a 2025, mesmo partindo dos votos nacionais exatos, a regra usada para distribuir os 226 deputados pelos círculos atribuiu ao partido errado cerca de 6 mandatos por eleição, em média.' },
              { title: `Os 4 deputados da emigração`, text: `Como quase não há sondagens na emigração, metade dos resultados possíveis reparte estes lugares como em ${patternYears.join(' e a outra metade como em ')}.` },
              { title: 'JPP e partidos novos', text: `Apesar de ter elegido 1 deputado em ${prevYear}, o JPP quase não aparece nas sondagens e fica de fora, tal como qualquer partido novo.` },
            ] : [
              { title: 'No election called', text: 'The estimate reflects only the polls published so far, and a campaign can shift the result.' },
              { title: 'Error in the district split', text: 'In the elections from 2019 to 2025, even starting from the exact national vote, our district rule gave about 6 of the 226 seats to the wrong party at each election, on average.' },
              { title: 'The 4 emigration seats', text: `With next to no polling abroad, half the possible results allocate these seats as in ${patternYears.join(' and the other half as in ')}.` },
              { title: 'JPP and new parties', text: `JPP won 1 seat in ${prevYear}, yet it seldom shows up in polls and is excluded from the estimate, along with any new party.` },
            ]} />
          }
        >
          <p>{pt
            ? `Os números só são atualizados quando o cálculo estabiliza nos ${count(run.diagnostics.n_values)} valores do modelo; até lá mantém-se a estimativa anterior.`
            : `New figures go live only once the calculation settles across all ${count(run.diagnostics.n_values)} values in the model; until then, the previous estimate stays up.`}</p>
        </MethodStep>

        <Disclosure className="mb-14" summary={pt ? 'Os números em gráficos e tabelas' : 'The figures as charts and tables'}>
          <div className="grid gap-x-12 gap-y-12 pt-4 lg:grid-cols-2">
            <StepFigure
              title={pt ? 'Última sondagem de cada empresa nos últimos seis meses' : 'Latest poll from each firm in the past six months'}
              source={pt ? 'Percentagens recalculadas entre os oito maiores partidos. Os números originais estão na página das sondagens.' : 'Rescaled to the eight largest parties. The original published numbers are on the polls page.'}
            >
              {key}
              <div className="grid grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)] items-center gap-x-4 border-t border-ink sm:grid-cols-[13rem_minmax(0,1fr)]">
                {firms.map(f => (
                  <div key={f.pollster} className="col-span-2 grid grid-cols-subgrid items-center border-b border-grid py-1.5">
                    <p className="text-sm leading-[18px] text-ink"><span className="font-semibold">{pollsterDisplayName(f.pollster)}</span> <span className="block text-xs text-graphite">{formatElectionShortDate(f.end, locale)}</span></p>
                    <DotRow values={parties.map(p => ({ party: p, value: f.shares[p] * 100 }))} min={pollMin} max={pollMax} />
                  </div>
                ))}
                <span />
                <Ruler min={pollMin} max={pollMax} minor={1} major={5} labels={Array.from({ length: (pollMax - pollMin) / 5 + 1 }, (_, i) => pollMin + i * 5)} unit="%" />
              </div>
              <ChartTable
                caption={pt ? 'Última sondagem de cada empresa' : 'Latest poll by each firm'}
                columns={[pt ? 'Empresa' : 'Pollster', pt ? 'Fim do trabalho de campo' : 'Fieldwork end', ...parties.map(partyName)]}
                align={['left', 'left', ...parties.map(() => 'right' as const)]}
                rows={firms.map(f => [pollsterDisplayName(f.pollster), formatElectionShortDate(f.end, locale), ...parties.map(p => pct(f.shares[p]))])}
              />
            </StepFigure>
            {leanRows.length > 0 && (
<StepFigure
                title={pt ? 'Desvio médio de cada empresa face à estimativa, em pontos' : 'Each pollster’s average gap to the estimate, in points'}
                source={pt ? 'Apenas empresas com pelo menos três sondagens, comparando cada estudo com a estimativa dessa semana.' : 'Firms with at least three polls, comparing each survey with the estimate for that week.'}
              >
                <table className="w-full table-fixed border-collapse text-sm">
                  <colgroup><col className="w-[34%] sm:w-[30%]" />{leanParties.map(p => <col key={p} />)}</colgroup>
                  <thead>
                    <tr className="border-b border-ink text-xs text-graphite">
                      <th scope="col" className="pb-1 text-left font-normal">{pt ? 'Empresa' : 'Pollster'}</th>
                      {leanParties.map(p => <th key={p} scope="col" className="pb-1 text-center font-normal"><span className="inline-flex items-center gap-1.5"><Swatch party={p} />{partyName(p)}</span></th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {leanRows.map(g => (
                      <tr key={`${g.pollster}|${g.tracking}`} className="border-b border-grid">
                        <th scope="row" className="py-2 pr-2 text-left font-semibold leading-[18px] text-ink">
                          {pollsterDisplayName(g.pollster)}
                          <span className="block text-xs font-normal text-graphite">{g.tracking ? (pt ? `tracking, ${count(g.polls)} vagas` : `tracker, ${count(g.polls)} waves`) : (pt ? `${count(g.polls)} sondagens` : `${count(g.polls)} polls`)}</span>
                        </th>
                        {leanParties.map(p => {
                          const v = g.gap[p];
                          const w = `${(Math.abs(v || 0) / leanMax) * 50}%`;
                          return (
                            <td key={p} className="px-1.5 py-2 text-center sm:px-3">
                              <span className="tnum">{Number.isFinite(v) ? signed(v) : '—'}</span>
                              <span className="relative mt-1 block h-2" aria-hidden="true">
                                <span className="absolute inset-y-[-3px] left-1/2 border-l border-ink" />
                                {Number.isFinite(v) && <span className="absolute inset-y-0" style={{ background: colour(p), width: w, ...(v >= 0 ? { left: '50%' } : { right: '50%' }) }} />}
                              </span>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </StepFigure>
)}
            <StepFigure
              title={pt ? `${partyName(lead.party)} desde ${formatElectionLongDate(previous.date, locale)}, em % dos votos` : `${partyName(lead.party)} since ${formatElectionLongDate(previous.date, locale)}, % of the vote`}
              source={pt ? 'Cada quadrado marca uma sondagem, a linha segue a estimativa e a faixa mostra a margem de 90% antes do erro comum.' : 'Each square is a poll, the line tracks the estimate and the band shows the 90% margin before the shared error.'}
            >
              <div className="relative ml-8 h-[240px] md:h-[300px]" aria-hidden="true">
                {grid.map(g => (
                  <span key={g} className="absolute inset-x-0 border-t border-grid" style={{ top: `${Y(g)}%` }}>
                    <span className="absolute -left-8 -top-[9px] text-xs leading-[18px] text-graphite tnum">{g}%</span>
                  </span>
                ))}
                <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
                  <polygon points={[...path(line.high), ...path(line.low).reverse()].join(' ')} fill="var(--color-signal)" />
                  <polyline points={path(line.mean).join(' ')} fill="none" stroke="#111" strokeWidth="2" vectorEffect="non-scaling-stroke" />
                </svg>
                {dots.map((d, i) => <i key={i} className="absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 border border-ink bg-paper" style={{ left: `${X(d.t)}%`, top: `${Y(d.v)}%` }} />)}
              </div>
              <p className="ml-8 mt-2 flex justify-between text-xs text-graphite"><span>{formatElectionShortDate(trend.dates[0], locale)}</span><span>{formatElectionShortDate(trend.dates[end], locale)}</span></p>
              <ChartTable
                caption={pt ? `Estimativa semanal ${deArt(lead.party)}` : `Weekly estimate for ${partyName(lead.party)}`}
                columns={pt ? ['Semana', 'Estimativa', 'Mínimo', 'Máximo'] : ['Week', 'Estimate', 'Low', 'High']}
                align={['left', 'right', 'right', 'right']}
                rows={trend.dates.map((d, i) => [formatElectionShortDate(d, locale), pct(line.mean[i]), pct(line.low[i]), pct(line.high[i])]).reverse()}
              />
            </StepFigure>
            <StepFigure
              title={pt ? 'Margem de 90% em votos, sem e com o erro comum' : '90% vote margin, before and with the shared error'}
              source={pt ? 'A faixa clara mostra a margem só das sondagens. A amarela é a que publicamos.' : 'The pale band shows the polls’ own margin. The yellow band is what we publish.'}
            >
              <div className="border-t border-ink">
                {bands.map(b => (
                  <div key={b.party} className="border-b border-rule py-3">
                    <p className="mb-1 flex items-center gap-1.5 text-base font-semibold text-ink"><Swatch party={b.party} />{partyName(b.party)}</p>
                    {([[b.polls, true, pt ? 'só as sondagens' : 'polls alone'], [b.full, false, pt ? 'com o erro comum' : 'with the shared error']] as const).map(([v, low, label]) => (
                      <div key={label} className="grid grid-cols-[minmax(0,1fr)_5.5rem] items-center gap-x-3 gap-y-0 sm:grid-cols-[9rem_minmax(0,1fr)_5.5rem]">
                        <span className="col-span-2 text-sm text-graphite sm:col-span-1">{label}</span>
                        <IntervalBand lo={v[0] * 100} md={v[1] * 100} hi={v[2] * 100} min={bandMin} max={bandMax} low={low} />
                        <span className="whitespace-nowrap text-right text-sm text-ink tnum">{range(v[0], v[2])}</span>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </StepFigure>
            {district && table && (
<StepFigure
                title={pt ? `Os ${district.seats} deputados de ${district.name}, dividindo os votos em cada 100 por 1, 2, 3…` : `${district.name}’s ${district.seats} seats, dividing votes per 100 by 1, 2, 3…`}
                source={pt ? 'Estimativa central para o círculo, entre os oito maiores partidos. A preto, os números que elegem deputado e a respetiva ordem.' : 'Central estimate for the district among the eight largest parties. Numbers in black win a seat, in the order shown.'}
              >
                <table className="w-full max-w-2xl table-fixed border-collapse text-base">
                  <thead>
                    <tr className="border-b border-ink text-xs text-graphite">
                      <th scope="col" className="w-[5.5rem] pb-1 text-left font-normal">{pt ? 'Partido' : 'Party'}</th>
                      {Array.from({ length: table.columns }, (_, i) => <th key={i} scope="col" className="pb-1 text-center font-normal">{i === 0 ? (pt ? 'votos' : 'votes') : `÷ ${i + 1}`}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {table.rows.map(r => (
                      <tr key={r.party} className="border-b border-paper">
                        <th scope="row" className="py-1 text-left font-semibold text-ink"><span className="inline-flex items-center gap-1.5"><Swatch party={r.party} />{partyName(r.party)}</span></th>
                        {r.quotients.map((q, i) => (
                          <td key={i} className="p-0.5">
                            <span className={`flex h-11 items-center justify-center gap-2 tnum ${r.seat[i] ? 'bg-ink font-semibold text-paper' : 'bg-field text-graphite'}`}>
                              {dec(q)}
                              {r.seat[i] && <span className="hidden text-xs font-normal sm:inline">{pt ? `${r.seat[i]}.º` : `no. ${r.seat[i]}`}</span>}
                            </span>
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </StepFigure>
)}
          </div>
        </Disclosure>
      </div>
    </>
  );
}
