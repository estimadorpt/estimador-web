import { describe, expect, it } from 'vitest';
import type { CompactResponse, ParishResponses } from '@/types/population';
import type { DistrictRow } from './nowcast-districts';
import { mapPoints, nearestPoint, type MapPlace } from './home-map';
import { districtSentences, parishFacts } from './home-parish';

const answer = (cells: CompactResponse['cells'], decision: CompactResponse['decision'] = 'publish') => ({ id: 'q1', decision, reasons: [], cells }) as CompactResponse;

describe('parishFacts', () => {
  const responses = {
    transport: answer([[['01'], 0.1, '10,0%'], [['02'], 0.444, '44,4%']]),
    tenure: answer([[['1'], 0.6, '60,0%'], [['3'], 0.4, '40,0%']], 'fallback'),
    household_size: answer([[['1'], 0.342, '34,2%']]),
  } as unknown as ParishResponses;

  it('prints the published values as published, with the reader’s decimal mark', () => {
    expect(parishFacts({ responses }, 'pt').map(f => f.value)).toEqual(['44,4%', '34,2%']);
    expect(parishFacts({ responses }, 'en').map(f => f.value)).toEqual(['44.4%', '34.2%']);
  });
  it('leaves out an answer that is missing or belongs to the município', () => {
    const texts = parishFacts({ responses }, 'pt').map(f => f.text).join(' ');
    expect(texts).not.toContain('arrendadas');
    expect(texts).not.toContain('ensino superior');
  });
});

describe('districtSentences', () => {
  const row = (district: string, a: [string, number], b: [string, number]) => ({ district, lead: [{ party: a[0], share: a[1] }, { party: b[0], share: b[1] }] }) as DistrictRow;
  const rows = [row('Lisboa', ['PS', 0.301], ['CH', 0.262]), row('Porto', ['AD', 0.31], ['PS', 0.3]), row('Açores', ['PS', 0.3], ['AD', 0.29])];

  it('gives the district’s two first parties, with the articles its name takes', () => {
    const pt = districtSentences(rows, 'pt');
    expect(pt.Lisboa).toBe('Nas legislativas, no círculo de Lisboa, o PS teria 30% dos votos e o Chega 26%.');
    expect(pt.Porto).toContain('no círculo do Porto, a AD teria 31% dos votos e o PS 30%');
    expect(pt.Açores).toContain('no círculo dos Açores');
    expect(districtSentences(rows, 'en').Açores).toBe('In a parliamentary election, PS would get 30% of the vote in the Azores and AD 29%.');
  });
});

describe('the parish map', () => {
  const places: MapPlace[] = [
    { lat: 42.1, lon: -8.2, region: '16' }, { lat: 37.0, lon: -7.9, region: '08' }, { lat: 38.7, lon: -9.4, region: '11' },
    { lat: 39.7, lon: -31.1, region: 'azores' }, { lat: 37.0, lon: -25.1, region: 'azores' },
    { lat: 32.8, lon: -17.2, region: 'madeira' }, { lat: 32.65, lon: -16.9, region: 'madeira' },
  ];
  const points = mapPoints(places, 140, 240);

  it('keeps every parish inside the drawing, north up and west left', () => {
    for (const [x, y] of points) {
      expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThanOrEqual(140);
      expect(y).toBeGreaterThanOrEqual(0); expect(y).toBeLessThanOrEqual(240);
    }
    expect(points[0][1]).toBeLessThan(points[1][1]);
    expect(points[2][0]).toBeLessThan(points[0][0]);
  });
  it('puts the islands under the mainland', () => {
    expect(Math.min(points[3][1], points[4][1], points[5][1], points[6][1])).toBeGreaterThan(points[1][1]);
  });
  it('finds the nearest parish to a tap, and none far out at sea', () => {
    expect(nearestPoint(points, [points[1][0] + 3, points[1][1]], 24)).toBe(1);
    expect(nearestPoint(points, [135, 5], 12)).toBe(-1);
  });
});
