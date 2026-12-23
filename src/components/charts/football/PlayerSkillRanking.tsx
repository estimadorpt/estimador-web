"use client";

import { formatInteger } from "@/lib/football-format";
import { PLAYER_MARKS } from "@/components/charts/football/player-marks";
import { BRAND } from "@/lib/brand";

import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { Link } from "@/i18n/routing";
import {
  ligaTeamColors,
  ligaTeamShortNames,
  teamDisplayName,
  teamLogoSrc,
} from "@/lib/config/football";
import { positionCodeEn, positionCodePt } from "@/lib/i18n/football-labels";

export interface PlayerSkillEntry {
  rank: number;
  player: string;
  team: string;
  position: string;
  minutes: number;
  matches: number;
  goals: number;
  goals_per_90: number;
  sar: number;
  skill_lo: number;
  skill_hi: number;
  xg_skill_per_90?: number;
  p_above_replacement?: number;
  last_season?: string;
}

export interface PlayerSkillMover {
  player: string;
  team: string;
  from_season: string;
  to_season: string;
  delta: number;
  delta_ref_sd: number;
  sar_from: number;
  sar_to: number;
  goals_from: number;
  goals_to: number;
}

export interface PlayerSkillData {
  season: string;
  model: string;
  metric: string;
  metric_label: string;
  /** Posterior interval mass as a fraction (0.9). Older feeds omit it. */
  interval_mass?: number;
  generated_from: {
    n_players: number;
    n_observations: number;
    min_minutes: number;
    seasons: string[];
    max_rhat?: number;
    divergences?: number;
  };
  movers_note?: string;
  movers?: PlayerSkillMover[];
  players: PlayerSkillEntry[];
}

interface PlayerSkillRankingProps {
  data: PlayerSkillData;
  locale?: string;
  /** Clubs playing in the current season — used to flag stale club labels. */
  currentTeams?: string[];
  /** Player names currently unavailable (injury/suspension). */
  unavailable?: Record<string, string>;
  /** Player name → player-page slug. Rows without a slug stay unlinked. */
  playerSlugs?: Record<string, string>;
}

// Single-hue magnitude ramp — identity is carried by the logo + club chip,
// so the bar stays one colour and lengths stay comparable across rows.
const BAR = PLAYER_MARKS.bar; // stone-900
// The interval carries the uncertainty: stone-400, 3:1 on paper (A11Y3-10).
const BAR_SOFT = PLAYER_MARKS.whisker;
const BAR_INSIDE = PLAYER_MARKS.zero; // stone-300 — interval, over the dark bar

export function PlayerSkillRanking({
  data,
  locale = "pt",
  currentTeams,
  unavailable,
  playerSlugs,
}: PlayerSkillRankingProps) {
  const pt = locale !== "en";
  const [showAll, setShowAll] = useState(false);
  const [openRank, setOpenRank] = useState<number | null>(null);

  if (!data?.players?.length) return null;

  const teamSet = currentTeams && currentTeams.length ? new Set(currentTeams) : null;
  const players = data.players;
  const hasUnavailable = players.some((p) => unavailable?.[p.player]);
  const hasPages = players.some((p) => playerSlugs?.[p.player]);
  const visible = showAll ? players : players.slice(0, 15);
  const maxHi = Math.max(...players.map((p) => p.skill_hi), 0.1);

  const nf = (v: number, d = 2) =>
    v.toLocaleString(pt ? "pt-PT" : "en-GB", {
      minimumFractionDigits: d,
      maximumFractionDigits: d,
    }).replace(/^-/, "\u2212");
  // Grouped like every other count on the site ("3 677", audit FA2-12).
  const int = (v: number) => formatInteger(Math.round(v), pt ? "pt" : "en");

  // Read the interval mass from the feed. This was hardcoded to 94% while the
  // model published 90%, so never reintroduce a literal here.
  const ivPct = Math.round((data.interval_mass ?? 0.9) * 100);

  const t = {
    title: pt
      ? "Melhores finalizadores segundo o modelo"
      : "Top finishers in the model",
    intro: pt
      ? `Modelo bayesiano ajustado a ${int(
          data.generated_from.n_observations
        )} atuações desde ${data.generated_from.seasons[0]}. Mede golos por 90 minutos acima de um jogador de substituição, ajustados a minutos, adversário, fator casa e posição. Como avalia apenas finalização, guarda-redes e defesas ficam no mínimo da escala. Na prática, é uma lista de avançados.`
      : `Bayesian model fitted on ${int(
          data.generated_from.n_observations
        )} appearances since ${data.generated_from.seasons[0]}. It estimates goals per 90 minutes above a replacement-level player, adjusted for minutes, opponent, home advantage and position. Because it measures finishing only, goalkeepers and defenders sit at the floor, making this a list of forwards in practice.`,
    metric: pt ? "Golos/90 acima do substituto" : "Goals/90 above replacement",
    rangeHint: pt
      ? `A barra mostra a estimativa central e a linha fina marca o intervalo de credibilidade de ${ivPct}%, que alarga quando há poucos minutos.`
      : `The bar shows the central estimate and the thin line marks the ${ivPct}% credible interval, which widens with fewer minutes.`,
    showAll: pt
      ? `Ver todos (${players.length})`
      : `Show all (${players.length})`,
    showLess: pt ? "Mostrar top 15" : "Show top 15",
    minutes: pt ? "minutos" : "minutes",
    goals: pt ? "golos" : "goals",
    matches: pt ? "jogos" : "matches",
    perNinety: pt ? "golos/90 reais" : "actual goals/90",
    interval: pt ? `intervalo ${ivPct}%` : `${ivPct}% interval`,
    playerPage: pt ? "Ficha do jogador" : "Player profile",
    legendPage: pt
      ? "A seta à direita abre a ficha do jogador, com o intervalo e o histórico por época."
      : "The arrow on the right opens the player’s profile, with his interval and season history.",
    openPlayer: (name: string) =>
      pt ? `Abrir ficha de ${name}` : `Open ${name}’s profile`,
    notInLeague: pt ? `fora da Liga ${data.season}` : `not in Liga ${data.season}`,
    out: pt ? "indisponível" : "unavailable",
    legendOut: pt
      ? "Indisponível de momento. Toca no jogador para ver o motivo."
      : "Currently unavailable. Tap the player to see why.",
    footnote: pt
      ? `O clube indicado é o da época ${data.season}; os dados cobrem as épocas ${data.generated_from.seasons[0]} a ${
          data.generated_from.seasons[data.generated_from.seasons.length - 1]
        }. Mínimo de ${int(
          data.generated_from.min_minutes
        )} minutos para entrar na lista (${int(data.generated_from.n_players)} jogadores elegíveis).`
      : `The club shown beside each player is his ${data.season} club. Data covers the ${data.generated_from.seasons[0]} to ${
          data.generated_from.seasons[data.generated_from.seasons.length - 1]
        } seasons. Minimum ${int(
          data.generated_from.min_minutes
        )} minutes to qualify (${int(data.generated_from.n_players)} eligible players).`,
    hubLink: pt
      ? "Ver todas as métricas de jogadores"
      : "See all player metrics",
    hubHint: pt
      ? "Esta lista mede apenas finalização. Cada posição tem a sua métrica e a sua escala."
      : "This list measures finishing only. Each position has its own metric and scale.",
    moversTitle: pt ? "Os dados não mostram evolução entre épocas" : "The data show no change between seasons",
    moversBody: pt
      ? `O modelo também estimou a variação do talento de época para época ao longo de ${data.generated_from.seasons.length} épocas. Mesmo a maior variação medida fica muito abaixo da margem de erro. Não há sinal de que alguém tenha melhorado a finalizar. As boas fases costumam ser variação normal nos golos.`
      : `The model also estimated how much each player’s skill shifted across ${data.generated_from.seasons.length} seasons. Even the largest measured change sits well inside its margin of error. There is no evidence that anyone genuinely improved at finishing. Hot streaks are usually normal goal variation.`,
    biggest: pt ? "Maior variação medida" : "Largest measured change",
    vsError: pt ? "margem de erro" : "margin of error",
  };

  const posLabel = (p: string) => (pt ? positionCodePt[p] : positionCodeEn[p]) ?? p;
  const topMover = data.movers?.[0];

  return (
    <div>
      <h2 className="text-2xl md:text-[28px] mb-1">{t.title}</h2>
      <p className="text-sm text-stone-500 mb-3 max-w-3xl leading-relaxed">{t.intro}</p>

      {/* One number cannot rank a keeper against a striker; the hub carries
          the position-specific metrics and the reason there are several. */}
      <div className="mb-6 max-w-3xl">
        <Link
          href="/desporto/liga/jogadores"
          locale={locale}
          className="inline-flex items-center gap-1 text-xs font-medium text-ink hover:text-ink-dark"
        >
          {t.hubLink}
          <ChevronRight className="w-3 h-3" />
        </Link>
        <p className="text-[11px] text-stone-500 mt-1 leading-relaxed">{t.hubHint}</p>
      </div>

      {/* Column header */}
      <div className="flex items-center gap-2 mb-2 pb-2 border-b border-stone-200">
        <div className="w-6 flex-shrink-0" />
        <div className="w-32 sm:w-52 flex-shrink-0 text-[12px] font-semibold text-graphite">
          {pt ? "Jogador" : "Player"}
        </div>
        <div className="flex-1 text-[12px] font-semibold text-graphite">
          {t.metric}
        </div>
        <div className="w-12 sm:w-16 flex-shrink-0 text-right text-[12px] font-semibold text-graphite">
          SAR
        </div>
        {/* Keeps the header aligned with the per-row link column */}
        <div className="w-11 flex-shrink-0" />
      </div>

      {hasUnavailable && (
        <div className="flex items-center gap-1.5 mb-1 mt-1">
          <span className="text-[11px] text-stone-500"><span className="font-semibold text-red-700">{t.out}</span>: {t.legendOut}</span>
        </div>
      )}

      {hasPages && (
        <div className="flex items-center gap-1.5 mb-1 mt-1">
          <ChevronRight className="w-3 h-3 text-stone-500 flex-shrink-0" />
          <span className="text-[11px] text-stone-500">{t.legendPage}</span>
        </div>
      )}

      <div className="divide-y divide-stone-100">
        {visible.map((p) => {
          const barPct = (p.sar / maxHi) * 100;
          const loPct = (p.skill_lo / maxHi) * 100;
          const hiPct = (p.skill_hi / maxHi) * 100;
          const stale = teamSet ? !teamSet.has(p.team) : false;
          const outReason = unavailable?.[p.player];
          const isOpen = openRank === p.rank;
          const chip = ligaTeamColors[p.team] || BRAND.muted;
          const slug = playerSlugs?.[p.player];

          return (
            <div key={p.rank}>
              {/* The row expands on click; the trailing chevron is a separate
                  link, so no anchor is ever nested inside the button. */}
              <div className="flex items-stretch">
              <button
                type="button"
                onClick={() => setOpenRank(isOpen ? null : p.rank)}
                aria-expanded={isOpen}
                className="flex-1 min-w-0 flex items-center gap-2 py-1.5 text-left hover:bg-stone-100 transition-colors"
              >
                {/* Rank */}
                <div className="w-6 flex-shrink-0 text-right text-xs font-bold tabular-nums text-stone-500">
                  {p.rank}
                </div>

                {/* Player + club */}
                <div className="w-32 sm:w-52 flex-shrink-0 min-w-0">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className={`text-xs sm:text-sm font-semibold truncate ${
                        stale ? "text-stone-500" : "text-stone-900"
                      }`}
                    >
                      {p.player}
                    </span>
                    {outReason && (
                      <span
                        className="flex-shrink-0 text-[11px] font-semibold text-red-700"
                        title={outReason}
                      >
                        {t.out}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1 mt-0.5">
                    {teamLogoSrc(p.team) ? (
                      <img
                        src={teamLogoSrc(p.team)}
                        alt=""
                        width={12}
                        height={12}
                        loading="lazy"
                        decoding="async"
                        className={`w-3 h-3 object-contain flex-shrink-0 ${stale ? "opacity-40" : ""}`}
                      />
                    ) : (
                      <span
                        className="w-1 h-3 flex-shrink-0"
                        style={{ backgroundColor: chip }}
                      />
                    )}
                    <span className="text-[11px] text-stone-500 truncate sm:hidden">
                      {ligaTeamShortNames[p.team] || p.team}
                    </span>
                    <span className="text-[11px] text-stone-500 truncate hidden sm:inline">
                      {teamDisplayName(p.team)}
                    </span>
                    <span className="text-[11px] text-stone-500 hidden sm:inline">
                     , {posLabel(p.position)}, {int(p.minutes)} min
                    </span>
                    <span className="text-[11px] text-stone-500 sm:hidden">
                     , {int(p.minutes)}&apos;
                    </span>
                    {stale && (
                      <span className="text-[11px] text-amber-800 flex-shrink-0">
                        {t.notInLeague}
                      </span>
                    )}
                  </div>
                </div>

                {/* Bar + credible interval. The bar is painted first; the
                    interval sits on top in two segments so the half that
                    overlaps the bar stays legible against the dark fill. */}
                <div className="flex-1 h-6 relative">
                  {/* Point estimate, no grey track */}
                  <div
                    className="absolute top-1/2 -translate-y-1/2 h-2.5"
                    style={{
                      left: 0,
                      width: `${barPct}%`,
                      backgroundColor: BAR,
                      opacity: stale ? 0.3 : 0.85,
                    }}
                  />
                  {/* 94% credible interval — lower half, over the bar */}
                  <div
                    className="absolute top-1/2 -translate-y-1/2 h-px"
                    style={{
                      left: `${loPct}%`,
                      width: `${Math.max(barPct - loPct, 0.3)}%`,
                      backgroundColor: BAR_INSIDE,
                    }}
                  />
                  <div
                    className="absolute top-1/2 -translate-y-1/2 w-px h-2"
                    style={{ left: `${loPct}%`, backgroundColor: BAR_INSIDE }}
                  />
                  {/* upper half, over the surface */}
                  <div
                    className="absolute top-1/2 -translate-y-1/2 h-px"
                    style={{
                      left: `${barPct}%`,
                      width: `${Math.max(hiPct - barPct, 0.3)}%`,
                      backgroundColor: BAR_SOFT,
                    }}
                  />
                  <div
                    className="absolute top-1/2 -translate-y-1/2 w-px h-2"
                    style={{ left: `${hiPct}%`, backgroundColor: BAR_SOFT }}
                  />
                </div>

                {/* Value */}
                <div className="w-12 sm:w-16 flex-shrink-0 text-right">
                  <span className="text-xs sm:text-sm font-bold tabular-nums text-stone-900">
                    {nf(p.sar)}
                  </span>
                </div>
              </button>
                {slug ? (
                  <Link
                    href={`/desporto/liga/jogador/${slug}`}
                    locale={locale}
                    aria-label={t.openPlayer(p.player)}
                    className="w-11 min-h-11 flex-shrink-0 flex items-center justify-center text-stone-600 hover:text-stone-900 hover:bg-stone-100 transition-colors"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </Link>
                ) : (
                  <span className="w-11 flex-shrink-0" />
                )}
              </div>

              {isOpen && (
                <div className="pl-8 pr-2 pb-3 pt-1">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-2 text-xs">
                    <div>
                      <div className="text-[12px] text-graphite">
                        {t.minutes}
                      </div>
                      <div className="font-semibold tabular-nums text-stone-800">
                        {int(p.minutes)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[12px] text-graphite">
                        {t.goals} / {t.matches}
                      </div>
                      <div className="font-semibold tabular-nums text-stone-800">
                        {p.goals} / {p.matches}
                      </div>
                    </div>
                    <div>
                      <div className="text-[12px] text-graphite">
                        {t.perNinety}
                      </div>
                      <div className="font-semibold tabular-nums text-stone-800">
                        {nf(p.goals_per_90)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[12px] text-graphite">
                        {t.interval}
                      </div>
                      <div className="font-semibold tabular-nums text-stone-800">
                        {nf(p.skill_lo)} – {nf(p.skill_hi)}
                      </div>
                    </div>
                  </div>
                  {outReason && (
                    <div className="mt-2 text-[11px] text-red-600">{outReason}</div>
                  )}
                  {slug && (
                    <Link
                      href={`/desporto/liga/jogador/${slug}`}
                      locale={locale}
                      className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-ink hover:text-ink-dark"
                    >
                      {t.playerPage}
                      <ChevronRight className="w-3 h-3" />
                    </Link>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {players.length > 15 && (
        <button
          type="button"
          onClick={() => setShowAll(!showAll)}
          className="mt-3 text-xs font-medium text-ink hover:text-ink-dark"
        >
          {showAll ? t.showLess : t.showAll}
        </button>
      )}

      <p className="text-[11px] text-stone-500 mt-4 leading-relaxed max-w-3xl">
        {t.rangeHint} {t.footnote}
      </p>

      {/* The null result, shipped as content */}
      {topMover && (
        <div className="mt-8 border-l-2 border-stone-300 pl-4 py-1 max-w-3xl">
          <h3 className="text-sm text-stone-900 mb-1">{t.moversTitle}</h3>
          <p className="text-sm text-stone-600 leading-relaxed">{t.moversBody}</p>
          <p className="text-xs text-stone-500 mt-2 tabular-nums">
            {t.biggest}: <span className="font-semibold">{topMover.player}</span>{" "}
            {topMover.from_season} → {topMover.to_season}{" "}
            <span className="font-semibold">
              {topMover.delta > 0 ? "+" : ""}
              {nf(topMover.delta, 3)}
            </span>{" "}
            <span className="text-stone-500">
              ({t.vsError} ±{nf(topMover.delta_ref_sd, 3)})
            </span>
          </p>
        </div>
      )}
    </div>
  );
}
