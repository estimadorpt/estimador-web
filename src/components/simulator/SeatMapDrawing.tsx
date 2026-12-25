'use client';

import type { MouseEvent } from 'react';
import { BRAND, FONT_STACK } from '@/lib/brand';
import { Square } from '@/components/viz/Square';
import { circleLabel } from '@/lib/simulator/circle-names';
import {
  LABEL_SIZE, SEAT_MAP, SEAT_MAP_CIRCLES, SEAT_MAP_COAST, SEAT_MAP_EMIGRATION, circleBox, circleSeats, nationalRow, nearestSeat,
} from '@/lib/simulator/seat-map';
import { listColor, type Locale } from './copy';
import styles from './Simulator.module.css';

/** How far (in the drawing's units) a tap off every district may land from a seat and still choose its circle. */
const TAP_REACH = 12;
/** A seat that changed hands: a smaller square inside an ink outline, with paper between them, so the outline reads on dark lists too (seats are at least 7.8 apart: seat-map.test.ts). */
const GAINED = 3.2;
const RING = 5.6;
const RING_W = 1.2;
/** A seat's side: with seats at least 7.8 apart, two upright squares of this side never touch. */
const SEAT = 5.4;
/** An open seat's outline, drawn inside the same side. */
const OPEN_W = 1.3;
/** The islands (an inset at lower left) and the emigration circles (a row at the foot): a box takes their taps. */
const INSETS = new Set(['Açores', 'Madeira', 'Europa', 'Fora da Europa']);

/** One seat on the map: the list that holds it, and whether it is ringed (it changed hands) or hollow (it is open). */
export interface DrawnSeat { list: string; look?: 'ringed' | 'open' }
/** One circle on the map: its seats in the order they fill it, and whether its name stands out from the others. */
export interface DrawnCircle { name: string; seats: readonly DrawnSeat[]; strong?: boolean }

/**
 * The drawing: mainland Portugal's districts grown towards their seats, the islands in the sea
 * at lower left and the emigration circles in a row at the foot (`src/lib/simulator/seat-map.ts`).
 * The lists fill a circle like a tally, in rows, the largest first, so where a seat sits says
 * nothing about where its votes were. Only the chosen circle's name is bold. A tap or click on a
 * district chooses it; the drawing is hidden from screen readers, which choose a circle with the
 * select in the panel beside it (`CirclePanel`, the nowcast's `DistrictSeats`) and hear the same
 * figures there.
 */
export function SeatMapDrawing({ circles: drawn, nationalSeats, selected, onSelect, locale }: {
  circles: readonly DrawnCircle[];
  nationalSeats?: { seats: number; won: Record<string, number> } | null;
  selected: string | null;
  onSelect: (circle: string) => void;
  locale: Locale;
}) {
  const circles = drawn.map(c => ({ ...c, at: SEAT_MAP_CIRCLES[c.name], label: circleLabel(c.name, locale) })).filter(c => c.at);
  const national = nationalSeats && { ...nationalRow(nationalSeats.seats), seats: circleSeats(nationalSeats.won, {}) };
  const pick = (e: MouseEvent<SVGSVGElement>) => {
    const hit = (e.target as Element).closest?.('[data-circle]');
    const named = hit?.getAttribute('data-circle');
    if (named) {
      onSelect(named);
      return;
    }
    const ctm = e.currentTarget.getScreenCTM();
    if (!ctm) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
    const name = nearestSeat(p.x, p.y, SEAT_MAP_CIRCLES, TAP_REACH);
    if (name) onSelect(name);
  };
  const chosen = circles.find(c => c.name === selected);
  const chosenBox = chosen && INSETS.has(chosen.name) ? circleBox(chosen.at) : null;
  return (
    <svg
      viewBox={`0 0 ${SEAT_MAP.width} ${national?.height ?? SEAT_MAP.height}`}
      className={`block h-auto w-full ${styles.seatMap} ${styles.inkMarks}`}
      aria-hidden="true"
      focusable="false"
      onClick={pick}
    >
      {/* The districts: what a tap hits, and their borders. */}
      {circles.filter(c => !INSETS.has(c.name)).map(c => (
        <path
          key={c.name}
          data-circle={c.name}
          className={`${styles.area} ${styles.border}`}
          d={c.at.path}
          fill="transparent"
          stroke={BRAND.line}
          strokeWidth={0.75}
          strokeLinejoin="round"
        />
      ))}
      {/* The country's outline, darker than the borders between districts. */}
      <path className={`${styles.passive} ${styles.coast}`} d={SEAT_MAP_COAST} fill="none" stroke={BRAND.muted} strokeWidth={0.9} strokeLinejoin="round" strokeLinecap="round" />
      {/* The emigration row, under a rule. */}
      <line className={`${styles.passive} ${styles.border}`} x1={SEAT_MAP_EMIGRATION.x} x2={SEAT_MAP.width - SEAT_MAP_EMIGRATION.x} y1={SEAT_MAP_EMIGRATION.rule} y2={SEAT_MAP_EMIGRATION.rule} stroke={BRAND.line} strokeWidth={0.75} />
      {/* The islands and the emigration circles: a box each, and the islands' outlines. */}
      {circles.filter(c => INSETS.has(c.name)).map(c => {
        const b = circleBox(c.at);
        return (
          <g key={c.name}>
            <rect data-circle={c.name} className={styles.area} x={b.x0} y={b.y0} width={b.x1 - b.x0} height={b.y1 - b.y0} fill="transparent" />
            {c.at.path && <path className={`${styles.passive} ${styles.border}`} d={c.at.path} fill="none" stroke={BRAND.line} strokeWidth={0.75} strokeLinejoin="round" />}
          </g>
        );
      })}
      {chosen && (chosenBox ? (
        <rect className={styles.passive} x={chosenBox.x0} y={chosenBox.y0} width={chosenBox.x1 - chosenBox.x0} height={chosenBox.y1 - chosenBox.y0} fill="none" stroke={BRAND.ink} strokeWidth={1.5} />
      ) : (
        <path className={styles.passive} d={chosen.at.path} fill="none" stroke={BRAND.ink} strokeWidth={1.5} strokeLinejoin="round" />
      ))}
      <g className={styles.passive}>
        {circles.map(c => c.seats.map((s, i) => {
          const [x, y] = c.at.dots[i] ?? [0, 0];
          return s.look === 'ringed' ? (
            <g key={`${c.name}-${i}`}>
              <Square cx={x} cy={y} side={RING} fill="none" stroke={BRAND.ink} strokeWidth={RING_W} />
              <Square className={styles.dot} cx={x} cy={y} side={GAINED} fill={listColor(s.list)} />
            </g>
          ) : s.look === 'open' ? (
            <Square key={`${c.name}-${i}`} cx={x} cy={y} side={SEAT - OPEN_W} fill={BRAND.paper} stroke={listColor(s.list)} strokeWidth={OPEN_W} />
          ) : (
            <Square key={`${c.name}-${i}`} className={styles.dot} cx={x} cy={y} side={SEAT} fill={listColor(s.list)} />
          );
        }))}
        {circles.map(c => c.at.dots.slice(c.seats.length).map(([x, y]) => <LeftPlace key={`${c.name}-${x}-${y}`} x={x} y={y} />))}
        {national && (
          <>
            <line className={styles.border} x1={SEAT_MAP_EMIGRATION.x} x2={SEAT_MAP.width - SEAT_MAP_EMIGRATION.x} y1={national.rule} y2={national.rule} stroke={BRAND.line} strokeWidth={0.75} />
            <text x={national.label.x} y={national.label.y} fontFamily={FONT_STACK} fontSize={LABEL_SIZE} fill={BRAND.ink}>
              {locale === 'pt' ? 'Círculo nacional' : 'National district'}
            </text>
            {national.dots.map(([x, y], i) => national.seats[i] && (
              <Square key={i} className={styles.dot} cx={x} cy={y} side={SEAT} fill={listColor(national.seats[i].list)} />
            ))}
          </>
        )}
        <text x={SEAT_MAP_EMIGRATION.x} y={SEAT_MAP_EMIGRATION.y} fontFamily={FONT_STACK} fontSize={LABEL_SIZE} fill={BRAND.muted}>
          {locale === 'pt' ? 'Emigração' : 'Emigration'}
        </text>
        {circles.map(c => {
          const chosenOne = c.name === selected;
          return (
            <text
              key={c.name}
              className={styles.halo}
              x={c.at.label.x}
              y={c.at.label.y}
              textAnchor={c.at.label.anchor}
              fontFamily={FONT_STACK}
              fontSize={LABEL_SIZE}
              fontWeight={chosenOne ? 700 : 400}
              fill={c.strong || chosenOne ? BRAND.ink : BRAND.muted}
              stroke={BRAND.paper}
              strokeWidth={3}
            >
              {c.label}
            </text>
          );
        })}
      </g>
    </svg>
  );
}

/** A place a circle gives up to the national one: a hollow square, as the page draws a what-if. */
function LeftPlace({ x, y }: { x: number; y: number }) {
  return <Square cx={x} cy={y} side={SEAT - 1} fill={BRAND.paper} stroke={BRAND.muted} strokeWidth={0.8} />;
}

/** Its key. */
export function LeftKey() {
  return (
    <svg width={12} height={12} viewBox="0 0 12 12" className={`inline-block shrink-0 align-[-1px] ${styles.inkMarks}`} aria-hidden="true" focusable="false">
      <Square cx={6} cy={6} side={7.5} fill={BRAND.paper} stroke={BRAND.muted} strokeWidth={1.2} />
    </svg>
  );
}

/** The keys of a map of open seats: a filled square for a safe one, a hollow one for an open one. */
export function OpenKey({ open = false }: { open?: boolean }) {
  return (
    <svg width={12} height={12} viewBox="0 0 12 12" className={`inline-block shrink-0 align-[-1px] ${styles.inkMarks}`} aria-hidden="true" focusable="false">
      <Square cx={6} cy={6} side={open ? 6.4 : 8.4} fill={open ? BRAND.paper : BRAND.muted} stroke={open ? BRAND.muted : undefined} strokeWidth={open ? 2 : undefined} />
    </svg>
  );
}

/** The ring's key: one seat with its ink ring, as the map draws a seat that changed hands. */
export function RingKey() {
  return (
    <svg width={12} height={12} viewBox="0 0 12 12" className={`inline-block shrink-0 align-[-1px] ${styles.inkMarks}`} aria-hidden="true" focusable="false">
      <Square cx={6} cy={6} side={9.6} fill="none" stroke={BRAND.ink} strokeWidth={1.4} />
      <Square cx={6} cy={6} side={5.4} fill={BRAND.muted} />
    </svg>
  );
}
