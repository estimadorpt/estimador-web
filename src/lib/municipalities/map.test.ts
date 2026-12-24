import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MUNICIPALITY_AT, MUNICIPALITY_MAP, nearestMunicipality } from './map';

const { places } = JSON.parse(fs.readFileSync('public/data/elections/municipalities/index.json', 'utf8')) as { places: Array<[string, string]> };

describe('the map of the municipalities', () => {
  it('draws every municipality once, inside the frame', () => {
    expect(Object.keys(MUNICIPALITY_AT).sort()).toEqual(places.map(p => p[0]).sort());
    const half = MUNICIPALITY_MAP.size / 2;
    for (const [code, [x, y]] of Object.entries(MUNICIPALITY_AT)) {
      expect(x - half, code).toBeGreaterThanOrEqual(0);
      expect(y - half, code).toBeGreaterThanOrEqual(0);
      expect(x + half, code).toBeLessThanOrEqual(MUNICIPALITY_MAP.width);
      expect(y + half, code).toBeLessThanOrEqual(MUNICIPALITY_MAP.height);
    }
  });
  it('never lays one square on another', () => {
    const at = Object.entries(MUNICIPALITY_AT);
    for (let i = 0; i < at.length; i += 1) for (let j = i + 1; j < at.length; j += 1) {
      const [[a, [ax, ay]], [b, [bx, by]]] = [at[i], at[j]];
      expect(Math.max(Math.abs(ax - bx), Math.abs(ay - by)), `${a} and ${b}`).toBeGreaterThanOrEqual(MUNICIPALITY_MAP.size - 0.2);
    }
  });
  it('finds the square under a finger, and nothing far from all', () => {
    const [code, [x, y]] = Object.entries(MUNICIPALITY_AT)[0];
    expect(nearestMunicipality(x + 1, y - 1, 12)).toBe(code);
    expect(nearestMunicipality(-500, -500, 12)).toBeNull();
  });
});
