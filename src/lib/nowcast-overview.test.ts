import { describe, expect, it } from 'vitest';
import { groupLabel } from './nowcast-overview';

describe('groupLabel', () => {
  it('names a group of parties as a reader writes it', () => {
    expect(groupLabel(['PS', 'AD'], 'pt')).toBe('PS e AD');
    expect(groupLabel(['AD', 'CH', 'IL'], 'pt')).toBe('AD, Chega e IL');
    expect(groupLabel(['PS', 'L', 'CDU', 'BE', 'PAN'], 'pt')).toBe('PS, Livre, CDU, BE e PAN');
    expect(groupLabel(['PS', 'L', 'CDU', 'BE', 'PAN'], 'en')).toBe('PS, Livre, CDU, BE and PAN');
    expect(groupLabel(['CH'], 'en')).toBe('Chega');
  });
});
