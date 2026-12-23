"use client";

import React from 'react';
import { useLocale } from 'next-intl';
import { SecondRoundForecastData } from '@/types';
import { IntervalBand } from '@/components/instrument';
import { formatElectionPercent } from '@/lib/election-display';
import { BLANK_NULL } from '@/lib/election-aggregates';

interface SecondRoundForecastBarsProps {
  forecast: SecondRoundForecastData;
  showUncertainty?: boolean;
  translations: {
    projectedVoteShare: string;
    confidenceInterval: string;
    blankNull: string;
    leading: string;
  };
}

/**
 * Election-day shares of all ballots, blank and null included. Because the
 * denominator includes blank and null ballots, no 50% "majority" marker is
 * drawn here: a majority is a majority of the valid vote, which the cards
 * and the simulation chart above show.
 */
export function SecondRoundForecastBars({
  forecast,
  showUncertainty = true,
  translations,
}: SecondRoundForecastBarsProps) {
  const locale = useLocale();
  // The data key is tested untranslated; only the label is translated.
  const candidates = forecast.candidates.map(c => ({
    ...c,
    isBlankNull: c.name === BLANK_NULL,
    label: c.name === BLANK_NULL ? translations.blankNull : c.name,
  }));

  // Round ticks every 25 points (0, 25, 50, 75%). The 50% tick is a scale
  // mark only: on this denominator (all ballots) it is not the majority line,
  // which the simulation chart above draws on the valid vote.
  const maxValue = Math.max(...candidates.map(c => showUncertainty ? c.ci_upper : c.mean));
  const scaleMax = Math.min(1, Math.max(0.5, Math.ceil(maxValue * 4 + 1e-9) / 4));
  const ticks = Array.from({ length: Math.round(scaleMax * 4) + 1 }, (_, i) => i / 4);
  const formatPercent = (value: number) => formatElectionPercent(value, locale);

  return (
    <div className="space-y-4">
      {candidates.map((candidate, index) => {
        return (
          <div key={candidate.name}>
            <div className="flex items-center justify-between mb-1.5">
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 flex-shrink-0" style={{ backgroundColor: candidate.color }} />
                <span className="text-sm font-semibold text-ink">{candidate.label}</span>
                {index === 0 && !candidate.isBlankNull && (
                  <span className="text-xs text-graphite">{translations.leading}</span>
                )}
              </div>
              <span className="text-sm font-semibold text-ink tabular-nums">{formatPercent(candidate.mean)}</span>
            </div>

            {showUncertainty && (
              <IntervalBand lo={candidate.ci_lower} md={candidate.mean} hi={candidate.ci_upper} min={0} max={scaleMax} />
            )}

            {showUncertainty && (
              <div className="text-xs text-graphite mt-1 tabular-nums">
                {translations.confidenceInterval}: {formatPercent(candidate.ci_lower)}–{formatPercent(candidate.ci_upper)}
              </div>
            )}
          </div>
        );
      })}

      <div className="relative h-5 mt-3 border-t border-rule" aria-hidden="true">
        {ticks.map((tick, i) => (
          <span
            key={tick}
            className="absolute top-1.5 text-xs text-graphite tabular-nums"
            style={i === 0 ? { left: 0 } : i === ticks.length - 1 ? { right: 0 } : { left: `${(tick / scaleMax) * 100}%`, transform: 'translateX(-50%)' }}
          >
            {formatElectionPercent(tick, locale, 0)}
          </span>
        ))}
      </div>
    </div>
  );
}
