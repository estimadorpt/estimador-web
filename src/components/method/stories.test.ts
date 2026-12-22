import { describe, expect, it } from 'vitest';
import { packSeason } from '@/lib/method-liga';
import { quotientTable } from '@/lib/method-nowcast';
import type { Box } from '@/lib/scroll-scenes';
import { archiveScenes, type ArchiveStoryData } from './archive-scenes';
import { economyScenes } from './economy-scenes';
import { ligaScenes, type LigaStoryData } from './liga-scenes';
import { nowcastScenes, type NowcastStoryData } from './nowcast-scenes';
import { Pen, type Scene } from './scene';

const BOXES: Box[] = [{ w: 320, h: 260, phone: true }, { w: 358, h: 390, phone: true }, { w: 560, h: 320, phone: false }, { w: 816, h: 740, phone: false }];

/** A canvas that only remembers the numbers and words it was given. */
function recorder() {
  const numbers: number[] = [];
  const words: string[] = [];
  const g = new Proxy({} as Record<string, unknown>, {
    get: (_, key) => (key === 'measureText' ? (s: string) => ({ width: s.length * 7 }) : (...args: unknown[]) => {
      for (const a of args) if (typeof a === 'number') numbers.push(a); else if (typeof a === 'string') words.push(a);
    }),
    set: () => true,
  });
  return { pen: new Pen(g as unknown as CanvasRenderingContext2D, 1), numbers, words };
}

/** Every scene, at every size and through its whole play, draws finite marks inside the stage. */
function holds(scenes: Scene[]) {
  for (const b of BOXES) scenes.forEach((scene, i) => {
    expect(scene.note.length).toBeGreaterThan(10);
    for (const play of [0, 0.03, 0.25, 0.5, 0.8, 1]) {
      const at = `scene ${i}, ${b.w}×${b.h}, play ${play}`;
      // One assertion a drawing: there are thousands of marks.
      const astray = scene.marks(b, play).filter(m => m && !([m.x, m.y, m.w, m.h, m.a].every(Number.isFinite)
        && (m.a <= 0 || (m.x > -12 && m.x < b.w + 12 && m.y > -12 && m.y < b.h + 12))));
      expect(astray, at).toEqual([]);
      const { pen, numbers, words } = recorder();
      scene.under?.(pen, b, play);
      scene.over?.(pen, b, play);
      expect(numbers.every(Number.isFinite), at).toBe(true);
      expect(words.join(' '), at).not.toMatch(/NaN|undefined|Infinity|·/);
    }
  });
}

const liga: LigaStoryData = {
  games: [306, 306, 306, 9].map((n, i) => ({ season: `202${i}`, weights: Array.from({ length: n }, (_, k) => 0.2 + 0.7 * ((i + k / n) / 4)) })),
  clubs: Array.from({ length: 18 }, (_, i) => ({ name: `Clube ${i}`, color: '#123456', scored: 0.5 + i / 12, conceded: 2 - i / 12 })),
  game: { matchday: 2, home: 'A', away: 'B', shares: [50, 30, 20], texts: ['a', 'b', 'c'], colors: ['#111111', '#cccccc', '#888888'] },
  seasons: Array.from({ length: 40 }, (_, s) => {
    const pos = Array.from({ length: 18 }, (_, i) => ((i + (s % 3)) % 18) + 1);
    return packSeason({ pos, pts: pos.map(p => 104 - p * 5) });
  }),
  champions: [0, 17, 16].map(club => ({ club, color: '#003087', published: '33%' })),
  followed: { club: 0, band: [80, 90, 99] },
  sims: 50000,
};

const table = quotientTable({ AD: 0.4, PS: 0.35, CH: 0.2 }, 3);
const party = (name: string) => ({ name, color: '#336699' });
const day = (i: number) => Date.UTC(2026, 0, 1 + i * 7);
const nowcast: NowcastStoryData = {
  parties: ['AD', 'PS', 'Chega'].map(party),
  polls: Array.from({ length: 5 }, (_, i) => ({ t: day(i), shares: [30, i === 2 ? null : 28, 22], firm: i % 2 ? 0 : -1, gaps: i === 3 ? [null, null, null] : [1.2, -0.4, -3] })),
  firms: [{ name: 'Empresa', means: [1.2, null, -3] }],
  trend: { t: [0, 1, 2, 3].map(day), mean: [[30, 31, 30, 29], [28, 28, 28, 28], [22, 22, 23, 24]], low: [[28, 29, 28, 27], [26, 26, 26, 26], [20, 20, 21, 22]], high: [[32, 33, 32, 31], [30, 30, 30, 30], [24, 24, 25, 26]] },
  bands: [{ polls: [27, 29, 31], full: [24, 29, 34] }, { polls: [26, 28, 30], full: [23, 28, 33] }, { polls: [22, 24, 26], full: [18, 24, 30] }],
  votes: Array.from({ length: 30 }, (_, i) => [24 + i / 3, 23 + i / 3, 18 + i / 3]),
  district: { name: 'Beja', seats: 3, columns: table.columns, rows: table.rows.map(r => ({ ...r, ...party(r.party) })) },
  parliaments: Array.from({ length: 30 }, (_, i) => [80 + i, 90 - i, 60]),
  house: ['AD', 'PS', 'Chega'].map(party),
  winners: Array.from({ length: 30 }, (_, i) => (i < 5 ? 1 : i === 5 ? 2 : 0)),
  outcomes: [{ ...party('AD'), published: '80%' }, { ...party('PS'), published: '17%' }, { ...party('Empate'), published: 'menos de 1%' }],
  majority: 116,
  draws: 4000,
};

const archive: ArchiveStoryData = {
  dates: Array.from({ length: 200 }, (_, i) => new Date(Date.UTC(2009, 9, 15) + i * 28.6 * 86_400_000).toISOString().slice(0, 10)),
  parties: ['AD', 'PS', 'Chega'].map((n, k) => ({ ...party(n), mean: Array.from({ length: 200 }, (_, i) => (k === 2 && i < 120 ? null : 25 + k * 4 + Math.sin(i / 9) * 5)) })),
  pairs: [{ name: 'A e B', colors: ['#111111', '#222222'], count: 60, published: '60%' }, { name: 'Outros', colors: ['#888888', '#888888'], count: 40, published: '40%' }],
  runoff: { name: 'A', values: Array.from({ length: 200 }, (_, i) => 47 + (i % 30) / 1.5), total: 8000, published: '85%' },
};

describe.each(['pt', 'en'])('the scroll stories in %s', locale => {
  it('draw the Liga', () => holds(ligaScenes(liga, locale)));
  it('draw the nowcast', () => holds(nowcastScenes(nowcast, locale)));
  it('draw the archive', () => holds(archiveScenes(archive, locale)));
  it('draw the economy test', () => holds(economyScenes([90, 81, 78], locale)));
});

describe('the nowcast story with pieces missing', () => {
  it('leaves out the scenes it has no data for', () => {
    const all = nowcastScenes(nowcast, 'pt').length;
    const bare = nowcastScenes({ ...nowcast, firms: [], polls: nowcast.polls.map(p => ({ ...p, firm: -1 })), district: null, parliaments: [], winners: [], votes: null }, 'pt');
    expect(bare).toHaveLength(all - 4);
    holds(bare);
  });
});
