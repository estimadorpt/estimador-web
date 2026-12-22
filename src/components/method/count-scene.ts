import { BRAND } from '@/lib/brand';
import { formatPercent } from '@/lib/football-format';
import { clamp01, ease, lerp, stacked, within, type Box } from '@/lib/scroll-scenes';
import type { Scene } from './scene';

const ACROSS = 10;

/**
 * A probability as a count: each simulation falls into the column of whoever
 * wins it, and the percentages settle as the columns grow. Mark `i` is
 * simulation `i`, in the order they were sampled.
 */
export function countScene({ winners, columns, title, note, locale }: {
  /** For each simulation, the index of its winner in `columns`. */
  winners: readonly number[];
  columns: ReadonlyArray<{ name: string; color: string; published: string }>;
  title: (n: number) => string;
  note: string;
  locale: string;
}): Scene {
  const pt = locale !== 'en';
  const nth = winners.map((w, i) => winners.slice(0, i).filter(v => v === w).length);
  const tallest = Math.max(1, ...columns.map((_, k) => winners.filter(w => w === k).length));
  const layout = (b: Box) => {
    const top = b.phone ? 92 : 145;
    const bottom = b.h - (b.phone ? 38 : 48);
    const column = b.w / columns.length;
    return { top, bottom, column, cell: Math.min((column * 0.86) / ACROSS, (bottom - top) / Math.ceil(tallest / ACROSS)) };
  };
  const drawn = (play: number) => ease(within(play, 0, 0.92)) * winners.length;
  return {
    note,
    marks: (b, play) => {
      const s = layout(b);
      const n = drawn(play);
      return winners.map((k, i) => {
        const to = stacked(nth[i], ACROSS, s.cell, k * s.column, s.bottom);
        const fall = clamp01((n - i) / 6 + (i === 0 ? 1 : 0));
        return { x: to.x, y: lerp(s.top, to.y, fall * fall), w: s.cell * 0.86, h: s.cell * 0.86, c: columns[k].color, a: Math.min(1, fall * 4) };
      });
    },
    under: (pen, b, play) => {
      const s = layout(b);
      const n = Math.min(winners.length, Math.max(1, Math.round(drawn(play))));
      const done = within(play, 0.92, 1);
      pen.text(title(n), 0, b.phone ? 14 : 24, { size: b.phone ? 18 : 28, bold: true });
      columns.forEach((c, k) => {
        const won = winners.slice(0, n).filter(w => w === k).length;
        const x = k * s.column;
        pen.text(c.name, x, b.phone ? 44 : 72, { size: b.phone ? 14 : 18, bold: true });
        pen.text(formatPercent(won / n, locale), x, b.phone ? 68 : 108, { size: b.phone ? 24 : 42, bold: true });
        // Under the column in two lines, since four of them share a phone's width.
        pen.text(pt ? 'publicado' : 'published', x, b.h - (b.phone ? 25 : 33), { size: b.phone ? 11 : 14, color: BRAND.muted, a: done });
        pen.text(c.published, x, b.h - (b.phone ? 10 : 13), { size: b.phone ? 13 : 17, bold: true, a: done });
      });
    },
  };
}
