/**
 * The map of the municipalities: one square each, where its people live, with the islands in the sea at
 * lower left. The drawing is `map-layout.json`, written by `scripts/build-municipality-map.py`.
 */
import layout from './map-layout.json';

export const MUNICIPALITY_MAP = { width: layout.width, height: layout.height, size: layout.size } as const;
export const MUNICIPALITY_COAST: string = layout.coast;
export const MUNICIPALITY_BORDERS: string = layout.borders;
export const ISLAND_LABELS = layout.labels as unknown as { azores: [number, number]; madeira: [number, number] };
export const MUNICIPALITY_AT = layout.places as unknown as Record<string, [number, number]>;

/** The municipality whose square is nearest a point of the drawing, within `reach` of its units; null when none is. */
export function nearestMunicipality(x: number, y: number, reach: number): string | null {
  let best: string | null = null;
  let from = reach;
  for (const [code, [px, py]] of Object.entries(MUNICIPALITY_AT)) {
    const d = Math.hypot(px - x, py - y);
    if (d <= from) { best = code; from = d; }
  }
  return best;
}
