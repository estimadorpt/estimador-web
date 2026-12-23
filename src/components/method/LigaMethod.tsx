import { IntervalBand, Ruler, onScale } from '@/components/instrument';
import { Disclosure } from '@/components/viz/Disclosure';
import { ChartTable } from '@/components/viz/ChartTable';
import { TextLink } from '@/components/brand/TextLink';
import { distinctTeamColors, OUTCOME_TONES, teamColorOnPaper, teamDisplayName, teamPhoneName, teamWithArticle } from '@/lib/config/football';
import { formatDecimal, formatInteger, formatPercent, formatReadingTime, matchLabel } from '@/lib/football-format';
import { leadVerdictSentence, TITLE_CALIBRATION, type ScorecardForCopy } from '@/lib/football-model-evaluation';
import { gameWeights, hundredths, monthWeights, packSeason, pointsHistogram, strengthRows } from '@/lib/method-liga';
import type { loadLigaMarketScorecard, loadLigaSamples } from '@/lib/utils/football-data-loader';
import type { LigaPrediction } from '@/types/football';
import { CheckScale, LeftOut, MethodStep, StepFigure, type Check } from './parts';
import { Beat } from './Beat';
import type { LigaStoryData } from './liga-scenes';
import { LigaStory } from './LigaStory';

type Samples = NonNullable<Awaited<ReturnType<typeof loadLigaSamples>>>;
type Scorecard = Awaited<ReturnType<typeof loadLigaMarketScorecard>>;

/** The club in front in the forecast: the page follows its title figure from the games to the count. */
export function followedClub(prediction: LigaPrediction): { team: string; p: number } | null {
  const top = [...prediction.table].sort((a, b) => b.p_champion - a.p_champion)[0];
  return top ? { team: top.team, p: top.p_champion } : null;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Step 1: how much a game counts, by the month it was played in. */
function DecayFigure({ prediction, locale }: { prediction: LigaPrediction; locale: string }) {
  const pt = locale !== 'en';
  const months = monthWeights(prediction.season, prediction.timestamp);
  const seasons = [...new Set(months.map(m => m.season))];
  const pct = (v: number) => `${Math.round(v * 100)}%`;
  return (
    <StepFigure
      title={pt ? 'Peso de cada jogo por mês' : 'Game weight by month played'}
      source={pt ? 'Peso no modelo de um jogo a meio de cada mês face a hoje, de agosto a maio.' : 'Model weight of a mid-month game relative to today, August to May each season.'}
    >
      <div className="grid gap-x-2 border-b border-ink sm:gap-x-4" style={{ gridTemplateColumns: seasons.map(s => `${months.filter(m => m.season === s).length}fr`).join(' ') }} aria-hidden="true">
        {seasons.map(s => (
          <div key={s} className="flex h-[200px] items-end gap-px sm:gap-0.5">
            {months.filter(m => m.season === s).map(m => (
              <i key={m.month} className="flex-1 bg-ink" style={{ height: `${m.weight * 100}%` }} />
            ))}
          </div>
        ))}
      </div>
      <div className="grid gap-x-2 sm:gap-x-4" style={{ gridTemplateColumns: seasons.map(s => `${months.filter(m => m.season === s).length}fr`).join(' ') }}>
        {seasons.map(s => {
          const own = months.filter(m => m.season === s);
          return (
            <p key={s} className="whitespace-nowrap pt-1.5 last:justify-self-end last:text-right sm:last:justify-self-start sm:last:text-left text-[12.5px] leading-[17px] text-graphite">
              <span className="block font-semibold text-ink">{s}</span>
              <span className="tnum">{own.length > 1 ? `${pct(own[0].weight)} ${pt ? 'a' : 'to'} ${pct(own[own.length - 1].weight)}` : pct(own[0].weight)}</span>
            </p>
          );
        })}
      </div>
    </StepFigure>
  );
}

/** Step 2: every club's attack and defence, as bars from the average club. */
function StrengthFigure({ prediction, locale }: { prediction: LigaPrediction; locale: string }) {
  const pt = locale !== 'en';
  const rows = strengthRows(prediction.team_strengths ?? {});
  const times = (v: number) => `${formatDecimal(v, locale, 2)}×`;
  const max = Math.max(1.5, ...rows.flatMap(r => [r.scored, r.conceded])) - 1;
  const bar = (v: number, good: boolean) => (
    <span className="relative block h-3 min-w-0 flex-1" aria-hidden="true">
      <span className="absolute inset-y-[-6px] left-[34%] border-l border-ink" />
      <span
        className={`absolute inset-y-0 ${good ? 'bg-ink' : 'bg-scale'}`}
        style={v >= 1 ? { left: '34%', width: `${((v - 1) / max) * 66}%` } : { right: '66%', width: `${(1 - v) * 34}%` }}
      />
    </span>
  );
  return (
    <StepFigure
      title={pt ? 'Ataque e defesa face à média da Liga' : 'Attack and defence relative to the Liga average'}
      source={pt
        ? `Estimativa central de ${formatReadingTime(prediction.timestamp, locale)}, contra o mesmo adversário e sem fator casa. A preto, acima da média; a cinzento, abaixo.`
        : `Central estimate from ${formatReadingTime(prediction.timestamp, locale)}, against the same opponent without home advantage. Black bars sit above average, grey bars below.`}
    >
      <table className="w-full table-fixed border-collapse text-[14px]">
        <colgroup><col className="w-[5.6rem] sm:w-[9rem]" /><col /><col /></colgroup>
        <thead>
          <tr className="border-b border-ink text-left text-[12.5px] text-graphite">
            <th scope="col" className="pb-1 font-normal"><span className="sr-only">{pt ? 'Clube' : 'Club'}</span></th>
            <th scope="col" className="pb-1 font-normal">{pt ? 'Marca' : 'Scores'}</th>
            <th scope="col" className="pb-1 pl-4 font-normal">{pt ? 'Sofre' : 'Concedes'}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(r => (
            <tr key={r.team} className="border-b border-grid">
              <th scope="row" className="truncate py-1 text-left font-semibold text-ink"><span className="sm:hidden">{teamPhoneName(r.team)}</span><span className="hidden sm:inline">{teamDisplayName(r.team)}</span></th>
              <td className="py-1"><span className="flex items-center gap-2"><span className="w-11 shrink-0 text-right">{times(r.scored)}</span>{bar(r.scored, r.scored >= 1)}</span></td>
              <td className="py-1 pl-4"><span className="flex items-center gap-2"><span className="w-11 shrink-0 text-right">{times(r.conceded)}</span>{bar(r.conceded, r.conceded <= 1)}</span></td>
            </tr>
          ))}
        </tbody>
      </table>
    </StepFigure>
  );
}

/** Step 3: one game to come, as a hundred repetitions of it. */
function GameFigure({ match, matchday, locale }: { match: { home: string; away: string; p_home: number; p_draw: number; p_away: number }; matchday: number; locale: string }) {
  const pt = locale !== 'en';
  const published = [match.p_home, match.p_draw, match.p_away];
  const shares = hundredths(published);
  const names = [
    { key: 'home', text: pt ? `ganha ${teamWithArticle(match.home)}` : `${teamDisplayName(match.home)} win`, color: OUTCOME_TONES.home },
    { key: 'draw', text: pt ? 'empate' : 'draw', color: OUTCOME_TONES.draw },
    { key: 'away', text: pt ? `ganha ${teamWithArticle(match.away)}` : `${teamDisplayName(match.away)} win`, color: OUTCOME_TONES.away },
  ];
  const cells = shares.flatMap((n, i) => Array.from({ length: n }, () => names[i].color));
  return (
    <StepFigure
      title={`${matchLabel(teamDisplayName(match.home), teamDisplayName(match.away))}, ${pt ? `previsão do jogo da jornada ${matchday}` : `matchday ${matchday} forecast`}`}
      source={pt ? 'Probabilidades publicadas, arredondadas a 100 quadrados.' : 'Published match probabilities, rounded to 100 squares.'}
    >
      <div className="grid items-center gap-x-10 gap-y-5 sm:grid-cols-[minmax(0,260px)_minmax(0,1fr)]">
        <div className="grid max-w-[260px] grid-cols-10 gap-[3px]" aria-hidden="true">
          {cells.map((color, i) => <i key={i} className="aspect-square" style={{ background: color }} />)}
        </div>
        <ul className="border-t border-ink">
          {names.map((n, i) => (
            <li key={n.key} className="flex items-baseline gap-3 border-b border-rule py-2.5 text-[16px] text-ink">
              <i aria-hidden="true" className="h-3 w-3 shrink-0" style={{ background: n.color }} />
              <span className="fig w-16 text-[24px] leading-7">{formatPercent(published[i], locale)}</span>
              <span>{n.text}</span>
            </li>
          ))}
        </ul>
      </div>
    </StepFigure>
  );
}

/** Step 5: the club's final points across the sampled seasons, with the published 90% band under them. */
function BandFigure({ samples, team, now, locale }: { samples: Samples; team: string; now: number | null; locale: string }) {
  const pt = locale !== 'en';
  const i = samples.teams.indexOf(team);
  const histogram = pointsHistogram(samples.samples.map(s => s.pts[i]));
  const [lo, md, hi] = [samples.points_q05[i], samples.points_q50[i], samples.points_q95[i]];
  const top = Math.max(...histogram.map(h => h.seasons));
  // The ruler's long ticks count from its start, so it starts on a ten.
  const min = Math.floor((Math.min(now ?? lo, histogram[0].points) - 1) / 10) * 10;
  const max = Math.max(hi, histogram[histogram.length - 1].points) + 1;
  const half = 50 / (max - min);
  const labels = [...new Set([min + 10, ...[lo, hi]])].filter(v => v >= min && v <= max);
  const name = teamDisplayName(team);
  return (
    <StepFigure
      title={pt ? `Pontos finais ${teamWithArticle(team, 'de')} em ${samples.samples.length} épocas simuladas` : `${name}’s final points across ${samples.samples.length} simulated seasons`}
      source={pt
        ? `As barras mostram ${samples.samples.length} épocas tiradas das ${formatInteger(samples.n_sims, locale)}, a faixa usa todas e o quadrado preto marca os pontos de hoje.`
        : `Bars show ${samples.samples.length} seasons drawn from ${formatInteger(samples.n_sims, locale)}, the band uses all of them and the black square marks today’s points.`}
    >
      <div className="relative h-[150px]" aria-hidden="true">
        {histogram.map(h => (
          <i
            key={h.points}
            className={`absolute bottom-0 border-x border-paper ${h.points >= lo && h.points <= hi ? 'bg-ink' : 'bg-scale'}`}
            style={{ left: `calc(${onScale(h.points, min, max)} - ${half}%)`, width: `${half * 2}%`, height: `${(h.seasons / top) * 100}%` }}
          />
        ))}
      </div>
      <IntervalBand
        lo={lo} md={md} hi={hi} min={min} max={max} now={now}
        label={pt ? `${name}: entre ${lo} e ${hi} pontos em 90% das simulações, mediana ${md}` : `${name}: ${lo} to ${hi} points in 90% of simulations, median ${md}`}
      />
      <Ruler min={min} max={max} minor={1} major={10} labels={labels} />
      <p className="mt-3 text-[15px] leading-[22px] text-ink">
        {pt ? <>Em 90% das simulações, fica entre <b className="tnum">{lo}</b> e <b className="tnum">{hi}</b> pontos, com <b className="tnum">{md}</b> como valor do meio.</> : <>In 90% of simulations the total lands between <b className="tnum">{lo}</b> and <b className="tnum">{hi}</b> points, with <b className="tnum">{md}</b> in the middle.</>}
      </p>
      <ChartTable
        caption={pt ? `Épocas simuladas por pontos finais ${teamWithArticle(team, 'de')}` : `Simulated seasons by ${name}’s final points`}
        columns={pt ? ['Pontos', 'Épocas'] : ['Points', 'Seasons']}
        rows={histogram.map(h => [h.points, h.seasons])}
      />
    </StepFigure>
  );
}

/**
 * The Liga method as the path of one number: the title chance of the club in
 * front, from the games that feed the model to the seasons that are counted.
 * Every figure is read from the published forecast, so the page moves with it.
 */
export function LigaMethod({ prediction, samples, scorecard, locale }: { prediction: LigaPrediction; samples: Samples | null; scorecard: Scorecard; locale: 'pt' | 'en' }) {
  const pt = locale === 'pt';
  const club = followedClub(prediction);
  if (!club) return null;
  const { team, p } = club;
  const strengths = strengthRows(prediction.team_strengths ?? {});
  const own = strengths.find(r => r.team === team);
  const matches = prediction.next_matchday?.matches ?? [];
  const match = matches.find(m => m.home === team || m.away === team) ?? matches[0];
  const sims = formatInteger(prediction.n_sims, locale);
  const x = (v: number) => formatDecimal(v, locale, 1);
  const now = prediction.actual_standings?.find(s => s.team === team)?.points ?? null;
  const ownIndex = samples?.teams.indexOf(team) ?? -1;

  const clubs = samples?.teams.map(t => strengths.find(r => r.team === t));
  let story: LigaStoryData | null = null;
  if (samples && samples.samples.length > 0 && ownIndex >= 0 && match && clubs?.every(c => c != null)) {
    const champions = samples.samples.map(s => s.pos.indexOf(1));
    const ranked = [...new Set(champions)].sort((i, j) => samples.p_champion[j] - samples.p_champion[i]);
    const colours = distinctTeamColors([...new Set([...ranked.map(i => samples.teams[i]), ...samples.teams])]);
    const played = (prediction.actual_standings ?? []).reduce((sum, s) => sum + s.played, 0) / 2;
    story = {
      games: gameWeights(prediction.season, prediction.timestamp, Math.round(played)),
      clubs: samples.teams.map((t, i) => ({
        name: teamPhoneName(t),
        // The champions need colours of their own; the rest only need to read on paper.
        color: ranked.includes(i) ? colours[t] : teamColorOnPaper(t),
        scored: clubs[i]!.scored,
        conceded: clubs[i]!.conceded,
      })),
      game: {
        matchday: prediction.next_matchday.matchday,
        home: teamPhoneName(match.home),
        away: teamPhoneName(match.away),
        shares: hundredths([match.p_home, match.p_draw, match.p_away]),
        texts: pt
          ? [`ganha ${teamWithArticle(match.home)}`, 'empate', `ganha ${teamWithArticle(match.away)}`]
          : [`${teamDisplayName(match.home)} win`, 'draw', `${teamDisplayName(match.away)} win`],
        colors: [OUTCOME_TONES.home, OUTCOME_TONES.draw, OUTCOME_TONES.away],
      },
      seasons: samples.samples.map(packSeason),
      champions: ranked.map(i => ({ club: i, color: colours[samples.teams[i]], published: formatPercent(samples.p_champion[i], locale) })),
      followed: { club: ownIndex, band: [samples.points_q05[ownIndex], samples.points_q50[ownIndex], samples.points_q95[ownIndex]] },
      sims: samples.n_sims,
    };
  }

  const calibration = scorecard?.calibration ?? null;
  const t = TITLE_CALIBRATION;
  const pct = (v: number, digits = 0) => `${formatDecimal(v * 100, locale, digits)}%`;
  const checks: Check[] = [];
  if (calibration) checks.push({
    label: pt ? 'Pontos finais dentro da faixa' : 'Final points inside the band',
    said: calibration.interval_mass * 100,
    happened: calibration.coverage * 100,
    saidText: pct(calibration.interval_mass),
    happenedText: pct(calibration.coverage, 1),
    note: pt
      ? `${calibration.n_seasons} épocas (${calibration.first_season} a ${calibration.last_season}), medidas em ${calibration.checkpoints.length} datas cada.`
      : `${calibration.n_seasons} seasons (${calibration.first_season} to ${calibration.last_season}), checked at ${calibration.checkpoints.length} dates in each.`,
  });
  checks.push({
    label: pt ? `Líder com ${t.leadPoints} ou mais pontos conquista o título` : `Leaders by ${t.leadPoints} or more points win the title`,
    said: t.modelMeanClean * 100,
    happened: t.leadersWonClean * 100,
    saidText: pct(t.modelMeanClean),
    happenedText: pct(t.leadersWonClean),
    note: pt
      ? `${t.cellsClean} momentos em ${t.cellsSeasons} épocas, poucos e não independentes. O modelo subestima quem segue à frente e ainda não sabemos corrigi-lo.`
      : `${t.cellsClean} snapshots across ${t.cellsSeasons} seasons, few and not independent. The model underestimates front-runners and we do not yet know how to fix it.`,
  });

  const steps = {
    games: pt ? 'os-jogos' : 'the-games', strengths: pt ? 'as-forcas' : 'the-strengths', game: pt ? 'um-jogo' : 'one-game',
    season: pt ? 'a-epoca' : 'the-season', margin: pt ? 'a-margem' : 'the-margin',
  };

  const games = story?.games.reduce((sum, g) => sum + g.weights.length, 0) ?? 0;
  // The published chance, as every other page prints it (the hundred squares are its rounding).
  const pWin = story && match ? (match.home === team ? match.p_home : match.away === team ? match.p_away : null) : null;

  return (
    <>
      {story && own && (
        <LigaStory data={story} locale={locale}>
          <Beat id={steps.games} title={pt ? 'Quatro épocas de jogos' : 'Four seasons of games'}>
            <p>{pt
              ? `Entram ${formatInteger(games, locale)} jogos da Primeira Liga e também os da Liga 2, para que os clubes promovidos cheguem com historial.`
              : `The model takes in ${formatInteger(games, locale)} Primeira Liga games, plus Liga 2 so promoted sides arrive with a record.`}</p>
            <p>{pt
              ? 'O modelo lê os golos e os remates à baliza. Juntos, ajudam a perceber se um 1-0 nasceu de domínio ou de sorte.'
              : 'Goals and shots on target both go in, helping separate a dominant 1-0 from a lucky one.'}</p>
          </Beat>
          <Beat id={pt ? 'o-peso' : 'the-weight'} long title={pt ? 'Jogos mais antigos pesam menos' : 'Older games lose weight'}>
            <p>{pt ? 'Quanto mais antigo é o resultado, menos pesa, e um jogo de há cerca de 23 meses conta metade de um de hoje.' : 'Each result fades with time, so a game from about 23 months ago carries half the weight of one played today.'}</p>
          </Beat>
          <Beat id={steps.strengths} title={pt ? 'Ataque e defesa de cada clube' : 'Each club’s attack and defence'}>
            <p>{pt
              ? `Esses resultados medem quantos golos cada clube marca e sofre face à média da Liga. ${cap(teamWithArticle(team))} marca ${x(own.scored)} golos e sofre ${x(own.conceded)} por cada golo de um clube médio.`
              : `Those results give each club an attacking and defensive rating against the Liga average. ${teamDisplayName(team)} score ${x(own.scored)} goals and concede ${x(own.conceded)} for every goal of an average side.`}</p>
            <p>{pt ? 'Antes do primeiro jogo o ponto de partida é o valor do plantel, e os resultados seguintes vão ajustando essa estimativa.' : 'Before matchday one the starting point is squad value; once games begin, results move each club from there.'}</p>
          </Beat>
          <Beat id={steps.game} long title={pt ? 'A previsão do próximo jogo' : 'Forecast for the next match'}>
            <p>{pt
              ? 'O ataque de uma equipa mede-se com a defesa da outra, juntando a vantagem de jogar em casa.'
              : 'Each match pits one club’s attack against the other’s defence, with home advantage added in.'}</p>
            <p>{pt
              ? `${pWin != null ? `Com essas forças, ${teamWithArticle(team)} tem ${formatPercent(pWin, locale)} de probabilidade de vencer este jogo.` : ''}`
              : `${pWin != null ? `From those ratings, the model puts ${teamDisplayName(team)}’s chance of winning this match at ${formatPercent(pWin, locale)}.` : ''}`}</p>
          </Beat>
          <Beat id={steps.season} long title={pt ? 'As jornadas que faltam' : 'The remaining fixtures'}>
            <p>{pt
              ? 'Todos os jogos até ao fim da época são simulados da mesma forma. O resultado é uma classificação final completa.'
              : 'Every game left on the calendar is simulated the same way, producing one complete final table.'}</p>
            <p>{pt ? 'A cada nova repetição sai uma tabela diferente, porque os resultados voltam a ser sorteados.' : 'Run the rest of the season again and the table comes out differently, as every result is drawn afresh.'}</p>
          </Beat>
          <Beat id={pt ? 'a-contagem' : 'the-count'} long title={pt ? 'Contar quem acaba em primeiro' : 'Counting the title winners'}>
            <p>{pt
              ? `O campeonato corre ${sims} vezes e cada época cai na coluna do clube que termina no topo.`
              : `The season runs ${sims} times, placing each outcome in the column of whoever finishes top.`}</p>
            <p>{pt
              ? `${cap(teamWithArticle(team))} fica em primeiro em ${formatPercent(p, locale)} das simulações, e é essa a sua probabilidade de título.`
              : `${teamDisplayName(team)} finish first in ${formatPercent(p, locale)} of those runs, which gives their title probability.`}</p>
          </Beat>
          <Beat id={steps.margin} long title={pt ? 'A faixa de pontos' : 'The points range'}>
            <p>{pt
              ? `Ordenando as mesmas épocas pelos pontos ${teamWithArticle(team, 'de')} e cortando os 5% mais baixos e os 5% mais altos, fica a faixa amarela da tabela prevista.`
              : `Arranging the same seasons by ${teamDisplayName(team)}’s points and trimming the bottom 5% and top 5% gives the yellow band in the predicted table.`}</p>
            <p>{pt ? 'Em cerca de uma época em dez, o total real deve cair fora desse intervalo.' : 'About once in ten seasons, the real total should land outside that range.'}</p>
          </Beat>
        </LigaStory>
      )}

      <div className="mt-10">
        <MethodStep
          id={pt ? 'verificado' : 'checked'}
          title={pt ? 'Previsões passadas contra os resultados' : 'Past forecasts against the results'}
          figure={
            <>
              <CheckScale checks={checks} locale={locale} />
              {scorecard && (
                <div className="border-b border-rule py-4">
                  <p className="text-[15px] font-semibold leading-[22px] text-ink">{pt ? 'Contra as casas de apostas' : 'Against the bookmakers'}</p>
                  <p className="mt-0.5 max-w-2xl text-[15px] leading-[22px] text-ink">{leadVerdictSentence(scorecard as unknown as ScorecardForCopy, locale)}</p>
                  <TextLink href="/desporto/liga/modelo" locale={locale} className="text-[15px]">{pt ? 'Ver comparação com o mercado' : 'Compare with the market'}</TextLink>
                </div>
              )}
            </>
          }
        >
          <p>{pt
            ? 'Corremos o modelo em épocas anteriores, só com os dados conhecidos em cada momento, para comparar o previsto com a tabela final.'
            : 'We re-ran the model on earlier seasons, using only what was known at each point, and checked the forecasts against the final table.'}</p>
          <p>{pt
            ? 'As probabilidades de despromoção e de pódio ainda não passaram por este teste.'
            : 'Relegation and top-three probabilities have not yet been checked this way.'}</p>
        </MethodStep>

        <MethodStep
          id={pt ? 'nao-sabe' : 'does-not-know'}
          title={pt ? 'O que o modelo não vê' : 'What the model misses'}
          figure={
            <LeftOut items={pt ? [
              { title: 'Quem entra em campo', text: 'Lesões, castigos e onzes iniciais ficam de fora.' },
              { title: 'Mercado de janeiro', text: 'O valor do plantel só entra uma vez por época, por isso uma venda a meio não mexe na força do clube.' },
              { title: 'Mudança de treinador', text: 'Um treinador novo só aparece nas previsões depois de os resultados mudarem.' },
              { title: 'Cansaço e motivação', text: 'Um jogo três dias depois das competições europeias conta como qualquer outro.' },
            ] : [
              { title: 'Team news', text: 'Injuries, suspensions and starting line-ups are not used.' },
              { title: 'January transfers', text: 'Each club gets one squad value per season, so a mid-season sale does not alter its rating.' },
              { title: 'A new manager', text: 'A change in the dugout reaches the forecasts only once results shift.' },
              { title: 'Fatigue and motivation', text: 'A league game three days after a European tie counts like any other.' },
            ]} />
          }
        >
          <p>{pt ? 'Nas simulações, cada clube mantém a mesma força até à última jornada.' : 'In the simulations, every club keeps the same strength to the final matchday.'}</p>
        </MethodStep>
        <Disclosure className="mb-14" summary={pt ? 'Os mesmos dados em gráficos e tabelas' : 'The same data as charts and tables'}>
          <div className="space-y-12 py-6">
            <DecayFigure prediction={prediction} locale={locale} />
            {own && <StrengthFigure prediction={prediction} locale={locale} />}
            {match && <GameFigure match={match} matchday={prediction.next_matchday.matchday} locale={locale} />}
            {samples && ownIndex >= 0 && samples.samples.length > 0 && <BandFigure samples={samples} team={team} now={now} locale={locale} />}
          </div>
        </Disclosure>
      </div>
    </>
  );
}
