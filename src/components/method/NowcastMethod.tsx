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
      {values.map((v, i) => <i key={v.party} className="absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full outline outline-1 outline-paper" style={{ left: onScale(v.value, min, max), top: `${50 + (i - (values.length - 1) / 2) * 26}%`, background: colour(v.party) }} />)}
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
    <p className="mb-2 flex flex-wrap gap-x-4 text-[13px] text-ink">
      {parties.map(p => <span key={p} className="inline-flex items-center gap-1.5"><i aria-hidden="true" className="h-2.5 w-2.5 rounded-full" style={{ background: colour(p) }} />{partyName(p)}</span>)}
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
        <Beat id={id.polls} title={pt ? 'As sondagens dão números diferentes' : 'The polls give different numbers'}>
          <p>{pt
            ? `Juntamos todas as que saíram desde as eleições de ${formatElectionLongDate(previous.date, locale)}. Só entre as mais recentes, ${dec(spread.width, 0)} pontos separam a mais alta da mais baixa para ${partyName(spread.party) === spread.party && ['AD', 'IL', 'CDU'].includes(spread.party) ? 'a' : 'o'} ${partyName(spread.party)}.`
            : `We take every one published since the election of ${formatElectionLongDate(previous.date, locale)}. Among the latest alone, ${dec(spread.width, 0)} points separate the highest from the lowest for ${partyName(spread.party)}.`}</p>
          <p>{pt ? 'A diferença vem do acaso da amostra, da forma como cada empresa trabalha e do que mudou na opinião entre uma sondagem e outra.' : 'The gap comes from the luck of the sample, from how each firm works and from what changed in opinion between one poll and the next.'}</p>
        </Beat>
        {leanRows.length > 0 && (
          <Beat id={id.lean} title={pt ? 'Cada empresa tem um desvio habitual' : 'Each pollster has a usual lean'}>
            <p>{pt
              ? 'Há empresas que dão quase sempre mais a um partido do que as outras. O modelo mede esse desvio com todas as sondagens desde 2009 e desconta-o. A comparação é com a média das outras empresas.'
              : 'Some firms nearly always give a party more than the others do. The model measures that lean on every poll since 2009 and removes it. The comparison is with the average of the other firms.'}</p>
          </Beat>
        )}
        <Beat id={id.line} long title={pt ? 'Cada semana parte da anterior' : 'Each week starts from the last'}>
          <p>{pt
            ? 'A opinião muda devagar. A estimativa começa onde ficou na semana anterior e só se mexe quando as sondagens novas a puxam.'
            : 'Opinion changes slowly. The estimate starts where it ended the week before and moves only when new polls pull it.'}</p>
          <p>{pt ? 'Uma sondagem isolada, muito diferente das outras, quase não mexe na linha. Várias, de empresas diferentes, já a levam consigo.' : 'A single poll far from the others barely moves the line. Several, from different firms, take it with them.'}</p>
        </Beat>
        <Beat id={id.error} long title={pt ? 'As sondagens podem errar todas para o mesmo lado' : 'The polls can all miss on the same side'}>
          <p>{pt
            ? 'Em 2025, as sondagens davam ao Chega 18,4%, em média. Teve 22,8%.'
            : 'In 2025 the polls had Chega on 18.4% on average. It won 22.8%.'}</p>
          <p>{pt
            ? 'Medimos esse erro em seis legislativas, de 2011 a 2025, e juntamo-lo à margem. Só entra o tamanho do erro. A direção mudou de eleição para eleição, por isso não a corrigimos.'
            : 'We measured that error over six parliamentary elections, 2011 to 2025, and add it to the margin. Only its size goes in. Its direction changed from one election to the next, so we do not correct for it.'}</p>
        </Beat>
        {district && table && (
          <Beat id={id.seats} long title={pt ? 'Cada círculo reparte os seus deputados' : 'Each district shares out its own seats'}>
            <p>{pt
              ? `Aplicamos a mudança nacional a cada círculo, a partir do que lá se votou em ${prevYear}. Depois os deputados são repartidos pelo método de Hondt: dividem-se os votos de cada partido por 1, 2, 3 e assim por diante, e os números mais altos elegem.`
              : `We apply the national change to each district, starting from how it voted in ${prevYear}. Then the seats go out by the D’Hondt method: each party’s votes are divided by 1, 2, 3 and so on, and the highest numbers win.`}</p>
            <p><TextLink href="/eleicoes/simulador" locale={locale}>{pt ? 'Experimenta mover votos' : 'Try moving votes'}</TextLink></p>
          </Beat>
        )}
        {parliaments.length > 0 && (
          <Beat id={pt ? 'um-parlamento' : 'one-parliament'} long title={pt ? 'Os 22 círculos dão um parlamento' : 'The 22 districts make a parliament'}>
            <p>{pt
              ? 'Votos um pouco diferentes, também compatíveis com as sondagens e com os erros habituais, dariam outro parlamento.'
              : 'Slightly different votes, also compatible with the polls and their usual errors, would give another parliament.'}</p>
          </Beat>
        )}
        {parliaments.length > 0 && (
          <Beat id={id.count} long title={pt ? 'Repetimos milhares de vezes e contamos' : 'We repeat it thousands of times and count'}>
            <p>{pt ? 'Cada parlamento cai na coluna de quem tem mais deputados.' : 'Each parliament falls into the column of whoever has most seats.'}</p>
            {leader && <p>{pt
              ? `Nos ${count(nowcast.draws)} parlamentos, o primeiro lugar é ${deArt(leader.p)} em ${formatElectionProbability(leader.share, locale)}. É a probabilidade que publicamos.`
              : `Of the ${count(nowcast.draws)} parliaments, ${partyName(leader.p)} comes first in ${formatElectionProbability(leader.share, locale)}. That is the probability we publish.`}</p>}
          </Beat>
        )}
      </NowcastStory>

      <div className="mt-14">
        <MethodStep
          id={pt ? 'confiar' : 'trust'}
          title={pt ? 'O que a estimativa não prevê' : 'What the estimate cannot tell'}
          figure={
            <LeftOut items={pt ? [
              { title: 'Só vale para hoje', text: 'Mostra o que dariam as sondagens publicadas até agora. Ainda não há eleições marcadas, e uma campanha pode mudar o resultado.' },
              { title: 'A distribuição por círculos também erra', text: 'Nas eleições de 2019 a 2025, com os votos nacionais certos, a regra que usamos deu a outro partido 3 a 8 dos 226 deputados.' },
              { title: `Os 4 deputados da emigração`, text: `Quase não há sondagens na emigração. Metade dos cenários reparte-os como em ${patternYears.join(' e a outra metade como em ')}.` },
              { title: 'O JPP e os partidos novos', text: `O JPP elegeu 1 deputado em ${prevYear}, mas quase não aparece nas sondagens e fica fora da estimativa. Um partido novo também fica.` },
            ] : [
              { title: 'It is for today', text: 'It shows what the polls published so far would give. No election has been called, and a campaign can change the result.' },
              { title: 'The split by district also misses', text: 'In the elections from 2019 to 2025, with the national vote right, the rule we use gave 3 to 8 of the 226 seats to another party.' },
              { title: 'The 4 emigration seats', text: `There is almost no polling abroad. Half the scenarios share them out as in ${patternYears.join(' and the other half as in ')}.` },
              { title: 'JPP and new parties', text: `JPP won 1 seat in ${prevYear}, but it barely appears in the polls and is left out of the estimate. So is any new party.` },
            ]} />
          }
        >
          <p>{pt
            ? `Só publicamos uma estimativa quando o cálculo estabiliza nos ${count(run.diagnostics.n_values)} valores do modelo. Até lá, fica online a anterior.`
            : `We publish an estimate only when the calculation has settled on all ${count(run.diagnostics.n_values)} of the model’s values. Until then the previous one stays online.`}</p>
        </MethodStep>

        <Disclosure className="mb-14" summary={pt ? 'Gráficos e tabelas com os números da animação' : 'Charts and tables with the animation’s figures'}>
          <div className="grid gap-x-12 gap-y-12 pt-4 lg:grid-cols-2">
            <StepFigure
              title={pt ? 'A sondagem mais recente de cada empresa, nos últimos seis meses' : 'Each pollster’s latest poll, over the last six months'}
              source={pt ? 'Percentagem entre os oito maiores partidos. Os valores como foram publicados estão na página das sondagens.' : 'Share among the eight largest parties. The figures as published are on the polls page.'}
            >
              {key}
              <div className="grid grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)] items-center gap-x-4 border-t border-ink sm:grid-cols-[13rem_minmax(0,1fr)]">
                {firms.map(f => (
                  <div key={f.pollster} className="col-span-2 grid grid-cols-subgrid items-center border-b border-grid py-1.5">
                    <p className="text-[14px] leading-[18px] text-ink"><span className="font-semibold">{pollsterDisplayName(f.pollster)}</span> <span className="block text-[12.5px] text-graphite">{formatElectionShortDate(f.end, locale)}</span></p>
                    <DotRow values={parties.map(p => ({ party: p, value: f.shares[p] * 100 }))} min={pollMin} max={pollMax} />
                  </div>
                ))}
                <span />
                <Ruler min={pollMin} max={pollMax} minor={1} major={5} labels={Array.from({ length: (pollMax - pollMin) / 5 + 1 }, (_, i) => pollMin + i * 5)} unit="%" />
              </div>
              <ChartTable
                caption={pt ? 'A sondagem mais recente de cada empresa' : 'Each pollster’s latest poll'}
                columns={[pt ? 'Empresa' : 'Pollster', pt ? 'Fim do trabalho de campo' : 'Fieldwork end', ...parties.map(partyName)]}
                align={['left', 'left', ...parties.map(() => 'right' as const)]}
                rows={firms.map(f => [pollsterDisplayName(f.pollster), formatElectionShortDate(f.end, locale), ...parties.map(p => pct(f.shares[p]))])}
              />
            </StepFigure>
            {leanRows.length > 0 && (
<StepFigure
                title={pt ? 'Diferença média entre as sondagens de cada empresa e a estimativa, em pontos' : 'Average gap between each pollster’s polls and the estimate, in points'}
                source={pt ? 'Empresas com três ou mais sondagens. Cada uma é comparada com a estimativa da mesma semana.' : 'Pollsters with three polls or more. Each poll is compared with the same week’s estimate.'}
              >
                <table className="w-full table-fixed border-collapse text-[14px]">
                  <colgroup><col className="w-[34%] sm:w-[30%]" />{leanParties.map(p => <col key={p} />)}</colgroup>
                  <thead>
                    <tr className="border-b border-ink text-[12.5px] text-graphite">
                      <th scope="col" className="pb-1 text-left font-normal">{pt ? 'Empresa' : 'Pollster'}</th>
                      {leanParties.map(p => <th key={p} scope="col" className="pb-1 text-center font-normal"><span className="inline-flex items-center gap-1.5"><Swatch party={p} />{partyName(p)}</span></th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {leanRows.map(g => (
                      <tr key={`${g.pollster}|${g.tracking}`} className="border-b border-grid">
                        <th scope="row" className="py-2 pr-2 text-left font-semibold leading-[18px] text-ink">
                          {pollsterDisplayName(g.pollster)}
                          <span className="block text-[12.5px] font-normal text-graphite">{g.tracking ? (pt ? `tracking, ${count(g.polls)} vagas` : `tracker, ${count(g.polls)} waves`) : (pt ? `${count(g.polls)} sondagens` : `${count(g.polls)} polls`)}</span>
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
              source={pt ? 'Cada ponto é uma sondagem, a linha é a estimativa e a faixa a sua margem de 90%, ainda sem o erro comum.' : 'Each dot is a poll, the line is the estimate and the band its 90% margin, before the shared error.'}
            >
              <div className="relative ml-8 h-[240px] md:h-[300px]" aria-hidden="true">
                {grid.map(g => (
                  <span key={g} className="absolute inset-x-0 border-t border-grid" style={{ top: `${Y(g)}%` }}>
                    <span className="absolute -left-8 -top-[9px] text-[12px] leading-[18px] text-graphite tnum">{g}%</span>
                  </span>
                ))}
                <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
                  <polygon points={[...path(line.high), ...path(line.low).reverse()].join(' ')} fill="var(--color-signal)" />
                  <polyline points={path(line.mean).join(' ')} fill="none" stroke="#111" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
                </svg>
                {dots.map((d, i) => <i key={i} className="absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-ink bg-paper" style={{ left: `${X(d.t)}%`, top: `${Y(d.v)}%` }} />)}
              </div>
              <p className="ml-8 mt-2 flex justify-between text-[12.5px] text-graphite"><span>{formatElectionShortDate(trend.dates[0], locale)}</span><span>{formatElectionShortDate(trend.dates[end], locale)}</span></p>
              <ChartTable
                caption={pt ? `A estimativa ${deArt(lead.party)}, semana a semana` : `${partyName(lead.party)}’s estimate, week by week`}
                columns={pt ? ['Semana', 'Estimativa', 'Mínimo', 'Máximo'] : ['Week', 'Estimate', 'Low', 'High']}
                align={['left', 'right', 'right', 'right']}
                rows={trend.dates.map((d, i) => [formatElectionShortDate(d, locale), pct(line.mean[i]), pct(line.low[i]), pct(line.high[i])]).reverse()}
              />
            </StepFigure>
            <StepFigure
              title={pt ? 'A margem de 90% em votos, antes e depois de contar com o erro comum' : 'The 90% margin in votes, before and after allowing for the shared error'}
              source={pt ? 'A faixa clara é a margem das sondagens; a amarela é a que publicamos.' : 'The pale band is the polls’ own margin; the yellow one is what we publish.'}
            >
              <div className="border-t border-ink">
                {bands.map(b => (
                  <div key={b.party} className="border-b border-rule py-3">
                    <p className="mb-1 flex items-center gap-1.5 text-[15px] font-semibold text-ink"><Swatch party={b.party} />{partyName(b.party)}</p>
                    {([[b.polls, true, pt ? 'só as sondagens' : 'the polls alone'], [b.full, false, pt ? 'com o erro comum' : 'with the shared error']] as const).map(([v, low, label]) => (
                      <div key={label} className="grid grid-cols-[minmax(0,1fr)_5.5rem] items-center gap-x-3 gap-y-0 sm:grid-cols-[9rem_minmax(0,1fr)_5.5rem]">
                        <span className="col-span-2 text-[13px] text-graphite sm:col-span-1">{label}</span>
                        <IntervalBand lo={v[0] * 100} md={v[1] * 100} hi={v[2] * 100} min={bandMin} max={bandMax} low={low} />
                        <span className="whitespace-nowrap text-right text-[14px] text-ink tnum">{range(v[0], v[2])}</span>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </StepFigure>
            {district && table && (
<StepFigure
                title={pt ? `Como ${district.name} reparte ${district.seats} deputados: votos em cada 100, divididos por 1, 2, 3…` : `How ${district.name} shares out ${district.seats} seats: votes in every 100, divided by 1, 2, 3…`}
                source={pt ? 'Valores centrais da estimativa para o círculo, entre os oito maiores partidos. A preto, os quocientes que dão deputado, pela ordem em que são atribuídos.' : 'The estimate’s central values for the district, among the eight largest parties. In black, the quotients that win a seat, in the order the seats are given.'}
              >
                <table className="w-full max-w-2xl table-fixed border-collapse text-[15px]">
                  <thead>
                    <tr className="border-b border-ink text-[12.5px] text-graphite">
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
                              {r.seat[i] && <span className="hidden text-[12.5px] font-normal sm:inline">{pt ? `${r.seat[i]}.º` : `no. ${r.seat[i]}`}</span>}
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
