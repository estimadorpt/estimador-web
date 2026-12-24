"use client";

import React from 'react';
import { useLocale } from 'next-intl';
import { PresidentialForecastData } from '@/types';
import { IntervalBand } from '@/components/instrument';
import { formatElectionPercent } from '@/lib/election-display';

interface PresidentialForecastBarsProps {
  forecast: PresidentialForecastData;
  showUncertainty?: boolean;
  maxCandidates?: number;
  translations?: {
    projectedVoteShare: string;
    confidenceInterval: string;
  };
}

export function PresidentialForecastBars({
  forecast,
  showUncertainty = true,
  maxCandidates = 8,
  translations = {
    projectedVoteShare: 'Projected vote share',
    confidenceInterval: '95% CI',
  },
}: PresidentialForecastBarsProps) {
  const locale = useLocale();
  const pt = locale !== 'en';
  // "Others" is not a candidate: it gets a line under the bars, not a bar.
  const candidates = forecast.candidates
    .filter(c => c.name !== 'Others')
    .slice(0, maxCandidates);
  const others = forecast.candidates.find(c => c.name === 'Others');

  // The axis runs to the next round ten above the widest interval, with a
  // tick every ten points (0, 10, 20, 30%), never a "17,5%" midpoint.
  const maxValue = Math.max(
    ...candidates.map(c => showUncertainty ? c.ci_upper : c.mean)
  );
  const scaleMax = Math.min(1, Math.max(0.1, Math.ceil(maxValue * 10 + 1e-9) / 10));
  const ticks = Array.from({ length: Math.round(scaleMax * 10) + 1 }, (_, i) => i / 10);

  const formatPercent = (value: number) => formatElectionPercent(value, locale);

  return (
    <div className="space-y-4">
      {candidates.map((candidate) => {
        return (
          <div key={candidate.name}>
            {/* Candidate name and value */}
            <div className="flex items-center justify-between mb-1.5">
              <div className="flex items-center gap-2">
                <div
                  className="w-2.5 h-2.5 flex-shrink-0"
                  style={{ backgroundColor: candidate.color }}
                />
                <span className="text-sm font-semibold text-ink">
                  {candidate.name}
                </span>

              </div>
              <div className="text-right">
                <span className="text-sm font-semibold text-ink tabular-nums">
                  {formatPercent(candidate.mean)}
                </span>
              </div>
            </div>

            {showUncertainty && (
              <IntervalBand
                lo={candidate.ci_lower}
                md={candidate.mean}
                hi={candidate.ci_upper}
                min={0}
                max={scaleMax}
                reference={scaleMax >= 0.5 ? 0.5 : null}
              />
            )}

            {/* CI text below bar */}
            {showUncertainty && (
              <div className="text-xs text-graphite mt-1 tabular-nums">
                {translations.confidenceInterval}, {formatPercent(candidate.ci_lower)}–{formatPercent(candidate.ci_upper)}
              </div>
            )}
          </div>
        );
      })}

      {/* Scale markers, at their true positions */}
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

      {others && (
        <p className="text-xs text-graphite tabular-nums">
          {pt ? 'Os restantes candidatos somavam' : 'Other candidates combined had'} {formatPercent(others.mean)}
          {showUncertainty && ` (${formatPercent(others.ci_lower)}–${formatPercent(others.ci_upper)})`}.
        </p>
      )}
    </div>
  );
}
