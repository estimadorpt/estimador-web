/**
 * The posts' images, drawn from the figures and words of src/lib/social/images.ts. Each one is
 * read by itself: the finding, every figure with its change, how to read it, the source and the
 * site's name (the owner, 26 December 2026: "an image that's self contained and shareable").
 */
import fs from 'node:fs';
import path from 'node:path';
import type { ChangeColumns, PartyMap, PostImage } from '@/lib/social/images';
import { band, GRAPHITE, GRID, INK, line, measure, postImage, rect, RULE, SCALE, square, text, type Box, type Image } from './canvas.mts';

type Of<K extends PostImage['kind']> = Extract<PostImage, { kind: K }>;
type Drawing<K extends PostImage['kind']> = (image: Of<K>, box: Box) => string;

const LABEL = { size: 30, fill: GRAPHITE } as const;
const layout = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '..', '..', '..', 'src/lib/municipalities/map-layout.json'), 'utf8')) as { width: number; height: number; size: number; coast: string; places: Record<string, [number, number]> };
const right = (box: Box) => box.x + box.width;
/** The rule that closes a head, and the thin one between rows. */
const headRule = (box: Box, y: number) => rect(box.x, y, box.width, 2.5, INK);
const rowRule = (box: Box, y: number, fill: string = RULE) => rect(box.x, y - 1, box.width, 1.5, fill);

/** The heads of a table whose last two columns are changes. */
function changeHeads(box: Box, y: number, { label, since, election }: ChangeColumns, first: Array<[number, string, 'start' | 'end']>): string {
  const at = right(box);
  return text(box.x, y - 38, label, { ...LABEL, weight: 600, fill: INK }) + text(at, y - 38, 'mudança desde', { ...LABEL, anchor: 'end' })
    + first.map(([x, name, anchor]) => text(x, y, name, { ...LABEL, anchor })).join('')
    + (since ? text(at - 158, y, since, { ...LABEL, anchor: 'end' }) : '')
    + text(at, y, election, { ...LABEL, anchor: 'end' })
    + headRule(box, y + 17);
}

const seats: Drawing<'seats'> = ({ rows, columns }, box) => {
  const head = box.y + 62, top = head + 20, step = (box.bottom - top) / rows.length;
  let out = changeHeads(box, head, columns, [[box.x + 211, 'margem', 'start'], [box.x + 636, 'deputados', 'end']]);
  const max = Math.max(100, ...rows.map(r => Math.max(r.hi, r.before ?? 0)));
  const bandX = box.x + 211, bandWidth = 245;
  rows.forEach((r, i) => {
    const y = top + i * step, middle = y + step / 2;
    // A band shorter than its own caps says nothing: the small parties print their margin.
    const large = r.hi >= 20;
    out += square(box.x, middle - 16, 32, r.color) + text(box.x + 48, middle + 15, r.name, { size: 42, weight: 700 });
    out += large
      ? band({ x: bandX, y: middle - 15, width: bandWidth, height: 30, max, lo: r.lo, md: r.seats, hi: r.hi, now: r.before })
      : text(bandX, middle + 12, r.lo === r.hi ? String(r.lo) : `${r.lo} a ${r.hi}`, { size: 34, fill: GRAPHITE });
    out += text(box.x + 636, middle + (large ? 30 : 18), r.seats, { size: large ? 84 : 52, weight: 700, anchor: 'end', tracking: -0.02 });
    if (r.change !== null) out += text(right(box) - 158, middle + 15, r.change, { size: 44, weight: 600, anchor: 'end' });
    out += text(right(box), middle + 15, r.sinceElection, { size: 44, weight: 600, anchor: 'end' });
    if (i < rows.length - 1) out += rowRule(box, y + step);
  });
  return out;
};

const votes: Drawing<'votes'> = ({ rows, columns }, box) => {
  const head = box.y + 62, top = head + 20, step = (box.bottom - top) / rows.length;
  let out = changeHeads(box, head, columns, [[box.x + 664, 'votos', 'end']]);
  const from = box.x + 166, room = 286, max = Math.max(...rows.map(r => Math.max(r.votes, r.before ?? 0)));
  rows.forEach((r, i) => {
    const y = top + i * step, middle = y + step / 2, bar = Math.min(52, step * 0.56);
    out += text(box.x, middle + 15, r.name, { size: 42, weight: 700 }) + rect(from, middle - bar / 2, (room * r.votes) / max, bar, r.color);
    if (r.before !== null) out += rect(from + (room * r.before) / max - 3, middle - bar / 2 - 8, 6, bar + 16, INK);
    out += text(box.x + 664, middle + 20, `${r.votes.toFixed(1).replace('.', ',')}%`, { size: 56, weight: 700, anchor: 'end', tracking: -0.02 });
    if (r.change !== null) out += text(right(box) - 158, middle + 15, r.change, { size: 40, weight: 600, anchor: 'end' });
    out += text(right(box), middle + 15, r.sinceElection, { size: 40, weight: 600, anchor: 'end' });
    if (i < rows.length - 1) out += rowRule(box, y + step);
  });
  return out;
};

const day = (iso: string) => Date.parse(`${iso.slice(0, 10)}T00:00:00Z`) / 86_400_000;

/** Labels at the ends of lines, pushed apart until none touches another. */
export function apart(wanted: readonly number[], gap: number, top: number, bottom: number): number[] {
  const order = wanted.map((y, i) => ({ y, i })).sort((a, b) => a.y - b.y);
  order.forEach((o, k) => { if (k > 0) o.y = Math.max(o.y, order[k - 1].y + gap); });
  let limit = bottom;
  for (const o of [...order].reverse()) { o.y = Math.max(top, Math.min(o.y, limit)); limit = o.y - gap; }
  return [...order].sort((a, b) => a.i - b.i).map(o => o.y);
}

export function trendDrawing({ dates, lines, polls, from, to }: Of<'trend'>, box: Box, { size = 40, stroke = 9, labels = 212 } = {}): string {
  const width = box.width - labels, foot = size * 1.3;
  const top = box.y + size * 0.6, height = box.bottom - foot - top;
  const values = [...lines.flatMap(l => l.values), ...polls.map(p => p.share)];
  const lo = Math.floor(Math.min(...values) * 20) / 20, hi = Math.ceil(Math.max(...values) * 20) / 20;
  const [a, z] = [day(dates[0]), day(dates.at(-1)!)];
  const X = (d: string) => box.x + (width * (Math.min(day(d), z) - a)) / (z - a);
  const Y = (v: number) => top + height * (1 - (v - lo) / (hi - lo));
  let out = '';
  for (let v = lo; v <= hi + 1e-9; v += 0.05) out += rect(box.x, Y(v) - 1, width, 2, RULE) + (v > lo + 1e-9 ? text(box.x, Y(v) - size * 0.2, `${Math.round(v * 100)}%`, { size: size * 0.7, fill: GRAPHITE }) : '');
  const dot = size * 0.3;
  for (const p of polls) if (day(p.date) >= a) out += rect(X(p.date) - dot / 2, Y(p.share) - dot / 2, dot, dot, lines.find(l => l.party === p.party)!.color, 'opacity="0.34"');
  for (const l of lines) out += line(l.values.map((v, i) => [X(dates[i]), Y(v)] as const), l.color, stroke);
  const block = size * 2.75;
  const ends = lines.map(l => Y(l.values.at(-1)!));
  const at = apart(ends, block, top + block / 2 - size * 0.4, top + height - block / 2 + size);
  lines.forEach((l, i) => {
    const s = size * 0.55;
    out += square(box.x + width - s / 2, ends[i] - s / 2, s, l.color)
      + text(box.x + width + size * 0.62, at[i] + size * 0.1, l.end, { size: size * 1.4, weight: 700, tracking: -0.02 })
      + text(box.x + width + size * 0.62, at[i] + size * 1.05, `${l.name} ${l.change}`, { size: size * 0.86, weight: 600, maxWidth: labels - size * 0.62 });
  });
  return out + text(box.x, box.bottom, from, { size: size * 0.82, fill: GRAPHITE }) + text(box.x + width, box.bottom, to, { size: size * 0.82, fill: GRAPHITE, anchor: 'end' });
}

/** A hundred squares, ten to a row, in the order of their groups. */
export function hundredSquares(x: number, y: number, side: number, groups: ReadonlyArray<{ color: string; count: number }>): string {
  const cell = side / (10 + 9 * 0.18), gap = cell * 0.18;
  const colors = groups.flatMap(g => Array.from({ length: g.count }, () => g.color));
  return colors.map((c, i) => square(x + (i % 10) * (cell + gap), y + Math.floor(i / 10) * (cell + gap), cell, c)).join('');
}

const hundred: Drawing<'hundred'> = ({ groups }, box) => {
  const side = Math.min(box.bottom - box.y, 744), x = box.x + side + 48;
  let out = hundredSquares(box.x, box.y, side, groups), before = 0;
  const wanted = groups.map(g => { const y = box.y + (side * before) / 100; before += g.count; return y; });
  const at = apart(wanted, 124, box.y, box.y + side - 108);
  groups.forEach((g, i) => {
    out += text(x, at[i] + 62, g.count, { size: 88, weight: 700, tracking: -0.02 }) + text(x, at[i] + 102, g.name, { size: 36, weight: 600, maxWidth: right(box) - x });
  });
  return out;
};

export function municipalityMap(places: Record<string, string>, x: number, y: number, height: number): string {
  const s = height / layout.height, z = layout.size;
  const squares = Object.entries(layout.places).map(([code, [px, py]]) => (places[code] ? rect(px - z / 2, py - z / 2, z, z, places[code]) : '')).join('');
  return `<g transform="translate(${x} ${y}) scale(${s})"><path d="${layout.coast}" fill="#fff" stroke="#b5b5b5" stroke-width="1"/>${squares}</g>`;
}

/** "■ AD 215  ■ PS 71": what a map's colours are, with how many each has. */
export function counts(x: number, y: number, items: ReadonlyArray<{ name: string; color: string; count: number }>, size: number, gap = size): string {
  let out = '', at = x;
  for (const item of items) {
    const label = `${item.name} ${item.count}`;
    out += square(at, y - size * 0.78, size * 0.84, item.color) + text(at + size * 1.1, y, label, { size, weight: 700 });
    at += size * 1.1 + measure(label, size, 700) + gap;
  }
  return out;
}

const map: Drawing<'map'> = ({ before, now }, box) => {
  const top = box.y + 74, height = box.bottom - 66 - top, half = box.width / 2;
  const one = (m: PartyMap, x: number) => text(x, box.y + 40, m.label, { size: 46, weight: 700 })
    + municipalityMap(m.places, x + (half - 20 - (height * layout.width) / layout.height) / 2 - 10, top, height)
    + counts(x, box.bottom - 14, m.counts, 28, 18);
  return one(before, box.x) + one(now, box.x + half + 10);
};

const round: Drawing<'round'> = ({ clubs, clubsNote, games }, box) => {
  const gap = 38, width = (box.width - gap * 2) / 3;
  let out = '';
  clubs.forEach((c, i) => {
    const x = box.x + i * (width + gap);
    out += rect(x, box.y, width, 10, c.color) + text(x, box.y + 54, c.name, { size: 36, weight: 700, maxWidth: width - 90 })
      + text(x, box.y + 142, c.now, { size: 92, weight: 700, tracking: -0.035 }) + text(x + width, box.y + 54, c.change, { size: 40, weight: 600, anchor: 'end' });
  });
  out += text(box.x, box.y + 190, clubsNote, { ...LABEL, maxWidth: box.width });
  const head = box.y + 256, top = head + 18, step = (box.bottom - top) / Math.max(9, games.length);
  const middle = box.x + 406;
  out += text(box.x, head, 'Resultados', LABEL) + text(right(box), head, 'probabilidade que dávamos', { ...LABEL, anchor: 'end' }) + headRule(box, head + 16);
  games.forEach((g, i) => {
    const base = top + i * step + step / 2 + 14, won = g.homeGoals - g.awayGoals;
    out += text(middle - 66, base, g.home, { size: 38, weight: won > 0 ? 700 : 400, anchor: 'end', maxWidth: 340 })
      + text(middle, base + 1, `${g.homeGoals}–${g.awayGoals}`, { size: 42, weight: 700, anchor: 'middle' })
      + text(middle + 66, base, g.away, { size: 38, weight: won < 0 ? 700 : 400, maxWidth: 340 })
      + (g.gave ? text(right(box), base, g.gave, { size: 38, weight: 600, anchor: 'end' }) : '');
    if (i < games.length - 1) out += rowRule(box, top + (i + 1) * step);
  });
  return out;
};

const chances: Drawing<'chances'> = ({ clubs, max }, box) => {
  let out = '';
  if (clubs.length <= 3) {
    const step = (box.bottom - box.y + 34) / 3;
    clubs.forEach((c, i) => {
      const y = box.y + i * step;
      out += text(box.x, y + 58, c.name, { size: 60, weight: 700 }) + (c.game ? text(box.x, y + 108, c.game, { size: 36, fill: GRAPHITE, maxWidth: 440 }) : '')
        + text(box.x + 700, y + 96, c.now, { size: 130, weight: 700, anchor: 'end', tracking: -0.035 })
        + (c.change ? text(right(box), y + 58, c.change, { size: 60, weight: 700, anchor: 'end' }) + text(right(box), y + 100, c.change === '=' ? 'sem mudança' : 'pontos', { size: 32, fill: GRAPHITE, anchor: 'end' }) : '')
        + rect(box.x, y + 146, box.width, 3, RULE) + rect(box.x, y + 128, (box.width * c.p) / max, 40, c.color)
        + (c.before === null ? '' : rect(box.x + (box.width * c.before) / max - 3, y + 118, 6, 60, INK));
    });
    return out;
  }
  const step = (box.bottom - box.y) / clubs.length, from = box.x + 268, room = 360;
  clubs.forEach((c, i) => {
    const middle = box.y + i * step + step / 2;
    out += text(box.x, middle + 15, c.name, { size: 42, weight: 700, maxWidth: 250 }) + rect(from, middle - 28, (room * c.p) / max, 56, c.color)
      + (c.before === null ? '' : rect(from + (room * c.before) / max - 3, middle - 38, 6, 76, INK))
      + text(box.x + 818, middle + 20, c.now, { size: 58, weight: 700, anchor: 'end', tracking: -0.02 }) + text(right(box), middle + 17, c.change, { size: 42, weight: 600, anchor: 'end' });
  });
  return out;
};

const table: Drawing<'table'> = ({ rows }, box) => {
  const head = box.y + 8, top = head + 18, step = (box.bottom - top) / rows.length;
  let out = text(box.x + 636, head, 'agora', { ...LABEL, anchor: 'end' }) + text(box.x + 796, head, 'no fim', { ...LABEL, anchor: 'end' }) + text(right(box), head, 'mudança', { ...LABEL, anchor: 'end' }) + headRule(box, head + 15);
  rows.forEach((r, i) => {
    const y = top + i * step, base = y + step / 2 + 12;
    out += text(box.x + 58, base, `${i + 1}.º`, { size: 30, fill: GRAPHITE, anchor: 'end' }) + square(box.x + 74, base - 24, 24, r.color)
      + text(box.x + 114, base, r.name, { size: 36, weight: i < 3 ? 700 : 600 })
      + text(box.x + 636, base, r.points, { size: 36, anchor: 'end' }) + text(box.x + 796, base, r.end, { size: 38, weight: 700, anchor: 'end' }) + text(right(box), base, r.change, { size: 34, anchor: 'end' });
    // The lines of the table's stakes: the top three, the play-off place and the two that go down.
    if (i < rows.length - 1) out += [2, 14, 15].includes(i) ? rect(box.x, y + step - 1.5, box.width, 2.5, INK) : rowRule(box, y + step, GRID);
  });
  return out;
};

/** One game's three chances as a bar: home dark, draw pale, away mid (the site's own encoding, never club colours). */
export function outcomeBar(x: number, y: number, width: number, height: number, p: readonly [number, number, number], size: number): string {
  const total = p[0] + p[1] + p[2], top = Math.max(...p);
  let out = '', at = x;
  ([[INK, '#ffffff'], [RULE, INK], [SCALE, INK]] as const).forEach(([fill, ink], i) => {
    const w = (width * p[i]) / total;
    out += rect(at, y, w, height, fill);
    const label = String(Math.round(p[i] * 100));
    if (w > measure(label, size, 700) + size * 0.3) out += text(at + w / 2, y + height / 2 + size * 0.35, label, { size, weight: p[i] === top ? 700 : 400, fill: ink, anchor: 'middle' });
    at += w;
  });
  return out;
}

const fixtures: Drawing<'fixtures'> = ({ games, stake }, box) => {
  const bottom = stake.length ? box.bottom - 96 : box.bottom;
  const head = box.y + 8, top = head + 18, step = (bottom - top) / Math.max(9, games.length), from = box.x + 496, room = box.width - 496;
  let out = text(from, head, 'casa', LABEL) + text(from + room / 2, head, 'empate', { ...LABEL, anchor: 'middle' }) + text(right(box), head, 'fora', { ...LABEL, anchor: 'end' }) + headRule(box, head + 15);
  games.forEach((g, i) => {
    const y = top + i * step, middle = y + step / 2;
    out += text(box.x, middle - 5, g.label, { size: 36, weight: 700, maxWidth: 474 }) + text(box.x, middle + 31, g.when, { size: 28, fill: GRAPHITE })
      + outcomeBar(from, middle - 26, room, 52, g.p, 32);
    if (i < games.length - 1) out += rowRule(box, y + step);
  });
  stake.forEach((l, i) => { out += text(box.x, bottom + 56 + i * 44, l, { size: 33, weight: i === 0 ? 700 : 400, maxWidth: box.width }); });
  return out;
};

const duel: Drawing<'duel'> = ({ label, outcomes }, box) => {
  const top = box.y + 62, step = (box.bottom - top + 20) / outcomes.length;
  let out = text(box.x, box.y + 18, label, LABEL);
  outcomes.forEach((o, i) => {
    const y = top + i * step, total = o.shares.reduce((sum, s) => sum + s.p, 0), high = step - 100;
    out += text(box.x, y + 34, o.label, { size: 44, weight: 700 });
    let x = box.x;
    const small: typeof o.shares = [];
    for (const s of o.shares) {
      const w = (box.width * s.p) / total;
      out += rect(x, y + 54, w, high, s.color);
      if (w > measure(s.name, 36, 600) + 40) out += text(x + 20, y + 54 + high / 2 + 4, s.value, { size: 64, weight: 700, fill: '#ffffff', tracking: -0.02 }) + text(x + 20, y + 54 + high / 2 + 52, s.name, { size: 36, weight: 600, fill: '#ffffff' });
      else small.push(s);
      x += w;
    }
    // A share too narrow for its own words is named over the bar's end.
    out += text(right(box), y + 34, small.map(s => `${s.name} ${s.value}`).join(', '), { size: 38, weight: 600, anchor: 'end' });
  });
  return out;
};

const DRAWINGS: { [K in PostImage['kind']]: Drawing<K> } = { seats, votes, trend: (image, box) => text(box.x, box.y + 18, image.label, { ...LABEL, weight: 600, fill: INK }) + trendDrawing(image, { ...box, y: box.y + 50, bottom: box.bottom - 12 }), hundred, map, round, chances, table, fixtures, duel };

export function drawPostImage(image: PostImage): Image {
  const draw = DRAWINGS[image.kind] as Drawing<typeof image.kind>;
  return postImage({ title: image.title, note: image.note, source: image.source, draw: box => draw(image as never, box) });
}
