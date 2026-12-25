import { describe, expect, it } from 'vitest';
import { labelStyle, placeLabels, textWidth } from './label-places';

const plot = { width: 300, height: 200 };

describe('placeLabels', () => {
  it('writes to the right where there is room', () => expect(placeLabels([{ x: 50, y: 100, width: 60 }], plot)).toEqual([{ side: 'right', away: 0 }]));
  it('turns back at the edge of the plot', () => expect(placeLabels([{ x: 290, y: 100, width: 80 }], plot)).toEqual([{ side: 'above-end', away: 0 }]));
  it('keeps two names on one spot apart', () => {
    const [a, b] = placeLabels([{ x: 100, y: 100, width: 60 }, { x: 104, y: 103, width: 60 }], plot);
    expect(a).not.toEqual(b);
  });
  it('moves off a line that would cross the name', () => {
    expect(placeLabels([{ x: 100, y: 100, width: 60 }], plot, [[[100, 100], [200, 100]]])).toEqual([{ side: 'above-start', away: 0 }]);
  });
  it('stands further off when lines run close by on every side', () => {
    const lines = [-10, 0, 10].map(dy => [[0, 100 + dy], [300, 100 + dy]] as const);
    const [{ side, away }] = placeLabels([{ x: 100, y: 100, width: 60 }], plot, lines);
    expect(side).toMatch(/^above/);
    expect(away).toBe(8);
  });
  it('writes a place as a style the browser can stretch', () => {
    expect(labelStyle({ side: 'right', away: 0 }, 40, 50)).toEqual({ left: 'calc(40% + 9px)', top: '50%', transform: 'translateY(-50%)' });
    expect(labelStyle({ side: 'below-end', away: 16 }, 40, 50)).toEqual({ right: 'calc(60% - 5px)', top: 'calc(50% + 23px)' });
  });
  it('estimates a width that grows with the text', () => expect(textWidth('Passos Coelho')).toBeGreaterThan(textWidth('Costa')));
});
