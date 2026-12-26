/**
 * The pieces the social kit is drawn from: the outlined signature and the key to the site's three
 * marks. The link previews and the posts' images have a kit of their own (scripts/lib/images/).
 */

import { readFileSync } from 'node:fs';
import { h, svg, COLOR } from './og-render.mjs';

const geometry = JSON.parse(readFileSync(new URL('../../src/lib/brand/geometry.json', import.meta.url), 'utf8'));
const wordmark = JSON.parse(readFileSync(new URL('../../src/lib/brand/wordmark-paths.json', import.meta.url), 'utf8'));
export const MARK_D = [geometry.MARK_LEFT, geometry.MARK_BAND, geometry.MARK_RIGHT].join(' ');

/** The mark alone, in its 48×24 box. */
export function mark(height = 24, color = COLOR.ink) {
  return svg('svg', { width: height * 2, height, viewBox: '0 0 48 24' }, svg('path', { d: MARK_D, fill: color }));
}

/**
 * The signature as published (public/brand/estimador-logo.svg): the mark and
 * the outlined wordmark from src/lib/brand, so a card never depends on a font
 * to spell the name.
 */
export function logo(height = 30) {
  const W = wordmark.WORDMARK_WIDTH, H = wordmark.WORDMARK_HEIGHT;
  return svg('svg', { width: Math.round((height * W) / H), height, viewBox: `0 0 ${W} ${H}` },
    svg('path', { d: MARK_D, fill: COLOR.ink }),
    svg('g', { transform: `translate(${wordmark.WORDMARK_X} ${wordmark.WORDMARK_BASELINE})` },
      svg('path', { d: wordmark.WORDMARK_NAME, fill: COLOR.ink }),
      svg('path', { d: wordmark.WORDMARK_TLD, fill: COLOR.muted })));
}

/* --------------------------------------------------------------- marks ---- */

/** What already happened: a black square. */
export function nowGlyph(size = 14) {
  return h('div', { width: size, height: size, backgroundColor: COLOR.ink, flexShrink: 0 });
}

/** The model's margin: the yellow band between thin caps, with its median tick. */
export function bandGlyph(width = 44, height = 20) {
  const ink = COLOR.ink, band = Math.round(height * 0.5), top = (height - band) / 2;
  return svg('svg', { width, height, viewBox: `0 0 ${width} ${height}` },
    svg('rect', { x: 1, y: top, width: width - 2, height: band, fill: COLOR.signal }),
    svg('rect', { x: 0, y: height * 0.1, width: 1.5, height: height * 0.8, fill: ink }),
    svg('rect', { x: width - 1.5, y: height * 0.1, width: 1.5, height: height * 0.8, fill: ink }),
    svg('rect', { x: width / 2 - 1.25, y: 0, width: 2.5, height, fill: ink }));
}

/** One model run, no margin: a lone tick on a short ruler. */
export function tickGlyph(width = 34, height = 20) {
  const ink = COLOR.ink, base = height * 0.72;
  return svg('svg', { width, height, viewBox: `0 0 ${width} ${height}` },
    svg('rect', { x: 0, y: base, width, height: 1.5, fill: ink }),
    svg('rect', { x: 0, y: base - height * 0.2, width: 1.5, height: height * 0.22, fill: ink }),
    svg('rect', { x: width - 1.5, y: base - height * 0.2, width: 1.5, height: height * 0.22, fill: ink }),
    svg('rect', { x: width / 2 - 1.25, y: 0, width: 2.5, height: base + 1.5, fill: ink }));
}

const RULE_WORDS = {
  pt: { now: 'o que já aconteceu', band: 'margem do modelo (90%)', tick: 'estimativa única, sem margem' },
  en: { now: 'what has already happened', band: 'the model’s 90% margin', tick: 'single estimate, no margin' },
};

/** The reading rule as a key: the marks an image uses, each with its words (`words` replaces them). */
export function readingKey(marks, locale = 'pt', { fontSize = 19, words = {}, direction = 'row', gap = 30 } = {}) {
  const w = { ...(RULE_WORDS[locale] ?? RULE_WORDS.pt), ...words };
  const glyph = { now: () => nowGlyph(Math.round(fontSize * 0.7)), band: () => bandGlyph(Math.round(fontSize * 2.2), Math.round(fontSize * 1.05)), tick: () => tickGlyph(Math.round(fontSize * 1.7), Math.round(fontSize * 1.05)) };
  return h('div', { display: 'flex', flexDirection: direction, alignItems: direction === 'row' ? 'center' : 'flex-start' },
    ...marks.map((m, i) => h('div', {
      display: 'flex', alignItems: 'center',
      [direction === 'row' ? 'marginLeft' : 'marginTop']: i === 0 ? 0 : gap,
    },
      glyph[m](),
      h('div', { fontSize, color: COLOR.muted, marginLeft: Math.round(fontSize * 0.55) }, w[m]))));
}
