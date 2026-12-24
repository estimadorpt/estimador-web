#!/usr/bin/env node
/**
 * The social kit: profile avatars, banners, covers and post templates, built
 * from the same renderer and the same pieces as the Open Graph cards
 * (scripts/lib/og-cards.mjs), so a timeline shows one publication. Copy lives
 * here with the OG copy for the same reason: no page ever renders it.
 *
 *   node scripts/generate-social-kit.mjs
 *
 * The instrument's grammar: ink on white, the logo, the line, the descriptor,
 * and the reading rule, the three marks the whole site is read by. There are
 * no versions on black. No one's name.
 *
 * The profiles (picture, header, cover) are the exception, chosen by the owner
 * on 23 December 2026: ink on the signal yellow, no words, a hundred squares
 * with one out of line. They are what the X and LinkedIn pages show.
 */

import fs from 'node:fs';
import path from 'node:path';
import { h, svg, renderCard, ROOT_DIR, FONT_FAMILY, COLOR } from './lib/og-render.mjs';
import { logo, readingKey, MARK_D } from './lib/og-cards.mjs';

// The line and the descriptor are written once, in src/lib/brand/descriptor.json,
// and read here the same way the app imports them (descriptor.test.ts holds it).
const BRAND_COPY = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'src', 'lib', 'brand', 'descriptor.json'), 'utf8'));
const COPY = {
  tagline: BRAND_COPY.line.pt,
  descriptor: BRAND_COPY.descriptor.pt,
  url: 'estimador.pt',
};

function ground(width, height, children, style = {}) {
  return h('div', { width, height, display: 'flex', backgroundColor: COLOR.ground, color: COLOR.ink, fontFamily: FONT_FAMILY, ...style }, ...children);
}

const line = (size, style = {}) => h('div', { fontSize: size, fontWeight: 700, color: COLOR.ink, letterSpacing: -size * 0.025, lineHeight: 1.04, ...style }, COPY.tagline);
const descriptor = (size, style = {}) => h('div', { fontSize: size, color: COLOR.muted, lineHeight: 1.38, ...style }, COPY.descriptor);
const key = (size, direction = 'column') => readingKey(['now', 'band', 'tick'], 'pt', { fontSize: size, direction, gap: Math.round(size * (direction === 'column' ? 0.9 : 1.4)) });

/** Square post: the announcement template. Headline copy is the line unless a headline is passed. */
function post(size, headline = COPY.tagline, standfirst = COPY.descriptor) {
  const pad = Math.round(size * 0.075);
  return ground(size, size, [
    h('div', { display: 'flex', flexDirection: 'column', width: '100%', height: '100%', padding: pad },
      h('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center' }, logo(Math.round(size * 0.032)), h('div', { fontSize: Math.round(size * 0.022), color: COLOR.muted }, COPY.url)),
      h('div', { height: 2, backgroundColor: COLOR.ink, marginTop: Math.round(size * 0.025) }),
      h('div', { display: 'flex', flexDirection: 'column', flexGrow: 1, justifyContent: 'center', paddingBottom: Math.round(size * 0.04) },
        h('div', { fontSize: Math.round(size * 0.08), fontWeight: 700, color: COLOR.ink, letterSpacing: -Math.round(size * 0.002), lineHeight: 1.04, maxWidth: size * 0.82 }, headline),
        h('div', { fontSize: Math.round(size * 0.03), color: COLOR.muted, marginTop: Math.round(size * 0.035), maxWidth: size * 0.74, lineHeight: 1.4 }, standfirst)),
      h('div', { height: 1, backgroundColor: COLOR.ink, marginBottom: Math.round(size * 0.025) }),
      key(Math.round(size * 0.022))),
  ], { flexDirection: 'column' });
}

/** 16:9 post: the message over the reading rule in one row, since the banner's side column does not fit this shape. */
function widePost(width, height) {
  const pad = Math.round(width * 0.06);
  return ground(width, height, [
    h('div', { display: 'flex', flexDirection: 'column', width: '100%', height: '100%', padding: pad },
      logo(Math.round(height * 0.06)),
      h('div', { display: 'flex', flexDirection: 'column', flexGrow: 1, justifyContent: 'center' },
        line(Math.round(height * 0.115)),
        descriptor(Math.round(height * 0.042), { marginTop: Math.round(height * 0.04), maxWidth: width * 0.72 })),
      h('div', { height: 2, backgroundColor: COLOR.ink, marginBottom: Math.round(height * 0.035) }),
      key(Math.round(height * 0.032), 'row')),
  ], { flexDirection: 'column' });
}

/** Story: the message in the upper middle, the reading rule below it, the address at the bottom. */
function story(width, height) {
  const pad = Math.round(width * 0.09);
  return ground(width, height, [
    h('div', { display: 'flex', flexDirection: 'column', width: '100%', height: '100%', padding: `${Math.round(height * 0.1)}px ${pad}px ${Math.round(height * 0.08)}px` },
      logo(Math.round(width * 0.055)),
      h('div', { display: 'flex', flexDirection: 'column', flexGrow: 1, justifyContent: 'center' },
        line(Math.round(width * 0.105)),
        descriptor(Math.round(width * 0.038), { marginTop: Math.round(width * 0.045) }),
        h('div', { height: 2, backgroundColor: COLOR.ink, marginTop: Math.round(width * 0.09), marginBottom: Math.round(width * 0.05) }),
        key(Math.round(width * 0.036))),
      h('div', { fontSize: Math.round(width * 0.034), fontWeight: 700, color: COLOR.ink }, COPY.url)),
  ]);
}

/** The profile picture: the whole mark in ink on yellow, at three quarters of the tile so a round crop clears it. */
function profilePicture(size) {
  const width = Math.round(size * 0.746);
  return h('div', { width: size, height: size, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: COLOR.signal },
    svg('svg', { width, height: width / 2, viewBox: '0 0 48 24' },
      svg('path', { d: MARK_D, fill: COLOR.ink, fillRule: 'evenodd' })));
}

/**
 * The profile header: a hundred squares in five rows of twenty, and one that
 * has jumped out of the top row, leaving its place empty. `left` and `top` are
 * the block's corner (its first full row). The network's picture covers the
 * bottom-left corner, so the block starts to the right of it.
 */
function hundredSquares(width, height, left, top) {
  const SIDE = 36, STEP = 44, COLUMNS = 20, ROWS = 5, OUT_COLUMN = 14, JUMP = 54;
  const squares = [];
  for (let row = 0; row < ROWS; row += 1) {
    for (let column = 0; column < COLUMNS; column += 1) {
      const out = row === 0 && column === OUT_COLUMN;
      squares.push(`M${left + column * STEP} ${top + row * STEP - (out ? JUMP : 0)}h${SIDE}v${SIDE}h-${SIDE}Z`);
    }
  }
  return h('div', { width, height, display: 'flex', backgroundColor: COLOR.signal },
    svg('svg', { width, height, viewBox: `0 0 ${width} ${height}` }, svg('path', { d: squares.join(''), fill: COLOR.ink })));
}

const OUT = [
  // X shows its header at 2.5:1 (a 3:1 image gets blurred edges); a 3:1 crop, as on Bluesky, takes 50px off the top and the bottom.
  ['public/branding/profile-header-1500x600.png', () => hundredSquares(1500, 600, 406, 176), 1500, 600],
  // LinkedIn shows about 5.9:1; the frame in its editor is a little taller, so the image is too.
  ['public/branding/linkedin-cover-2256x420.png', () => hundredSquares(2256, 420, 872, 131), 2256, 420],
  ['public/branding/profile-picture-1024.png', () => profilePicture(1024), 1024, 1024],
  ['public/branding/linkedin-post-light.png', () => post(1200), 1200, 1200],
  ['public/branding/post-1600x900-light.png', () => widePost(1600, 900), 1600, 900],
  ['public/branding/story-1080x1920-light.png', () => story(1080, 1920), 1080, 1920],
];

for (const [file, node, width, height] of OUT) {
  const png = await renderCard(node(), { width, height, scale: 1 });
  fs.mkdirSync(path.dirname(path.join(ROOT_DIR, file)), { recursive: true });
  fs.writeFileSync(path.join(ROOT_DIR, file), png);
  console.log(`${file} · ${width}×${height} · ${Math.round(png.length / 1024)} kB`);
}
