/**
 * Where to write the names at the ends of lines on a small chart: beside the point, above it or
 * below it, wherever the name covers no other name, no point and as little of the lines as
 * possible. The chart is laid out for its narrowest width; wider, everything only moves apart.
 */
import type { CSSProperties } from 'react';

export type LabelSide = 'right' | 'left' | 'above-end' | 'above-start' | 'below-end' | 'below-start';
/** The side of its point, and how many pixels further off, above or below it, to clear a line. */
export interface LabelPlace { side: LabelSide; away: number }

export interface LabelledPoint {
  /** Pixels from the plot's top left corner, at its narrowest. */
  x: number;
  y: number;
  /** The label's width, estimated from its text (`textWidth`). */
  width: number;
}

type Box = [left: number, top: number, right: number, bottom: number];

type Point = readonly [x: number, y: number];

// The lines arrive from the left, so that side comes last.
const SIDES: readonly LabelSide[] = ['right', 'above-start', 'below-start', 'above-end', 'below-end', 'left'];
const AWAY = [0, 8, 16, 24];
const PLACES: readonly LabelPlace[] = AWAY.flatMap(away => SIDES.filter(s => away === 0 || /^(above|below)/.test(s)).map(side => ({ side, away })));
const HALF = 5; // half a square
const GAP = 4; // to a name beside it
const RISE = 2; // to a name above or below it
const LINE = 16;

/** The width of a line of IBM Plex Sans, near enough to keep labels apart. */
export const textWidth = (text: string, size = 12) => text.length * size * 0.54;

function box(p: LabelledPoint, { side, away }: LabelPlace): Box {
  const top = side.startsWith('above') ? p.y - HALF - RISE - away - LINE : side.startsWith('below') ? p.y + HALF + RISE + away : p.y - LINE / 2;
  const left = side === 'right' ? p.x + HALF + GAP : side === 'left' ? p.x - HALF - GAP - p.width : side.endsWith('end') ? p.x + HALF - p.width : p.x - HALF;
  return [left, top, left + p.width, top + LINE];
}

/** The same place as a style, for a name inside the plot whose point stands at these percentages of it. */
export function labelStyle({ side, away }: LabelPlace, x: number, y: number): CSSProperties {
  if (side === 'right') return { left: `calc(${x}% + ${HALF + GAP}px)`, top: `${y}%`, transform: 'translateY(-50%)' };
  if (side === 'left') return { right: `calc(${100 - x}% + ${HALF + GAP}px)`, top: `${y}%`, transform: 'translateY(-50%)' };
  return {
    ...(side.endsWith('end') ? { right: `calc(${100 - x}% - ${HALF}px)` } : { left: `calc(${x}% - ${HALF}px)` }),
    ...(side.startsWith('above') ? { bottom: `calc(${100 - y}% + ${HALF + RISE + away}px)` } : { top: `calc(${y}% + ${HALF + RISE + away}px)` }),
  };
}

const overlap = (a: Box, b: Box) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));

/** The length of a stroke inside a box, near enough: its points every two pixels. */
function strokeIn(line: readonly Point[], b: Box): number {
  let inside = 0;
  for (let i = 1; i < line.length; i++) {
    const [[x0, y0], [x1, y1]] = [line[i - 1], line[i]];
    const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 2));
    for (let k = 0; k < steps; k++) {
      const [x, y] = [x0 + ((x1 - x0) * k) / steps, y0 + ((y1 - y0) * k) / steps];
      if (x > b[0] && x < b[2] && y > b[1] && y < b[3]) inside += 2;
    }
  }
  return inside;
}

/** One place for each point, in the order given: put first the names that matter most. */
export function placeLabels(points: readonly LabelledPoint[], plot: { width: number; height: number }, lines: ReadonlyArray<readonly Point[]> = []): LabelPlace[] {
  const squares = points.map((p): Box => [p.x - HALF, p.y - HALF, p.x + HALF, p.y + HALF]);
  const taken: Box[] = [];
  return points.map(p => {
    const cost = (b: Box) =>
      4 * [...squares, ...taken].reduce((sum, other) => sum + overlap(b, other), 0)
      + lines.reduce((sum, line) => sum + strokeIn(line, b), 0)
      + LINE * (Math.max(0, -b[0]) + Math.max(0, b[2] - plot.width))
      + p.width * (Math.max(0, -b[1]) + Math.max(0, b[3] - plot.height));
    // Every pixel further from its point costs as much as one more of a line covered.
    const best = PLACES.map(place => { const at = box(p, place); return { place, at, cost: cost(at) + place.away }; })
      .reduce((a, b) => (b.cost < a.cost - 1e-9 ? b : a));
    taken.push(best.at);
    return best.place;
  });
}
