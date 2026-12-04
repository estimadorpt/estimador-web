"use client";

import { useLocale, useTranslations } from "next-intl";
import { formatElectionNumber } from "@/lib/election-display";
import { CONTESTED_ENSC, districtsToWatch, SEAT_CHANGE_SHOWN, seatChangesOf } from "@/lib/election-aggregates";
import { partyColors, partyNames } from "@/lib/config/colors";

interface DistrictForecast {
  district_name: string;
  winning_party: string;
  probs: Record<string, number>;
}

interface ContestedData {
  districts: Record<string, {
    ENSC: number;
    delta2024?: Record<string, number>;
    parties?: Record<string, Record<string, number>>;
  }>;
}

interface DistrictSummaryProps {
  districtData: DistrictForecast[];
  contestedData: ContestedData;
  /** Names the districts whose two leaders are under a point apart (from the page, via closeLeads). */
  closeLeadNote?: string;
  /**
   * The level of the two part headings ("Mandatos em disputa", "Partido à
   * frente"); each district card's name sits one below. 3 by default (an
   * article's figure); 4 inside a DataCard, whose title is the h3.
   */
  headingLevel?: 3 | 4;
  /**
   * The note under "Mandatos em disputa" on what +1 and −1 compare with. The
   * archive's message names 2024 and a Castelo Branco example from its own
   * run; the live nowcast passes its own sentence.
   */
  seatChangeBaseline?: string;
  /**
   * How many contested districts get a card. 9 by default (the archive's three rows of three);
   * the live nowcast passes the number of districts, so the heading's count and the cards agree.
   */
  contestedShown?: number;
}

export function DistrictSummary({ districtData, contestedData, closeLeadNote, headingLevel = 3, seatChangeBaseline, contestedShown = 9 }: DistrictSummaryProps) {
  const t = useTranslations("forecast");
  const locale = useLocale();
  const Heading = headingLevel === 4 ? 'h4' : 'h3';
  const CardHeading = headingLevel === 4 ? 'h5' : 'h4';
  if (!districtData || districtData.length === 0) {
    return (
      <div className="text-center py-8 text-graphite">
        <p>{t("districtsLoading")}</p>
      </div>
    );
  }

  // Sort districts by competitiveness (ENSC score)
  const sortedDistricts = districtData
    .map(district => {
      const contestedInfo = contestedData?.districts?.[district.district_name];
      const competitiveness = contestedInfo?.ENSC || 0;
      
      // Get top 2 parties by probability
      const parties = Object.entries(district.probs)
        .sort(([,a], [,b]) => b - a)
        .slice(0, 2);
      
      return {
        ...district,
        competitiveness,
        topParties: parties,
        isContested: competitiveness > CONTESTED_ENSC
      };
    })
    .sort((a, b) => b.competitiveness - a.competitiveness);

  const contestedDistricts = sortedDistricts.filter(d => d.isContested);
  const belowThreshold = sortedDistricts.filter(d => !d.isContested);
  // Under the threshold is not the same as settled: name the districts whose
  // seats still move in a fifth to a third of the simulations (AEE3-V02).
  const watched = districtsToWatch(contestedData?.districts ?? {});
  const watchList = watched.map(w => {
    const pct = formatElectionNumber(w.probability * 100, locale);
    return `${w.district} (${w.party} ${w.direction === 'gain' ? t("seatGain", { pct }) : t("seatLoss", { pct })})`;
  });

  return (
    <div className="space-y-6">
      {/* Contested Districts */}
      {contestedDistricts.length > 0 && (
        <div>
          <Heading className="text-lg font-bold text-ink mb-4">
            {t("seatsInPlayTitle", { count: contestedDistricts.length })}
          </Heading>
          <p className="text-sm text-graphite mb-2">
            {t("seatsInPlayLede")}
          </p>
          {/* Named and explained before the ENSC badges below use it, so the
              term is never seen before its definition. */}
          <p className="text-xs text-graphite mb-2">
            <strong>{t("enscTerm")}</strong> {t("enscExplainer")}
          </p>
          {/* The +1/−1 below are measured against each party's own most
              frequent seat count in that district (the exporter's
              convention), not against 2024 or one joint allocation, so a
              district's gains and losses need not balance. */}
          <p className="text-xs text-graphite mb-4">{seatChangeBaseline ?? t("seatChangeBaseline")}</p>
          <div className="grid grid-cols-1 gap-x-8 md:grid-cols-2 lg:grid-cols-3">
            {contestedDistricts.slice(0, contestedShown).map(district => {
              // Every party past the 5% mark, not the first three: Lisboa's
              // CDU +1 (43%) was hidden behind three other rows (AEE3-V01).
              const partiesWithChanges = seatChangesOf(contestedData?.districts?.[district.district_name]);

              return (
                // A grid of readings under hairlines, the ENSC as plain text
                // beside the name: no card, no chip. Amber is the site's
                // caveat colour, not emphasis.
                <div key={district.district_name} className="border-t border-rule py-3">
                  <div className="flex items-baseline justify-between gap-3 mb-2">
                    <CardHeading className="font-semibold text-ink">{district.district_name}</CardHeading>
                    <span className="whitespace-nowrap text-xs text-graphite tabular-nums">
                      ENSC <span className="font-semibold text-ink">{formatElectionNumber(district.competitiveness, locale, 2)}</span>
                    </span>
                  </div>
                  <div className="space-y-2">
                    {partiesWithChanges.length > 0 ? partiesWithChanges.map(({ party, gainProb, loseProb }) => (
                      <div key={party} className="space-y-1">
                        <div className="flex items-center gap-2">
                          <div
                            aria-hidden="true"
                            className="w-3 h-3"
                            style={{ backgroundColor: partyColors[party as keyof typeof partyColors] }}
                          />
                          <span className="text-sm font-medium">
                            {partyNames[party as keyof typeof partyNames] || party}
                          </span>
                        </div>
                        <div className="ml-5 text-xs text-graphite">
                          {gainProb > SEAT_CHANGE_SHOWN && (
                            <span className="text-green-700">{t("seatGain", { pct: formatElectionNumber(gainProb * 100, locale) })}</span>
                          )}
                          {gainProb > SEAT_CHANGE_SHOWN && loseProb > SEAT_CHANGE_SHOWN && <span className="mx-1">•</span>}
                          {loseProb > SEAT_CHANGE_SHOWN && (
                            <span className="text-red-700">{t("seatLoss", { pct: formatElectionNumber(loseProb * 100, locale) })}</span>
                          )}
                        </div>
                      </div>
                    )) : (
                      <div className="text-xs text-graphite">{t("closeRace")}</div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* The party ahead in votes in every district and region: the same
          count as the map (14/5/1), not a likely-winner count over a subset. */}
      <div>
        <Heading className="text-lg font-bold text-ink mb-1">
          {t("likelyWinners")}
        </Heading>
        <p className="text-xs text-graphite mb-4">
          {t("likelyWinnersSubtitle", { total: districtData.length })}
        </p>
        <div className="border-t border-rule pt-3">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-6 gap-y-4">
            {Object.values(partyColors).map((color, index) => {
              const party = Object.keys(partyColors)[index];
              const wins = districtData.filter(d => d.winning_party === party).length;
              
              if (wins === 0) return null;
              
              return (
                <div key={party}>
                  {/* The count in ink, the party's colour as a swatch beside
                      its name: colour belongs to the data, never to text. */}
                  <div className="disp text-[28px] leading-8 text-ink tabular-nums">{wins}</div>
                  <div className="flex items-center gap-2 text-sm font-medium text-ink">
                    <span aria-hidden="true" className="inline-block size-3 shrink-0" style={{ backgroundColor: color }} />
                    {partyNames[party as keyof typeof partyNames] || party}
                  </div>
                  <div className="text-xs text-graphite">{t("districtsUnit", { count: wins })}</div>
                </div>
              );
            })}
          </div>
        </div>
        {closeLeadNote && <p className="mt-3 text-xs text-graphite">{closeLeadNote}</p>}
      </div>

      {/* Summary Stats */}
      <div className="border-t border-ink pt-3">
        <div className="grid grid-cols-3 gap-4">
          <div>
            <div className="text-2xl font-bold text-ink tabular-nums">{districtData.length}</div>
            <div className="text-sm text-graphite">{t("totalDistricts")}</div>
          </div>
          <div>
            <div className="text-2xl font-bold text-ink tabular-nums">{contestedDistricts.length}</div>
            <div className="text-sm text-graphite">{t("seatsInPlay")}</div>
          </div>
          <div>
            <div className="text-2xl font-bold text-ink tabular-nums">{belowThreshold.length}</div>
            <div className="text-sm text-graphite">{t("belowThreshold")}</div>
          </div>
        </div>
      </div>
      {watchList.length > 0 && (
        <p className="-mt-4 text-xs text-graphite">
          {t("belowThresholdWatch", { list: new Intl.ListFormat(locale === "en" ? "en-GB" : "pt-PT", { type: "conjunction" }).format(watchList) })}
        </p>
      )}
    </div>
  );
}