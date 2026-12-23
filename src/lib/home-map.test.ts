import { describe, expect, it } from 'vitest';
import { mapPoints, nearestPoint, type MapPlace, type Point } from './home-map';

const places: MapPlace[] = [
  { lat: 42, lon: -8, region: 'mainland' },
  { lat: 37, lon: -8, region: 'mainland' },
  { lat: 39.5, lon: -7, region: 'mainland' },
  { lat: 39, lon: -31, region: 'azores' },
  { lat: 37, lon: -25, region: 'azores' },
  { lat: 32.7, lon: -17, region: 'madeira' },
];

describe('mapPoints', () => {
  const points = mapPoints(places, 320, 440);

  it('keeps the order, the frame and north above south', () => {
    expect(points).toHaveLength(places.length);
    for (const [x, y] of points) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(320);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(440);
    }
    expect(points[0][1]).toBeLessThan(points[1][1]);
    expect(points[2][0]).toBeGreaterThan(points[0][0]);
  });

  it('draws the islands under the mainland, the Azores left of Madeira', () => {
    const lowestMainland = Math.max(...points.slice(0, 3).map(([, y]) => y));
    for (const [, y] of points.slice(3)) expect(y).toBeGreaterThan(lowestMainland);
    expect(Math.max(points[3][0], points[4][0])).toBeLessThan(points[5][0]);
  });

  it('takes no places, or one', () => {
    expect(mapPoints([], 320, 440)).toEqual([]);
    expect(mapPoints([places[0]], 320, 440)[0].every(Number.isFinite)).toBe(true);
  });
});

describe('nearestPoint', () => {
  const points: Point[] = [[10, 10], [20, 10], [100, 100]];

  it('takes the nearest dot within reach', () => {
    expect(nearestPoint(points, [16, 10], 12)).toBe(1);
    expect(nearestPoint(points, [13, 10], 12)).toBe(0);
  });

  it('takes none when the tap is out of reach, or there are no dots', () => {
    expect(nearestPoint(points, [60, 60], 12)).toBe(-1);
    expect(nearestPoint([], [10, 10], 12)).toBe(-1);
  });
});
