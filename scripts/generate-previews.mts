/**
 * Draws the link previews: `npm run og`, and before every build. One image per page with a finding
 * and language in `public/og/`, and `.previews.json`, which the pages read for their address and
 * alt text (src/lib/previews.ts). Neither is committed.
 *
 *   npm run og                 every preview
 *   npm run og -- --site       the site's own ones, which are committed (public/brand/preview-*.png)
 *   npm run og -- --out DIR --only REGEX   some of them, to look at, without touching the site
 *
 * A preview that cannot be drawn never stops a deploy: the page takes its section's or the site's,
 * and the log says which one is missing.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import sharp from 'sharp';
import { PREVIEWS_FILE, siteImage, type PreviewManifest } from '@/lib/previews';
import { render } from './lib/images/canvas.mts';
import { allPreviews, sitePreview, type Preview } from './lib/images/previews.mts';

const { values: args } = parseArgs({ options: { site: { type: 'boolean' }, out: { type: 'string' }, only: { type: 'string' } } });
const LOCALES = ['pt', 'en'] as const;

/** 64 colours are enough for flat drawings, and halve every file. */
const png = (preview: Preview) => sharp(render(preview.image())).png({ palette: true, colours: 64, dither: 0, effort: 4 }).toBuffer();

const warn = (message: string) => console.warn(process.env.GITHUB_ACTIONS ? `::warning::${message}` : message);

if (args.site) {
  for (const locale of LOCALES) fs.writeFileSync(path.join('public', siteImage(locale).path), await png(sitePreview(locale)));
} else {
  const started = Date.now(), only = args.only ? new RegExp(args.only) : null;
  const root = args.out ?? 'public', manifest: PreviewManifest = {};
  if (!args.out) fs.rmSync(path.join(root, 'og'), { recursive: true, force: true });
  let count = 0, bytes = 0;
  for (const locale of LOCALES) {
    manifest[locale] = {};
    for (const preview of await allPreviews(locale, warn)) {
      if (only && !only.test(preview.route)) continue;
      try {
        const image = await png(preview), file = `og/${locale}/${preview.route === '/' ? 'home' : preview.route.slice(1)}.png`;
        fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
        fs.writeFileSync(path.join(root, file), image);
        manifest[locale][preview.route] = { file, version: crypto.createHash('sha256').update(image).digest('hex').slice(0, 8), alt: preview.alt };
        count += 1; bytes += image.length;
      } catch (error) {
        warn(`no preview for ${locale}${preview.route}: ${error instanceof Error ? error.message : error}`);
      }
    }
  }
  if (!args.out) fs.writeFileSync(PREVIEWS_FILE, `${JSON.stringify(manifest)}\n`);
  console.log(`${count} link previews, ${Math.round(bytes / 1024)} KB, in ${Math.round((Date.now() - started) / 1000)} s`);
}
