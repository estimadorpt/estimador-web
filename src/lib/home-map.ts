/**
 * The homepage's small map: every parish as a dot, the mainland to scale and the islands in
 * the sea beside and below it, each at its own scale. Positions only; no figure is drawn.
 */
export interface MapPlace { lat: number; lon: number; region: string }

export type Point = [x: number, y: number];

interface Box { x: number; y: number; width: number; height: number }

const RAD = Math.PI / 180;
const GAP = 14;

/** Fits places into a box, keeping their proportions (a degree of longitude shrinks with latitude). */
function fit(places: readonly MapPlace[], box: Box): (place: MapPlace) => Point {
  let [north, south, west, east] = [-Infinity, Infinity, Infinity, -Infinity];
  for (const { lat, lon } of places) {
    north = Math.max(north, lat); south = Math.min(south, lat);
    west = Math.min(west, lon); east = Math.max(east, lon);
  }
  const squeeze = Math.cos(((north + south) / 2) * RAD);
  const width = (east - west) * squeeze;
  const height = north - south;
  const scale = Math.min(width > 0 ? box.width / width : Infinity, height > 0 ? box.height / height : Infinity);
  const k = Number.isFinite(scale) ? scale : 0;
  const left = box.x + (box.width - width * k) / 2;
  const top = box.y + (box.height - height * k) / 2;
  return ({ lat, lon }) => [left + (lon - west) * squeeze * k, top + (north - lat) * k];
}

/** Where each place falls on a drawing `width` by `height` pixels, in the places' own order. */
export function mapPoints(places: readonly MapPlace[], width: number, height: number): Point[] {
  const islands = height * 0.17;
  const groups: Record<string, Box> = {
    azores: { x: 4, y: height - islands, width: width * 0.62, height: islands - 6 },
    madeira: { x: width * 0.74, y: height - islands + 4, width: width * 0.24, height: islands - 14 },
    mainland: { x: 4, y: 4, width: width - 8, height: height - islands - GAP },
  };
  const groupOf = (place: MapPlace) => (place.region in groups ? place.region : 'mainland');
  const project = new Map(Object.entries(groups).map(([name, box]) => {
    const members = places.filter(p => groupOf(p) === name);
    return [name, members.length > 0 ? fit(members, box) : null];
  }));
  return places.map(place => project.get(groupOf(place))!(place));
}

/** The index of the point nearest to `at`, or -1 when none is within `reach` pixels. */
export function nearestPoint(points: readonly Point[], [x, y]: Point, reach: number): number {
  let best = -1;
  let closest = reach * reach;
  points.forEach(([px, py], i) => {
    const d = (px - x) ** 2 + (py - y) ** 2;
    if (d <= closest) { closest = d; best = i; }
  });
  return best;
}
