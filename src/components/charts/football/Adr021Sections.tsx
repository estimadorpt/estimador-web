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
      pt ? `Ver todos (${n})` : `Show all (${n})`,
    movement: pt ? "vs golos" : "vs goals",
    newEntry: pt ? "novo" : "new",
    playerPage: pt ? "Ficha do jogador" : "Player profile",
    openPlayer: (name: string) =>
      pt ? `Abrir ficha de ${name}` : `Open ${name}’s profile`,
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
    if (pt) {
      const ch = c.channel === "aerial" ? "Duelos aéreos" : "Duelos no chão";
      const pos = c.position === "D" ? "dos defesas" : "dos médios";
      return `${ch} ${pos}`;
    }
    const pos = c.position === "D" ? "Defenders" : "Midfielders";
    const ch = c.channel === "aerial" ? "in aerial duels" : "in ground duels";
    return `${pos} ${ch}`;
  };

  const shipped = data.cells.filter((c) => c.ships && c.ranking?.length);

  return (
    <section className="mb-12 border-t border-rule pt-8">
      <h2 className="text-2xl md:text-[28px] mb-1">
        {pt ? "Posse disputada" : "Contested possession"}
      </h2>
      <p className="text-sm text-stone-500 mb-2 max-w-3xl leading-relaxed">
        {pt
          ? `Mede a probabilidade de ganhar um duelo aéreo ou no chão, estimada com ${data.seasons.length} épocas. Cada duelo conta para o jogador e não para a equipa, o que permite separar defesas e médios.`
          : `Measures the probability of winning an aerial or ground duel, estimated across ${data.seasons.length} seasons. Each duel belongs to the player rather than the team, allowing defenders and midfielders to be separated.`}
      </p>
      <p className="border-t border-rule pt-2 text-xs leading-relaxed text-amber-800 mb-2 max-w-3xl">
        {pt
          ? "Os duelos são só uma parte de defender. Os dados da Liga não permitem medir quanto cada defesa reduz os golos sofridos."
          : "Duels are only one part of defending. League data cannot measure how much each defender cuts goals conceded."}
      </p>
      <p className="text-xs text-stone-500 mb-5 max-w-3xl leading-relaxed">
        {pt
          ? "Uma época não basta para distinguir jogadores. Um reforço precisa de cerca de duas épocas antes de poder ser avaliado. Nos duelos aéreos dos defesas, compara dentro do mesmo perfil (central ou lateral). As listas incluem só quem joga na Liga esta época. Para saber quantos jogadores se distinguiriam só por acaso, baralhamos os duelos entre colegas do mesmo clube, da mesma época e da mesma posição."
          : "One season is not enough to tell players apart. A new signing needs about two seasons before he can be rated. In defenders’ aerial duels, compare within the same profile (centre-back or full-back). The lists include only players in the league this season. To find out how many players would stand apart by chance alone, we shuffle duels among team-mates from the same club, season and position."}
      </p>

      {shipped.map((cell) => (
        <div key={`${cell.channel}-${cell.position}`} className="mb-8">
          <h3 className="text-sm text-stone-800 mb-1">
            {cellTitle(cell)}
          </h3>
          <p className="text-[11px] text-stone-500 mb-3">
            {pt
              ? `${cell.separable} de ${int(cell.n_players)} jogadores distinguem-se da média da posição; só por acaso seriam ${cell.permutation_null.toLocaleString("pt-PT", { maximumFractionDigits: 2 })}.`
              : `${cell.separable} of ${int(cell.n_players)} players stand apart from the positional average; chance alone would give ${cell.permutation_null.toLocaleString("en-GB", { maximumFractionDigits: 2 })}.`}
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
                        ? pt ? "muita solicitação aérea (central)" : "high aerial load (centre-back)"
                        : pt ? "pouca solicitação aérea (lateral)" : "low aerial load (full-back)",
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
          ? `Épocas ${data.seasons[0]} a ${data.seasons[data.seasons.length - 1]}. Só publicamos listas que separem pelo menos três vezes mais jogadores do que o acaso, tenham correlação abaixo de 0,3 com a qualidade do clube e se mantenham em quem mudou de clube. A média da Liga é 50%, porque cada duelo ganho é perdido por outro jogador.`
          : `Seasons ${data.seasons[0]} to ${data.seasons[data.seasons.length - 1]}. A list is published only if it separates at least three times as many players as chance, correlates below 0.3 with club quality and holds for players who changed clubs. The league average is 50%, as every duel won is lost by someone else.`}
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
          ? "Guarda-redes"
          : "Goalkeepers"}
      </h2>
      <p className="text-sm text-stone-500 mb-2 max-w-3xl leading-relaxed">
        {pt
          ? "Os guarda-redes têm três métricas separadas, sem nota única. De época para época repetem-se de forma muito desigual, com correlações entre 0,72 e valores negativos. Juntá-las daria uma falsa certeza."
          : "Goalkeepers have three separate metrics, with no single score. Season-to-season repeatability varies widely, with correlations from 0.72 down to below zero, so combining them would look more certain than it is."}
      </p>

      {/* Axis 1: cross intervention — the separable one */}
      {cross.ships && cross.ranking && (
        <div className="mb-8">
          <h3 className="text-sm text-stone-800 mb-1">
            {pt ? "Intervenção em cruzamentos" : "Cross intervention"}
          </h3>
          <p className="text-xs text-stone-500 mb-2 max-w-3xl leading-relaxed">
            {pt
              ? `Mede a percentagem de cruzamentos em que o guarda-redes sai para agarrar ou afastar a bola a punhos, sem distinguir as duas ações. Distinguem-se da média ${cross.separable} de ${int(cross.n_fitted ?? cross.ranking.length)}, quando só por acaso seriam ${formatDecimal(cross.expected_false_positives, "pt", 1)} num intervalo de 90%. A diferença vem do guarda-redes e não do clube, já que colegas de equipa não se parecem (correlação ${withMinus(formatDecimal(cross.teammate_r, "pt", 2))}). A lista mostra só quem joga na Liga esta época.`
              : `Measures the share of crosses where the keeper comes out to catch or punch the ball, without distinguishing between the two. ${cross.separable} of ${int(cross.n_fitted ?? cross.ranking.length)} stand apart from the average, against ${formatDecimal(cross.expected_false_positives, "en", 1)} expected by chance outside a 90% interval. The difference belongs to the keeper rather than the club, as club-mates do not resemble each other (correlation ${withMinus(formatDecimal(cross.teammate_r, "en", 2))}). Only keepers in the league this season are listed.`}
          </p>
          {/* The ranked axis's own reliability, beside its list (audit
              VFA-M6): it separates within the sample but does not repeat
              from one season to the next. */}
          <p className="border-t border-rule pt-2 text-xs leading-relaxed text-amber-800 mb-3 max-w-3xl">
            {pt
              ? `A ordem mantém-se entre metades dos jogos (correlação ${withMinus(formatDecimal(cross.split_half, "pt", 2))}), mas não de uma época para a seguinte (correlação ${withMinus(formatDecimal(cross.season_to_season, "pt", 2))}). Descreve o que aconteceu nestas épocas e não garante repetição.`
              : `The order holds between halves of the matches (correlation ${withMinus(formatDecimal(cross.split_half, "en", 2))}), but not from one season to the next (correlation ${withMinus(formatDecimal(cross.season_to_season, "en", 2))}). It describes these seasons without promising the same order next year.`}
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
              ? "Nenhum guarda-redes mudou de clube entre épocas seguidas com jogos suficientes para testar se mantém este padrão noutro plantel."
              : "No keeper changed clubs between consecutive seasons with enough matches to test whether this carries over."}
          </p>
        </div>
      )}

      {/* Axis 2: sweeping — a style, not a quality */}
      {sweep.ranking && (
        <div className="mb-8">
          <h3 className="text-sm text-stone-800 mb-1">
            {pt ? "Saídas da área" : "Sweeping"}
          </h3>
          <p className="text-xs text-stone-500 mb-3 max-w-3xl leading-relaxed">
            {pt
              ? "Mede estilo de jogo, não qualidade. Conta quantas vezes por 90 minutos o guarda-redes sai da área para cortar bolas nas costas da defesa; cerca de um terço do que se repete de época para época depende da altura da linha defensiva do clube."
              : "A measure of style, not quality. It counts how often per 90 minutes a keeper leaves the box to clear balls behind the defence; about a third of what repeats across seasons comes from the height of the club’s defensive line."}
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
                ? `${int(stop.separable)} de ${int(stop.n_fitted ?? 0)} guarda-redes ${stop.separable === 1 ? "distingue-se" : "distinguem-se"} da média em ${data.seasons.length} épocas de remates (cerca de ${int(stop.mean_sot_faced ?? 0)} por guarda-redes). As diferenças existem, mas são demasiado pequenas para os ordenar com confiança. Por isso, não publicamos lista.`
                : `${int(stop.separable)} of ${int(stop.n_fitted ?? 0)} keepers ${stop.separable === 1 ? "stands" : "stand"} apart from the average across ${data.seasons.length} seasons of shots (about ${int(stop.mean_sot_faced ?? 0)} per keeper). Differences exist, but they are too small to rank reliably, so no list is published.`}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
