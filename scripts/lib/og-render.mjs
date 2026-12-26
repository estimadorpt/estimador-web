/**
 * Rendering toolkit for the social kit (scripts/generate-social-kit.mjs).
 *
 * Cards used to be SVG strings concatenated by hand, which meant guessing where
 * a line would wrap: a long Portuguese headline ran off the canvas and nobody
 * saw it until it was on X. Satori lays the card out with flexbox and real font
 * metrics, so wrapping, ellipsis and vertical centring are measured rather than
 * estimated.
 *
 * The face is IBM Plex Sans, the site's own, from the vendored
 * `@fontsource/ibm-plex-sans` files (static weights: satori reads neither
 * woff2 nor variable fonts), never from the network: the generator has to
 * produce byte-identical output offline.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';

export const ROOT_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

/**
 * The instrument's palette, mirroring the tokens in src/app/globals.css and
 * BRAND in src/lib/brand: ink on white, graphite for secondary words, the
 * scale grey for ticks only, two rules, and the signal yellow, which means the
 * model's margin and nothing else.
 */
export const COLOR = {
  ground: '#ffffff',
  paper: '#ffffff',
  ink: '#111111',
  muted: '#5e5e5e',
  scale: '#8a8a8a',
  rule: '#d9d9d9',
  grid: '#ececec',
  field: '#f4f4f4',
  signal: '#ffd400',
  signalLow: '#fff1b3',
};

export const FONT_FAMILY = 'IBM Plex Sans';

const FONT_FILES = [
  [400, 'ibm-plex-sans-latin-400-normal.woff'],
  [500, 'ibm-plex-sans-latin-500-normal.woff'],
  [600, 'ibm-plex-sans-latin-600-normal.woff'],
  [700, 'ibm-plex-sans-latin-700-normal.woff'],
];

let fontCache = null;

function loadFonts() {
  if (fontCache) return fontCache;
  const dir = path.join(ROOT_DIR, 'node_modules', '@fontsource', 'ibm-plex-sans', 'files');
  fontCache = FONT_FILES.map(([weight, file]) => ({
    name: FONT_FAMILY,
    weight,
    style: 'normal',
    data: fs.readFileSync(path.join(dir, file)),
  }));
  return fontCache;
}

/**
 * Element helper. Satori takes React-shaped objects, and the generator has no
 * JSX step, so this is the whole component model: `h(tag, style, ...children)`.
 */
export function h(type, style, ...children) {
  const kids = children.flat(Infinity).filter(child => child !== null && child !== undefined && child !== false);
  // An empty array reads to satori as several children rather than none, and it
  // then refuses the node for not declaring a display mode.
  if (kids.length === 0) return { type, props: { style } };
  return { type, props: { style, children: kids.length === 1 ? kids[0] : kids } };
}

/**
 * SVG nodes take attributes, not CSS: satori reads `viewBox`, `points` and the
 * rest straight off props, so they cannot go through `h`'s style slot.
 */
export function svg(type, attributes, ...children) {
  const kids = children.flat(Infinity).filter(child => child !== null && child !== undefined && child !== false);
  if (kids.length === 0) return { type, props: attributes };
  return { type, props: { ...attributes, children: kids.length === 1 ? kids[0] : kids } };
}

/**
 * Renders at 2x so the card stays sharp where timelines show it at full width
 * on a retina display, then hands back a PNG.
 */
export async function renderCard(node, { width = 1200, height = 630, scale = 2 } = {}) {
  const svg = await satori(node, { width, height, fonts: loadFonts() });
  const png = new Resvg(svg, {
    fitTo: { mode: 'width', value: width * scale },
    font: { loadSystemFonts: false },
  }).render().asPng();
  return png;
}
