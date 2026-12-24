import { describe, expect, it } from 'vitest';
import { placeLabels, textWidth } from './label-places';

const plot = { width: 300, height: 200 };

describe('placeLabels', () => {
  it('writes to the right where there is room', () => expect(placeLabels([{ x: 50, y: 100, width: 60 }], plot)).toEqual(['right']));
  it('turns back at the edge of the plot', () => expect(placeLabels([{ x: 290, y: 100, width: 80 }], plot)).toEqual(['above-end']));
  it('keeps two names on one spot apart', () => {
    const [a, b] = placeLabels([{ x: 100, y: 100, width: 60 }, { x: 104, y: 103, width: 60 }], plot);
    expect(a).not.toBe(b);
  });
  it('moves off a line that would cross the name', () => {
    expect(placeLabels([{ x: 100, y: 100, width: 60 }], plot, [[[100, 100], [200, 100]]])).toEqual(['above-start']);
  });
  it('estimates a width that grows with the text', () => expect(textWidth('Passos Coelho')).toBeGreaterThan(textWidth('Costa')));
});
