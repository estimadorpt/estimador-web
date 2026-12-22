import { BRAND } from '@/lib/brand';
import { formatElectionLongDate, formatElectionNumber, formatElectionShortDate } from '@/lib/election-display';
import { clamp01, ease, lerp, shuffled, stacked, within, type Box, type Mark } from '@/lib/scroll-scenes';
import type { Pen, Scene } from './scene';

export interface ArchiveStoryData {
  /** The 2025 run's trend, in %: null before a party existed. */
  dates: string[];
  parties: Array<{ name: string; color: string; mean: Array<number | null> }>;
  /** First-round pairs, the likeliest first, as squares out of 100. The last may be "the other pairs", in one grey. */
  pairs: Array<{ name: string; colors: [string, string]; count: number; published: string }>;
  runoff: { name: string; values: number[]; total: number; published: string } | null;
}

const DAY = 86_400_000;
const YEAR = 365.25 * DAY;
/** What the three curves the model added up last, and how much of the trend the drawing shows for each. */
const RHYTHMS = [{ length: 4 * YEAR, shows: Infinity }, { length: YEAR, shows: 3 * YEAR }, { length: 14 * DAY, shows: 70 * DAY }];

export function archiveScenes(d: ArchiveStoryData, locale: string): Scene[] {
  const pt = locale !== 'en';
  const title = (pen: Pen, b: Box, s: string) => pen.text(s, 0, b.phone ? 14 : 26, { size: b.phone ? 18 : 28, bold: true });
  const t = d.dates.map(x => Date.parse(x));
  const [t0, t1] = [t[0], t[t.length - 1]];
  const span = (i: number) => Math.min(RHYTHMS[i].shows, t1 - t0);
  const ranges = RHYTHMS.map((_, i) => {
    const seen = d.parties.flatMap(p => p.mean.filter((v, k): v is number => v != null && t[k] >= t1 - span(i)));
    return i === 0 ? [0, Math.ceil(Math.max(...seen) / 10) * 10] : [Math.floor((Math.min(...seen) - 0.5) / 5) * 5, Math.ceil((Math.max(...seen) + 0.5) / 5) * 5];
  });

  /** The window on the trend in scene `i`, `zoom` of the way in from the scene before. */
  const view = (b: Box, i: number, zoom: number) => {
    const from = Math.max(0, i - 1);
    const width = Math.exp(lerp(Math.log(span(from)), Math.log(span(i)), zoom));
    const [y0, y1] = [0, 1].map(k => lerp(ranges[from][k], ranges[i][k], zoom));
    const [left, right, top, bottom] = [b.phone ? 30 : 44, b.w - 6, b.phone ? 62 : 104, b.h - (b.phone ? 66 : 92)];
    return { left, right, top, bottom, y0, y1, start: t1 - width, X: (v: number) => right - ((t1 - v) / width) * (right - left), Y: (v: number) => bottom - ((v - y0) / (y1 - y0)) * (bottom - top) };
  };
  const zoomOf = (i: number, q: number) => (i === 0 ? 1 : ease(within(q, 0, 0.75)));

  const trendScene = (i: number, carriesOn: boolean, heading: string, bar: string, note: string): Scene => ({
    carriesOn,
    note,
    // In the close-up every estimate becomes a square, ready to be dealt out as the next election's simulations.
    marks: (b, q) => {
      if (i < 2) return [];
      const v = view(b, i, zoomOf(i, q));
      const show = within(q, 0.7, 1);
      return t.flatMap((x, k) => (x < t1 - span(2) ? [] : d.parties.map((p): Mark | undefined => {
        const y = p.mean[k];
        return y == null ? undefined : { x: v.X(x), y: v.Y(y), w: b.phone ? 6 : 9, h: b.phone ? 6 : 9, c: p.color, a: show };
      })));
    },
    under: (pen, b, q) => {
      const v = view(b, i, zoomOf(i, q));
      const small = b.phone ? 11 : 13;
      title(pen, b, heading);
      let x = 0;
      for (const p of d.parties) {
        pen.rect(x, (b.phone ? 40 : 66) - 5, 10, 10, p.color);
        pen.text(p.name, x + 15, b.phone ? 40 : 66, { size: b.phone ? 13 : 16, bold: true });
        x += pen.width(p.name, b.phone ? 13 : 16, true) + 34;
      }
      const step = v.y1 - v.y0 > 25 ? 10 : 5;
      for (let g = Math.ceil(v.y0 / step) * step; g <= v.y1 + 0.01; g += step) {
        pen.line([[v.left, v.Y(g)], [b.w, v.Y(g)]], BRAND.grid);
        pen.text(`${g}%`, 0, v.Y(g), { size: small, color: BRAND.muted });
      }
      const day = (at: number) => formatElectionShortDate(new Date(Math.round(at / DAY) * DAY).toISOString().slice(0, 10), locale);
      pen.text(day(v.start), v.left, v.bottom + 14, { size: small, color: BRAND.muted });
      pen.text(day(t1), b.w, v.bottom + 14, { size: small, color: BRAND.muted, align: 'right' });
      const until = i === 0 ? t0 + ease(within(q, 0, 0.9)) * (t1 - t0) : t1;
      pen.g.save();
      pen.g.beginPath();
      pen.g.rect(v.left, 0, v.X(until) - v.left + 1, b.h);
      pen.g.clip();
      for (const p of d.parties) pen.line(p.mean.flatMap((y, k) => (y == null ? [] : [[v.X(t[k]), v.Y(y)] as const])), p.color, b.phone ? 2.5 : 3.5);
      pen.g.restore();
      // The rhythm, as long as it lasts, on the same axis.
      const long = Math.min(v.right - v.left, (RHYTHMS[i].length / (t1 - v.start)) * (v.right - v.left));
      pen.rect(v.right - long, v.bottom + (b.phone ? 32 : 42), long, b.phone ? 10 : 14, BRAND.ink);
      pen.text(bar, v.right, v.bottom + (b.phone ? 54 : 74), { size: b.phone ? 13 : 16, bold: true, align: 'right' });
    },
  });

  const scenes: Scene[] = [
    trendScene(0, false, pt ? 'Dezasseis anos' : 'Sixteen years', pt ? 'cerca de 4 anos' : 'about 4 years',
      pt ? 'Estimativa central da previsão de 16 de maio de 2025. A barra mede o ritmo no mesmo eixo.' : 'Central estimate of the 16 May 2025 forecast. The bar measures the rhythm on the same axis.'),
    trendScene(1, true, pt ? 'Três anos' : 'Three years', pt ? 'cerca de 1 ano' : 'about 1 year',
      pt ? 'A mesma linha, vista de mais perto.' : 'The same line, seen closer.'),
    trendScene(2, true, pt ? 'Dez semanas' : 'Ten weeks', pt ? 'cerca de 14 dias' : 'about 14 days',
      pt ? `A mesma linha, até ${formatElectionLongDate(d.dates[d.dates.length - 1], locale)}.` : `The same line, up to ${formatElectionLongDate(d.dates[d.dates.length - 1], locale)}.`),
  ];

  // The first round: 100 squares, each half a candidate.
  const owner = d.pairs.flatMap((p, k) => Array.from({ length: p.count }, (_, n) => ({ k, n })));
  const order = shuffled(owner.length);
  const rows = (b: Box) => {
    const top = b.phone ? 34 : 62;
    const h = (b.h - top) / d.pairs.length;
    const text = b.phone ? 20 : 34;
    const lines = Math.max(...d.pairs.map(p => p.count)) > 25 ? 2 : 1;
    const cell = Math.min(b.w / 25, (h - text - 6) / lines);
    return { top, h, text, cell };
  };
  if (owner.length > 0) scenes.push({
    marks: (b, q) => {
      const r = rows(b);
      const n = lerp(1, owner.length + 6, within(q, 0, 0.9));
      return owner.flatMap(({ k, n: place }, i) => {
        const x = ((place % 25) + 0.5) * r.cell;
        const y = r.top + k * r.h + r.text + (Math.floor(place / 25) + 0.5) * r.cell;
        const a = clamp01((n - order[i]) / 6);
        const w = r.cell * 0.44;
        return [-1, 1].map((side, j) => ({ x: x + side * w / 2, y, w, h: w * 2, c: d.pairs[k].colors[j], a }));
      });
    },
    under: (pen, b, q) => {
      const r = rows(b);
      title(pen, b, pt ? 'Quem passava à 2.ª volta' : 'Who went through to the runoff');
      d.pairs.forEach((p, k) => {
        const y = r.top + k * r.h + r.text / 2 + 1;
        const size = b.phone ? 13 : 18;
        pen.text(p.name, 0, y, { size, bold: k === 0 });
        pen.text(p.published, b.w, y, { size, bold: true, align: 'right', a: within(q, 0.9, 1) });
      });
    },
    note: pt ? 'Previsão de 16 de janeiro de 2026. Cada quadrado é 1 em cada 100 simulações, nas cores dos dois que passavam.' : 'Forecast of 16 January 2026. Each square is 1 in every 100 simulations, in the colours of the two who went through.',
  });

  if (d.runoff) {
    const { name, values, total, published } = d.runoff;
    const lo = Math.min(45, ...values.map(Math.floor));
    const hi = Math.max(...values.map(Math.floor)) + 1;
    const height = new Map<number, number>();
    const place = values.map(v => {
      const bin = Math.floor(v);
      const level = height.get(bin) ?? 0;
      height.set(bin, level + 1);
      return { bin, level };
    });
    const most = Math.max(...height.values());
    const layout = (b: Box) => {
      const top = b.phone ? 78 : 130;
      const bottom = b.h - 30;
      const bin = b.w / (hi - lo);
      // As many squares abreast as make them largest.
      let across = 1;
      const size = (n: number) => Math.min((bin * 0.94) / n, (bottom - top) / Math.ceil(most / n));
      for (let n = 2; n <= 12; n++) if (size(n) > size(across)) across = n;
      return { top, bottom, bin, across, cell: size(across), X: (v: number) => (v - lo) * bin };
    };
    scenes.push({
      marks: (b, q) => {
        const s = layout(b);
        const n = ease(within(q, 0, 0.85)) * (values.length + 20);
        return place.map(({ bin, level }, i) => {
          const at = stacked(level, s.across, s.cell, s.X(bin) + (s.bin - s.across * s.cell) / 2, s.bottom);
          const fall = clamp01((n - i) / 20 + (i === 0 ? 1 : 0));
          return { x: at.x, y: lerp(s.top, at.y, fall * fall), w: s.cell * 0.84, h: s.cell * 0.84, c: values[i] > 50 ? BRAND.ink : BRAND.faint, a: Math.min(1, fall * 4) };
        });
      },
      under: (pen, b, q) => {
        const s = layout(b);
        const small = b.phone ? 11 : 13;
        title(pen, b, pt ? `Os votos de ${name}` : `${name}’s vote`);
        pen.text(pt ? `mais de 50% em ${published} das simulações` : `over 50% in ${published} of the simulations`, 0, b.phone ? 38 : 64, { size: b.phone ? 14 : 20, a: within(q, 0.85, 1) });
        pen.line([[s.X(50), s.top - 18], [s.X(50), s.bottom]], BRAND.ink, 1.5, 1, [5, 4]);
        pen.text(pt ? 'mais de 50% ganha' : 'over 50% wins', s.X(50) + 6, s.top - 14, { size: b.phone ? 12 : 15, bold: true });
        pen.line([[0, s.bottom + 0.5], [b.w, s.bottom + 0.5]]);
        for (let v = Math.ceil(lo / 5) * 5; v <= hi; v += 5) pen.text(`${v}%`, s.X(v), s.bottom + 14, { size: small, color: BRAND.muted, align: v === lo ? 'left' : v === hi ? 'right' : 'center' });
      },
      note: pt
        ? `Cada quadrado é uma de ${formatElectionNumber(values.length, locale)} das ${formatElectionNumber(total, locale)} simulações de 6 de fevereiro de 2026. Percentagem dos votos válidos.`
        : `Each square is one of ${formatElectionNumber(values.length, locale)} of the ${formatElectionNumber(total, locale)} simulations of 6 February 2026. Share of the valid vote.`,
    });
  }
  return scenes;
}
