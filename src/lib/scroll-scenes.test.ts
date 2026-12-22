import { describe, expect, it } from 'vitest';
import { TURN, between, mix, placeOf, shuffled, stacked, type Mark } from './scroll-scenes';

const mark = (x: number, a = 1): Mark => ({ x, y: 0, w: 4, h: 4, c: '#000000', a });

describe('placeOf', () => {
  it('opens on the first scene, whole, and ends on the last, played out', () => {
    expect(placeOf(0, 5)).toEqual({ index: 0, turn: 1, play: 0 });
    expect(placeOf(5, 5)).toEqual({ index: 4, turn: 1, play: 1 });
    expect(placeOf(-1, 5).index).toBe(0);
  });
  it('turns first, then plays', () => {
    expect(placeOf(2, 5)).toEqual({ index: 2, turn: 0, play: 0 });
    expect(placeOf(2 + TURN / 2, 5).turn).toBeCloseTo(0.5);
    expect(placeOf(2 + TURN / 2, 5).play).toBe(0);
    expect(placeOf(2.95, 5)).toEqual({ index: 2, turn: 1, play: 1 });
  });
  it('cuts instead of turning when the reader asked for less motion', () => {
    expect(placeOf(2.01, 5, false).turn).toBe(1);
  });
});

describe('between', () => {
  it('leaves from one scene and lands on the next', () => {
    for (let i = 0; i < 50; i++) {
      expect(between(mark(0), mark(100), i, 0)!.x).toBe(0);
      expect(between(mark(0), mark(100), i, 1)!.x).toBe(100);
    }
  });
  it('fades a mark only one scene has', () => {
    expect(between(undefined, mark(9), 0, 0)).toMatchObject({ x: 9, a: 0 });
    expect(between(mark(9), undefined, 0, 1)).toMatchObject({ x: 9, a: 0 });
    expect(between(undefined, undefined, 0, 0.5)).toBeNull();
  });
});

describe('helpers', () => {
  it('mixes colours', () => {
    expect(mix('#000000', '#ffffff', 0)).toBe('#000000');
    expect(mix('#000000', '#ffffff', 0.5)).toBe('rgb(128,128,128)');
  });
  it('shuffles without losing anyone, the same way every time', () => {
    expect([...shuffled(100)].sort((a, b) => a - b)).toEqual(Array.from({ length: 100 }, (_, i) => i));
    expect(shuffled(100)).toEqual(shuffled(100));
  });
  it('stacks from the bottom left', () => {
    expect(stacked(0, 3, 10, 0, 100)).toEqual({ x: 5, y: 95 });
    expect(stacked(4, 3, 10, 0, 100)).toEqual({ x: 15, y: 85 });
  });
});
