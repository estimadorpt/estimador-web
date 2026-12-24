/**
 * Where to write the names at the ends of lines on a small chart: beside the point, above it or
 * below it, wherever the name covers no other name, no point and as little of the lines as
 * possible. The chart is laid out for its narrowest width; wider, everything only moves apart.
 */
export type LabelPlace = 'right' | 'left' | 'above-end' | 'above-start' | 'below-end' | 'below-start';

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
const PLACES: readonly LabelPlace[] = ['right', 'above-start', 'below-start', 'above-end', 'below-end', 'left'];
const HALF = 5; // half a square
const GAP = 4;
const LINE = 16;

/** The width of a line of IBM Plex Sans, near enough to keep labels apart. */
export const textWidth = (text: string, size = 12) => text.length * size * 0.54;

function box(p: LabelledPoint, place: LabelPlace): Box {
  const side = place.startsWith('above') ? p.y - HALF - 2 - LINE : place.startsWith('below') ? p.y + HALF + 2 : p.y - LINE / 2;
  const left = place === 'right' ? p.x + HALF + GAP : place === 'left' ? p.x - HALF - GAP - p.width : place.endsWith('end') ? p.x + HALF - p.width : p.x - HALF;
  return [left, side, left + p.width, side + LINE];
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
    const best = PLACES.map(place => ({ place, at: box(p, place) })).reduce((a, b) => (cost(b.at) < cost(a.at) - 1e-9 ? b : a));
    taken.push(best.at);
    return best.place;
  });
}
