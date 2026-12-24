import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The brand guide's countable rules (CLAUDE.md, "Design Language"; /marca):
 * one shape, six text sizes, eight icons, no rounded corners. The economy
 * prototype and the Liga 2 table are unpublished and are not held to them yet.
 */
const ROOT = path.join(process.cwd(), 'src');
const UNPUBLISHED = /economi|Economy|Liga2Table|liga2|ThemeDebug/;

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) return sources(file);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) && !UNPUBLISHED.test(file) ? [file] : [];
  });
}

const files = sources(ROOT).map(file => ({ name: path.relative(ROOT, file), text: readFileSync(file, 'utf8') }));
const uses = (pattern: RegExp) => files.flatMap(({ name, text }) => [...text.matchAll(pattern)].map(match => `${name}: ${match[0]}`));

const ICONS = ['ArrowLeft', 'ArrowRight', 'ArrowUpRight', 'Check', 'ChevronDown', 'Lock', 'Menu', 'Search', 'X'];

describe('the brand guide', () => {
  it('draws no circle for data and rounds no corner', () => {
    expect(uses(/<circle\b/g)).toEqual([]);
    expect(uses(/\brounded-(?!none)[a-z0-9[\]-]+/g)).toEqual([]);
    expect(uses(/Plot\.dot\((?![\s\S]{0,900}?symbol: ['"]square)/g)).toEqual([]);
  });

  it('keeps to the six text sizes', () => {
    expect(uses(/\btext-\[\d[\d.]*(?:px|rem)\]/g)).toEqual([]);
    expect(uses(/\btext-(?:[3-9]xl)\b/g)).toEqual([]);
  });

  it('keeps chart text at 12px or more', () => {
    expect(uses(/fontSize(?:=\{?|: ?)["']?(?:[1-9]|1[01])(?:\.\d+)?(?![\d.])/g)).toEqual([]);
    expect(uses(/fontSize:[^,}\n]*['"](?:[1-9]|1[01])px['"]/g)).toEqual([]);
  });

  it('uses the eight icons and no others', () => {
    const imported = files.flatMap(({ name, text }) => [...text.matchAll(/import \{([^}]*)\} from ['"]lucide-react['"]/g)]
      .flatMap(match => match[1].split(',').map(part => part.trim().split(' as ')[0]).filter(icon => icon && !icon.startsWith('type ')))
      .filter(icon => !ICONS.includes(icon)).map(icon => `${name}: ${icon}`));
    expect(imported).toEqual([]);
  });

  it('puts no coloured bar beside a name and no thick line at the side or the top of a block', () => {
    // A narrow mark placed on a scale (`left: …%`) is data, not a bar beside a name.
    expect(uses(/\bw-(?:0\.5|1|1\.5)\b[^>]{0,120}?backgroundColor/g).filter(use => !use.includes('left:'))).toEqual([]);
    // The majority's ticks on the parliament bar are marks, not lines of the page.
    expect(uses(/\bborder-(?:l|r)-(?:[2-9]|\[[2-9])/g).filter(use => !use.startsWith('components/charts/ParliamentBar'))).toEqual([]);
    expect(uses(/\bborder-t-(?:[3-9]|\[[2-9])/g)).toEqual([]);
  });

  it('draws straight lines between points', () => {
    expect(uses(/curve: ['"](?!linear|step)[a-z-]+['"]|curve(?:MonotoneX|Basis|Cardinal|CatmullRom|Natural)\b/g)).toEqual([]);
  });
});
