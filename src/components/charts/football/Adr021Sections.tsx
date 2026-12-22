"use client";

import { PlayerRatingList } from "@/components/charts/football/PlayerRatingList";
import { formatDecimal, formatPosterior } from "@/lib/football-format";
import { withMinus } from "@/lib/typography";
import type { RatingEntry } from "@/lib/utils/player-ratings";
import type {
  ContestedCell,
  ContestedRatings,
  GkChannels,
  GkChannelRow,
} from "@/lib/utils/football-data-loader";

/**
 * The two sections added by the ADR-021 survey: contested-possession ability
 * for defenders and midfielders, and the three separately-published
 * goalkeeper axes.
 *
 * Labelling here is mandated by the ADR, not editorial choice: the duel
 * metric is "contested-possession ability" and never "defensive rating";
 * cross intervention is a rate, not "command of the area"; sweeping is a
 * style axis whose persistence is partly the defensive line; and no
 * composite of the goalkeeper axes may exist anywhere, this page included.
 */

interface Labels {
  player: string;
  interval: string;
  noInterval: string;
  showAll: (n: number) => string;
  movement: string;
  newEntry: string;
  playerPage: string;
  openPlayer: (name: string) => string;
  movedUp: (n: number) => string;
  movedDown: (n: number) => string;
  unmoved: string;
  valueWords: (value: string, lo: string | null, hi: string | null) => string;
}

function makeLabels(pt: boolean, intervalPct: number): Labels {
  return {
    player: pt ? "Jogador" : "Player",
    interval: pt ? `Intervalo ${intervalPct}%` : `${intervalPct}% interval`,
    noInterval: pt ? "sem intervalo" : "no interval",
    showAll: (n: number) =>
      pt ? `Ver a lista completa (${n})` : `Show the full list (${n})`,
    movement: pt ? "vs golos" : "vs goals",
    newEntry: pt ? "novo" : "new",
    playerPage: pt ? "Página do jogador" : "Player page",
    openPlayer: (name: string) =>
      pt ? `Abrir a página de ${name}` : `Open ${name}'s page`,
    // These lists show no movement column; the words are here for the type.
    movedUp: (n: number) => (pt ? `sobe ${n}` : `up ${n}`),
    movedDown: (n: number) => (pt ? `desce ${n}` : `down ${n}`),
    unmoved: pt ? "sem mudança" : "no change",
    valueWords: (value: string, lo: string | null, hi: string | null) =>
      lo !== null && hi !== null
        ? pt
          ? `${value}; intervalo de ${intervalPct}% de ${lo} a ${hi}`
          : `${value}; ${intervalPct}% interval from ${lo} to ${hi}`
        : pt
          ? `${value}; sem intervalo`
          : `${value}; no interval`,
  };
}

/* ------------------------------------------------------ contested possession */

/**
 * The rating list draws a diverging bar anchored at zero, so the value it
 * receives must be a DELTA against the reference level — an absolute
 * probability of 0.71 rendered there would read as "+0.71 above average",
 * which is a lie by chart. Percentage points against the positional mean;
 * the absolute rate lives in the expanded detail rows.
 */
function contestedEntries(cell: ContestedCell): RatingEntry[] {
  const mean = cell.positional_mean;
  return (cell.ranking ?? []).map((r) => ({
    key: `${cell.channel}|${cell.position}|${r.player_id}`,
    player: r.player,
    team: r.team,
    position: cell.position,
    rank: r.rank,
    value: (r.theta - mean) * 100,
    lo: (r.theta_lo - mean) * 100,
    hi: (r.theta_hi - mean) * 100,
    raw: (r.rate_raw - mean) * 100,
    pAbove: null,
    minutes: null,
    matches: r.matches,
    shots: null,
    goalsConceded: null,
    xgotFaced: null,
    goals: null,
    assists: null,
    goalsRank: null,
    rankChange: null,
  }));
}

export function ContestedSection({
  data,
  playerSlugs,
  locale = "pt",
}: {
  data: ContestedRatings;
  playerSlugs?: Record<string, string>;
  locale?: string;
}) {
  const pt = locale !== "en";
  const labels = makeLabels(pt, Math.round(data.interval_mass * 100));
  const int = (v: number) =>
    Math.round(v).toLocaleString(pt ? "pt-PT" : "en-GB");

  const cellTitle = (c: ContestedCell) => {
    const ch = c.channel === "aerial"
      ? pt ? "Duelos aéreos" : "Aerial duels"
      : pt ? "Duelos no chão" : "Ground duels";
    const pos = c.position === "D"
      ? pt ? "defesas" : "defenders"
      : pt ? "médios" : "midfielders";
    return `${ch}, ${pos}`;
  };

  const shipped = data.cells.filter((c) => c.ships && c.ranking?.length);

  return (
    <section className="mb-12 border-t border-rule pt-8">
      <h2 className="text-2xl md:text-[28px] mb-1">
        {pt ? "Posse disputada" : "Contested possession"}
      </h2>
      <p className="text-sm text-stone-500 mb-2 max-w-3xl leading-relaxed">
        {pt
          ? `A probabilidade de ganhar um duelo, aéreo ou no chão, estimada com as ${data.seasons.length} épocas do ficheiro. Aqui os defesas e os médios distinguem-se uns dos outros, porque cada duelo conta para quem o disputou e não para a equipa.`
          : `The probability of winning a duel, in the air or on the ground, estimated over the file’s ${data.seasons.length} seasons. Here defenders and midfielders can be told apart, because each duel counts for the player who contested it and not for the team.`}
      </p>
      <p className="border-t border-rule pt-2 text-xs leading-relaxed text-amber-800 mb-2 max-w-3xl">
        <strong className="font-semibold">{pt ? "Ressalva:" : "Caveat:"}</strong>{" "}
        {pt
          ? "os duelos são só uma parte de defender. Com os dados desta liga não se consegue medir quanto cada defesa pesa nos golos sofridos."
          : "duels are only one part of defending. With this league’s data it is not possible to measure how much each defender weighs on the goals conceded."}
      </p>
      <p className="text-xs text-stone-500 mb-5 max-w-3xl leading-relaxed">
        {pt
          ? "Juntamos todas as épocas porque uma sozinha não chega para distinguir jogadores, e um reforço demora cerca de duas a poder ser avaliado. Nos duelos aéreos dos defesas, a etiqueta de perfil (muita ou pouca solicitação aérea) separa centrais de laterais: compara dentro do mesmo perfil. As listas mostram só quem está na Liga esta época. Para saber quantos se distinguiriam só por acaso, baralhamos os duelos entre colegas do mesmo clube, época e posição e refazemos as contas."
          : "We pool every season because one is not enough to tell players apart, and a new signing takes about two before he can be rated. In defenders’ aerial duels, the profile tag (high or low aerial involvement) separates centre-backs from full-backs: compare within the same profile. The lists show only players in the league this season. To know how many would stand apart by chance, we shuffle the duels among team-mates of the same club, season and position and run the numbers again."}
      </p>

      {shipped.map((cell) => (
        <div key={`${cell.channel}-${cell.position}`} className="mb-8">
          <h3 className="text-sm text-stone-800 mb-1">
            {cellTitle(cell)}
          </h3>
          <p className="text-[11px] text-stone-500 mb-3">
            {pt
              ? `${cell.separable} de ${int(cell.n_players)} jogadores distinguem-se da média da posição. Só por acaso seriam ${cell.permutation_null.toLocaleString("pt-PT", { maximumFractionDigits: 2 })}.`
              : `${cell.separable} of ${int(cell.n_players)} players stand apart from the average for their position. Chance alone would give ${cell.permutation_null.toLocaleString("en-GB", { maximumFractionDigits: 2 })}.`}
          </p>
          <PlayerRatingList
            entries={contestedEntries(cell).slice(0, 8)}
            locale={locale}
            digits={1}
            metricHeader={
              pt
                ? "P(ganhar) vs média da posição"
                : "P(win) vs positional average"
            }
            valueHeader="p.p."
            playerSlugs={playerSlugs}
            initialCount={8}
            labels={labels}
            detailCells={(e) => [
              ...(() => {
                const row = cell.ranking?.find((r) => r.player === e.player);
                return row
                  ? [{
                      label: pt ? "P(ganhar o duelo)" : "P(win the duel)",
                      value: `${formatDecimal(row.theta * 100, pt ? "pt" : "en", 1)}%`,
                    }, {
                      label: pt ? "Taxa bruta" : "Raw rate",
                      value: `${formatDecimal(row.rate_raw * 100, pt ? "pt" : "en", 1)}%`,
                    }]
                  : [];
              })(),
              ...(e.matches !== null
                ? [{ label: pt ? "Jogos" : "Matches", value: int(e.matches) }]
                : []),
              ...(() => {
                const row = cell.ranking?.find((r) => r.player === e.player);
                return row?.role_cluster
                  ? [{
                      label: pt ? "Perfil" : "Profile",
                      value: row.role_cluster === "high_aerial"
                        ? pt ? "muita solicitação aérea (central)" : "high aerial involvement (CB-like)"
                        : pt ? "pouca solicitação aérea (lateral)" : "low aerial involvement (FB-like)",
                    }]
                  : [];
              })(),
              ...(() => {
                const row = cell.ranking?.find((r) => r.player === e.player);
                return row
                  ? [{
                      label: pt ? "Duelos (ganhos)" : "Duels (won)",
                      value: `${int(row.duels)} (${int(row.won)})`,
                    }]
                  : [];
              })(),
            ]}
          />
        </div>
      ))}

      <p className="text-[11px] text-stone-500 mt-2 leading-relaxed max-w-3xl">
        {pt
          ? `Épocas ${data.seasons[0]} a ${data.seasons[data.seasons.length - 1]}. Só publicamos uma lista que passe três critérios fixados antes: distinguir pelo menos três vezes mais jogadores do que o acaso, depender pouco da qualidade do clube (correlação abaixo de 0,3) e manter-se nos jogadores que mudaram de clube. A média da liga é 50%, porque cada duelo ganho é um duelo perdido por outro jogador.`
          : `Seasons ${data.seasons[0]} to ${data.seasons[data.seasons.length - 1]}. We only publish a list that meets three criteria set in advance: it tells apart at least three times as many players as chance would, it depends little on the club’s quality (correlation under 0.3), and it holds for players who changed clubs. The league average is 50%, because every duel won is one another player lost.`}
      </p>
    </section>
  );
}

/* ------------------------------------------------------- goalkeeper channels */

/**
 * Same delta rule as the contested list: the league-average rate is the
 * anchor, computed from the published rows themselves so no number is
 * assumed in the presentation layer.
 */
function gkEntries(rows: GkChannelRow[], scale: number, league: number): RatingEntry[] {
  return rows.map((r) => {
    const has = typeof (r as { implied?: number }).implied === "number";
    const implied = (r as { implied?: number; implied_lo?: number; implied_hi?: number });
    return {
      key: `gkch|${r.keeper_id}`,
      player: r.keeper,
      team: r.team,
      position: "G",
      rank: r.rank,
      value: has ? (implied.implied! - league) * scale : r.theta,
      lo: has ? (implied.implied_lo! - league) * scale : r.theta_lo,
      hi: has ? (implied.implied_hi! - league) * scale : r.theta_hi,
      raw: r.n > 0 ? (r.y / r.n - league) * scale : null,
      pAbove: r.p_above_average,
      minutes: r.minutes,
      matches: null,
      shots: null,
      goalsConceded: null,
      xgotFaced: null,
      goals: null,
      assists: null,
      goalsRank: null,
      rankChange: null,
    };
  });
}

/** League rate from the rows: total successes over total exposure. */
function leagueRate(rows: GkChannelRow[], perMinutes = false): number {
  const y = rows.reduce((s, r) => s + r.y, 0);
  const n = perMinutes
    ? rows.reduce((s, r) => s + r.minutes / 90, 0)
    : rows.reduce((s, r) => s + r.n, 0);
  return n > 0 ? y / n : 0;
}

export function GkChannelsSection({
  data,
  locale = "pt",
}: {
  data: GkChannels;
  locale?: string;
}) {
  const pt = locale !== "en";
  const labels = makeLabels(pt, Math.round(data.interval_mass * 100));
  const int = (v: number) =>
    Math.round(v).toLocaleString(pt ? "pt-PT" : "en-GB");
  const cross = data.channels.cross_intervention;
  const sweep = data.channels.sweeping;
  const stop = data.channels.shot_stopping;

  return (
    <section className="mb-12 border-t border-rule pt-8">
      <h2 className="text-2xl md:text-[28px] mb-1">
        {pt
          ? "Guarda-redes, em três métricas"
          : "Goalkeepers, on three metrics"}
      </h2>
      <p className="text-sm text-stone-500 mb-2 max-w-3xl leading-relaxed">
        {pt
          ? "Não damos uma nota única aos guarda-redes. De uma época para a outra, estas três métricas repetem-se de forma muito diferente (correlações entre 0,72 e abaixo de zero), e a média das três pareceria mais certa do que é."
          : "We do not give goalkeepers a single score. From one season to the next these three metrics repeat very differently (correlations from 0.72 to below zero), and an average of the three would look more certain than it is."}
      </p>

      {/* Axis 1: cross intervention — the separable one */}
      {cross.ships && cross.ranking && (
        <div className="mb-8">
          <h3 className="text-sm text-stone-800 mb-1">
            {pt ? "Intervenção em cruzamentos" : "Cross intervention"}
          </h3>
          <p className="text-xs text-stone-500 mb-1 max-w-3xl leading-relaxed">
            {pt
              ? `A percentagem de cruzamentos em que o guarda-redes sai para agarrar a bola ou afastá-la a punhos. Aqui distinguem-se da média ${cross.separable} de ${int(cross.n_fitted ?? cross.ranking.length)}; só por acaso seriam ${formatDecimal(cross.expected_false_positives, "pt", 1)}, porque num intervalo de 90% um em cada dez fica de fora. E a diferença é do guarda-redes, não do clube: dois da mesma equipa não se parecem um com o outro (correlação ${withMinus(formatDecimal(cross.teammate_r, "pt", 2))}). A lista mostra só quem está na Liga esta época.`
              : `The share of crosses where the keeper comes out to punch or catch the ball. Here ${cross.separable} of ${int(cross.n_fitted ?? cross.ranking.length)} stand apart from the average; chance alone would give ${formatDecimal(cross.expected_false_positives, "en", 1)}, because one in ten falls outside a 90% interval. And the difference belongs to the keeper, not the club: two keepers at the same club do not resemble each other (correlation ${withMinus(formatDecimal(cross.teammate_r, "en", 2))}). The list shows only keepers in the league this season.`}
          </p>
          <p className="text-[11px] text-stone-500 mb-2 max-w-3xl">
            {pt
              ? "A métrica não distingue um guarda-redes que agarra a bola de um que a afasta a punhos."
              : "The metric cannot tell a keeper who catches the ball from one who punches it away."}
          </p>
          {/* The ranked axis's own reliability, beside its list (audit
              VFA-M6): it separates within the sample but does not repeat
              from one season to the next. */}
          <p className="border-t border-rule pt-2 text-xs leading-relaxed text-amber-800 mb-3 max-w-3xl">
            <strong className="font-semibold">{pt ? "Ressalva:" : "Caveat:"}</strong>{" "}
            {pt
              ? `a ordem repete-se entre uma metade dos jogos e a outra (correlação ${withMinus(formatDecimal(cross.split_half, "pt", 2))}), mas não de uma época para a seguinte (correlação ${withMinus(formatDecimal(cross.season_to_season, "pt", 2))}). A lista diz o que aconteceu nestas épocas e não garante que se repita.`
              : `the order holds from one half of the matches to the other (correlation ${withMinus(formatDecimal(cross.split_half, "en", 2))}), but not from one season to the next (correlation ${withMinus(formatDecimal(cross.season_to_season, "en", 2))}). The list says what happened in these seasons and does not promise it will happen again.`}
          </p>
          <PlayerRatingList
            entries={gkEntries(
              cross.ranking, 100, leagueRate(cross.ranking),
            ).slice(0, 8)}
            locale={locale}
            digits={1}
            metricHeader={
              pt
                ? "Intervenção vs média da liga"
                : "Intervention vs league average"
            }
            valueHeader="p.p."
            initialCount={8}
            labels={labels}
            detailCells={(e) => [
              ...(() => {
                const row = cross.ranking?.find((r) => r.keeper === e.player) as
                  | (GkChannelRow & { implied?: number })
                  | undefined;
                return row?.implied !== undefined
                  ? [{
                      label: pt ? "Taxa de intervenção" : "Intervention rate",
                      value: `${formatDecimal(row.implied * 100, pt ? "pt" : "en", 1)}%`,
                    }]
                  : [];
              })(),
              ...(e.minutes !== null
                ? [{ label: pt ? "Minutos" : "Minutes", value: int(e.minutes) }]
                : []),
              ...(e.pAbove !== null
                ? [{
                    label: pt ? "Prob. acima da média" : "P(above average)",
                    value: formatPosterior(e.pAbove, pt ? "pt" : "en"),
                  }]
                : []),
            ]}
          />
          <p className="text-[11px] text-stone-500 mt-2 max-w-3xl leading-relaxed">
            {pt
              ? "Nenhum guarda-redes mudou de clube entre épocas seguidas com jogos suficientes, por isso não sabemos se leva isto consigo."
              : "No keeper changed clubs between consecutive seasons with enough matches, so we do not know whether he takes this with him."}
          </p>
        </div>
      )}

      {/* Axis 2: sweeping — a style, not a quality */}
      {sweep.ranking && (
        <div className="mb-8">
          <h3 className="text-sm text-stone-800 mb-1">
            {pt ? "Saídas da área (estilo)" : "Sweeping (a style)"}
          </h3>
          <p className="text-xs text-stone-500 mb-3 max-w-3xl leading-relaxed">
            {pt
              ? "Quantas vezes por 90 minutos o guarda-redes sai da área para cortar bolas nas costas da defesa. Mostra como joga, não se joga bem: cerca de um terço do que se repete de época para época vem da altura da linha defensiva do clube."
              : "How often per 90 minutes the keeper leaves the box to cut out balls behind the defence. It shows how he plays, not how well: about a third of what repeats from season to season comes from the height of the club’s defensive line."}
          </p>
          <PlayerRatingList
            entries={gkEntries(
              sweep.ranking, 1, leagueRate(sweep.ranking, true),
            ).slice(0, 8)}
            locale={locale}
            metricHeader={
              pt ? "Saídas por 90' vs média da liga" : "Sweeps per 90 vs league average"
            }
            valueHeader={pt ? "por 90" : "per 90"}
            initialCount={8}
            labels={labels}
            detailCells={(e) => [
              ...(() => {
                const row = sweep.ranking?.find((r) => r.keeper === e.player) as
                  | (GkChannelRow & { implied?: number })
                  | undefined;
                return row?.implied !== undefined
                  ? [{
                      label: pt ? "Saídas por 90'" : "Sweeps per 90",
                      value: formatDecimal(row.implied, pt ? "pt" : "en", 2),
                    }]
                  : [];
              })(),
              ...(e.minutes !== null
                ? [{ label: pt ? "Minutos" : "Minutes", value: int(e.minutes) }]
                : []),
            ]}
          />
        </div>
      )}

      {/* Axis 3: shot-stopping — the properly-powered null */}
      <div className="mb-2">
        <h3 className="text-sm text-stone-800 mb-1">
          {pt ? "Defesa de remates" : "Shot-stopping"}
        </h3>
        {stop.ships && stop.ranking ? (
          <PlayerRatingList
            entries={gkEntries(stop.ranking, 1, 0)}
            locale={locale}
            metricHeader={pt ? "Golos evitados" : "Goals prevented"}
            valueHeader="θ"
            initialCount={8}
            labels={labels}
          />
        ) : (
          <div className="max-w-3xl border-t border-rule pt-2">
            <p className="text-xs text-amber-800 leading-relaxed">
              {/* Counts come from the feed — the fitted panel grows as
                  seasons accumulate, and a hardcoded 47 would silently rot. */}
              {pt
                ? `${int(stop.separable)} de ${int(stop.n_fitted ?? 0)} guarda-redes se distinguem da média em ${data.seasons.length} épocas de remates (cerca de ${int(stop.mean_sot_faced ?? 0)} por guarda-redes). As diferenças na defesa de remates existem, mas são pequenas demais para os ordenar com confiança, por isso não publicamos a lista.`
                : `${int(stop.separable)} of ${int(stop.n_fitted ?? 0)} keepers stand apart from the average over ${data.seasons.length} seasons of shots (about ${int(stop.mean_sot_faced ?? 0)} per keeper). Differences in shot-stopping exist, but they are too small to rank keepers with confidence, so we do not publish the list.`}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
