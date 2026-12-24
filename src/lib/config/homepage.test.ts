import { describe, expect, it } from 'vitest';
import { HOMEPAGE, NIGHT_LAYOUT, NOWCAST_LAYOUT, STANDARD_LAYOUT, homepageConfig, resolveHomepageLayout } from './homepage';

const withData = { electionHasData: () => true };
const withoutData = { electionHasData: () => false };

describe('homepage mode', () => {
  it('leads with the population atlas in standard mode', () => {
    expect(resolveHomepageLayout({ mode: 'standard' }, withData)).toEqual(STANDARD_LAYOUT);
  });

  it('leads with a configured election that has data', () => {
    const layout = resolveHomepageLayout({ mode: 'election', election: 'presidential-2026' }, withData);
    expect(layout.lead).toBe('elections');
    expect(layout.secondary).toBe('population');
    expect(layout.support).toEqual(['football', 'economy']);
    expect(layout.election?.id).toBe('presidential-2026');
    expect(layout.fallback).toBeUndefined();
  });

  it('falls back to the standard layout for an election that is not configured', () => {
    const layout = resolveHomepageLayout({ mode: 'election', election: 'municipal-2029' }, withData);
    expect(layout.lead).toBe('population');
    expect(layout.fallback).toBe('unknown-election');
  });

  it('falls back to the standard layout when the election has no published data', () => {
    const layout = resolveHomepageLayout({ mode: 'election', election: 'presidential-2026' }, withoutData);
    expect(layout.lead).toBe('population');
    expect(layout.election).toBeUndefined();
    expect(layout.fallback).toBe('no-data');
  });

  it('never leads with an election without an id', () => {
    expect(resolveHomepageLayout({ mode: 'election' }, withData).fallback).toBe('unknown-election');
  });

  it('leads with the live nowcast when its files are there', () => {
    const layout = resolveHomepageLayout({ mode: 'nowcast' }, { ...withoutData, nowcastAvailable: true });
    expect(layout).toEqual(NOWCAST_LAYOUT);
    expect(layout.nowcast).toBe(true);
    expect(layout.election).toBeUndefined();
    expect(layout.fallback).toBeUndefined();
  });

  it('falls back to the standard layout when the nowcast is not available', () => {
    for (const readiness of [{ ...withData, nowcastAvailable: false }, withData]) {
      const layout = resolveHomepageLayout({ mode: 'nowcast' }, readiness);
      expect(layout.nowcast).toBeUndefined();
      expect(layout.lead).toBe('population');
      expect(layout.fallback).toBe('no-data');
    }
  });

  it('never leads with the nowcast outside nowcast mode', () => {
    expect(resolveHomepageLayout({ mode: 'standard' }, { ...withData, nowcastAvailable: true }).nowcast).toBeUndefined();
    expect(resolveHomepageLayout({ mode: 'election', election: 'presidential-2026' }, { ...withData, nowcastAvailable: true }).nowcast).toBeUndefined();
  });

  it('leads with the night, and never with the estimate, on an election’s two days', () => {
    const layout = resolveHomepageLayout({ mode: 'night' }, { ...withData, nowcastAvailable: true });
    expect(layout).toEqual(NIGHT_LAYOUT);
    expect(layout.nowcast).toBeUndefined();
  });

  it('honours the preview override and ignores anything else', () => {
    expect(homepageConfig({ HOMEPAGE_MODE: 'election', HOMEPAGE_ELECTION: 'presidential-2026' })).toEqual({ mode: 'election', election: 'presidential-2026' });
    expect(homepageConfig({ HOMEPAGE_MODE: 'standard' }).mode).toBe('standard');
    expect(homepageConfig({ HOMEPAGE_MODE: 'nowcast' }).mode).toBe('nowcast');
    expect(homepageConfig({ HOMEPAGE_MODE: 'night' }).mode).toBe('night');
    expect(homepageConfig({ HOMEPAGE_MODE: 'carnival' })).toEqual(HOMEPAGE);
    expect(homepageConfig({})).toEqual(HOMEPAGE);
  });

  // Owner's call, 4 December 2026: the live legislative nowcast is the homepage's hero.
  it('ships with the live nowcast leading', () => {
    expect(HOMEPAGE.mode).toBe('nowcast');
  });

  // The economy is in preparation (economy-status.json): its panel is the
  // explainer entry, never the lead or the rail, in either mode.
  it('keeps the economy out of the lead positions in every layout', () => {
    const layouts = [
      resolveHomepageLayout({ mode: 'standard' }, withData),
      resolveHomepageLayout({ mode: 'election', election: 'presidential-2026' }, withData),
      resolveHomepageLayout({ mode: 'election', election: 'presidential-2026' }, withoutData),
      resolveHomepageLayout({ mode: 'nowcast' }, { ...withData, nowcastAvailable: true }),
      resolveHomepageLayout({ mode: 'nowcast' }, withoutData),
      resolveHomepageLayout({ mode: 'night' }, withoutData),
    ];
    for (const layout of layouts) {
      expect(layout.lead).not.toBe('economy');
      expect(layout.secondary).not.toBe('economy');
      expect(layout.support).toContain('economy');
    }
  });
});
