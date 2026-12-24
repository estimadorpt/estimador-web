import { BRAND } from '@/lib/brand';

/** Cells whose deviation is at most this (in absolute value) are left blank. */
export const HOUSE_EFFECT_BLANK_BELOW = 0.02;

// One grey ramp for the size of the deviation: its direction is the printed sign.
// The ramp stops where black text still reaches 4.5:1 (election-heatmap.test.ts).
const LIGHT = 240;
const DARK = 172;

/** The fill of one cell: darker the further the value is from zero, saturating at ±0,4 logit. */
export function getHeatmapColor(value: number): string {
  const intensity = Math.min(1, Math.abs(value) / 0.4);
  if (intensity < 0.05) return BRAND.paper;
  const grey = Math.round(LIGHT + (DARK - LIGHT) * intensity);
  return `rgb(${grey}, ${grey}, ${grey})`;
}
