/**
 * The drawing kit for every image the site shares: the posts' images (portrait, 1080 × 1350)
 * and the link previews (1200 × 630). Marks are plain SVG strings, and every word is drawn as
 * an outline of IBM Plex Sans, so an image never depends on an installed font and a line can be
 * measured before it is placed. The fonts are the vendored `@fontsource/ibm-plex-sans` files.
 *
 * The rules are the site's (docs/brand/social-kit.md): ink on white, squares, the yellow band
 * for the model's margin and nothing else, party and club colours for the data.
 */
import fs from 'node:fs';
import path from 'node:path';
import opentype from '@shuding/opentype.js';
import { Resvg } from '@resvg/resvg-js';

export const INK = '#111111';
export const GRAPHITE = '#5e5e5e';
export const SCALE = '#8a8a8a';
export const RULE = '#d9d9d9';
export const GRID = '#ececec';
export const YELLOW = '#ffd400';

const ROOT = path.join(import.meta.dirname, '..', '..', '..');
const FONTS = path.join(ROOT, 'node_modules', '@fontsource', 'ibm-plex-sans', 'files');
const readJson = (file: string) => JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8'));

export type Weight = 400 | 600 | 700;
type Font = { charToGlyphIndex(c: string): number; getAdvanceWidth(t: string, size: number): number; getPath(t: string, x: number, y: number, size: number): { toPathData(d: number): string } };
const fonts = new Map<string, Font>();
function font(weight: Weight, subset: 'latin' | 'latin-ext'): Font {
  const key = `${subset}-${weight}`;
  if (!fonts.has(key)) {
    const file = fs.readFileSync(path.join(FONTS, `ibm-plex-sans-${key}-normal.woff`));
    fonts.set(key, opentype.parse(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength)) as Font);
  }
  return fonts.get(key)!;
}

/** The text cut into runs of one font file each: the basic Latin file, or the extended one for the letters it lacks. */
function runs(text: string, weight: Weight): Array<{ text: string; font: Font }> {
  const out: Array<{ text: string; font: Font }> = [];
  // The spaces the site's formatters use inside numbers have no outline of their own here.
  for (const char of text.replace(/[\u00a0\u202f]/g, ' ').normalize('NFC')) {
    const subset = (['latin', 'latin-ext'] as const).find(s => font(weight, s).charToGlyphIndex(char) > 0);
    if (!subset) throw new Error(`no letter for "${char}" (U+${char.codePointAt(0)!.toString(16)}) in "${text}"`);
    const f = font(weight, subset);
    const last = out.at(-1);
    if (last?.font === f) last.text += char;
    else out.push({ text: char, font: f });
  }
  return out;
}

export function measure(text: string, size: number, weight: Weight = 400, tracking = 0): number {
  return runs(text, weight).reduce((w, r) => w + r.font.getAdvanceWidth(r.text, size), 0) + tracking * size * [...text].length;
}

export interface TextOptions { size: number; weight?: Weight; fill?: string; anchor?: 'start' | 'middle' | 'end'; tracking?: number; maxWidth?: number }

/** A line of text as outlines. `tracking` is in ems; `maxWidth` shrinks the line to fit, never cuts it. */
export function text(x: number, y: number, value: string | number, { size, weight = 400, fill = INK, anchor = 'start', tracking = 0, maxWidth }: TextOptions): string {
  const words = String(value);
  if (!words) return '';
  let s = size;
  if (maxWidth) { const w = measure(words, s, weight, tracking); if (w > maxWidth) s *= maxWidth / w; }
  const width = measure(words, s, weight, tracking);
  let at = x - (anchor === 'end' ? width : anchor === 'middle' ? width / 2 : 0);
  let d = '';
  for (const run of runs(words, weight)) {
    // With tracking each letter is placed by itself; without it the font's own kerning applies.
    for (const piece of tracking ? [...run.text] : [run.text]) {
      d += run.font.getPath(piece, at, y, s).toPathData(1);
      at += run.font.getAdvanceWidth(piece, s) + (tracking ? tracking * s : 0);
    }
  }
  return `<path fill="${fill}" d="${d}"/>`;
}

const n = (v: number) => String(Math.round(v * 10) / 10);
export const rect = (x: number, y: number, w: number, h: number, fill: string, extra = '') =>
  (w > 0 && h > 0 ? `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${fill}"${extra ? ` ${extra}` : ''}/>` : '');
/** A square standing for one thing: filled, or hollow in its own colour. */
export const square = (x: number, y: number, size: number, fill: string, hollow = false) => {
  if (!hollow) return rect(x, y, size, size, fill);
  const line = Math.max(1.5, size * 0.075);
  return rect(x + line / 2, y + line / 2, size - line, size - line, 'none', `stroke="${fill}" stroke-width="${n(line)}"`);
};
export const line = (points: ReadonlyArray<readonly [number, number]>, stroke: string, width: number) =>
  `<polyline fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linejoin="round" points="${points.map(([x, y]) => `${n(x)},${n(y)}`).join(' ')}"/>`;

/** The model's margin on a row's own scale: the yellow band between ink caps, the median, and a black square for what happened. */
export function band({ x, y, width, height, max, lo, md, hi, now = null }: { x: number; y: number; width: number; height: number; max: number; lo: number; md: number; hi: number; now?: number | null }): string {
  const at = (v: number) => x + (width * Math.min(max, Math.max(0, v))) / max;
  const cap = height * 0.17, thin = Math.max(2.5, height * 0.12), thick = thin * 2;
  return rect(x, y + height / 2 - 1, width, 2, RULE)
    + rect(at(lo), y, at(hi) - at(lo), height, YELLOW)
    + rect(at(lo) - thin / 2, y - cap, thin, height + 2 * cap, INK) + rect(at(hi) - thin / 2, y - cap, thin, height + 2 * cap, INK)
    + rect(at(md) - thick / 2, y - cap, thick, height + 2 * cap, INK)
    + (now === null ? '' : square(at(now) - height * 0.36, y + height * 0.14, height * 0.72, INK));
}

/* ----------------------------------------------------------- headlines --- */

/** A line never ends on one of these: the word belongs to the next one. */
const HANGING = new Set('o a os as um uma de do da dos das no na nos nas ao à em e com por para que se the of in on to and for with by at'.split(' '));

/** Every way to cut words into `count` lines, the most even one first (a line that ends on an article costs extra). */
function wrap(value: string, count: number, size: number, tracking: number): { lines: string[]; width: number } | null {
  const words = value.split(' ');
  if (words.length < count) return null;
  let best: { lines: string[]; width: number; cost: number } | null = null;
  const cut = (start: number, lines: string[]) => {
    if (lines.length === count - 1) {
      const all = [...lines, words.slice(start).join(' ')];
      const widths = all.map(l => measure(l, size, 700, tracking));
      const width = Math.max(...widths);
      const hanging = all.slice(0, -1).filter(l => HANGING.has(l.split(' ').at(-1)!.toLowerCase())).length;
      const orphan = words.length - start === 1 && count > 1 ? 1 : 0;
      const cost = width + size * (1.6 * hanging + orphan) + 0.15 * (width - Math.min(...widths));
      if (!best || cost < best.cost) best = { lines: all, width, cost };
      return;
    }
    for (let end = start + 1; end <= words.length - (count - 1 - lines.length); end++) cut(end, [...lines, words.slice(start, end).join(' ')]);
  };
  cut(0, []);
  return best;
}

export interface Headline { svg: string; bottom: number }

/** The headline in the largest size at which it fits: `steps` lists the line counts to try, each with its largest and smallest size. */
export function headline(value: string, { x, top, width, steps, lead = 1.08 }: { x: number; top: number; width: number; steps: ReadonlyArray<{ lines: number; max: number; min: number }>; lead?: number }): Headline {
  const tracking = -0.018;
  for (const { lines, max, min } of steps) {
    const cut = wrap(value, lines, 100, tracking);
    if (!cut) continue;
    const size = Math.min(max, (100 * width) / cut.width);
    if (size < min) continue;
    // `top` is where the capitals start (their height is 0.698 of the size).
    const base = top + size * 0.7;
    return { svg: cut.lines.map((l, i) => text(x, base + i * size * lead, l, { size, weight: 700, tracking })).join(''), bottom: base + (cut.lines.length - 1) * size * lead + size * 0.2 };
  }
  throw new Error(`the headline does not fit: "${value}"`);
}

/* -------------------------------------------------------------- frames --- */

const geometry = readJson('src/lib/brand/geometry.json');
const wordmark = readJson('src/lib/brand/wordmark-paths.json');
/** The signature: the mark and the outlined name, as on every page. */
export function logo(x: number, y: number, height: number): string {
  return `<g transform="translate(${x} ${y}) scale(${height / wordmark.WORDMARK_HEIGHT})"><path fill="${INK}" d="${geometry.MARK_LEFT} ${geometry.MARK_BAND} ${geometry.MARK_RIGHT}"/>`
    + `<g transform="translate(${wordmark.WORDMARK_X} ${wordmark.WORDMARK_BASELINE})"><path fill="${INK}" d="${wordmark.WORDMARK_NAME}"/><path fill="${GRAPHITE}" d="${wordmark.WORDMARK_TLD}"/></g></g>`;
}

export interface Box { x: number; y: number; width: number; bottom: number }
export interface Image { svg: string; width: number; height: number }

export const POST = { width: 1080, height: 1350, margin: 64 } as const;
export const PREVIEW = { width: 1200, height: 630, margin: 56 } as const;

/**
 * A post's image. Two portrait images side by side lose a strip at the top and the foot in X's
 * feed, so nothing sits in the outer 58 pixels. X also lays its "ALT" badge over the lower left
 * corner (up to 260 across, from 1199 down, measured on the first post), so the signature is on
 * the right with nothing beside it, and the words end above. `note` is the line that says how to read it.
 */
export function postImage({ title, note = '', source, draw }: { title: string; note?: string; source: string; draw: (box: Box) => string }): Image {
  const { width: W, height: H, margin: M } = POST;
  const head = headline(title, { x: M, top: 72, width: W - 2 * M, steps: [{ lines: 2, max: 98, min: 80 }, { lines: 3, max: 84, min: 60 }, { lines: 1, max: 98, min: 60 }, { lines: 4, max: 60, min: 40 }] });
  const body = draw({ x: M, y: head.bottom + 44, width: W - 2 * M, bottom: note ? 1104 : 1142 });
  const height = 42;
  return {
    width: W, height: H,
    svg: head.svg + body
      + (note ? text(M, 1146, note, { size: 31, fill: GRAPHITE, maxWidth: W - 2 * M }) : '')
      + text(M, 1186, source, { size: 29, fill: GRAPHITE, maxWidth: W - 2 * M })
      + logo(W - M - height * wordmark.WORDMARK_WIDTH / wordmark.WORDMARK_HEIGHT, 1240, height),
  };
}

/** The signature and what is beside it, on every link preview. */
const previewFoot = (foot: string) => logo(PREVIEW.margin, 544, 42)
  + (foot ? text(PREVIEW.width - PREVIEW.margin, 577, foot, { size: 28, fill: GRAPHITE, anchor: 'end', maxWidth: 700 }) : '');

/** A link preview with the finding over the whole width and the drawing under it. */
export function widePreview({ title, foot = '', draw }: { title: string; foot?: string; draw: (box: Box) => string }): Image {
  const { width: W, height: H, margin: M } = PREVIEW;
  const head = headline(title, { x: M, top: 56, width: W - 2 * M, lead: 1.07, steps: [{ lines: 1, max: 80, min: 64 }, { lines: 2, max: 74, min: 52 }, { lines: 1, max: 64, min: 50 }, { lines: 3, max: 56, min: 42 }, { lines: 4, max: 44, min: 24 }] });
  return { width: W, height: H, svg: head.svg + draw({ x: M, y: head.bottom + 34, width: W - 2 * M, bottom: 508 }) + previewFoot(foot) };
}

/** A link preview with the finding on the left, what `under` draws below it, and a tall drawing on the right. `date` goes beside the signature. */
export function sidePreview({ title, foot = '', date = '', split = 640, under, draw }: { title: string; foot?: string; date?: string; split?: number; under?: (box: Box) => string; draw: (box: Box) => string }): Image {
  const { width: W, height: H, margin: M } = PREVIEW;
  const width = split - M - 36;
  const head = headline(title, { x: M, top: 60, width, lead: 1.07, steps: [{ lines: 2, max: 80, min: 68 }, { lines: 3, max: 76, min: 60 }, { lines: 4, max: 66, min: 52 }, { lines: 5, max: 56, min: 44 }, { lines: 6, max: 48, min: 36 }, { lines: 7, max: 40, min: 20 }] });
  return {
    width: W, height: H,
    svg: head.svg + (under?.({ x: M, y: head.bottom + 26, width, bottom: 508 }) ?? '') + draw({ x: split, y: 56, width: W - M - split, bottom: foot ? 512 : 574 }) + previewFoot(foot)
      + text(split - 36, 577, date, { size: 28, fill: GRAPHITE, anchor: 'end', maxWidth: split - 36 - M - 384 }),
  };
}

export function render({ svg, width, height }: Image, scale = 1): Buffer {
  const markup = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}"><rect width="${width}" height="${height}" fill="#fff"/>${svg}</svg>`;
  return Buffer.from(new Resvg(markup, { fitTo: { mode: 'width', value: Math.round(width * scale) }, font: { loadSystemFonts: false } }).render().asPng());
}
