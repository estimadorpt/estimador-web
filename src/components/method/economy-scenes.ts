import { BRAND } from '@/lib/brand';
import { clamp01, ease, lerp, stacked, within, type Box, type Mark } from '@/lib/scroll-scenes';
import type { Pen, Scene } from './scene';

const SERIES = 210;
/** The years replayed: 2005 to 2025, without 2020. */
const YEARS = Array.from({ length: 21 }, (_, i) => 2005 + i);
const QUARTERS = YEARS.filter(y => y !== 2020).flatMap(y => [0, 1, 2, 3].map(q => ({ y, q })));

/** The internal test as a drawing. `errors`: the model's error for every 100 of the simple method's, by month of the quarter. */
export function economyScenes(errors: readonly number[], locale: string): Scene[] {
  const pt = locale !== 'en';
  const title = (pen: Pen, b: Box, s: string) => pen.text(s, 0, b.phone ? 14 : 26, { size: b.phone ? 18 : 28, bold: true });

  const table = (b: Box) => {
    const left = b.phone ? 26 : 44;
    const top = b.phone ? 60 : 110;
    const w = (b.w - left) / YEARS.length;
    const h = Math.min((b.h - top - 34) / 4, w * (b.phone ? 3.4 : 2.8));
    return { left, top, w, h, X: (y: number) => left + (y - YEARS[0] + 0.5) * w, Y: (q: number) => top + (q + 0.5) * h };
  };
  const reached = (q: number) => Math.min(QUARTERS.length - 1, Math.floor(within(q, 0, 0.92) * QUARTERS.length));

  const blocks = (b: Box) => {
    const names = b.phone ? 104 : 200;
    const top = b.phone ? 38 : 66;
    const h = (b.h - top - 6) / (errors.length + 1);
    const across = 25;
    const cell = Math.min((b.w - names) / across, (h - (b.phone ? 12 : 22)) / 4);
    return { names, top, h, across, cell };
  };

  return [
    {
      marks: (b, q) => {
        const across = 21;
        const top = b.phone ? 40 : 66;
        const cell = Math.min(b.w / across, (b.h - top - 8) / (SERIES / across));
        const n = ease(within(q, 0, 0.9)) * (SERIES + 12);
        return Array.from({ length: SERIES }, (_, i) => ({ x: ((i % across) + 0.5) * cell, y: top + (Math.floor(i / across) + 0.5) * cell, w: cell * 0.82, h: cell * 0.82, c: BRAND.ink, a: clamp01((n - i) / 12 + (i === 0 ? 1 : 0)) }));
      },
      under: (pen, b) => title(pen, b, pt ? 'Cerca de 210 séries' : 'About 210 series'),
      note: pt ? 'Cada quadrado é uma série pública: emprego, preços, eletricidade, crédito, confiança…' : 'Each square is one public series: jobs, prices, electricity, credit, confidence…',
    },
    {
      marks: (b, q) => {
        const g = table(b);
        const now = reached(q);
        return QUARTERS.map(({ y, q: k }, i) => ({ x: g.X(y), y: g.Y(k), w: g.w * 0.82, h: g.h * 0.86, c: i <= now ? BRAND.ink : BRAND.parchment, a: 1 }));
      },
      under: (pen, b, q) => {
        const g = table(b);
        const { y, q: k } = QUARTERS[reached(q)];
        const small = b.phone ? 11 : 14;
        title(pen, b, pt ? `Estimar o ${k + 1}.º trimestre de ${y}` : `Estimate Q${k + 1} of ${y}`);
        for (let i = 0; i < 4; i++) pen.text(pt ? `${i + 1}.º` : `Q${i + 1}`, 0, g.Y(i), { size: small, color: BRAND.muted });
        for (const year of [2005, 2010, 2015, 2020, 2025]) pen.text(String(year), g.X(year), g.top + 4 * g.h + 14, { size: small, color: BRAND.muted, align: year === 2005 ? 'left' : year === 2025 ? 'right' : 'center' });
      },
      over: (pen, b, q) => {
        const g = table(b);
        const { y, q: k } = QUARTERS[reached(q)];
        const [cx, cy, w, h] = [g.X(y), g.Y(k), g.w * 0.82 + 5, g.h * 0.86 + 5];
        if (within(q, 0.92, 1) < 1) pen.line([[cx - w / 2, cy - h / 2], [cx + w / 2, cy - h / 2], [cx + w / 2, cy + h / 2], [cx - w / 2, cy + h / 2], [cx - w / 2, cy - h / 2]], BRAND.ink, 2);
      },
      note: pt ? 'A preto, os trimestres que o modelo já via. A cinzento, os seguintes. 2020 ficou de fora.' : 'In black, the quarters the model could already see. In grey, the later ones. 2020 was left out.',
    },
    {
      marks: (b, q) => {
        const s = blocks(b);
        const out: Mark[] = [];
        [100, ...errors].forEach((e, r) => {
          const gone = ease(within(q, 0.1 + r * 0.12, 0.45 + r * 0.12));
          for (let i = 0; i < 100; i++) {
            const at = stacked(i, s.across, s.cell, s.names, s.top + r * s.h + s.cell * 4);
            out.push({ x: at.x, y: lerp(at.y, at.y - 6, i >= e ? gone : 0), w: s.cell * 0.84, h: s.cell * 0.84, c: r === 0 ? BRAND.faint : BRAND.ink, a: i >= e ? lerp(1, 0.12, gone) : 1 });
          }
        });
        return out;
      },
      under: (pen, b, q) => {
        const s = blocks(b);
        title(pen, b, pt ? 'Erro por cada 100 do método simples' : 'Error for every 100 of the simple method’s');
        const names = pt ? ['Método simples', '1.º mês', '2.º mês', '3.º mês'] : ['Simple method', 'Month 1', 'Month 2', 'Month 3'];
        [100, ...errors].forEach((e, r) => {
          const y = s.top + r * s.h;
          pen.text(names[r], 0, y + (b.phone ? 9 : 14), { size: b.phone ? 13 : 18, bold: r === 0 });
          pen.text(String(Math.round(lerp(100, e, ease(within(q, 0.1 + r * 0.12, 0.45 + r * 0.12))))), 0, y + (b.phone ? 32 : 48), { size: b.phone ? 22 : 36, bold: true });
        });
      },
      note: pt ? 'Teste interno, com os dados disponíveis até julho de 2026. Mais quadrados, mais erro.' : 'Internal test, on the data available up to July 2026. More squares, more error.',
    },
  ];
}
