/**
 * The drawings of the link previews. Each takes a box and plain figures and returns SVG, so it can
 * be drawn from invented data in the tests. Nothing here reads a file but the two map layouts.
 */
import { mapPoints, type MapPlace } from '@/lib/home-map';
import { HEMICYCLE, hemicycleLayout } from '@/lib/simulator/hemicycle';
import { SEAT_MAP, SEAT_MAP_CIRCLES, SEAT_MAP_COAST } from '@/lib/simulator/seat-map';
import { band, GRAPHITE, GRID, INK, line, measure, rect, RULE, SCALE, square, text, type Box } from './canvas.mts';
import { apart } from './posts.mts';

const right = (box: Box) => box.x + box.width;

/** Up to three figures side by side under bars of their colours: the finding of a table at a glance. */
export function figures(items: ReadonlyArray<{ name: string; value: string; note?: string; color: string }>, box: Box): string {
  const gap = 34, width = (box.width - gap * (items.length - 1)) / items.length;
  const top = Math.max(box.y, box.bottom - 262);
  return items.map((item, i) => {
    const x = box.x + i * (width + gap);
    return rect(x, top, width, 12, item.color) + text(x, top + 62, item.name, { size: 42, weight: 700, maxWidth: width })
      + text(x, top + 188, item.value, { size: 142, weight: 700, tracking: -0.035, maxWidth: width })
      + (item.note ? text(x, top + 244, item.note, { size: 32, fill: GRAPHITE, maxWidth: width }) : '');
  }).join('');
}

/** "■ PS 46" one under another, for the names of the colours beside a drawing. */
export function key(items: ReadonlyArray<{ name: string; color: string; value?: string | number }>, box: Box, { size = 38, step = 1.45 } = {}): string {
  const room = Math.max(1, Math.floor((box.bottom - box.y) / (size * step)));
  return items.slice(0, room).map((item, i) => {
    const y = box.y + size + i * size * step;
    return square(box.x, y - size * 0.76, size * 0.8, item.color)
      + text(box.x + size * 1.15, y, item.value === undefined ? item.name : `${item.name} ${item.value}`, { size, weight: 600, maxWidth: box.width - size * 1.15 });
  }).join('');
}

/** A map's bands in one row, lightest first, with the first and the last named. */
export function bandScale(labels: readonly string[], color: (band: number) => string, box: Box): string {
  if (labels.length < 2) return '';
  const size = 28, side = 30, y = box.y + 12, base = y + side * 0.82, first = measure(labels[0], size, 600);
  const x = box.x + first + 16;
  return text(box.x, base, labels[0], { size, weight: 600 }) + labels.map((_, i) => square(x + i * (side + 6), y, side, color(i))).join('')
    + text(x + labels.length * (side + 6) + 10, base, labels.at(-1)!, { size, weight: 600 });
}

export interface Line { name: string; color: string; end: string; points: ReadonlyArray<readonly [x: number, y: number]>; width?: number; tag?: string }

/** Lines that end in a square with their name and last value beside them, or a `tag` under it. `ticks` are the scale's lines. */
export function lines(series: readonly Line[], { ticks, from, to, size = 34, max, min = 0 }: { ticks: ReadonlyArray<readonly [value: number, label: string]>; from: string; to: string; size?: number; max: number; min?: number }, box: Box): string {
  const big = size * 1.32, small = size, named = series.filter(s => s.name);
  const labels = Math.max(...named.map(s => measure(s.end, big, 700, -0.02) + size * 0.3 + measure(s.name, small, 600))) + size * 0.75;
  const width = box.width - labels, foot = box.bottom - size * 1.1, top = box.y + size * 0.7;
  // The scale's figures have a margin of their own, so a line never crosses one.
  const scale = Math.max(0, ...ticks.map(([, label]) => (label ? measure(label, size * 0.74) + 16 : 0)));
  const xs = series.flatMap(s => s.points.map(p => p[0]));
  const [a, z] = [Math.min(...xs), Math.max(...xs)];
  const X = (v: number) => box.x + scale + ((width - scale) * (v - a)) / Math.max(1e-9, z - a);
  const Y = (v: number) => foot - ((foot - top) * (v - min)) / (max - min);
  const end = (s: Line) => s.points.at(-1)!;
  let out = ticks.map(([v, label], i) => rect(box.x, Y(v) - 1, width, 2, i === 0 ? INK : RULE) + (label ? text(box.x, Y(v) - 7, label, { size: size * 0.74, fill: GRAPHITE }) : '')).join('');
  for (const s of series) out += line(s.points.map(([x, y]) => [X(x), Y(y)] as const), s.color, s.width ?? 7);
  const at = new Map(named.map((s, i) => [s, apart(named.map(n => Y(end(n)[1])), big * 1.08, top, foot - big * 0.1)[i]]));
  for (const s of series) {
    const side = size * 0.62, x = X(end(s)[0]), y = Y(end(s)[1]);
    out += square(x - side / 2, y - side / 2, side, s.color);
    if (s.tag) out += text(x + side / 2, y + size * 1.2, s.tag, { size: small * 0.9, weight: 600, anchor: 'end' });
    if (s.name) {
      const left = box.x + width + size * 0.7, base = at.get(s)! + big * 0.34;
      out += text(left, base, s.end, { size: big, weight: 700, tracking: -0.02 })
        + text(left + measure(s.end, big, 700, -0.02) + size * 0.3, base, s.name, { size: small, weight: 600 });
    }
  }
  return out + text(X(a), box.bottom, from, { size: size * 0.8, fill: GRAPHITE }) + text(box.x + width, box.bottom, to, { size: size * 0.8, fill: GRAPHITE, anchor: 'end' });
}

/** Results one by one, a square each: filled when the forecast's margin held it. */
export function tallies(rows: ReadonlyArray<{ name: string; inside: readonly boolean[] }>, box: Box): string {
  const names = Math.max(...rows.map(r => measure(r.name, 38, 700))) + 40, most = Math.max(...rows.map(r => r.inside.length));
  const step = (box.bottom - box.y) / rows.length, side = Math.min(step * 0.62, (box.width - names) / (most * 1.28)), left = right(box) - most * side * 1.28 + side * 0.28;
  return rows.map((r, i) => {
    const middle = box.y + i * step + step / 2;
    return text(box.x, middle + 13, r.name, { size: 38, weight: 700 }) + r.inside.map((ok, k) => square(left + k * side * 1.28, middle - side / 2, side, INK, !ok)).join('');
  }).join('');
}

/** Totals as bars on one ruler with a line to reach: who has a majority. */
export function sumBars(rows: ReadonlyArray<{ name: string; parts: ReadonlyArray<{ color: string; value: number }> }>, goal: number, max: number, box: Box): string {
  const step = (box.bottom - box.y) / rows.length, bar = Math.min(54, step * 0.46), room = box.width - 120;
  const at = (v: number) => box.x + (room * v) / max;
  let out = '';
  rows.forEach((row, i) => {
    const y = box.y + i * step, total = row.parts.reduce((sum, p) => sum + p.value, 0);
    out += text(box.x, y + 32, row.name, { size: 34, weight: 600, maxWidth: box.width });
    let x = box.x;
    for (const p of row.parts) { const w = (room * p.value) / max; out += rect(x, y + 46, w, bar, p.color); x += w; }
    out += text(x + 14, y + 46 + bar * 0.5 + 17, total, { size: 50, weight: 700, tracking: -0.02 });
    out += rect(at(goal) - 2, y + 40, 4, bar + 12, INK);
  });
  return out;
}

/** The 230 seats on the simulator's map: filled when they are safe, hollow when they are open. */
export function seatMap(circles: ReadonlyArray<{ name: string; seats: ReadonlyArray<{ color: string; open: boolean }> }>, box: Box): string {
  // The mainland and the islands; the districts abroad, in a row under them, have no outline.
  const height = box.bottom - box.y, k = height / 452, side = 7.4;
  const shapes = Object.values(SEAT_MAP_CIRCLES).map(c => (c.path ? `<path d="${c.path}" fill="#fff" stroke="${RULE}" stroke-width="0.8"/>` : '')).join('');
  const seats = circles.map(({ name, seats: own }) => {
    const place = SEAT_MAP_CIRCLES[name];
    if (!place?.path) return '';
    return own.map((s, i) => (place.dots[i] ? square(place.dots[i][0] - side / 2, place.dots[i][1] - side / 2, side, s.color, s.open) : '')).join('');
  }).join('');
  return `<g transform="translate(${box.x + (box.width - SEAT_MAP.width * k) / 2} ${box.y}) scale(${k})">${shapes}<path d="${SEAT_MAP_COAST}" fill="none" stroke="${SCALE}" stroke-width="1"/>${seats}</g>`;
}

/** A parliament of squares that turn to face the centre. */
export function hemicycle(seats: ReadonlyArray<{ color: string; count: number }>, label: string, box: Box): string {
  const colors = seats.flatMap(s => Array.from({ length: s.count }, () => s.color));
  const k = box.width / HEMICYCLE.width, side = 9.2;
  const y = Math.max(box.y, (box.y + box.bottom - (HEMICYCLE.cy + 8) * k) / 2);
  const marks = hemicycleLayout(colors.length).map((p, i) =>
    `<rect x="${p.x - side / 2}" y="${p.y - side / 2}" width="${side}" height="${side}" fill="${colors[i]}" transform="rotate(${90 - (p.angle * 180) / Math.PI} ${p.x} ${p.y})"/>`).join('');
  return `<g transform="translate(${box.x} ${y}) scale(${k})">${marks}</g>` + text(box.x + box.width / 2, y + HEMICYCLE.cy * k, label, { size: 58, weight: 700, anchor: 'middle' });
}

/** Forecast margins with what happened: the yellow band, the median and the black square. */
export function bands(rows: ReadonlyArray<{ name: string; lo: number; md: number; hi: number; result: number; value: string }>, max: number, box: Box): string {
  const step = Math.min(120, (box.bottom - box.y) / rows.length), names = Math.min(250, Math.max(...rows.map(r => measure(r.name, 38, 700))) + 30);
  return rows.map((r, i) => {
    const middle = box.y + i * step + step / 2;
    return text(box.x, middle + 13, r.name, { size: 38, weight: 700, maxWidth: names - 20 })
      + band({ x: box.x + names, y: middle - 17, width: box.width - names - 120, height: 34, max, lo: r.lo, md: r.md, hi: r.hi, now: r.result })
      + text(right(box), middle + 17, r.value, { size: 50, weight: 700, anchor: 'end', tracking: -0.02 });
  }).join('');
}

/** Where a club can finish: one bar a place, the likeliest dark in the club's colour. */
export function places(probs: readonly number[], color: string, ordinal: (n: number) => string, box: Box): string {
  const step = box.width / probs.length, top = Math.max(...probs), foot = box.bottom - 40, height = foot - box.y - 40;
  const best = probs.indexOf(top);
  return rect(box.x, foot, box.width, 2.5, INK) + probs.map((p, i) => {
    const h = (height * p) / top, x = box.x + i * step;
    const label = i === best || ((i === 0 || i === probs.length - 1) && Math.abs(i - best) > 1);
    return rect(x + step * 0.09, foot - h, step * 0.82, h, color)
      + (label ? text(x + step / 2, box.bottom, ordinal(i + 1), { size: 30, weight: i === best ? 700 : 400, fill: i === best ? INK : GRAPHITE, anchor: 'middle' }) : '');
  }).join('') + text(Math.min(right(box) - 60, Math.max(box.x + 60, box.x + (best + 0.5) * step)), foot - height - 12, `${Math.round(100 * top)}%`, { size: 38, weight: 700, anchor: 'middle' });
}

/** A game's three chances as three blocks: home dark, draw pale, away mid. `happened` marks the one that came true. */
export function threeWay(p: readonly [number, number, number], names: readonly [string, string, string], values: readonly [string, string, string], box: Box, happened: number | null = null): string {
  const total = p[0] + p[1] + p[2], height = box.bottom - box.y - 58;
  // A chance too small for its own words keeps room for them.
  const widths = p.map((v, i) => Math.max((box.width * v) / total, measure(values[i], 66, 700) + 40));
  const scale = box.width / widths.reduce((a, b) => a + b, 0);
  let x = box.x, out = '';
  ([[INK, '#ffffff'], [RULE, INK], [SCALE, INK]] as const).forEach(([fill, ink], i) => {
    const w = widths[i] * scale;
    out += rect(x, box.y, w, height, fill)
      + text(x + 20, box.y + height / 2 + 30, values[i], { size: Math.min(104, height * 0.62), weight: 700, fill: ink, tracking: -0.03, maxWidth: w - 34 })
      + text(x, box.bottom - 10, names[i], { size: 38, weight: i === happened ? 700 : 600, fill: happened === null || i === happened ? INK : GRAPHITE, maxWidth: w - 12 });
    if (i === happened) out += square(x + w - 46, box.y + 16, 30, fill === INK ? '#ffffff' : INK);
    x += w;
  });
  return out;
}

/** Rows of a list: a name, a small word and a figure, over a bar on one scale. */
export function ranking(rows: ReadonlyArray<{ name: string; note: string; value: string; p: number; color: string }>, max: number, box: Box): string {
  const step = (box.bottom - box.y) / rows.length;
  return rows.map((r, i) => {
    const y = box.y + i * step;
    return text(box.x, y + 40, r.name, { size: 40, weight: 700, maxWidth: 600 }) + text(box.x + Math.min(600, measure(r.name, 40, 700)) + 16, y + 40, r.note, { size: 30, fill: GRAPHITE, maxWidth: 260 })
      + text(right(box), y + 42, r.value, { size: 46, weight: 700, anchor: 'end', tracking: -0.02 })
      + rect(box.x, y + 56, box.width, 2, GRID) + rect(box.x, y + 54, (box.width * r.p) / max, 12, r.color);
  }).join('');
}

/** A coupon with the model's picks filled: the game's name and three squares, 1 X 2. */
export function coupon(games: ReadonlyArray<{ label: string; pick: 0 | 1 | 2 }>, box: Box): string {
  const step = (box.bottom - box.y) / games.length, side = Math.min(64, step * 0.74);
  return games.map((g, i) => {
    const middle = box.y + i * step + step / 2, from = right(box) - 3 * side - 2 * 18;
    return text(box.x, middle + 14, g.label, { size: 42, weight: 600, maxWidth: from - box.x - 30 })
      + ['1', 'X', '2'].map((mark, k) => {
        const x = from + k * (side + 18), on = k === g.pick;
        return square(x, middle - side / 2, side, INK, !on) + text(x + side / 2, middle + side * 0.2, mark, { size: side * 0.56, weight: 700, fill: on ? '#ffffff' : INK, anchor: 'middle' });
      }).join('') + (i < games.length - 1 ? rect(box.x, box.y + (i + 1) * step - 1, box.width, 1.5, RULE) : '');
  }).join('');
}

/** Every parish as a square; `lit` ones in ink over the pale rest of the country. */
export function parishMap(all: readonly MapPlace[], lit: ((i: number) => boolean) | null, box: Box): string {
  const height = box.bottom - box.y, width = Math.min(box.width, height * 0.78), side = 3.6, x0 = right(box) - width;
  const points = mapPoints(all, width, height);
  const at = (on: boolean) => points.map(([x, y], i) => ((lit ? lit(i) : true) === on ? `M${(x0 + x - side / 2).toFixed(1)} ${(box.y + y - side / 2).toFixed(1)}h${side}v${side}h-${side}z` : '')).join('');
  return `<path d="${at(false)}" fill="#cfcfcf"/><path d="${at(true)}" fill="${INK}"/>`;
}

/** One region's parishes on a map of their own, each square as large as its neighbours allow. */
export function regionMap(own: readonly MapPlace[], box: Box): string {
  const width = box.width, height = box.bottom - box.y;
  const squeeze = Math.cos((own.reduce((s, p) => s + p.lat, 0) / own.length) * Math.PI / 180);
  const xs = own.map(p => p.lon * squeeze), ys = own.map(p => -p.lat);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const side = Math.max(5, Math.min(17, Math.sqrt((width * height) / own.length) * 0.34));
  const k = Math.min((width - side) / Math.max(1e-9, x1 - x0), (height - side) / Math.max(1e-9, y1 - y0));
  const left = box.x + (width - (x1 - x0) * k) / 2, top = box.y + (height - (y1 - y0) * k) / 2;
  return own.map((_, i) => square(left + (xs[i] - x0) * k - side / 2, top + (ys[i] - y0) * k - side / 2, side, INK)).join('');
}

/** Rows of cells, each in one colour or split in two when the lead is within the margin. */
export function grid(rows: ReadonlyArray<{ name: string; cells: ReadonlyArray<readonly [string, string?]> }>, heads: readonly string[], box: Box): string {
  const names = Math.max(...rows.map(r => measure(r.name, 32, 600))) + 24, step = (box.bottom - box.y - 42) / rows.length, wide = (box.width - names) / heads.length;
  let out = heads.map((h, k) => text(box.x + names + k * wide, box.y + 26, h, { size: 27, fill: GRAPHITE, maxWidth: wide - 10 })).join('');
  rows.forEach((row, i) => {
    const y = box.y + 42 + i * step;
    out += text(box.x, y + step / 2 + 7, row.name, { size: 32, weight: 600 });
    row.cells.forEach(([a, b], k) => {
      const x = box.x + names + k * wide, w = wide - 8, h = step - 8;
      out += rect(x, y, w, h, a) + (b ? `<path d="M${x + w} ${y}V${y + h}H${x}Z" fill="${b}"/>` : '');
    });
  });
  return out;
}

/** The site's picture: a hundred squares, one of them out of line (the profile image of 23 December 2026). */
export function oneOut(box: Box): string {
  const side = Math.min(box.width, box.bottom - box.y), cell = side / 11.2, gap = (side - 10 * cell) / 9;
  let out = '';
  for (let i = 0; i < 100; i++) {
    const [col, row] = [i % 10, Math.floor(i / 10)];
    const x = right(box) - side + col * (cell + gap), y = box.y + row * (cell + gap);
    if (col === 6 && row === 3) out += `<rect x="${x + cell * 0.16}" y="${y - cell * 0.18}" width="${cell}" height="${cell}" fill="${INK}" transform="rotate(16 ${x + cell / 2} ${y + cell / 2})"/>`;
    else out += rect(x, y, cell, cell, INK);
  }
  return out;
}
