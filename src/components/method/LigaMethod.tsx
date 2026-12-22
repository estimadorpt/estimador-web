import { IntervalBand, Ruler, onScale } from '@/components/instrument';
import { ChartTable } from '@/components/viz/ChartTable';
import { TextLink } from '@/components/brand/TextLink';
import { distinctTeamColors, OUTCOME_TONES, teamDisplayName, teamPhoneName, teamWithArticle } from '@/lib/config/football';
import { formatDecimal, formatInteger, formatPercent, formatReadingTime, matchLabel } from '@/lib/football-format';
import { leadVerdictSentence, TITLE_CALIBRATION, type ScorecardForCopy } from '@/lib/football-model-evaluation';
import { hundredths, monthWeights, packSeason, pointsHistogram, strengthRows } from '@/lib/method-liga';
import type { loadLigaMarketScorecard, loadLigaSamples } from '@/lib/utils/football-data-loader';
import type { LigaPrediction } from '@/types/football';
import { CheckScale, LeftOut, MethodPath, MethodStep, StepFigure, type Check } from './parts';
import { SeasonMachine } from './SeasonMachine';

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
      title={pt ? 'Quanto conta um jogo, conforme o mês em que foi jogado' : 'How much a game counts, by the month it was played'}
      source={pt ? 'Peso no modelo de um jogo a meio de cada mês, face a um jogo de hoje. Agosto a maio de cada época.' : 'Weight in the model of a game in the middle of each month, against one played today. August to May of each season.'}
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
      title={pt ? 'Golos de cada clube, em vezes o clube médio da Liga' : 'Each club’s goals, as a multiple of the average Liga club'}
      source={pt
        ? `Estimativa central do modelo na previsão de ${formatReadingTime(prediction.timestamp, locale)}, contra o mesmo adversário e sem o fator casa. Barra preta: melhor do que a média. Cinzenta: pior.`
        : `The model’s central estimate in the forecast of ${formatReadingTime(prediction.timestamp, locale)}, against the same opponent and without home advantage. Black bar: better than average. Grey: worse.`}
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
      title={`${matchLabel(teamDisplayName(match.home), teamDisplayName(match.away))}, ${pt ? `jornada ${matchday}, jogado 100 vezes` : `matchday ${matchday}, played 100 times`}`}
      source={pt ? 'Probabilidades publicadas para o jogo, arredondadas a 100 quadrados.' : 'The published probabilities for the game, rounded to 100 squares.'}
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
      title={pt ? `Pontos finais ${teamWithArticle(team, 'de')} em ${samples.samples.length} épocas simuladas` : `${name}’s final points in ${samples.samples.length} simulated seasons`}
      source={pt
        ? `Barras: ${samples.samples.length} épocas tiradas das ${formatInteger(samples.n_sims, locale)}. Faixa: calculada com todas. Quadrado preto: os pontos de hoje.`
        : `Bars: ${samples.samples.length} seasons drawn from the ${formatInteger(samples.n_sims, locale)}. Band: worked out from all of them. Black square: today’s points.`}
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
        {pt ? <>Entre <b className="tnum">{lo}</b> e <b className="tnum">{hi}</b> pontos em 90% das simulações; o valor do meio é <b className="tnum">{md}</b>.</> : <>Between <b className="tnum">{lo}</b> and <b className="tnum">{hi}</b> points in 90% of the simulations; the middle value is <b className="tnum">{md}</b>.</>}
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

  let machine = null;
  if (samples && samples.samples.length > 0) {
    const champions = samples.samples.map(s => s.pos.indexOf(1));
    const ranked = [...new Set(champions)].sort((a, b) => samples.p_champion[b] - samples.p_champion[a]);
    const colours = distinctTeamColors(ranked.map(i => samples.teams[i]));
    machine = (
      <SeasonMachine
        seasons={samples.samples.map(packSeason)}
        teams={samples.teams.map(teamPhoneName)}
        outcomes={ranked.map(i => ({ name: teamPhoneName(samples.teams[i]), color: colours[samples.teams[i]], published: formatPercent(samples.p_champion[i], locale) }))}
        winners={champions.map(c => ranked.indexOf(c))}
        sims={sims}
        locale={locale}
      />
    );
  }

  const calibration = scorecard?.calibration ?? null;
  const t = TITLE_CALIBRATION;
  const pct = (v: number, digits = 0) => `${formatDecimal(v * 100, locale, digits)}%`;
  const checks: Check[] = [];
  if (calibration) checks.push({
    label: pt ? 'O total de pontos cai dentro da margem' : 'The points total lands inside the margin',
    said: calibration.interval_mass * 100,
    happened: calibration.coverage * 100,
    saidText: pct(calibration.interval_mass),
    happenedText: pct(calibration.coverage, 1),
    note: pt
      ? `${calibration.n_seasons} épocas, de ${calibration.first_season} a ${calibration.last_season}, revistas em ${calibration.checkpoints.length} momentos cada. A margem cumpre o que promete.`
      : `${calibration.n_seasons} seasons, ${calibration.first_season} to ${calibration.last_season}, checked at ${calibration.checkpoints.length} points in each. The margin does what it says.`,
  });
  checks.push({
    label: pt ? `Quem lidera por ${t.leadPoints} ou mais pontos é campeão` : `A leader by ${t.leadPoints} points or more wins the title`,
    said: t.modelMeanClean * 100,
    happened: t.leadersWonClean * 100,
    saidText: pct(t.modelMeanClean),
    happenedText: pct(t.leadersWonClean),
    note: pt
      ? `${t.cellsClean} momentos em ${t.cellsSeasons} épocas, poucos e não independentes. O modelo é cauteloso de mais com quem vai à frente, e ainda não sabemos corrigi-lo.`
      : `${t.cellsClean} moments in ${t.cellsSeasons} seasons, few and not independent. The model is too cautious about whoever is in front, and we do not yet know how to fix it.`,
  });

  const steps = {
    games: pt ? 'os-jogos' : 'the-games', strengths: pt ? 'as-forcas' : 'the-strengths', game: pt ? 'um-jogo' : 'one-game',
    season: pt ? 'a-epoca' : 'the-season', margin: pt ? 'a-margem' : 'the-margin',
  };

  return (
    <>
      <MethodPath
        label={pt ? 'Os passos do modelo' : 'The model’s steps'}
        stops={[
          { href: `#${steps.games}`, figure: pt ? '4 épocas' : '4 seasons', label: pt ? 'de jogos entram no modelo' : 'of games go into the model' },
          ...(own ? [{ href: `#${steps.strengths}`, figure: `${x(own.scored)}×`, label: pt ? `os golos de um clube médio, ${teamDisplayName(team)}` : `an average club’s goals, ${teamDisplayName(team)}` }] : []),
          ...(match ? [{ href: `#${steps.game}`, figure: formatPercent(match.home === team ? match.p_home : match.away === team ? match.p_away : match.p_home, locale), label: pt ? `de ganhar o próximo jogo` : `to win the next game` }] : []),
          { href: `#${steps.season}`, figure: sims, label: pt ? 'épocas jogadas até ao fim' : 'seasons played to the end' },
          { href: `#${steps.margin}`, figure: formatPercent(p, locale), label: pt ? 'dessas épocas acabam com o título' : 'of those seasons end with the title' },
        ]}
      />

      <div className="mt-10">
        <MethodStep id={steps.games} n={1} title={pt ? 'Os jogos recentes contam mais' : 'Recent games count for more'} figure={<DecayFigure prediction={prediction} locale={locale} />}>
          <p>{pt
            ? 'De cada jogo tiramos dois sinais: os golos, e os remates à baliza, que dizem mais sobre quem mandou no jogo do que um 1–0.'
            : 'We take two signals from each game: the goals, and the shots on target, which say more about who ran the game than a 1–0 does.'}</p>
          <p>{pt
            ? 'Entram as últimas quatro épocas da Primeira Liga e da Liga 2, para que os clubes promovidos cheguem com historial. Um jogo de há cerca de 23 meses conta metade de um de hoje.'
            : 'The last four seasons of the Primeira Liga and Liga 2 go in, so promoted clubs arrive with a record. A game from about 23 months ago counts for half of one played today.'}</p>
        </MethodStep>

        {own && (
          <MethodStep id={steps.strengths} n={2} title={pt ? 'De cada clube ficam dois números' : 'Each club comes down to two numbers'} figure={<StrengthFigure prediction={prediction} locale={locale} />}>
            <p>{pt
              ? `Um para o ataque e outro para a defesa. ${cap(teamWithArticle(team))} marca ${x(own.scored)} vezes os golos de um clube médio da Liga e sofre ${x(own.conceded)} vezes.`
              : `One for attack and one for defence. ${teamDisplayName(team)} score ${x(own.scored)} times an average Liga club’s goals and concede ${x(own.conceded)} times as many.`}</p>
            <p>{pt
              ? 'O ponto de partida é o valor do plantel em cada época. Os resultados puxam cada clube para cima ou para baixo a partir daí, e tudo é estimado de novo a cada previsão.'
              : 'The starting point is each season’s squad value. Results pull each club up or down from there, and everything is estimated again for every forecast.'}</p>
          </MethodStep>
        )}

        {match && (
          <MethodStep id={steps.game} n={3} title={pt ? 'Duas forças dão um jogo' : 'Two strengths make a game'} figure={<GameFigure match={match} matchday={prediction.next_matchday.matchday} locale={locale} />}>
            <p>{pt
              ? 'O ataque de um clube contra a defesa do outro, mais a vantagem de jogar em casa, dá os golos esperados de cada lado. Desses golos sai a probabilidade de cada resultado.'
              : 'One club’s attack against the other’s defence, plus home advantage, gives the goals to expect from each side. From those comes the probability of each result.'}</p>
            <p>{pt
              ? 'Nenhum resultado fica de fora: a surpresa tem os seus quadrados, e há de sair algumas vezes.'
              : 'No result is ruled out: the upset has its squares, and some of the time it will come up.'}</p>
          </MethodStep>
        )}

        {machine && (
          <MethodStep id={steps.season} n={4} title={pt ? 'A percentagem é uma contagem' : 'The percentage is a count'} figure={machine}>
            <p>{pt
              ? `Jogamos todos os jogos que faltam até ao fim, ${sims} vezes, e contamos quem acaba em primeiro. É só isso que a probabilidade de título quer dizer.`
              : `We play every remaining game to the end, ${sims} times, and count who finishes first. That is all a title probability means.`}</p>
            <p>{pt
              ? `Experimenta. As ${samples!.samples.length} épocas que vês aqui são do próprio modelo: com poucas, a contagem salta; com muitas, aproxima-se do número que publicamos.`
              : `Try it. The ${samples!.samples.length} seasons here are the model’s own: with a few, the count jumps about; with many, it settles near the figure we publish.`}</p>
          </MethodStep>
        )}

        {samples && ownIndex >= 0 && samples.samples.length > 0 && (
          <MethodStep id={steps.margin} n={5} title={pt ? 'A faixa amarela apanha 90% das épocas' : 'The yellow band holds 90% of the seasons'} figure={<BandFigure samples={samples} team={team} now={now} locale={locale} />}>
            <p>{pt
              ? 'As mesmas épocas dão os pontos finais de cada clube. Tiramos os 5% mais baixos e os 5% mais altos, e o que sobra é a margem que vês na classificação prevista.'
              : 'The same seasons give each club’s final points. We take off the lowest 5% and the highest 5%, and what is left is the margin you see in the predicted table.'}</p>
            <p>{pt ? 'Uma em cada dez vezes, o total acaba fora dela. Tem de ser assim, ou a margem seria larga de mais.' : 'One time in ten, the total ends up outside it. It has to, or the margin would be too wide.'}</p>
          </MethodStep>
        )}

        <MethodStep
          id={pt ? 'verificado' : 'checked'}
          title={pt ? 'O que prometemos e o que aconteceu' : 'What we promised and what happened'}
          figure={
            <>
              <CheckScale checks={checks} locale={locale} />
              {scorecard && (
                <div className="border-b border-rule py-4">
                  <p className="text-[15px] font-semibold leading-[22px] text-ink">{pt ? 'Jogo a jogo, contra as casas de apostas' : 'Game by game, against the bookmakers'}</p>
                  <p className="mt-0.5 max-w-2xl text-[15px] leading-[22px] text-ink">{leadVerdictSentence(scorecard as unknown as ScorecardForCopy, locale)}</p>
                  <TextLink href="/desporto/liga/modelo" locale={locale} className="text-[15px]">{pt ? 'Ver a comparação com o mercado' : 'See the comparison with the market'}</TextLink>
                </div>
              )}
            </>
          }
        >
          <p>{pt
            ? 'Refizemos as previsões de épocas passadas só com o que se sabia em cada momento, e comparámos com o fim.'
            : 'We remade the forecasts of past seasons with only what was known at each point, and compared them with the end.'}</p>
          <p>{pt
            ? 'As probabilidades de despromoção e de pódio ainda não foram verificadas desta forma.'
            : 'The relegation and top-three probabilities have not been checked this way yet.'}</p>
        </MethodStep>

        <MethodStep
          id={pt ? 'nao-sabe' : 'does-not-know'}
          title={pt ? 'O que o modelo não vê' : 'What the model does not see'}
          figure={
            <LeftOut items={pt ? [
              { title: 'Quem joga', text: 'Lesões, castigos e onzes iniciais não entram.' },
              { title: 'O mercado de janeiro', text: 'O valor do plantel é o da época; uma venda a meio não muda a força do clube.' },
              { title: 'O treinador novo', text: 'Só conta quando os resultados mudarem.' },
              { title: 'O cansaço e a motivação', text: 'Um jogo três dias depois da Europa vale o mesmo que outro qualquer.' },
            ] : [
              { title: 'Who plays', text: 'Injuries, suspensions and line-ups are left out.' },
              { title: 'The January window', text: 'The squad value is the season’s; a mid-season sale does not change the club’s strength.' },
              { title: 'The new manager', text: 'Counts only once the results change.' },
              { title: 'Tiredness and motivation', text: 'A game three days after a European one counts like any other.' },
            ]} />
          }
        >
          <p>{pt ? 'Cada clube tem uma só força até ao fim da época. Se sabes algo desta lista que mude um jogo, sabes mais do que o modelo.' : 'Each club has a single strength to the end of the season. If you know something on this list that changes a game, you know more than the model.'}</p>
        </MethodStep>
      </div>
    </>
  );
}
