/**
 * The scroll stories' arithmetic: how the reader's place in the text becomes
 * a drawing. Every scene lists marks (squares, mostly) by number, and mark 17
 * of one scene is mark 17 of the next, so a game becomes a point, a point a
 * season. Pure functions; the canvas only paints what comes out.
 */

export interface Box { w: number; h: number; phone: boolean }

/** A rectangle by its centre, in stage pixels. */
export interface Mark { x: number; y: number; w: number; h: number; c: string; a: number }

/** The part of a scene's text during which the last drawing turns into this one. */
export const TURN = 0.42;
/** What is left at the end of a scene for its finished drawing to stand still. */
const REST = 0.12;

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
/** `t` within the window from `a` to `b`, from 0 to 1. */
export const within = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));

/**
 * What to draw at `position` (scene number plus how far through its text the
 * reader is): the scene, how far the drawing before has turned into it, and how
 * far the scene itself has played. Without `moving` the turn is a cut.
 */
export function placeOf(position: number, scenes: number, moving = true): { index: number; turn: number; play: number } {
  const index = Math.min(scenes - 1, Math.max(0, Math.floor(position)));
  const through = clamp01(position - index);
  if (index === 0) return { index, turn: 1, play: clamp01(through / (1 - REST)) };
  return { index, turn: moving ? clamp01(through / TURN) : 1, play: within(through, TURN, 1 - REST) };
}

const channels = new Map<string, [number, number, number]>();
function rgb(hex: string): [number, number, number] {
  let c = channels.get(hex);
  if (!c) {
    c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
    channels.set(hex, c);
  }
  return c;
}

export function mix(a: string, b: string, t: number): string {
  if (a === b || t <= 0) return a;
  if (t >= 1) return b;
  const [x, y] = [rgb(a), rgb(b)];
  return `rgb(${x.map((v, i) => Math.round(lerp(v, y[i], t))).join(',')})`;
}

/** Mark `i` on its way from one scene to the next. Marks set off a little apart, so a crowd pours rather than slides. */
export function between(from: Mark | undefined, to: Mark | undefined, i: number, turn: number): Mark | null {
  if (!from && !to) return null;
  const wait = ((i * 0.618034) % 1) * 0.35;
  const t = ease(clamp01((turn - wait) / 0.65));
  // A mark only one of the scenes has comes in, or goes, where it stands.
  const a = from ?? { ...to!, a: 0 };
  const b = to ?? { ...from!, a: 0 };
  if (t <= 0) return a;
  if (t >= 1) return b;
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), w: lerp(a.w, b.w, t), h: lerp(a.h, b.h, t), c: mix(a.c, b.c, t), a: lerp(a.a, b.a, t) };
}

/** `n` places spread over 0 to n−1 in a fixed, shuffled-looking order (mulberry32). */
export function shuffled(n: number, seed = 7): number[] {
  const out = Array.from({ length: n }, (_, i) => i);
  let s = seed;
  for (let i = n - 1; i > 0; i--) {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    const j = Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** The place of item `k` in a stack that fills rows of `across`, from the bottom: its centre, in pixels. */
export function stacked(k: number, across: number, cell: number, left: number, bottom: number): { x: number; y: number } {
  return { x: left + ((k % across) + 0.5) * cell, y: bottom - (Math.floor(k / across) + 0.5) * cell };
}
