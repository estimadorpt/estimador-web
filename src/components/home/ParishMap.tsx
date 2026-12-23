'use client';

import { useCallback, useEffect, useRef } from 'react';
import { FURNITURE } from '@/components/viz/theme';
import { BRAND } from '@/lib/brand';
import { mapPoints, nearestPoint, type Point } from '@/lib/home-map';
import type { Parish } from '@/lib/population/places';

/** How far from a parish's dot a tap still finds it, in pixels. */
const REACH = 30;
const DOT = '#c4c4c4';

/**
 * Portugal's parishes as dots, the chosen one ringed and its district or autonomous region
 * darker. A tap takes the nearest parish. It shows where places are and nothing about them;
 * the search beside it does the same for a keyboard.
 */
export function ParishMap({ parishes, chosen, label, onChoose }: { parishes: readonly Parish[] | null; chosen: string; label: string; onChoose: (parish: Parish) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const points = useRef<Point[]>([]);
  const size = useRef({ width: 0, height: 0 });
  const latest = useRef(chosen);

  const paint = useCallback(() => {
    const element = canvas.current;
    const g = element?.getContext('2d');
    if (!element || !g || !parishes || points.current.length === 0) return;
    const { width, height } = size.current;
    const ratio = window.devicePixelRatio || 1;
    element.width = Math.round(width * ratio);
    element.height = Math.round(height * ratio);
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    const here = parishes.findIndex(p => p.code === latest.current);
    const region = parishes[here]?.region;
    const dot = width < 200 ? 1.7 : 2.3;
    parishes.forEach((parish, i) => {
      g.fillStyle = parish.region === region ? FURNITURE.axis : DOT;
      g.fillRect(points.current[i][0] - dot / 2, points.current[i][1] - dot / 2, dot, dot);
    });
    if (here < 0) return;
    const [x, y] = points.current[here];
    const disc = (radius: number, colour: string) => { g.beginPath(); g.arc(x, y, radius, 0, 2 * Math.PI); g.fillStyle = colour; g.fill(); };
    disc(7.25, BRAND.ink);
    disc(4.75, '#fff');
    disc(2, BRAND.ink);
  }, [parishes]);

  useEffect(() => {
    const element = canvas.current;
    if (!element || !parishes) return;
    const place = () => {
      const { width, height } = element.getBoundingClientRect();
      if (!width || !height) return;
      size.current = { width, height };
      points.current = mapPoints(parishes, width, height);
      paint();
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(element);
    return () => observer.disconnect();
  }, [parishes, paint]);

  // Another parish chosen: the dots stay where they are, only their colours change.
  useEffect(() => {
    latest.current = chosen;
    paint();
  }, [chosen, paint]);

  return (
    <canvas
      ref={canvas}
      role="img"
      aria-label={label}
      onClick={event => {
        const box = event.currentTarget.getBoundingClientRect();
        const i = nearestPoint(points.current, [event.clientX - box.left, event.clientY - box.top], REACH);
        if (parishes && i >= 0) onChoose(parishes[i]);
      }}
      className="absolute inset-0 h-full w-full cursor-crosshair touch-pan-y [-webkit-tap-highlight-color:transparent]"
    />
  );
}
