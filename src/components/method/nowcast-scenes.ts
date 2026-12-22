import { BRAND } from '@/lib/brand';
import { clamp01, ease, lerp, within, type Box, type Mark } from '@/lib/scroll-scenes';
import { HEMICYCLE, hemicycleLayout } from '@/lib/simulator/hemicycle';
import { formatElectionNumber, formatElectionShortDate } from '@/lib/election-display';
import type { QuotientRow } from '@/lib/method-nowcast';
import { countScene } from './count-scene';
import type { Pen, Scene } from './scene';

export interface NowcastStoryData {
  /** The three parties the drawing follows. */
  parties: Array<{ name: string; color: string }>;
  /** Every poll: day, each party's share among the modelled parties, and its firm's row in `firms` (−1: too few polls) with the gaps from the trend. All in %. */
  polls: Array<{ t: number; shares: Array<number | null>; firm: number; gaps: Array<number | null> }>;
  firms: Array<{ name: string; means: Array<number | null> }>;
  /** The estimate before the shared error. In %. */
  trend: { t: number[]; mean: number[][]; low: number[][]; high: number[][] };
  /** Each party's 90% range at the end, from the polls alone and as published. In %. */
  bands: Array<{ polls: [number, number, number]; full: [number, number, number] }>;
  /** The three parties' votes in each sampled scenario, in %. */
  votes: number[][] | null;
  district: { name: string; seats: number; columns: number; rows: Array<QuotientRow & { name: string; color: string }> } | null;
  /** Sampled parliaments: seats per party in `house`' order. */
  parliaments: number[][];
  house: Array<{ name: string; color: string }>;
  winners: number[];
  outcomes: Array<{ name: string; color: string; published: string }>;
  majority: number;
  draws: number;
}

const SHOWN_PARLIAMENTS = 6;

export function nowcastScenes(d: NowcastStoryData, locale: string): Scene[] {
  const pt = locale !== 'en';
  const n0 = (v: number) => formatElectionNumber(v, locale, 0);
  const n1 = (v: number) => formatElectionNumber(v, locale, 1);
  const parties = d.parties.length;
  const day = (t: number) => formatElectionShortDate(new Date(t).toISOString().slice(0, 10), locale);
  const title = (pen: Pen, b: Box, s: string) => pen.text(s, 0, b.phone ? 14 : 26, { size: b.phone ? 18 : 28, bold: true });
  const partyKey = (pen: Pen, b: Box, y: number) => {
    const size = b.phone ? 13 : 16;
    let x = 0;
    for (const p of d.parties) {
      pen.rect(x, y - 5, 10, 10, p.color);
      pen.text(p.name, x + 15, y, { size, bold: true });
      x += pen.width(p.name, size, true) + 34;
    }
  };

  // 1 and 3: time across, votes up.
  const [t0, t1] = [Math.min(d.trend.t[0], ...d.polls.map(p => p.t)), Math.max(d.trend.t[d.trend.t.length - 1], ...d.polls.map(p => p.t))];
  const values = d.polls.flatMap(p => p.shares.filter((v): v is number => v != null)).concat(d.trend.low.flat(), d.trend.high.flat());
  const [y0, y1] = [Math.floor(Math.min(...values) / 5) * 5, Math.ceil(Math.max(...values) / 5) * 5];
  const plane = (b: Box) => {
    const [left, right, top, bottom] = [b.phone ? 30 : 44, b.w - 8, b.phone ? 62 : 100, b.h - 30];
    return { left, right, top, bottom, X: (t: number) => left + ((t - t0) / (t1 - t0)) * (right - left), Y: (v: number) => bottom - ((v - y0) / (y1 - y0)) * (bottom - top) };
  };
  const axes = (pen: Pen, b: Box) => {
    const p = plane(b);
    for (let v = y0; v <= y1; v += 5) {
      pen.line([[p.left, p.Y(v)], [b.w, p.Y(v)]], BRAND.grid);
      pen.text(`${v}%`, 0, p.Y(v), { size: b.phone ? 11 : 13, color: BRAND.muted });
    }
    pen.text(day(t0), p.left, b.h - 12, { size: b.phone ? 11 : 13, color: BRAND.muted });
    pen.text(day(t1), b.w, b.h - 12, { size: b.phone ? 11 : 13, color: BRAND.muted, align: 'right' });
  };
  const pollMarks = (b: Box, until: number, size: number, alpha: number): Array<Mark | undefined> => {
    const p = plane(b);
    return d.polls.flatMap(poll => d.parties.map((party, k) => {
      const v = poll.shares[k];
      if (v == null) return undefined;
      return { x: p.X(poll.t), y: p.Y(v), w: size, h: size, c: party.color, a: alpha * clamp01((until - (poll.t - t0) / (t1 - t0)) * 30) };
    }));
  };

  // 2: every poll as its distance from the estimate, firm by firm.
  const reach = Math.max(2, Math.ceil(Math.max(0, ...d.polls.filter(p => p.firm >= 0).flatMap(p => p.gaps.map(g => Math.abs(g ?? 0))))));
  const firmRows = (b: Box) => {
    const top = b.phone ? 70 : 120;
    const left = b.phone ? 104 : 230;
    const h = (b.h - top - 28) / Math.max(1, d.firms.length);
    return { top, h, X: (g: number) => left + 6 + ((g + reach) / (2 * reach)) * (b.w - left - 12), Y: (firm: number, k: number) => top + firm * h + h * (0.22 + (0.56 * (k + 0.5)) / parties) };
  };

  // 4: where the vote could be, scenario by scenario.
  const lows = d.bands.map(x => x.full[0]).concat(d.votes ? d.votes.flat() : []);
  const highs = d.bands.map(x => x.full[2]).concat(d.votes ? d.votes.flat() : []);
  const [v0, v1] = [Math.floor(Math.min(...lows) / 5) * 5, Math.ceil(Math.max(...highs) / 5) * 5];
  const lanes = (b: Box) => {
    const top = b.phone ? 40 : 70;
    const h = (b.h - top - 26) / parties;
    return { h, X: (v: number) => 4 + ((v - v0) / (v1 - v0)) * (b.w - 8), base: (k: number) => top + (k + 1) * h - (b.phone ? 26 : 44) };
  };
  // Dots of a lane stacked by half points, so the crowd shows where most scenarios are.
  const bins = d.parties.map((_, k) => {
    const seen = new Map<number, number>();
    return (d.votes ?? []).map(v => {
      const bin = Math.round(v[k] * 2) / 2;
      const level = seen.get(bin) ?? 0;
      seen.set(bin, level + 1);
      return { bin, level };
    });
  });
  const tallest = Math.max(1, ...bins.flat().map(x => x.level + 1));

  // 5: one district's quotients, the seats given one at a time.
  const cells = (b: Box) => {
    const { rows, columns } = d.district!;
    const left = b.phone ? 62 : 120;
    const top = b.phone ? 74 : 130;
    const w = Math.min((b.w - left) / columns, b.phone ? 90 : 190);
    const h = Math.min((b.h - top - 40) / rows.length, b.phone ? 52 : 92);
    return { left, top, w, h, X: (i: number) => left + (i + 0.5) * w, Y: (r: number) => top + (r + 0.5) * h };
  };
  const given = (play: number) => Math.floor(within(play, 0.05, 0.9) * (d.district!.seats + 0.999));

  // 6: whole parliaments, one after another.
  const total = d.parliaments[0]?.reduce((a, v) => a + v, 0) ?? 230;
  const seats = hemicycleLayout(total);
  const houses = d.parliaments.slice(0, SHOWN_PARLIAMENTS).map(p => p.flatMap((n, k) => Array.from({ length: n }, () => d.house[k].color)));
  const parliamentAt = (play: number) => Math.min(houses.length - 1, Math.floor(play * houses.length));

  const scenes: Scene[] = [
    {
      marks: (b, q) => pollMarks(b, lerp(0.02, 1.05, within(q, 0, 0.9)), b.phone ? 6 : 10, 1),
      under: (pen, b, q) => {
        axes(pen, b);
        const until = t0 + lerp(0.02, 1.05, within(q, 0, 0.9)) * (t1 - t0);
        const n = d.polls.filter(p => p.t <= until).length;
        title(pen, b, pt ? `${n} ${n === 1 ? 'sondagem' : 'sondagens'}` : `${n} ${n === 1 ? 'poll' : 'polls'}`);
        partyKey(pen, b, b.phone ? 40 : 66);
      },
      note: pt ? 'Cada quadrado é o que uma sondagem dá a um partido, entre os oito maiores.' : 'Each square is what one poll gives a party, among the eight largest.',
    },
  ];

  if (d.firms.length > 0) scenes.push({
    marks: b => {
      const f = firmRows(b);
      const size = b.phone ? 6 : 10;
      return d.polls.flatMap(poll => d.parties.map((party, k) => {
        const g = poll.gaps[k];
        return poll.firm < 0 || g == null ? undefined : { x: f.X(g), y: f.Y(poll.firm, k), w: size, h: size, c: party.color, a: 0.55 };
      }));
    },
    under: (pen, b) => {
      const f = firmRows(b);
      title(pen, b, pt ? 'O desvio de cada empresa' : 'Each pollster’s lean');
      partyKey(pen, b, b.phone ? 40 : 66);
      pen.line([[f.X(0), f.top], [f.X(0), b.h - 26]], BRAND.ink, 1);
      d.firms.forEach((firm, i) => {
        pen.line([[0, f.top + i * f.h], [b.w, f.top + i * f.h]], BRAND.line);
        pen.text(firm.name, 0, f.top + (i + 0.5) * f.h, { size: b.phone ? 12 : 16, bold: true });
      });
      const size = b.phone ? 11 : 13;
      pen.text(pt ? `−${reach} pontos` : `−${reach} points`, f.X(-reach), b.h - 11, { size, color: BRAND.muted });
      pen.text(pt ? 'estimativa' : 'estimate', f.X(0), b.h - 11, { size, color: BRAND.muted, align: 'center' });
      pen.text(`+${reach}`, f.X(reach), b.h - 11, { size, color: BRAND.muted, align: 'right' });
    },
    over: (pen, b, q) => {
      const f = firmRows(b);
      const show = within(q, 0.05, 0.4);
      d.firms.forEach((firm, i) => firm.means.forEach((m, k) => {
        if (m == null) return;
        const y = f.Y(i, k);
        const half = Math.min(8, (f.h * 0.56) / parties / 2);
        pen.line([[f.X(0), y], [lerp(f.X(0), f.X(m), ease(show)), y]], d.parties[k].color, 2, show);
        pen.rect(lerp(f.X(0), f.X(m), ease(show)) - 1.5, y - half, 3, half * 2, BRAND.ink, show);
      }));
    },
    note: pt ? 'Cada quadrado é uma sondagem; o traço preto, a média da empresa. Só empresas com três ou mais.' : 'Each square is a poll; the black tick is the firm’s average. Only firms with three polls or more.',
  });

  scenes.push({
    marks: (b, q) => pollMarks(b, 2, b.phone ? 5 : 8, lerp(1, 0.4, within(q, 0, 0.3))),
    under: (pen, b, q) => {
      const p = plane(b);
      const until = t0 + ease(within(q, 0, 0.9)) * (d.trend.t[d.trend.t.length - 1] - t0);
      // The weeks so far, with the one under way cut at the day the scroll has reached.
      const upTo = (row: number[]) => {
        const out: Array<[number, number]> = [];
        for (let i = 0; i < row.length; i++) {
          if (d.trend.t[i] <= until) { out.push([p.X(d.trend.t[i]), p.Y(row[i])]); continue; }
          if (i > 0) {
            const s = (until - d.trend.t[i - 1]) / (d.trend.t[i] - d.trend.t[i - 1]);
            out.push([p.X(until), p.Y(lerp(row[i - 1], row[i], s))]);
          }
          break;
        }
        return out;
      };
      d.parties.forEach((_, k) => pen.area([...upTo(d.trend.high[k]), ...upTo(d.trend.low[k]).reverse()], BRAND.signal, 0.55));
      axes(pen, b);
      title(pen, b, pt ? 'Semana a semana' : 'Week by week');
      partyKey(pen, b, b.phone ? 40 : 66);
      d.parties.forEach((party, k) => pen.line(upTo(d.trend.mean[k]), party.color, b.phone ? 3 : 4));
    },
    note: pt ? 'A linha é a estimativa; a faixa, a sua margem de 90%, ainda sem o erro comum.' : 'The line is the estimate; the band, its 90% margin, before the shared error.',
  });

  scenes.push({
    marks: (b, q) => {
      const l = lanes(b);
      const open = ease(within(q, 0.1, 0.8));
      const step = ((b.w - 8) / (v1 - v0)) * 0.5;
      const cell = Math.min(step, (l.h - (b.phone ? 52 : 96)) / tallest);
      return bins.length && d.votes ? d.votes.flatMap((v, j) => d.parties.map((party, k) => {
        const { bin, level } = bins[k][j];
        const [lo, , hi] = d.bands[k].polls;
        const [flo, mid, fhi] = d.bands[k].full;
        // Before the shared error the crowd is only as wide as the polls' own margin.
        const narrow = lerp((hi - lo) / (fhi - flo), 1, open);
        return { x: l.X(lerp(mid, bin, narrow)), y: l.base(k) - (level + 0.5) * cell, w: step * narrow * 0.86, h: cell * 0.86, c: party.color, a: 1 };
      })) : [];
    },
    under: (pen, b, q) => {
      const l = lanes(b);
      const open = ease(within(q, 0.1, 0.8));
      title(pen, b, pt ? (open < 0.5 ? 'O que as sondagens sabem' : 'O que não sabem') : (open < 0.5 ? 'What the polls know' : 'What they do not know'));
      for (let v = v0; v <= v1; v += 5) pen.text(`${v}%`, l.X(v), b.h - 9, { size: b.phone ? 11 : 13, color: BRAND.muted, align: v === v0 ? 'left' : v === v1 ? 'right' : 'center' });
      d.parties.forEach((party, k) => {
        const y = l.base(k) + (b.phone ? 11 : 18);
        const [lo, mid, hi] = d.bands[k].polls.map((v, i) => lerp(v, d.bands[k].full[i], open));
        pen.band(l.X(lo), l.X(mid), l.X(hi), y, b.phone ? 14 : 22);
        pen.text(party.name, 0, l.base(k) - l.h + (b.phone ? 42 : 66), { size: b.phone ? 14 : 20, bold: true });
        pen.text(pt ? `${n0(lo)} a ${n0(hi)}%` : `${n0(lo)} to ${n0(hi)}%`, b.w, l.base(k) - l.h + (b.phone ? 42 : 66), { size: b.phone ? 14 : 20, bold: true, align: 'right' });
      });
    },
    note: pt ? `Cada quadrado é um de ${n0(d.votes?.length ?? 0)} cenários. A faixa abre da margem das sondagens para a que publicamos.` : `Each square is one of ${n0(d.votes?.length ?? 0)} scenarios. The band opens from the polls’ own margin to the one we publish.`,
  });

  if (d.district) {
    const { rows, columns, seats: size, name } = d.district;
    scenes.push({
      marks: (b, q) => {
        const c = cells(b);
        const n = given(q);
        return rows.flatMap((r, i) => r.quotients.map((_, k) => {
          const order = r.seat[k];
          return { x: c.X(k), y: c.Y(i), w: c.w - 6, h: c.h - 6, c: order && order <= n ? BRAND.ink : BRAND.parchment, a: 1 };
        }));
      },
      under: (pen, b, q) => {
        const c = cells(b);
        const n = given(q);
        title(pen, b, pt ? `${name}: ${n} de ${size} deputados` : `${name}: ${n} of ${size} seats`);
        const s = b.phone ? 12 : 15;
        for (let k = 0; k < columns; k++) pen.text(k === 0 ? (pt ? 'votos em 100' : 'votes in 100') : `÷ ${k + 1}`, c.X(k), c.top - 14, { size: s, color: BRAND.muted, align: 'center' });
        rows.forEach((r, i) => {
          pen.rect(0, c.Y(i) - 5, 10, 10, r.color);
          pen.text(r.name, 15, c.Y(i), { size: b.phone ? 13 : 18, bold: true });
        });
      },
      over: (pen, b, q) => {
        const c = cells(b);
        const n = given(q);
        rows.forEach((r, i) => r.quotients.forEach((v, k) => {
          const order = r.seat[k];
          const won = order != null && order <= n;
          pen.text(n1(v), c.X(k), c.Y(i) - (won ? c.h * 0.12 : 0), { size: b.phone ? 16 : 26, bold: won, align: 'center', color: won ? BRAND.paper : BRAND.muted });
          if (won) pen.text(pt ? `${order}.º` : `no. ${order}`, c.X(k), c.Y(i) + c.h * 0.22, { size: b.phone ? 11 : 14, align: 'center', color: BRAND.paper });
        }));
      },
      note: pt ? 'Valores centrais da estimativa para o círculo. Cada deputado vai para o maior número ainda livre.' : 'The estimate’s central values for the district. Each seat goes to the largest number still free.',
    });
  }

  if (d.parliaments.length > 0) scenes.push(
    {
      marks: (b, q) => {
        const scale = Math.min(b.w / HEMICYCLE.width, (b.h - (b.phone ? 44 : 80)) / (HEMICYCLE.cy + 14));
        const left = (b.w - HEMICYCLE.width * scale) / 2;
        const top = b.phone ? 40 : 66;
        const house = houses[parliamentAt(q)];
        return seats.map((s, i) => ({ x: left + s.x * scale, y: top + s.y * scale, w: 9.4 * scale, h: 9.4 * scale, c: house[i] ?? BRAND.faint, a: 1 }));
      },
      under: (pen, b, q) => {
        const k = parliamentAt(q);
        title(pen, b, pt ? `Parlamento possível ${k + 1}` : `Possible parliament ${k + 1}`);
        const scale = Math.min(b.w / HEMICYCLE.width, (b.h - (b.phone ? 44 : 80)) / (HEMICYCLE.cy + 14));
        const base = (b.phone ? 40 : 66) + HEMICYCLE.cy * scale;
        const first = d.house.map((h, i) => ({ ...h, n: d.parliaments[k][i] })).sort((x, y) => y.n - x.n).slice(0, 3);
        const size = b.phone ? 14 : 24;
        first.forEach((h, i) => {
          const y = base - (2 - i) * size * 1.35 - size * 0.4;
          const half = 58 * scale;
          pen.rect(b.w / 2 - half, y - size * 0.35, size * 0.7, size * 0.7, h.color);
          pen.text(h.name, b.w / 2 - half + size, y, { size, bold: i === 0 });
          pen.text(String(h.n), b.w / 2 + half, y, { size, bold: i === 0, align: 'right' });
        });
      },
      note: pt ? `Cada quadrado é um deputado. São precisos ${d.majority} para a maioria.` : `Each square is a seat. A majority takes ${d.majority}.`,
    },
    countScene({
      winners: d.winners,
      columns: d.outcomes,
      title: n => (pt ? `${n} ${n === 1 ? 'parlamento' : 'parlamentos'}` : `${n} ${n === 1 ? 'parliament' : 'parliaments'}`),
      note: pt ? `Cada quadrado é um parlamento, na cor de quem tem mais deputados. O valor publicado conta os ${n0(d.draws)}.` : `Each square is a parliament, in the colour of whoever has most seats. The published figure counts all ${n0(d.draws)}.`,
      locale,
    }),
  );
  return scenes;
}
