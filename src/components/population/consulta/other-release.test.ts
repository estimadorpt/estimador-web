import { describe, expect, it } from 'vitest';
import { POPULATION_RELEASE } from '@/lib/config/population';
import { compareReleases, isReplacedRelease, otherReleaseHeading, otherReleaseText } from './other-release';

describe('a link to a replaced release (PRO3-07; DECISIONS §28)', () => {
  it('orders releases part by part', () => {
    expect(compareReleases('1.0.3', '1.1.0')).toBeLessThan(0);
    expect(compareReleases('1.0.10', '1.0.9')).toBeGreaterThan(0);
    expect(compareReleases('1.1.0', '1.1.0')).toBe(0);
    expect(compareReleases('0.9-fixture', '1.1.0')).toBeNull();
    expect(isReplacedRelease('0.0.1')).toBe(true);
    expect(isReplacedRelease(POPULATION_RELEASE)).toBe(false);
    expect(isReplacedRelease('99.0.0')).toBe(false);
  });

  it('says the release was replaced, that the old answer is gone and the figures may differ, in pt-PT and English', () => {
    const pt = otherReleaseText('0.0.1', 'pt');
    expect(otherReleaseHeading('0.0.1', 'pt')).toBe('A versão 0.0.1 foi substituída');
    expect(pt).toContain(`versão 0.0.1, entretanto substituída pela versão ${POPULATION_RELEASE}`);
    expect(pt).toContain('a resposta antiga já não está disponível');
    expect(pt).toContain('podem não coincidir');
    expect(pt).toContain('procura-a diretamente na versão atual');
    const en = otherReleaseText('0.0.1', 'en');
    expect(otherReleaseHeading('0.0.1', 'en')).toBe('Release 0.0.1 has been replaced');
    expect(en).toContain(`which has been replaced by release ${POPULATION_RELEASE}`);
    expect(en).toContain('figures may differ');
  });

  it('points to the same question in the current release when the old lookup names it', () => {
    expect(otherReleaseText('0.0.1', 'pt', true)).toMatch(/a mesma pergunta para o mesmo lugar na versão atual\.$/);
    expect(otherReleaseText('0.0.1', 'en', true)).toMatch(/the same question for the same place in the current release below\.$/);
  });

  it('never claims the people, the households or any figure are the same across releases', () => {
    for (const release of ['1.0.0', '1.0.1', '1.0.2', '1.0.3', '0.0.1', '99.0.0']) {
      for (const locale of ['pt', 'en'] as const) {
        for (const equivalent of [false, true]) {
          const text = otherReleaseText(release, locale, equivalent);
          expect(text, `${release} ${locale}`).not.toMatch(/são os mesmos|mesmos números|are the same|same figures/i);
        }
      }
    }
  });

  it('does not call a release the site never published "replaced"', () => {
    expect(otherReleaseHeading('99.0.0', 'pt')).toBe('A versão 99.0.0 não está publicada');
    expect(otherReleaseText('99.0.0', 'pt')).toContain('que não está publicada no site');
  });
});
