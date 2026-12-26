'use client';

import type { MouseEvent, ReactNode } from 'react';
import { Square } from '@/components/viz/Square';
import { BRAND, FONT_STACK } from '@/lib/brand';
import { ISLAND_LABELS, MUNICIPALITY_AT, MUNICIPALITY_BORDERS, MUNICIPALITY_COAST, MUNICIPALITY_MAP, nearestMunicipality } from '@/lib/municipalities/map';

/** How far (in the drawing's units) a tap may land from a square and still choose it. */
const REACH = 14;

/**
 * The ground every map of the municipalities stands on: the coast, the districts' borders, the islands'
 * names and a ring on the chosen place. The squares are its children. A tap takes the nearest one; the
 * search and the table beside each map do the same for a keyboard and a screen reader.
 */
export function MapGround({ locale, chosen, onChoose, className = '', children }: { locale: string; chosen: string | null; onChoose: (code: string) => void; className?: string; children: ReactNode }) {
  const pt = locale !== 'en';
  const pick = (e: MouseEvent<SVGSVGElement>) => {
    const ctm = e.currentTarget.getScreenCTM();
    if (!ctm) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
    const code = nearestMunicipality(p.x, p.y, REACH);
    if (code) onChoose(code);
  };
  const ring = chosen ? MUNICIPALITY_AT[chosen] : undefined;
  return (
    <svg
      viewBox={`0 0 ${MUNICIPALITY_MAP.width} ${MUNICIPALITY_MAP.height}`}
      className={`mx-auto block h-auto w-full cursor-pointer ${className}`}
      aria-hidden="true"
      focusable="false"
      onClick={pick}
    >
      <path d={MUNICIPALITY_BORDERS} fill="none" stroke={BRAND.line} strokeWidth={0.6} strokeLinejoin="round" />
      <path d={MUNICIPALITY_COAST} fill="none" stroke={BRAND.muted} strokeWidth={0.8} strokeLinejoin="round" strokeLinecap="round" />
      {(['azores', 'madeira'] as const).map(island => (
        <text key={island} x={ISLAND_LABELS[island][0]} y={ISLAND_LABELS[island][1]} fontFamily={FONT_STACK} fontSize={12} fill={BRAND.muted}>
          {island === 'azores' ? (pt ? 'Açores' : 'Azores') : 'Madeira'}
        </text>
      ))}
      {children}
      {ring && <Square cx={ring[0]} cy={ring[1]} side={MUNICIPALITY_MAP.size + 3} fill="none" stroke={BRAND.ink} strokeWidth={2} />}
    </svg>
  );
}
