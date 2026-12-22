"use client";

import { formatInteger, formatPosterior } from "@/lib/football-format";

import { Link } from "@/i18n/routing";
import { ArrowRight } from "lucide-react";
import { Disclosure } from "@/components/viz/Disclosure";
import { PlayerRatingList } from "@/components/charts/football/PlayerRatingList";
import {
  ContestedSection,
  GkChannelsSection,
} from "@/components/charts/football/Adr021Sections";
import type {
  ContestedRatings,
  GkChannels,
} from "@/lib/utils/football-data-loader";
import type { PlayerSkillData } from "@/components/charts/football/PlayerSkillRanking";
import { countSeparated, withPublishedGoalsRanks } from "@/lib/utils/player-ratings";
import { playerDataCutoffLabel } from "@/lib/utils/player-pages";
import { playerInventory, playerInventorySentence } from "@/lib/utils/player-inventory";
import type {
  PositionalRow,
  RatingEntry,
  RatingsBlock,
} from "@/lib/utils/player-ratings";
import { positionCodeEn, positionCodePt } from "@/lib/i18n/football-labels";

/**
 * The player-ratings hub: four metrics side by side, and an explanation of
 * why there have to be four.
 *
 * The editorial spine is ADR-019 in the model repo. The original ranking
 * measured goals only, which made it a forwards metric wearing a league-wide
 * label — every goalkeeper in the fit received an identical value because the
 * model had nothing to say about them. Rather than blend positions into one
 * meaningless number, each position gets its own model, its own scale and its
 * own credible interval.
 *
 * Any of the three new feeds can be missing on any build; a missing feed
 * renders nothing at all rather than a placeholder.
 */

interface PlayerRatingsHubProps {
  finishers: PlayerSkillData | null;
  contrib: RatingsBlock | null;
  gk: RatingsBlock | null;
  def: RatingsBlock | null;
  contested?: ContestedRatings | null;
  gkChannels?: GkChannels | null;
  playerSlugs?: Record<string, string>;
  locale?: string;
  /** Last appearance in the goals and contribution fits (players_detail.json). */
  dataThrough?: string | null;
}

/** Convert a goals-SAR row into the shared rating shape. */
function finisherEntries(data: PlayerSkillData): RatingEntry[] {
  return data.players.map((p, i) => ({
    key: `${p.player}|${p.team}|${i}`,
    player: p.player,
    team: p.team,
    position: p.position,
    rank: p.rank,
    value: p.sar,
    lo: p.skill_lo ?? null,
    hi: p.skill_hi ?? null,
    raw: null,
    pAbove: p.p_above_replacement ?? null,
    minutes: p.minutes,
    matches: p.matches,
    shots: null,
    goalsConceded: null,
    xgotFaced: null,
    goals: p.goals,
    assists: null,
    goalsRank: p.rank,
    rankChange: null,
  }));
}

export function PlayerRatingsHub({
  finishers,
  contrib,
  gk,
  def,
  contested = null,
  gkChannels = null,
  playerSlugs,
  locale = "pt",
  showHeading = true,
  dataThrough = null,
}: PlayerRatingsHubProps & { showHeading?: boolean }) {
  const pt = locale !== "en";
  // U+2212 for a negative median (audit FA2-17), and counts grouped like
  // every other count on the site ("3 677", audit FA2-12).
  const nf = (v: number, d = 2) =>
    v.toLocaleString(pt ? "pt-PT" : "en-GB", {
      minimumFractionDigits: d,
      maximumFractionDigits: d,
    }).replace(/^-/, "\u2212");
  const int = (v: number) => formatInteger(Math.round(v), pt ? "pt" : "en");

  /**
   * Interval labels are read from the feed, never assumed. Every model
   * publishes 90%; this page printed 94% over the goals ranking until that
   * feed started carrying the real value, which is the lie to avoid.
   */
  const intervalLabel = (pct: number | null) =>
    pct === null
      ? pt
        ? "Intervalo"
        : "Interval"
      : pt
        ? `Intervalo ${nf(pct, 0)}%`
        : `${nf(pct, 0)}% interval`;

  const listLabels = (pct: number | null) => ({
    player: pt ? "Jogador" : "Player",
    interval: intervalLabel(pct),
    noInterval: pt ? "sem intervalo" : "no interval",
    showAll: (n: number) =>
      pt ? `Ver a lista completa (${n})` : `Show the full list (${n})`,
    movement: pt ? "vs golos" : "vs goals",
    newEntry: pt ? "fora da lista de finalização" : "not in the finishing list",
    playerPage: pt ? "Página do jogador" : "Player page",
    openPlayer: (name: string) =>
      pt ? `Abrir a página de ${name}` : `Open ${name}'s page`,
    movedUp: (n: number) =>
      pt
        ? `sobe ${n} ${n === 1 ? "lugar" : "lugares"} face à finalização`
        : `up ${n} ${n === 1 ? "place" : "places"} on finishing`,
    movedDown: (n: number) =>
      pt
        ? `desce ${n} ${n === 1 ? "lugar" : "lugares"} face à finalização`
        : `down ${n} ${n === 1 ? "place" : "places"} on finishing`,
    unmoved: pt ? "mesmo lugar que na finalização" : "same place as on finishing",
    valueWords: (value: string, lo: string | null, hi: string | null) =>
      lo !== null && hi !== null
        ? pt
          ? `${value}; ${intervalLabel(pct).toLowerCase()} de ${lo} a ${hi}`
          : `${value}; ${intervalLabel(pct).toLowerCase()} from ${lo} to ${hi}`
        : pt
          ? `${value}; sem intervalo`
          : `${value}; no interval`,
  });

  /* ---------------------------------------- the finishing metric, in numbers */

  const finisherRows = finishers?.players ?? [];
  const posCounts = finisherRows.reduce<Record<string, number>>((acc, p) => {
    acc[p.position] = (acc[p.position] ?? 0) + 1;
    return acc;
  }, {});
  // "37 avançados, 3 médios" — plural only when it changes the word
  // ("guarda-redes" is already invariant in Portuguese).
  const posBreakdown = Object.entries(posCounts)
    .sort((a, b) => b[1] - a[1])
    .map(([code, n]) => {
      const word = ((pt ? positionCodePt[code] : positionCodeEn[code]) ?? code)
        .toLowerCase();
      const plural = n === 1 || word.endsWith("s") ? word : `${word}s`;
      return `${n} ${plural}`;
    })
    .join(", ");

  const goalsRankByPlayer = Object.fromEntries(
    finisherRows.map((p) => [p.player, p.rank]),
  );
  // The goals and contribution fits stop at the same appearance date; the
  // label goes next to each of them (audit F-H6). The contested and
  // goalkeeper feeds carry their own season labels.
  const cutoff = playerDataCutoffLabel(
    dataThrough,
    finishers?.generated_from?.seasons ?? null,
    locale,
  );
  const methodologyHref = pt
    ? "/desporto/liga/metodologia#como-medimos-os-jogadores"
    : "/desporto/liga/metodologia#how-we-measure-players";

  // How many keepers the model actually told apart from the average. Zero is
  // the answer today, and it is the headline of that section.
  const gkSeparated = gk ? countSeparated(gk) : null;

  // Diagnostics split by shape: short numbers tile, long statements (the
  // pre-registered criterion, for one) need a full line to stay readable.
  const tidyValue = (v: string) => {
    if (v === "true") return pt ? "sim" : "yes";
    if (v === "false") return pt ? "não" : "no";
    const n = Number(v);
    // Trailing zeros would read as thousands under pt-PT grouping ("78,600").
    return Number.isFinite(n) && v.trim() !== ""
      ? n.toLocaleString(pt ? "pt-PT" : "en-GB", { maximumFractionDigits: 3 }).replace(/^-/, "\u2212")
      : v;
  };
  // The producer's diagnostic keys arrive in English snake_case; known ones
  // read in the page's language, unknown ones keep the prettified key.
  const DIAG_LABELS: Record<string, [string, string]> = {
    "Out of sample": ["Fora da amostra", "Out of sample"],
    "Separable": ["Separável", "Separable"],
    "Criterion": ["Critério pré-registado", "Pre-registered criterion"],
    "Convergence": ["Convergência", "Convergence"],
    "Divergences": ["Divergências", "Divergences"],
    "Max rhat": ["R̂ máximo", "Max R̂"],
    "Min ess bulk": ["ESS mínimo", "Min ESS"],
    "N draws": ["Amostras", "Draws"],
    "Gain total": ["Ganho total de log-score", "Total log-score gain"],
    "Gain per obs": ["Ganho por observação", "Gain per observation"],
    "Gain se": ["Erro-padrão do ganho", "Gain s.e."],
    "Gain t": ["Estatística t do ganho", "Gain t-statistic"],
    "Reading": ["Leitura", "Reading"],
    "Label": ["Etiqueta", "Label"],
    "Metric": ["Métrica", "Metric"],
    "Test season": ["Época de teste", "Test season"],
    "Train seasons": ["Épocas de treino", "Training seasons"],
    "N test rows": ["Observações de teste", "Test rows"],
    "N train players": ["Jogadores no treino", "Training players"],
    "N unseen players": ["Jogadores não vistos", "Unseen players"],
    "Mean unseen slot share": ["Quota média de posições não vistas", "Mean unseen slot share"],
    "Logscore team only": ["Log-score só com equipas", "Log-score, teams only"],
    "Logscore with players": ["Log-score com jogadores", "Log-score with players"],
    "Full": ["Completo", "Full"],
    "Team only": ["Só equipas", "Teams only"],
    "Validation": ["Validação", "Validation"],
    "Walk forward": ["Walk-forward", "Walk-forward"],
    // def_ratings.json verdict keys (audit FA2-M1, MR2-15).
    "Walkforward t": ["t fora da amostra", "Out-of-sample t"],
    "N players": ["Jogadores estimados", "Players estimated"],
    "N separable": ["Separáveis dos colegas", "Separable from team-mates"],
    "Median shrinkage": ["Encolhimento mediano", "Median shrinkage"],
    "Max shrinkage": ["Encolhimento máximo", "Max shrinkage"],
    "N ci excludes zero": ["Intervalos que excluem zero", "Intervals excluding zero"],
    "Expected false positives at 90pct": ["Esperados por acaso (90%)", "Expected by chance (90%)"],
    "Walkforward logscore gain": ["Ganho de log-score fora da amostra", "Out-of-sample log-score gain"],
    "Passes shrinkage": ["Passa o encolhimento", "Passes shrinkage"],
    "Passes out of sample": ["Passa fora da amostra", "Passes out of sample"],
  };
  /** The few that carry the story stay in view; the rest go behind the
   * technical-checks disclosure (audit FA2-M1). */
  const DIAG_MAIN = new Set(["N players", "N separable", "Separable", "Criterion"]);
  const DIAG_VALUES: Record<string, [string, string]> = {
    ">= 20 players with shrinkage >= 0.2 AND positive walk-forward log-score gain": [
      "≥ 20 jogadores com encolhimento ≥ 0,2 e ganho positivo de log-score em walk-forward",
      "≥ 20 players with shrinkage ≥ 0.2 and a positive walk-forward log-score gain",
    ],
  };
  const rawDiag = def?.diagnostics ?? [];
  const diagValue = (key: string) => rawDiag.find((d) => d.label === key)?.value;
  const defDiagnostics = rawDiag.map((d) => ({
    ...d,
    key: d.label,
    main: DIAG_MAIN.has(d.label),
    label: DIAG_LABELS[d.label] ? DIAG_LABELS[d.label][pt ? 0 : 1] : d.label,
    value: DIAG_VALUES[d.value] ? DIAG_VALUES[d.value][pt ? 0 : 1] : tidyValue(d.value),
  }));
  const defNumbers = defDiagnostics.filter((d) => d.main && d.value.length <= 12);
  const defText = defDiagnostics.filter((d) => d.main && d.value.length > 12);
  const defTechnical = defDiagnostics.filter((d) => !d.main && d.key !== "N ci excludes zero" && d.key !== "Expected false positives at 90pct");
  // "12" never travels without the 79 the nominal rate gives (audit MR2-15),
  // and the null is named: it is the nominal 10% of a 90% interval, not a
  // permutation test like the duels' (audit METH3-06). 12 is far below 79,
  // so the sentence no longer says it is "what chance would give".
  const ciExcl = diagValue("N ci excludes zero");
  const falsePos = diagValue("Expected false positives at 90pct");
  const nDef = diagValue("N players");
  const ciPair = ciExcl != null && falsePos != null
    ? pt
      ? `${tidyValue(ciExcl)}${nDef != null ? ` dos ${int(Number(nDef))}` : ""} intervalos de 90% excluem o zero. A taxa nominal de um intervalo de 90% (um em cada dez fica de fora só por acaso) daria ${int(Math.round(Number(falsePos)))}; com o encolhimento forte deste modelo, essa referência exagera o que o acaso daria, e os ${tidyValue(ciExcl)} também não indicam defesas que se separem dos colegas.`
      : `${tidyValue(ciExcl)}${nDef != null ? ` of the ${int(Number(nDef))}` : ""} 90% intervals exclude zero. The nominal rate of a 90% interval (one in ten falls outside by chance alone) would give ${int(Math.round(Number(falsePos)))}; with this model's heavy shrinkage that benchmark overstates what chance would give, and the ${tidyValue(ciExcl)} do not point to defenders who separate from their team-mates either.`
    : null;

  /* ------------------------------------------------------ shared meta block */

  const metaLine = (block: RatingsBlock) => {
    const m = block.meta;
    const bits: string[] = [];
    if (m.seasons.length)
      bits.push(
        pt
          ? `épocas ${m.seasons[0]}–${m.seasons[m.seasons.length - 1]}`
          : `seasons ${m.seasons[0]}–${m.seasons[m.seasons.length - 1]}`,
      );
    if (m.nObservations !== null)
      bits.push(
        pt
          ? `${int(m.nObservations)} observações`
          : `${int(m.nObservations)} observations`,
      );
    if (m.nPlayers !== null)
      bits.push(pt ? `${int(m.nPlayers)} jogadores` : `${int(m.nPlayers)} players`);
    if (m.minMinutes !== null)
      bits.push(
        pt
          ? `mínimo ${int(m.minMinutes)} minutos`
          : `${int(m.minMinutes)}-minute minimum`,
      );
    return bits.join(", ");
  };

  /**
   * The fit's convergence checks, behind a disclosure with a gloss (audit
   * X-07): r̂ and divergences are MCMC diagnostics most readers cannot read.
   */
  const Diagnostics = ({
    maxRhat,
    divergences,
  }: {
    maxRhat: number | null | undefined;
    divergences: number | null | undefined;
  }) => {
    if (maxRhat == null && divergences == null) return null;
    const bits = [
      maxRhat != null ? (pt ? `r̂ máximo ${nf(maxRhat, 3)}` : `max r̂ ${nf(maxRhat, 3)}`) : null,
      divergences != null
        ? pt
          ? `${int(divergences)} divergências`
          : `${int(divergences)} divergences`
        : null,
    ].filter(Boolean);
    return (
      <Disclosure
        className="mt-2 max-w-3xl"
        summary={pt ? "Verificações técnicas do ajuste" : "Technical checks on the fit"}
      >
        <p className="text-[11px] leading-relaxed text-stone-500">
          {bits.join(", ")}.{" "}
          {pt
            ? "O r̂ (R-hat) compara as várias cadeias do algoritmo: perto de 1 quer dizer que concordam. Zero divergências quer dizer que o algoritmo não encontrou zonas que não conseguiu explorar. Os dois juntos dizem que o ajuste convergiu; não dizem que o modelo está certo."
            : "R-hat compares the algorithm's chains: close to 1 means they agree. Zero divergences means the algorithm met no regions it could not explore. Together they say the fit converged; they do not say the model is right."}
        </p>
      </Disclosure>
    );
  };

  /**
   * The sample caveat, the model's own note and the provenance line. The
   * caveat is ours and always shows: a feed that ships without a note does
   * not get to look better than one that admits its limits.
   */
  const MetaFootnote = ({
    block,
    caveat,
    through = null,
    checks = true,
  }: {
    block: RatingsBlock;
    caveat: string;
    /** The data cut-off, beside the figures it dates (audit F-H6). */
    through?: string | null;
    /** False where the section already shows its fit's checks. */
    checks?: boolean;
  }) => {
    // The meta line follows a sentence, so it starts with a capital.
    const raw = metaLine(block);
    const line = raw ? `${raw.charAt(0).toUpperCase()}${raw.slice(1)}` : "";
    return (
      <div className="mt-3 max-w-3xl">
        <p className="text-[11px] text-stone-500 leading-relaxed">
          {caveat}
          {block.meta.note ? ` ${block.meta.note}` : ""}
          {line ? ` ${line}.` : ""}
          {through ? ` ${through}.` : ""}
        </p>
        {checks && <Diagnostics maxRhat={block.meta.maxRhat} divergences={block.meta.divergences} />}
        {/* The model's own caveats, verbatim. They are written by whoever
            fitted it and are more specific than anything this page could
            say on its behalf. */}
        {block.meta.caveats.length > 0 && (
          <Disclosure
            className="mt-2"
            summary={
              pt
                ? `O que esta métrica não mede (${block.meta.caveats.length}, em inglês tal como o modelo os publica)`
                : `What this metric does not measure (${block.meta.caveats.length})`
            }
          >
            <ul className="mt-2 space-y-1.5 border-l border-stone-200 pl-3">
              {block.meta.caveats.map((c, i) => (
                <li key={i} className="text-[11px] text-stone-500 leading-relaxed">
                  {c}
                </li>
              ))}
            </ul>
          </Disclosure>
        )}
      </div>
    );
  };

  /**
   * The by-position distribution, published by the model and rendered as
   * content. It is the acceptance test for this whole exercise: a position
   * whose range is near zero, or that takes only a couple of distinct values,
   * is not being measured at all.
   */
  const PositionalTable = ({ rows }: { rows: PositionalRow[] }) => {
    if (!rows.length) return null;
    const degenerate = (r: PositionalRow) =>
      (r.nDistinct !== null && r.n !== null && r.nDistinct <= Math.max(3, r.n * 0.05)) ||
      (r.range !== null && r.range < 0.02);
    return (
      <div className="mt-6 border-t border-rule pt-4 max-w-3xl">
        <h3 className="text-[13px] font-semibold text-ink mb-1">
          {pt ? "A distribuição por posição" : "The distribution by position"}
        </h3>
        <p className="text-[11px] text-stone-500 mb-3 leading-relaxed">
          {pt
            ? "Se uma posição inteira fica praticamente com o mesmo valor, a métrica não a mede. A tabela inclui todos os jogadores do modelo, também os que não estão na lista acima."
            : "If a whole position ends up on practically the same value, the metric does not measure it. The table covers every player in the model, including those not listed above."}
        </p>
        <div className="overflow-x-auto" role="region" tabIndex={0} aria-label={pt ? "A distribuição por posição" : "The distribution by position"}>
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-stone-300 text-left">
              <th className="py-1.5 pr-2 sm:pr-3 font-medium text-[12px] text-graphite">
                {pt ? "Posição" : "Position"}
              </th>
              <th className="py-1.5 px-1.5 sm:px-2 text-right font-medium text-[12px] text-graphite">
                n
              </th>
              <th className="py-1.5 px-1.5 sm:px-2 text-right font-medium text-[12px] text-graphite">
                {pt ? "mediana" : "median"}
              </th>
              <th className="py-1.5 px-1.5 sm:px-2 text-right font-medium text-[12px] text-graphite">
                {pt ? "amplitude" : "range"}
              </th>
              <th className="py-1.5 pl-1.5 sm:pl-2 text-right font-medium text-[12px] text-graphite">
                <span className="sm:hidden">{pt ? "distintos" : "distinct"}</span>
                <span className="hidden sm:inline">{pt ? "valores distintos" : "distinct values"}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const flat = degenerate(r);
              return (
                <tr key={r.position} className="border-b border-stone-100">
                  <td
                    className={`py-1.5 pr-2 sm:pr-3 font-medium ${
                      flat ? "text-amber-700" : "text-stone-800"
                    }`}
                  >
                    {(pt ? positionCodePt[r.position] : positionCodeEn[r.position]) ??
                      r.position}
                    {/* On its own line and unbroken, so "Guarda-redes" and the
                        badge never split over three lines (audit UXM3-17). */}
                    {flat && (
                      <span className="mt-0.5 block w-fit whitespace-nowrap text-[12px] font-semibold text-amber-800">
                        {pt ? "não medido" : "not measured"}
                      </span>
                    )}
                  </td>
                  <td className="py-1.5 px-1.5 sm:px-2 text-right tabular-nums text-stone-600">
                    {r.n === null ? "—" : int(r.n)}
                  </td>
                  <td className="py-1.5 px-1.5 sm:px-2 text-right tabular-nums text-stone-600">
                    {r.median === null ? "—" : nf(r.median, 3)}
                  </td>
                  <td className="py-1.5 px-1.5 sm:px-2 text-right tabular-nums text-stone-600">
                    {r.range === null
                      ? r.min === null || r.max === null
                        ? "—"
                        : nf(r.max - r.min, 3)
                      : nf(r.range, 3)}
                  </td>
                  <td
                    className={`py-1.5 pl-1.5 sm:pl-2 text-right tabular-nums ${
                      flat ? "font-semibold text-amber-700" : "text-stone-600"
                    }`}
                  >
                    {r.nDistinct === null ? "—" : int(r.nDistinct)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        </div>
      </div>
    );
  };

  /* ------------------------------------------------------------ inventory */

  // What is ranked, what is measured without a ranking and what is not
  // measured yet: one helper, shared with the page's hero (audit UXD2-29).
  const inventory = playerInventorySentence(
    playerInventory(
      { finishers: finisherRows.length > 0, contrib, gk, def, contested, gkChannels },
      locale,
    ),
    locale,
  );

  return (
    <div>
      {/* ------------------------------------------------------- the argument */}
      {/* The cut-off and the inventory are said once (audit UXD2-29, CL3-12):
          here when the hub carries its own heading, in the page's hero
          otherwise. */}
      {showHeading && (
      <section className="mb-12 max-w-3xl">
        {showHeading && (
          <>
            <p className="text-[12px] font-semibold text-graphite mb-2">
              {pt ? "Jogadores" : "Players"}
            </p>
            <h1 className="text-3xl sm:text-4xl text-ink mb-4">
              {pt
                ? "Uma métrica por dimensão"
                : "One metric per dimension"}
            </h1>
          </>
        )}
        {/* The premise is stated once: by the page's lede, or here when the
            hub carries its own heading (audit UXD2-29). */}
        {showHeading && (
          <p className="text-base text-stone-600 leading-relaxed mb-4">
            {pt
              ? "Um guarda-redes e um ponta de lança têm trabalhos diferentes, medidos com dados diferentes. Um número único para os dois diria sobretudo em que posição joga cada um."
              : "A goalkeeper and a centre-forward do different jobs, measured with different data. A single number for both would mostly tell you what position each one plays."}
          </p>
        )}
        {cutoff && (
          <p className="text-sm text-stone-600 leading-relaxed">
            {pt
              ? `${cutoff}: finalização e contribuição ainda não incluem os jogos de 2026-27. A posse disputada e os guarda-redes dizem as épocas que cobrem em cada secção.`
              : `${cutoff}: finishing and contribution do not include 2026-27 matches yet. Contested possession and the goalkeeper axes state the seasons they cover in their own sections.`}
          </p>
        )}
        <p className="mt-6 border-l-2 border-stone-300 pl-4 py-1 text-xs text-stone-500 leading-relaxed">
          {inventory}
        </p>
      </section>
      )}

      {/* ------------------------------------------------------- 1. finishers */}
      {finisherRows.length > 0 && finishers && (
        // The first section needs no rule of its own under the page's hero.
        <section className="mb-12 border-t border-rule pt-8 first:border-t-0 first:pt-0">
          <h2 className="text-2xl md:text-[28px] mb-1">
            {pt ? "Finalização" : "Finishing"}
          </h2>
          <p className="text-sm text-stone-500 mb-2 max-w-3xl leading-relaxed">
            {pt
              ? "Golos por 90 minutos acima de um jogador de nível de substituição (SAR, do inglês skill above replacement), depois de descontar minutos, adversário e fator casa. Os golos de cada jogo contam até um limite, para que uma tarde de quatro golos não pese demais."
              : "Goals per 90 minutes above a replacement-level player (SAR, skill above replacement), after adjusting for minutes, opponent and home advantage. Each match’s goals count up to a limit, so that one four-goal afternoon does not weigh too much."}
          </p>
          <p className="border-t border-rule pt-2 text-xs leading-relaxed text-amber-800 mb-5 max-w-3xl">
            <strong className="font-semibold">{pt ? "Ressalva:" : "Caveat:"}</strong>{" "}
            {pt
              ? `esta é, na prática, uma lista de avançados. Os ${int(
                  finisherRows.length,
                )} nomes publicados são ${posBreakdown}.`
              : `in practice this is a list of forwards. The ${int(
                  finisherRows.length,
                )} published names are ${posBreakdown}.`}
          </p>

          {/* Every published name, ten in view and the rest behind "Ver a
              lista completa": the old "Ranking completo de finalização" link
              went to the Liga page, which has no such ranking. */}
          <PlayerRatingList
            entries={finisherEntries(finishers)}
            locale={locale}
            metricHeader={
              pt ? "Golos/90 acima do substituto" : "Goals/90 above replacement"
            }
            valueHeader="SAR"
            playerSlugs={playerSlugs}
            initialCount={10}
            labels={listLabels(
              finishers?.interval_mass != null
                ? finishers.interval_mass * 100
                : null,
            )}
            detailCells={(e) => [
              ...(e.minutes !== null
                ? [{ label: pt ? "Minutos" : "Minutes", value: int(e.minutes) }]
                : []),
              ...(e.goals !== null
                ? [{ label: pt ? "Golos" : "Goals", value: int(e.goals) }]
                : []),
              ...(e.pAbove !== null
                ? [
                    {
                      label: pt ? "Prob. acima do subst." : "P(above replacement)",
                      value: formatPosterior(e.pAbove, pt ? "pt" : "en"),
                    },
                  ]
                : []),
            ]}
          />

          <p className="text-[11px] text-stone-500 mt-3 leading-relaxed max-w-3xl">
            {pt
              ? `${int(finisherRows.length)} jogadores publicados, os 10 primeiros à vista. Mínimo de ${int(
                  finishers.generated_from.min_minutes,
                )} minutos; ajustado a ${int(
                  finishers.generated_from.n_observations,
                )} atuações individuais desde ${finishers.generated_from.seasons[0]}.${cutoff ? ` ${cutoff}.` : ""}`
              : `${int(finisherRows.length)} players published, the first 10 in view. ${int(
                  finishers.generated_from.min_minutes,
                )}-minute minimum; fitted on ${int(
                  finishers.generated_from.n_observations,
                )} individual appearances since ${finishers.generated_from.seasons[0]}.${cutoff ? ` ${cutoff}.` : ""}`}
          </p>
          <Diagnostics
            maxRhat={finishers.generated_from.max_rhat}
            divergences={finishers.generated_from.divergences}
          />
        </section>
      )}

      {/* ----------------------------------------------------- 2. contribution */}
      {contrib && contrib.players.length > 0 && (
        <section className="mb-12 border-t border-rule pt-8">
          <h2 className="text-2xl md:text-[28px] mb-1">
            {pt ? "Contribuição ofensiva" : "Attacking contribution"}
          </h2>
          <p className="text-sm text-stone-500 mb-2 max-w-3xl leading-relaxed">
            {pt
              ? "A mesma conta da finalização, com golos e assistências juntos. Inclui os médios e os extremos que marcam pouco e criam muito."
              : "The same sum as for finishing, with goals and assists together. It includes the midfielders and wingers who score little and create a lot."}
          </p>
          <p className="text-xs text-stone-500 mb-5 max-w-3xl leading-relaxed">
            {pt
              ? `A coluna «vs golos» (em ecrãs largos) mostra quantas posições cada jogador sobe ou desce face à lista de finalização acima; «—» quer dizer que não está nessa lista.`
              : `The “vs goals” column (on wide screens) shows how many places each player moves against the finishing list above; “—” means he is not on it.`}
          </p>
          <PlayerRatingList
            entries={withPublishedGoalsRanks(contrib.players, goalsRankByPlayer)}
            locale={locale}
            metricHeader={
              pt
                ? "Contribuição/90 acima do substituto"
                : "Contribution/90 above replacement"
            }
            valueHeader={pt ? "valor" : "value"}
            playerSlugs={playerSlugs}
            goalsRankByPlayer={goalsRankByPlayer}
            showMovement
            initialCount={12}
            labels={listLabels(contrib.meta.intervalPct)}
            detailCells={(e) => [
              ...(e.minutes !== null
                ? [{ label: pt ? "Minutos" : "Minutes", value: int(e.minutes) }]
                : []),
              ...(e.goals !== null && e.assists !== null
                ? [
                    {
                      label: pt ? "Golos / assist." : "Goals / assists",
                      value: `${int(e.goals)} / ${int(e.assists)}`,
                    },
                  ]
                : []),
              ...(e.pAbove !== null
                ? [
                    {
                      label: pt ? "Prob. acima do subst." : "P(above replacement)",
                      value: formatPosterior(e.pAbove, pt ? "pt" : "en"),
                    },
                  ]
                : []),
            ]}
          />

          <MetaFootnote
            block={contrib}
            through={cutoff}
            caveat={
              pt
                ? "Estimativa bayesiana com encolhimento: poucos minutos puxam o valor para o nível de substituição e alargam o intervalo."
                : "Bayesian estimate with shrinkage: few minutes pull the value toward replacement level and widen the interval."
            }
          />

          {/* The acceptance test, published with the metric it tests */}
          <PositionalTable rows={contrib.positional} />
          {contrib.positional.length > 0 && (
            <p className="text-[11px] text-stone-500 mt-3 max-w-3xl leading-relaxed">
              {pt
                ? "Com as assistências, os médios passam a distinguir-se uns dos outros. Os defesas distinguem-se pouco e os guarda-redes ficam quase todos no mesmo valor, porque não marcam nem assistem. Por isso têm secções próprias."
                : "With assists, midfielders can be told apart from one another. Defenders hardly can, and goalkeepers sit almost all on the same value, because they neither score nor assist. That is why they have sections of their own."}
            </p>
          )}
        </section>
      )}

      {/* ------------------------------------- 3. contested possession (ADR-021) */}
      {contested && contested.cells.some((c) => c.ships && c.ranking?.length) && (
        <ContestedSection
          data={contested}
          playerSlugs={playerSlugs}
          locale={locale}
        />
      )}

      {/* --------------------------------- 4. goalkeeper channels (ADR-021) */}
      {gkChannels && <GkChannelsSection data={gkChannels} locale={locale} />}

      {/* The pre-ADR-021 goalkeeper section (shotmap xGOT, one season).
          Superseded by the three-axis section above when its feed exists —
          rendering both would present two shot-stopping verdicts. */}
      {!gkChannels && gk && gk.players.length > 0 && (
        <section className="mb-12 border-t border-rule pt-8">
          <h2 className="text-2xl md:text-[28px] mb-1">
            {pt ? "Guarda-redes" : "Goalkeepers"}
          </h2>
          <p className="text-sm text-stone-500 mb-2 max-w-3xl leading-relaxed">
            {pt
              ? "Golos evitados face ao esperado. Cada remate à baliza tem um xGOT: a probabilidade de acabar em golo, dado o sítio exato para onde foi. A soma dos xGOT menos os golos sofridos dá os golos que o guarda-redes evitou."
              : "Goals prevented against expectation. Every shot on target has an xGOT: the probability that it ends in a goal, given exactly where it was placed. The sum of the xGOT minus the goals conceded gives the goals the keeper prevented."}
          </p>
          <p className="text-xs text-stone-500 mb-4 max-w-3xl leading-relaxed">
            {pt
              ? "Uma época são poucas centenas de remates, e a soma simples varia muito por acaso. Por isso o modelo aproxima cada guarda-redes da média, sobretudo quem enfrentou poucos remates, e publica o intervalo."
              : "A season is a few hundred shots, and the simple sum varies a lot by chance. So the model moves each keeper towards the average, above all those who faced few shots, and publishes the interval."}
          </p>

          {/* The null result, as the headline rather than a footnote: when no
              keeper's interval clears zero, the order below is description,
              not a finding. */}
          {gkSeparated === 0 && (
            <div className="mb-5 max-w-3xl border-t border-rule pt-2">
              <h3 className="text-sm text-ink mb-1">
                {pt
                  ? "Nenhum guarda-redes se distingue da média"
                  : "No goalkeeper stands apart from the average"}
              </h3>
              <p className="text-xs text-amber-800 leading-relaxed">
                {pt
                  ? `Nos ${int(gk.players.length)} guarda-redes analisados, o intervalo inclui sempre a média da Liga: com pouco mais de uma época de remates, não podemos dizer que algum seja melhor ou pior. A ordem abaixo mostra quem parou mais do que era esperado.`
                  : `For all ${int(gk.players.length)} goalkeepers analysed, the interval includes the league average: with little more than one season of shots, we cannot say that any of them is better or worse. The order below shows who stopped more than expected.`}
              </p>
            </div>
          )}

          <PlayerRatingList
            entries={gk.players}
            locale={locale}
            metricHeader={pt ? "Golos evitados por 90'" : "Goals prevented per 90"}
            valueHeader={pt ? "por 90" : "per 90"}
            playerSlugs={playerSlugs}
            initialCount={12}
            labels={listLabels(gk.meta.intervalPct)}
            detailCells={(e) => [
              ...(e.shots !== null
                ? [
                    {
                      label: pt ? "Remates enfrentados" : "Shots faced",
                      value: int(e.shots),
                    },
                  ]
                : []),
              ...(e.xgotFaced !== null && e.goalsConceded !== null
                ? [
                    {
                      label: pt ? "xGOT / golos sofridos" : "xGOT / conceded",
                      value: `${nf(e.xgotFaced, 1)} / ${int(e.goalsConceded)}`,
                    },
                  ]
                : []),
              ...(e.raw !== null
                ? [
                    {
                      label: pt ? "Bruto (sem modelo)" : "Raw (unmodelled)",
                      value: nf(e.raw, 1),
                    },
                  ]
                : []),
              ...(e.pAbove !== null
                ? [
                    {
                      label: pt ? "Prob. acima da média" : "P(above average)",
                      value: formatPosterior(e.pAbove, pt ? "pt" : "en"),
                    },
                  ]
                : []),
            ]}
          />

          <MetaFootnote
            block={gk}
            caveat={
              pt
                ? "Os mapas de remates só existem desde 2025-26. Com pouco mais de uma época de dados, os intervalos são largos."
                : "Shot maps only exist since 2025-26. With little more than one season of data, the intervals are wide."
            }
          />
          <PositionalTable rows={gk.positional} />
        </section>
      )}

      {/* -------------------------------------------------------- 4. defenders */}
      {def && (
        <section className="mb-12 border-t border-rule pt-8">
          <h2 className="text-2xl md:text-[28px] mb-1">
            {pt ? "Defesas" : "Defenders"}
          </h2>

          {def.players.length > 0 ? (
            <>
              <p className="text-sm text-stone-500 mb-2 max-w-3xl leading-relaxed">
                {pt
                  ? "Golos sofridos pela equipa com e sem cada jogador em campo. Os desarmes não contam: um defesa com muitos cortes pode só estar sob pressão constante."
                  : "Goals conceded by the team with and without each player on the pitch. Tackles do not count: a defender making many clearances may just be under constant pressure."}
              </p>
              <p className="border-t border-rule pt-2 text-xs leading-relaxed text-amber-800 mb-5 max-w-3xl">
                <strong className="font-semibold">{pt ? "Ressalva:" : "Caveat:"}</strong>{" "}
                {pt
                  ? "lê os intervalos antes dos valores. Colegas que jogam sempre juntos são difíceis de separar e, em 34 jornadas, os intervalos são largos. As diferenças pequenas não querem dizer nada."
                  : "read the intervals before the values. Team-mates who always play together are hard to tell apart and, over 34 matches, the intervals are wide. Small differences mean nothing."}
              </p>

              <PlayerRatingList
                entries={def.players}
                locale={locale}
                metricHeader={
                  pt ? "Golos evitados por 90'" : "Goals prevented per 90"
                }
                valueHeader={pt ? "por 90" : "per 90"}
                playerSlugs={playerSlugs}
                initialCount={12}
                labels={listLabels(def.meta.intervalPct)}
                detailCells={(e) => [
                  ...(e.minutes !== null
                    ? [{ label: pt ? "Minutos" : "Minutes", value: int(e.minutes) }]
                    : []),
                  ...(e.matches !== null
                    ? [{ label: pt ? "Jogos" : "Matches", value: int(e.matches) }]
                    : []),
                  ...(e.pAbove !== null
                    ? [
                        {
                          label: pt ? "Prob. acima da média" : "P(above average)",
                          value: formatPosterior(e.pAbove, pt ? "pt" : "en"),
                        },
                      ]
                    : []),
                ]}
              />
              <PositionalTable rows={def.positional} />
            </>
          ) : (
            <>
              <p className="text-sm text-stone-600 mb-3 max-w-3xl leading-relaxed">
                {pt
                  ? "Não publicamos um ranking de defesas, porque os dados da Liga não chegam para o fazer."
                  : "We do not publish a ranking of defenders, because the league’s data are not enough to make one."}
              </p>
              <p className="text-sm text-stone-500 mb-3 max-w-3xl leading-relaxed">
                {pt
                  ? "O modelo tentou estimar quanto cada defesa reduz os golos sofridos pela equipa, comparando os jogos com e sem ele em campo. Mas os centrais jogam quase sempre com o mesmo parceiro, e em 34 jornadas não há jogos que cheguem para distinguir um do outro."
                  : "The model tried to estimate how much each defender reduces the goals his team concedes, comparing matches with and without him on the pitch. But centre-backs almost always play with the same partner, and 34 matchdays are not enough to tell one from the other."}
              </p>
              <p className="text-sm text-stone-500 mb-3 max-w-3xl leading-relaxed">
                {pt
                  ? `O modelo acaba por medir a defesa do clube, repartida por quem estava em campo. Dos ${
                      def.meta.nPlayers !== null ? int(def.meta.nPlayers) : "milhares de"
                    } jogadores estimados, nenhum passou o critério que fixámos antes de ver os resultados.`
                  : `The model ends up measuring the club’s defence, shared out among whoever was on the pitch. Of the ${
                      def.meta.nPlayers !== null ? int(def.meta.nPlayers) : "thousands of"
                    } players estimated, none passed the criterion we set before seeing the results.`}
              </p>

              {defNumbers.length > 0 && (
                <dl className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-3 border-t border-rule pt-4 max-w-3xl">
                  {defNumbers.map((d) => (
                    <div key={d.label}>
                      <dt className="text-[12px] text-graphite">
                        {d.label}
                      </dt>
                      <dd className="text-sm font-semibold tabular-nums text-stone-800">
                        {d.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
              {defText.length > 0 && (
                <dl className="mt-4 space-y-2 max-w-3xl">
                  {defText.map((d) => (
                    <div key={d.label}>
                      <dt className="text-[12px] text-graphite">
                        {d.label}
                      </dt>
                      <dd className="text-xs text-stone-600 leading-relaxed">
                        {d.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
              {ciPair && <p className="mt-4 max-w-3xl text-sm leading-relaxed text-stone-600">{ciPair}</p>}
              {defTechnical.length > 0 && (
                <Disclosure
                  className="mt-2 max-w-3xl"
                  summary={pt ? "Verificações técnicas do ajuste" : "Technical checks on the fit"}
                >
                  {/* The fit's convergence, here rather than in a second
                      disclosure of the same name under the footnote. */}
                  {(def.meta.maxRhat != null || def.meta.divergences != null) && (
                    <p className="mb-2 text-[11px] leading-relaxed text-stone-500">
                      {[
                        def.meta.maxRhat != null ? (pt ? `r̂ máximo ${nf(def.meta.maxRhat, 3)}` : `max r̂ ${nf(def.meta.maxRhat, 3)}`) : null,
                        def.meta.divergences != null ? (pt ? `${int(def.meta.divergences)} divergências` : `${int(def.meta.divergences)} divergences`) : null,
                      ].filter(Boolean).join(", ")}.
                    </p>
                  )}
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3">
                    {defTechnical.map((d) => (
                      <div key={d.label}>
                        <dt className="text-[11px] text-stone-500">{d.label}</dt>
                        <dd className="text-xs tabular-nums text-stone-700">{d.value}</dd>
                      </div>
                    ))}
                  </dl>
                </Disclosure>
              )}
            </>
          )}

          {/* The defenders' checks are already in their own disclosure above:
              one "Verificações técnicas do ajuste" per section. */}
          <MetaFootnote
            block={def}
            checks={!(def.players.length === 0 && defTechnical.length > 0)}
            caveat={
              pt
                ? "Mais-valia ajustada sobre golos sofridos, com encolhimento hierárquico."
                : "Adjusted plus-minus on goals conceded, with hierarchical shrinkage."
            }
          />
        </section>
      )}

      {/* ------------------------------------------------------------ closing */}
      <section className="border-t border-rule pt-6 max-w-3xl">
        <p className="text-xs text-stone-500 leading-relaxed">
          {pt
            ? "Cada métrica tem a sua escala: um 0,20 de finalização e um 0,20 de guarda-redes não são a mesma coisa. Não somes nem compares valores de secções diferentes."
            : "Each metric has its own scale: a 0.20 in finishing and a 0.20 in goalkeeping are not the same thing. Do not add or compare values from different sections."}
        </p>
        <Link
          href={methodologyHref}
          locale={locale}
          className="mt-3 inline-flex min-h-11 items-center gap-1 text-xs font-medium text-stone-600 hover:text-stone-900 underline underline-offset-2"
        >
          {pt ? "Como medimos os jogadores" : "How we measure players"}
          <ArrowRight aria-hidden="true" className="w-3 h-3" />
        </Link>

        {/* The correction history, dated and out of the way (audit CL-M2):
            a reader who chose "Jogadores" came for players, not for the
            story of a past mistake. */}
        <Disclosure
          className="mt-6 border-t border-rule text-sm"
          summary={pt ? "O que mudou nesta página (12 de agosto de 2026)" : "What changed on this page (12 August 2026)"}
        >
          <div className="space-y-3 pb-4 text-stone-600 leading-relaxed">
            <p>
              {pt
                ? "Até 12 de agosto de 2026 publicávamos um só ranking de jogadores, com os golos por 90 minutos acima de um substituto, como se valesse para a Liga inteira. Só media finalização: todos os guarda-redes tinham exatamente o mesmo valor. Desde então cada dimensão tem a sua métrica, com a sua escala, o seu intervalo e a sua amostra."
                : "Until 12 August 2026 we published a single player ranking, goals per 90 minutes above a replacement player, as if it held for the whole league. It only measured finishing: every goalkeeper had exactly the same value. Since then each dimension has its own metric, with its own scale, interval and sample."}
            </p>
          </div>
        </Disclosure>
      </section>
    </div>
  );
}
