import { BRAND } from '@/lib/brand';
import type { SizeBand } from '@/types/population';

/**
 * A parish's size band on a map, as ink density and never as colour: over
 * 10,000 residents is plain paper, 2,000 to 10,000 a single hatch, 500 to
 * 1,999 a cross-hatch and under 500 a denser cross-hatch, so the caution the
 * band's note asks for reads as more ink. The band is metadata (INE's resident
 * count, put in the release ruler's four classes), not a statistic of the
 * generated population, and no band uses the signal yellow. The error is never
 * mapped: one run cannot rank parishes. The hatch lines are the scale grey
 * (#8a8a8a, 3.4:1 on white).
 *
 * The patterns sit in the map's own camera space; `scale` (1 / the camera's
 * zoom) keeps their spacing at HATCH_GAP (DENSE_GAP) screen pixels at every zoom.
 */
export const HATCH_GAP = 6;
/** The under-500 cross-hatch: closer lines, so it reads as more ink than 500 to 1,999. */
export const DENSE_GAP = 4;
const LINE = BRAND.faint;

export function hatchTransform(scale: number): string {
  return `scale(${scale.toPrecision(6)}) rotate(45)`;
}

/** The fill a band takes: paper over 10,000, a pattern below. */
export function bandFill(band: SizeBand | undefined, uid: string): string {
  if (band === '2k_10k' || band === '500_2k' || band === 'lt_500') return `url(#${uid}-band-${band})`;
  return BRAND.paper;
}

/** The three patterns, for one SVG: put them in its <defs>. */
export function BandPatterns({ uid, scale = 1 }: { uid: string; scale?: number }) {
  return (
    <>
      <pattern id={`${uid}-band-2k_10k`} data-hatch="" width={HATCH_GAP} height={HATCH_GAP} patternUnits="userSpaceOnUse" patternTransform={hatchTransform(scale)}>
        <rect width={HATCH_GAP} height={HATCH_GAP} fill={BRAND.paper} />
        <rect width={1} height={HATCH_GAP} fill={LINE} />
      </pattern>
      <pattern id={`${uid}-band-500_2k`} data-hatch="" width={HATCH_GAP} height={HATCH_GAP} patternUnits="userSpaceOnUse" patternTransform={hatchTransform(scale)}>
        <rect width={HATCH_GAP} height={HATCH_GAP} fill={BRAND.paper} />
        <rect width={1} height={HATCH_GAP} fill={LINE} />
        <rect width={HATCH_GAP} height={1} fill={LINE} />
      </pattern>
      <pattern id={`${uid}-band-lt_500`} data-hatch="" width={DENSE_GAP} height={DENSE_GAP} patternUnits="userSpaceOnUse" patternTransform={hatchTransform(scale)}>
        <rect width={DENSE_GAP} height={DENSE_GAP} fill={BRAND.paper} />
        <rect width={1} height={DENSE_GAP} fill={LINE} />
        <rect width={DENSE_GAP} height={1} fill={LINE} />
      </pattern>
    </>
  );
}

/**
 * The legend's swatch: the band's fill in a ruled box (the words beside it
 * carry the name). Drawn line by line inside a nested <svg>, which clips,
 * so it needs no pattern id and renders on the server too.
 */
export function BandSwatch({ band }: { band: SizeBand }) {
  const width = 24;
  const height = 18;
  const gap = band === 'lt_500' ? DENSE_GAP : HATCH_GAP;
  const step = gap * Math.SQRT2;
  const starts: number[] = [];
  for (let x = -height; x < width + step; x += step) starts.push(x);
  const cross = band === '500_2k' || band === 'lt_500';
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true" focusable="false" className="block shrink-0">
      <rect x={0} y={0} width={width} height={height} fill={BRAND.paper} />
      {band !== 'gt_10k' && (
        <svg x={0} y={0} width={width} height={height}>
          {starts.map(x => <line key={`b${x}`} x1={x} y1={height} x2={x + height} y2={0} stroke={LINE} />)}
          {cross && starts.map(x => <line key={`c${x}`} x1={x} y1={0} x2={x + height} y2={height} stroke={LINE} />)}
        </svg>
      )}
      <rect x={0.5} y={0.5} width={width - 1} height={height - 1} fill="none" stroke={LINE} />
    </svg>
  );
}
