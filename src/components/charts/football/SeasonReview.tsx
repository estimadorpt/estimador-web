"use client";

import { useEffect, useRef, useState } from "react";
import {
  ligaTeamColors,
  ligaTeamShortNames,
  teamDisplayName,
  teamLogoSrc,
} from "@/lib/config/football";
import { ChartTable } from "@/components/viz/ChartTable";
import { Square } from "@/components/viz/Square";
import { formatPercent } from "@/lib/football-format";
import { mix } from "@/lib/scroll-scenes";
import { BRAND } from "@/lib/brand";

/** A forecast rebuilt after the fact: the same square, pale (a hollow one is a reader's guess). */
const pale = (colour: string) => mix(colour, BRAND.paper, 0.6);

/* ------------------------------------------------------------------ types */

export interface SeasonReviewRow {
  pos: number;
  team: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  gd: number;
  points: number;
}

export interface SeasonReviewXpts {
  team: string;
  played: number;
  xpts: number;
  xgf: number;
  xga: number;
}

export interface SeasonReviewLuck {
  team: string;
  pos: number;
  points: number;
  xpts: number;
  delta: number;
  gf: number;
  xgf: number;
  finishing: number;
  ga: number;
  xga: number;
  prevention: number;
  xpts_pos: number;
  pos_delta: number;
}

export interface SeasonReviewRace {
  matchdays: number[];
  series: { team: string; values: (number | null)[]; peak: number }[];
}

export interface SeasonReviewCheckpoint {
  matchday: number;
  points_mae: number | null;
  favourite: string;
  favourite_p: number;
  champion_p: number | null;
  champion_predicted_pts: number | null;
  favourite_correct: boolean;
  relegated_hits: number;
}

export interface SeasonReviewData {
  season: string;
  generated: string;
  teams: number;
  matches_played: number;
  matches_total: number;
  matchdays: number;
  xg_matches_per_team: number;
  champion: string;
  runner_up: string | null;
  relegated: string[];
  table: SeasonReviewRow[];
  xpts_table: SeasonReviewXpts[];
  luck: SeasonReviewLuck[];
  overperformers: SeasonReviewLuck[];
  underperformers: SeasonReviewLuck[];
  forecast_matchdays: number[];
  title_race: SeasonReviewRace;
  relegation_race: SeasonReviewRace;
  report_card: {
    champion: string;
    relegated: string[];
    checkpoints: SeasonReviewCheckpoint[];
    favourite_correct_from: number | null;
    relegation_correct_from: number | null;
    n_forecasts: number;
  } | null;
}

/* ------------------------------------------------------------- formatting */

function fmt(v: number, d: number, pt: boolean) {
  return v.toLocaleString(pt ? "pt-PT" : "en-GB", {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });
}

function signed(v: number, d: number, pt: boolean) {
  return (v > 0 ? "+" : v < 0 ? "−" : "") + fmt(Math.abs(v), d, pt);
}

/* ------------------------------------------------------------ final table */

export function FinalTable({
  data,
  locale = "pt",
}: {
  data: SeasonReviewData;
  locale?: string;
}) {
  const pt = locale !== "en";
  const xpts = new Map(data.xpts_table.map((r) => [r.team, r]));
  const luck = new Map(data.luck.map((r) => [r.team, r]));
  const relegated = new Set(data.relegated);

  const th = "text-[12px] font-semibold text-graphite py-2";
  // Numbers need air between them on a phone: at 360 px "13 11 10" ran
  // together as "131110" (audit UXM-V01). Draws and defeats drop below sm.
  const num = "py-2 pl-2 text-right tabular-nums";

  return (
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={pt ? `Classificação final da Liga Portugal ${data.season}` : `Final Liga Portugal ${data.season} standings`}>
      <table className="w-full text-sm">
        <caption className="sr-only">
          {pt
            ? `Classificação final da Liga Portugal ${data.season}, com pontos esperados a partir do xG`
            : `Final Liga Portugal ${data.season} standings, with expected points from xG`}
        </caption>
        <thead>
          <tr className="border-b border-stone-300">
            <th scope="col" className={`${th} text-left w-8`}>
              #
            </th>
            <th scope="col" className={`${th} text-left`}>
              {pt ? "Equipa" : "Team"}
            </th>
            <th scope="col" className={`${th} pl-2 text-right w-9`}>
              <abbr title={pt ? "Vitórias" : "Won"} className="no-underline">{pt ? "V" : "W"}</abbr>
            </th>
            <th scope="col" className={`${th} pl-2 text-right w-9 hidden sm:table-cell`}>
              <abbr title={pt ? "Empates" : "Drawn"} className="no-underline">{pt ? "E" : "D"}</abbr>
            </th>
            <th scope="col" className={`${th} pl-2 text-right w-9 hidden sm:table-cell`}>
              <abbr title={pt ? "Derrotas" : "Lost"} className="no-underline">{pt ? "D" : "L"}</abbr>
            </th>
            <th scope="col" className={`${th} pl-2 text-right w-10 hidden sm:table-cell`}>
              <abbr title={pt ? "Golos marcados" : "Goals for"} className="no-underline">{pt ? "GM" : "GF"}</abbr>
            </th>
            <th scope="col" className={`${th} pl-2 text-right w-10 hidden sm:table-cell`}>
              <abbr title={pt ? "Golos sofridos" : "Goals against"} className="no-underline">{pt ? "GS" : "GA"}</abbr>
            </th>
            <th scope="col" className={`${th} pl-2 text-right w-11`}>
              {pt ? "DG" : "GD"}
            </th>
            <th scope="col" className={`${th} pl-2 text-right w-11`}>
              Pts
            </th>
            <th scope="col" className={`${th} pl-2 text-right w-12`}>
              xPts
            </th>
            <th scope="col" className={`${th} pl-2 text-right w-16`}>
              Pts − xPts
            </th>
          </tr>
        </thead>
        <tbody>
          {data.table.map((row) => {
            const x = xpts.get(row.team);
            const l = luck.get(row.team);
            const color = ligaTeamColors[row.team] || BRAND.muted;
            const isChampion = row.pos === 1;
            const isRelegated = relegated.has(row.team);
            return (
              <tr
                key={row.team}
                // No row tints: the champion's name is set heavier and an
                // ink rule closes the row above the relegated ones (a bottom
                // rule: in collapsed borders the upper row's wins).
                className={`border-b ${
                  !isRelegated && relegated.has(data.table[row.pos]?.team ?? "") ? "border-b-ink" : "border-grid"
                }`}
              >
                <td className="py-2 tabular-nums text-stone-500 text-xs">{row.pos}</td>
                <td className="py-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-0.5 h-4 flex-shrink-0"
                      style={{ backgroundColor: color }}
                    />
                    {teamLogoSrc(row.team) && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={teamLogoSrc(row.team)}
                        alt=""
                        width={16}
                        height={16}
                        loading="lazy"
                        decoding="async"
                        className="w-4 h-4 object-contain flex-shrink-0"
                      />
                    )}
                    <span className={`${isChampion ? "font-semibold text-ink" : "font-medium text-stone-800"} truncate sm:hidden`}>
                      {ligaTeamShortNames[row.team] || row.team}
                    </span>
                    <span className={`${isChampion ? "font-semibold text-ink" : "font-medium text-stone-800"} truncate hidden sm:inline`}>
                      {teamDisplayName(row.team)}
                    </span>
                    {row.lost === 0 && (
                      <span className="flex-shrink-0 text-[12px] font-semibold text-emerald-700">
                        {pt ? "invicto" : "unbeaten"}
                      </span>
                    )}
                  </div>
                </td>
                <td className={`${num} text-stone-600`}>{row.won}</td>
                <td className={`${num} text-stone-600 hidden sm:table-cell`}>{row.drawn}</td>
                <td className={`${num} text-stone-600 hidden sm:table-cell`}>{row.lost}</td>
                <td className={`${num} text-stone-600 hidden sm:table-cell`}>
                  {row.gf}
                </td>
                <td className={`${num} text-stone-600 hidden sm:table-cell`}>
                  {row.ga}
                </td>
                <td className={`${num} text-stone-500`}>
                  {row.gd > 0 ? `+${row.gd}` : row.gd < 0 ? `−${Math.abs(row.gd)}` : row.gd}
                </td>
                <td className={`${num} font-bold text-stone-900`}>
                  {row.points}
                </td>
                <td className={`${num} text-stone-500`}>
                  {x ? fmt(x.xpts, 1, pt) : "—"}
                </td>
                <td
                  className={`${num} font-semibold ${
                    !l ? "text-stone-500" : l.delta >= 0 ? "text-emerald-700" : "text-red-700"
                  }`}
                >
                  {l ? signed(l.delta, 1, pt) : "—"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/* --------------------------------------------------- title race evolution */

export function TitleRaceEvolution({
  race,
  totalMatchdays,
  locale = "pt",
  outcomeLabel,
  reconstructed = [],
}: {
  race: SeasonReviewRace;
  totalMatchdays: number;
  locale?: string;
  /** Short note pinned to the right edge, e.g. who actually won. */
  outcomeLabel?: string;
  /** Matchdays whose forecast was generated afterwards: drawn hollow. */
  reconstructed?: number[];
}) {
  const pt = locale !== "en";
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(760);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => setWidth(Math.max(280, el.clientWidth));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const mds = race.matchdays;
  if (mds.length === 0 || race.series.length === 0) return null;
  // The football percentage rule: never "0%" for a non-zero value nor "100%"
  // short of certain (F17: Porto's 99.78% at matchday 31 printed as 100%).
  const pctText = (v: number | null | undefined) =>
    v === null || v === undefined ? "—" : formatPercent(v, locale);
  const rebuilt = new Set(reconstructed);

  const narrow = width < 520;
  // Room for "100%" at 11px on a phone (audit UXM2-13) and for the end
  // labels' full club names on a wide screen (UXD2-01).
  const padL = 40;
  const padR = narrow ? 12 : 110;
  const padT = 14;
  const plotH = narrow ? 190 : 240;
  const axisH = 30;
  const H = padT + plotH + axisH;

  const innerW = Math.max(60, width - padL - padR);
  // x-domain runs to the end of the real season, not to the last forecast —
  // the gap between them is the point.
  const lastMd = Math.max(totalMatchdays, mds[mds.length - 1]);
  const firstMd = 1;
  const x = (md: number) => padL + ((md - firstMd) / (lastMd - firstMd)) * innerW;
  const y = (p: number) => padT + plotH - p * plotH;

  const yTicks = [0, 0.25, 0.5, 0.75, 1];
  const xTicks = [1, 5, 10, 15, 20, 25, 30, lastMd].filter(
    (v, i, a) => v <= lastMd && a.indexOf(v) === i
  );
  const lastForecastMd = mds[mds.length - 1];
  // End labels sorted by height and pushed at least 13px apart.
  const endY = new Map<string, number>();
  {
    const ends = race.series
      .map(s => ({ team: s.team, v: s.values[s.values.length - 1] }))
      .filter((e): e is { team: string; v: number } => e.v !== null && e.v !== undefined)
      .map(e => ({ team: e.team, y: y(e.v) + 4 }))
      .sort((a, b) => b.y - a.y);
    // From the bottom up, so no label drops under the axis.
    const floor = padT + plotH - 2;
    for (let i = 0; i < ends.length; i++) {
      const limit = i === 0 ? floor : ends[i - 1].y - 13;
      if (ends[i].y > limit) ends[i].y = limit;
      endY.set(ends[i].team, ends[i].y);
    }
  }

  const lineFor = (values: (number | null)[]) =>
    values
      .map((v, i) => (v === null ? null : `${x(mds[i])},${y(v)}`))
      .filter((s): s is string => s !== null)
      .map((s, i) => `${i === 0 ? "M" : "L"}${s}`)
      .join(" ");

  const described = race.series
    .map(
      (s) =>
        `${teamDisplayName(s.team)} ${formatPercent(s.values[0] ?? 0, locale)} → ${formatPercent(
          s.values[s.values.length - 1] ?? 0,
          locale
        )}`
    )
    .join("; ");

  return (
    <div ref={containerRef} className="relative w-full">
      <svg
        width={width}
        height={H}
        role="img"
        onMouseLeave={() => setHover(null)}
        aria-label={
          pt
            ? `Probabilidade de título atribuída pelo modelo em cada previsão, da jornada ${mds[0]} à ${lastForecastMd}. ${described}. Os valores estão na tabela abaixo.`
            : `Model championship probability at each forecast, from matchday ${mds[0]} to ${lastForecastMd}. ${described}. The values are in the table below.`
        }
      >
        {/* gridlines + y ticks */}
        {yTicks.map((tk) => (
          <g key={tk}>
            <line
              x1={padL}
              x2={padL + innerW}
              y1={y(tk)}
              y2={y(tk)}
              stroke={BRAND.line}
              strokeWidth="1"
            />
            <text
              x={padL - 6}
              y={y(tk) + 3}
              textAnchor="end"
              className="fill-stone-500"
              fontSize="11"
            >
              {Math.round(tk * 100)}%
            </text>
          </g>
        ))}

        {/* region past the last published forecast */}
        <rect
          x={x(lastForecastMd)}
          y={padT}
          width={Math.max(0, x(lastMd) - x(lastForecastMd))}
          height={plotH}
          fill={BRAND.parchment}
        />
        <line
          x1={x(lastForecastMd)}
          x2={x(lastForecastMd)}
          y1={padT}
          y2={padT + plotH}
          stroke={BRAND.faint}
          strokeWidth="1"
          strokeDasharray="3 3"
        />
        {/* The note under the chart says the forecasts stop here; a label
            inside the band ran over the end labels (audit UXD2-01). */}

        {/* series */}
        {race.series.map((s) => {
          const color = ligaTeamColors[s.team] || BRAND.muted;
          const lastIdx = s.values.length - 1;
          const lastVal = s.values[lastIdx];
          return (
            <g key={s.team}>
              <path d={lineFor(s.values)} fill="none" stroke={color} strokeWidth="2" />
              {s.values.map((v, i) =>
                v === null ? null : rebuilt.has(mds[i]) ? (
                  <Square key={i} cx={x(mds[i])} cy={y(v)} side={5.5} fill={pale(color)} />
                ) : (
                  <Square key={i} cx={x(mds[i])} cy={y(v)} side={5.5} fill={color} />
                )
              )}
              {!narrow && lastVal !== null && lastVal !== undefined && endY.has(s.team) && (
                // Ink text with a colour swatch, dodged apart, with the hub's
                // club names (audit UXD2-01, A11Y2-10).
                <g>
                  <line x1={x(lastForecastMd) + 3} x2={x(lastForecastMd) + 7} y1={y(lastVal)} y2={endY.get(s.team)! - 4} stroke={color} strokeWidth="1" />
                  <rect x={x(lastForecastMd) + 8} y={endY.get(s.team)! - 9} width="6" height="6" fill={color} />
                  <text
                    x={x(lastForecastMd) + 17}
                    y={endY.get(s.team)!}
                    fontSize="11"
                    fontWeight="600"
                    fill={BRAND.ink}
                  >
                    {teamDisplayName(s.team)} {pctText(lastVal)}
                  </text>
                </g>
              )}
            </g>
          );
        })}

        {/* x axis */}
        <line
          x1={padL}
          x2={padL + innerW}
          y1={padT + plotH}
          y2={padT + plotH}
          stroke={BRAND.ink}
          strokeWidth="1"
        />
        {xTicks.map((tk) => (
          <text
            key={tk}
            x={x(tk)}
            y={padT + plotH + 15}
            textAnchor="middle"
            className="fill-stone-500"
            fontSize="11"
          >
            {tk}
          </text>
        ))}
        <text
          x={padL}
          y={padT + plotH + 28}
          className="fill-stone-500"
          fontSize="11"
        >
          {pt ? "jornada" : "matchday"}
        </text>

        {/* Hover: one invisible column per published matchday. */}
        {hover !== null && (
          <line
            x1={x(mds[hover])}
            x2={x(mds[hover])}
            y1={padT}
            y2={padT + plotH}
            stroke={BRAND.muted}
            strokeWidth="1"
          />
        )}
        {mds.map((md, i) => {
          const left = i === 0 ? padL : (x(mds[i - 1]) + x(md)) / 2;
          const right = i === mds.length - 1 ? x(md) + 6 : (x(md) + x(mds[i + 1])) / 2;
          return (
            <rect
              key={md}
              x={left}
              y={padT}
              width={Math.max(1, right - left)}
              height={plotH}
              fill="transparent"
              onMouseEnter={() => setHover(i)}
            />
          );
        })}
      </svg>

      {hover !== null && (
        <div
          className="pointer-events-none absolute top-2 border border-ink bg-paper px-3 py-2 text-xs"
          style={{
            left: Math.min(Math.max(0, x(mds[hover]) + 10), Math.max(0, width - 170)),
          }}
        >
          <div className="mb-1 font-bold text-ink">
            {pt ? "Jornada" : "Matchday"} {mds[hover]}
            {rebuilt.has(mds[hover]) && (
              <span className="font-normal text-stone-500">{pt ? ", reconstituída" : ", reconstructed"}</span>
            )}
          </div>
          {race.series.map((s) => (
            <div key={s.team} className="flex justify-between gap-4 tabular-nums">
              <span className="text-stone-600">{teamDisplayName(s.team)}</span>
              <span className="font-semibold text-ink">{pctText(s.values[hover])}</span>
            </div>
          ))}
        </div>
      )}

      {narrow && (
        <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1 text-[11px]">
          {race.series.map((s) => (
            <span key={s.team} className="inline-flex items-center gap-1.5">
              <span
                className="inline-block w-3 h-0.5"
                style={{ backgroundColor: ligaTeamColors[s.team] || BRAND.muted }}
              />
              <span className="text-stone-600">{teamDisplayName(s.team)}</span>
            </span>
          ))}
        </div>
      )}

      {rebuilt.size > 0 && (
        <div className="flex flex-wrap gap-x-5 gap-y-1 mt-2 text-[11px] text-stone-600">
          <span className="inline-flex items-center gap-1.5">
            <svg width="10" height="10" aria-hidden="true"><Square cx={5} cy={5} side={7} fill={BRAND.muted} /></svg>
            {pt ? "Publicada na altura" : "Published at the time"}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <svg width="10" height="10" aria-hidden="true"><Square cx={5} cy={5} side={7} fill={pale(BRAND.muted)} /></svg>
            {pt ? "Reconstituída depois" : "Reconstructed afterwards"}
          </span>
        </div>
      )}

      {outcomeLabel && (
        <p className="text-xs text-stone-500 mt-2">{outcomeLabel}</p>
      )}

      <ChartTable
        caption={pt ? "Probabilidade de título por jornada" : "Title probability by matchday"}
        columns={[
          pt ? "Jornada" : "Matchday",
          ...(rebuilt.size > 0 ? [pt ? "Previsão" : "Forecast"] : []),
          ...race.series.map((s) => teamDisplayName(s.team)),
        ]}
        rows={mds.map((md, i) => [
          md,
          ...(rebuilt.size > 0
            ? [rebuilt.has(md) ? (pt ? "reconstituída" : "reconstructed") : (pt ? "publicada" : "published")]
            : []),
          ...race.series.map((s) => pctText(s.values[i])),
        ])}
      />
    </div>
  );
}

/* ------------------------------------------------------------ report card */

export function ReportCard({
  data,
  locale = "pt",
  reconstructed = [],
}: {
  data: SeasonReviewData;
  locale?: string;
  /** Matchdays whose forecast was generated afterwards. */
  reconstructed?: number[];
}) {
  const pt = locale !== "en";
  const rc = data.report_card;
  if (!rc || rc.checkpoints.length === 0) return null;
  const rebuilt = new Set(reconstructed);
  const nRebuilt = rc.checkpoints.filter((c) => rebuilt.has(c.matchday)).length;
  const nPublished = rc.checkpoints.length - nRebuilt;

  const lastCp = rc.checkpoints[rc.checkpoints.length - 1];
  const maxMae = Math.max(...rc.checkpoints.map((c) => c.points_mae ?? 0), 1);

  return (
    <div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-6 gap-y-6 mb-6">
        {[
          {
            value: `${rc.checkpoints.filter((c) => c.favourite_correct).length}/${rc.n_forecasts}`,
            label: pt
              ? `previsões com o campeão como favorito${nRebuilt ? ` (${nPublished} publicadas, ${nRebuilt} reconstituídas)` : ""}`
              : `forecasts with the champion as favourite${nRebuilt ? ` (${nPublished} published, ${nRebuilt} reconstructed)` : ""}`,
          },
          {
            value:
              rc.relegation_correct_from !== null
                ? pt
                  ? `jornada ${rc.relegation_correct_from}`
                  : `matchday ${rc.relegation_correct_from}`
                : "—",
            label: pt
              ? `a partir da qual os dois despromovidos foram sempre os dois últimos do modelo${rc.relegation_correct_from !== null && rebuilt.has(rc.relegation_correct_from) ? " (começando numa previsão reconstituída)" : ""}`
              : `from which the two relegated clubs were always the model’s bottom two${rc.relegation_correct_from !== null && rebuilt.has(rc.relegation_correct_from) ? " (starting from a reconstructed forecast)" : ""}`,
          },
          {
            value: `${fmt(lastCp.points_mae ?? 0, 1, pt)} pts`,
            label: pt
              ? `erro médio nos pontos finais na última previsão (jornada ${lastCp.matchday}${rebuilt.has(lastCp.matchday) ? ", reconstituída" : ""})`
              : `mean error on final points in the last forecast (matchday ${lastCp.matchday}${rebuilt.has(lastCp.matchday) ? ", reconstructed" : ""})`,
          },
        ].map((kpi) => (
          <div key={kpi.label} className="border-t border-ink pt-3">
            <div className="text-2xl font-display font-extrabold text-ink tabular-nums">
              {kpi.value}
            </div>
            <div className="text-xs text-stone-500 mt-1 leading-snug">{kpi.label}</div>
          </div>
        ))}
      </div>

      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={pt ? "Erro médio absoluto dos pontos finais previstos" : "Mean absolute error of predicted final points"}>
        <table className="w-full text-sm">
          <caption className="sr-only">
            {pt
              ? "Erro médio absoluto dos pontos finais previstos, por previsão"
              : "Mean absolute error of predicted final points, by forecast"}
          </caption>
          <thead>
            <tr className="border-b border-ink">
              <th
                scope="col"
                className="text-[12px] font-semibold text-graphite py-2 text-left"
              >
                {pt ? "Jornada" : "Matchday"}
              </th>
              <th
                scope="col"
                className="text-[12px] font-semibold text-graphite py-2 text-right w-20"
              >
                {pt
                  ? `${teamDisplayName(rc.champion)} campeão`
                  : `${teamDisplayName(rc.champion)} champion`}
              </th>
              <th
                scope="col"
                className="text-[12px] font-semibold text-graphite py-2 text-left pl-4"
              >
                {pt ? "Erro médio nos pontos finais" : "Mean error on final points"}
              </th>
            </tr>
          </thead>
          <tbody>
            {rc.checkpoints.map((c) => (
              <tr key={c.matchday} className="border-b border-grid">
                <td className="py-1.5 tabular-nums text-stone-600">
                  {c.matchday}
                  {rebuilt.has(c.matchday) && (
                    <span className="ml-2 text-[11px] text-stone-500">
                      {pt ? "reconstituída" : "reconstructed"}
                    </span>
                  )}
                </td>
                <td className="py-1.5 tabular-nums text-right text-stone-700 font-medium">
                  {c.champion_p === null ? "—" : formatPercent(c.champion_p, locale)}
                </td>
                <td className="py-1.5 pl-4">
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-3 border-b border-scale relative min-w-[60px]">
                      <div
                        className="absolute top-0 bottom-px left-0 bg-stone-400"
                        style={{
                          width: `${((c.points_mae ?? 0) / maxMae) * 100}%`,
                        }}
                      />
                    </div>
                    <span className="text-xs tabular-nums text-stone-500 w-10 text-right">
                      {c.points_mae !== null ? fmt(c.points_mae, 1, pt) : "—"}
                    </span>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
