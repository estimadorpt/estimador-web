import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The brand guide's countable rules (CLAUDE.md, "Design Language"; /marca):
 * one shape, six text sizes, eight icons, no rounded corners. The economy
 * dashboard and the Liga 2 table are unpublished and are not held to them yet:
 * take their lines out of UNPUBLISHED on the day they are published.
 */
const ROOT = path.join(process.cwd(), 'src');
const UNPUBLISHED = [
  'components/economics/',
  'app/[locale]/desporto/liga2/',
  'components/charts/football/Liga2Table.tsx',
];

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const file = path.join(dir, entry.name), name = path.relative(ROOT, file).split(path.sep).join('/');
    if (entry.isDirectory()) return sources(file);
    return /\.(?:tsx?|css|mdx)$/.test(name) && !/\.test\.tsx?$/.test(name) && !UNPUBLISHED.some(place => name.startsWith(place)) ? [name] : [];
  });
}

const all = sources(ROOT).map(name => ({ name, text: readFileSync(path.join(ROOT, name), 'utf8') }));
const files = all.filter(({ name }) => !name.endsWith('.css')), sheets = all.filter(({ name }) => name.endsWith('.css'));
const found = (where: typeof all, pattern: RegExp) => where.flatMap(({ name, text }) => [...text.matchAll(pattern)].map(match => `${name}: ${match[0]}`));
const uses = (pattern: RegExp) => found(files, pattern);

/** Every call of `name` with its own arguments, up to the bracket that closes it. */
const calls = (name: string) => files.flatMap(({ name: file, text }) => [...text.matchAll(new RegExp(`${name.replace('.', '\\.')}\\(`, 'g'))].map(match => {
  let depth = 0, end = match.index + match[0].length - 1;
  for (; end < text.length; end += 1) {
    if (text[end] === '(') depth += 1;
    else if (text[end] === ')' && (depth -= 1) === 0) break;
  }
  return `${file}: ${text.slice(match.index, end + 1)}`;
}));

/** The eight icons; ArrowLeft is ArrowRight mirrored, for "back". */
const ICONS = ['ArrowLeft', 'ArrowRight', 'ArrowUpRight', 'Check', 'ChevronDown', 'Lock', 'Menu', 'Search', 'X'];

describe('the brand guide', () => {
  it('keeps red, green, amber and blue out of the pages: a change has its sign, a warning its line', () => {
    expect(uses(/\b(?:text|bg|border|fill|stroke)-(?:red|green|emerald|amber|blue)-\d+/g)).toEqual([]);
  });

  it('draws no circle for data and rounds no corner', () => {
    expect(uses(/<circle\b/g)).toEqual([]);
    expect(uses(/\brounded-(?!none)[a-z0-9[\]-]+/g)).toEqual([]);
    expect(calls('Plot.dot').filter(call => !/symbol: ['"]square['"]/.test(call))).toEqual([]);
    expect(uses(/borderRadius:(?! ?0\b)[^,}\n]+/g)).toEqual([]);
    expect(found(sheets, /border(?:-[a-z]+)*-radius:(?! *(?:0;|var\(--radius))[^;]+/g)).toEqual([]);
  });

  it('keeps to the six text sizes', () => {
    expect(uses(/\btext-\[\d[\d.]*(?:px|rem)\]/g)).toEqual([]);
    expect(uses(/\btext-(?:[3-9]xl)\b/g)).toEqual([]);
  });

  it('keeps chart text and the style sheets at 12px or more', () => {
    expect(uses(/fontSize(?:=\{?|: ?)["']?(?:[1-9]|1[01])(?:\.\d+)?(?![\d.])/g)).toEqual([]);
    expect(uses(/fontSize:[^,}\n]*['"](?:[1-9]|1[01])px['"]/g)).toEqual([]);
    expect(found(sheets, /font-size: *(?:\d|1[01])(?:\.\d+)?px/g)).toEqual([]);
    // The seat map's labels are 11 units of its drawing, which is never drawn narrower than prints them at 12px.
    expect(files.find(({ name }) => name === 'components/simulator/MoveVotes.tsx')?.text).toContain('(SEAT_MAP.width * 12) / LABEL_SIZE');
  });

  it('uses the eight icons and no others', () => {
    const imported = files.flatMap(({ name, text }) => [...text.matchAll(/import \{([^}]*)\} from ['"]lucide-react['"]/g)]
      .flatMap(match => match[1].split(',').map(part => part.trim().split(' as ')[0]).filter(icon => icon && !icon.startsWith('type ')))
      .filter(icon => !ICONS.includes(icon)).map(icon => `${name}: ${icon}`));
    expect(imported).toEqual([]);
    expect(uses(/import \* as \w+ from ['"]lucide-react['"]|['"]lucide-react\/[^'"]+['"]/g)).toEqual([]);
  });

  it('puts no coloured bar beside a name and no thick line at the side or the top of a block', () => {
    // A narrow mark placed on a scale (`left: …%`) is data, not a bar beside a name.
    expect(uses(/\bw-(?:0\.5|1|1\.5)\b[^>]{0,120}?backgroundColor/g).filter(use => !use.includes('left:'))).toEqual([]);
    // The majority's ticks on the parliament bar are marks, not lines of the page.
    expect(uses(/\bborder-(?:l|r)-(?:[2-9]|\[[2-9])/g).filter(use => !use.startsWith('components/charts/ParliamentBar'))).toEqual([]);
    expect(uses(/\bborder-t-(?:[3-9]|\[[2-9])/g)).toEqual([]);
  });

  it('keeps no post or story on black in the social kit', () => {
    expect(readdirSync(path.join(ROOT, '../public/branding')).filter(name => /^(?:linkedin|post|story).*dark/.test(name))).toEqual([]);
  });

  it('draws straight lines between points', () => {
    expect(uses(/curve: ['"](?!linear|step)[a-z-]+['"]|curve(?:MonotoneX|Basis|Cardinal|CatmullRom|Natural)\b/g)).toEqual([]);
  });
});
