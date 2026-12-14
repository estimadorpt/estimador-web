import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { POPULATION_RELEASE } from '@/lib/config/population';
import type { PublicResponseV1 } from '@/types/population';
import { assertPublishable, CONTRACT_VERSION, parsePublicBundle, parsePublicResponse } from './contract';

const context = { releaseVersion: POPULATION_RELEASE, dataVintage: 'INE Censos 2021', dataStatus: 'release' as const };

/** The producer's own contract fixtures (estimador-microsynthesis tests/fixtures/public_contract_v1, verbatim). */
const FIXTURES = path.join(process.cwd(), 'src/test-fixtures/population-v2/contract');
const fixture = (file: string): Record<string, unknown> => JSON.parse(fs.readFileSync(path.join(FIXTURES, file), 'utf8'));
const fixtureContext = { releaseVersion: '0.9-fixture', dataVintage: 'INE Censos 2021', dataStatus: 'fixture' as const };

function response(overrides: Partial<PublicResponseV1> = {}, code = '010103'): PublicResponseV1 {
  return {
    contract_version: '2.0',
    data_status: 'release',
    query: {
      contract_version: '2.0',
      release_version: POPULATION_RELEASE,
      geography: { level: 'freguesia', code, name: 'X' },
      unit: 'person',
      dimensions: ['living_alone'],
      filters: [{ field: 'age_story_band', operator: 'eq', values: ['65_plus'] }],
      measure: 'share',
      normalization: 'grand_total',
    },
    query_id: 'q1_0123456789abcdef0123',
    resolved_geography: { level: 'freguesia', code, name: 'X' },
    quality: { decision: 'publish', size_band: '2k_10k', person_srmse_median: 0.0146, reasons: [], fallback_geography: null, minimum_cell: 0 },
    display: { rounding: 'one_decimal_percent', locale: 'pt-PT', suppressed_label: 'Suprimido' },
    cells: [
      { coordinates: { living_alone: 'yes' }, count: null, share: 0.2, display_value: '20.0%', suppressed: false, suppression_reason: null, variation: null },
      { coordinates: { living_alone: 'no' }, count: null, share: null, display_value: 'Suprimido', suppressed: true, suppression_reason: 'cell_below_minimum', variation: null },
    ],
    provenance: {
      data_vintage: 'INE Censos 2021',
      calibration_source: 'INE Censos 2021 constraints',
      record_type: 'synthetic',
      method_version: 'm',
      model_sha256: 'abc',
      pipeline_stages: [],
      fields: { living_alone: 'derived', age_story_band: 'derived' },
    },
    links: {
      canonical_path: `/populacao/v/${POPULATION_RELEASE}/q/q1_0123456789abcdef0123`,
      methodology_path: '/populacao/metodologia',
      quality_path: '/populacao/qualidade',
      download_path: null,
    },
    ...overrides,
  };
}

describe('contract 2.0 validator', () => {
  it('reads contract 2.0 only', () => {
    expect(CONTRACT_VERSION).toBe('2.0');
  });

  it('accepts the producer’s 2.0 fixtures: a published parish with its band and error, a fallback, an unscored refusal', () => {
    const published = parsePublicResponse(fixture('portrait_publish.json'), fixtureContext);
    expect(published.quality).toMatchObject({ decision: 'publish', size_band: '2k_10k', person_srmse_median: 0.0146, minimum_cell: 0 });
    const fallback = parsePublicResponse(fixture('tiny_parish_fallback.json'), fixtureContext);
    expect(fallback.quality).toMatchObject({ decision: 'fallback', size_band: 'lt_500', reasons: ['population_below_500'] });
    const refused = parsePublicResponse(fixture('unscored_refusal.json'), fixtureContext);
    expect(refused.quality).toMatchObject({ decision: 'refuse', size_band: '2k_10k', person_srmse_median: null, reasons: ['eval_incomplete'] });
    expect(() => parsePublicBundle(fixture('surface_bundle.json'))).not.toThrow();
  });

  it('refuses a contract 1.0 answer (the graded v1.0.x shape)', () => {
    const legacy = fixture('legacy_1_0/portrait_publish.json');
    expect((legacy.quality as Record<string, unknown>).requested_tier).toBe('B');
    expect(() => parsePublicResponse(legacy, fixtureContext)).toThrow(/contract_version must be 2\.0/);
    // Relabelled 2.0, it is still refused: it carries a grade.
    const relabelled = { ...legacy, contract_version: '2.0', query: { ...(legacy.query as object), contract_version: '2.0' } };
    expect(() => parsePublicResponse(relabelled, fixtureContext)).toThrow(/no quality grade/);
  });

  it('refuses a 2.0 answer that carries a grade, or any field outside the 2.0 quality object', () => {
    const graded = fixture('portrait_publish.json');
    graded.quality = { ...(graded.quality as object), requested_tier: 'A' };
    expect(() => parsePublicResponse(graded, fixtureContext)).toThrow(/no quality grade/);
    const resolved = fixture('portrait_publish.json');
    resolved.quality = { ...(resolved.quality as object), resolved_tier: null };
    expect(() => parsePublicResponse(resolved, fixtureContext)).toThrow(/no quality grade/);
    const extra = fixture('portrait_publish.json');
    extra.quality = { ...(extra.quality as object), quality_tier: 'A' };
    expect(() => parsePublicResponse(extra, fixtureContext)).toThrow(/unknown field/);
  });

  it('requires a published parish answer to carry its band and error, and keeps both off a município or Portugal', () => {
    expect(() => parsePublicResponse(response({ quality: { ...response().quality, person_srmse_median: null } }), context)).toThrow(/carries its size_band and person_srmse_median/);
    expect(() => parsePublicResponse(response({ quality: { ...response().quality, size_band: null } }), context)).toThrow(/carries its size_band and person_srmse_median/);
    expect(() => parsePublicResponse(response({ quality: { ...response().quality, size_band: 'C' as never } }), context)).toThrow(/size_band is invalid/);
    expect(() => parsePublicResponse(response({ quality: { ...response().quality, person_srmse_median: -0.1 } }), context)).toThrow(/negative/);
    // An exact fit is a valid error.
    expect(() => parsePublicResponse(response({ quality: { ...response().quality, person_srmse_median: 0 } }), context)).not.toThrow();
    const national = response({
      query: { ...response().query, geography: { level: 'national', code: 'PT', name: 'Portugal' } },
      resolved_geography: { level: 'national', code: 'PT', name: 'Portugal' },
    });
    expect(() => parsePublicResponse(national, context)).toThrow(/null for a município or Portugal/);
    expect(() => parsePublicResponse({ ...national, quality: { ...national.quality, size_band: null, person_srmse_median: null } }, context)).not.toThrow();
  });

  it('accepts minimum_cell 0 ("no cell suppressed") and refuses a negative or fractional one', () => {
    expect(() => parsePublicResponse(response(), context)).not.toThrow();
    expect(() => parsePublicResponse(response({ quality: { ...response().quality, minimum_cell: 10 } }), context)).not.toThrow();
    expect(() => parsePublicResponse(response({ quality: { ...response().quality, minimum_cell: -1 } }), context)).toThrow(/minimum_cell/);
    expect(() => parsePublicResponse(response({ quality: { ...response().quality, minimum_cell: 0.5 } }), context)).toThrow(/minimum_cell/);
  });

  it('accepts the Barcelos parishes coded with letters', () => {
    expect(() => parsePublicResponse(response({}, '0302FA'), context)).not.toThrow();
  });

  it('rejects a refusal that carries cells', () => {
    const refused = response({
      quality: { decision: 'refuse', size_band: '2k_10k', person_srmse_median: null, reasons: ['eval_incomplete'], fallback_geography: null, minimum_cell: 0 },
    });
    expect(() => parsePublicResponse(refused, context)).toThrow(/refused/);
  });

  it('rejects a suppressed cell that leaks its value', () => {
    const leaky = response();
    leaky.cells[1] = { ...leaky.cells[1], share: 0.05 };
    expect(() => parsePublicResponse(leaky, context)).toThrow(/leaks/);
  });

  it('rejects an unknown reason code and a stale canonical path', () => {
    const unknown = response({ quality: { ...response().quality, reasons: ['because'] } });
    expect(() => parsePublicResponse(unknown, context)).toThrow(/reason/);
    const stale = response({ links: { ...response().links, canonical_path: '/populacao/v/0.9/q/x' } });
    expect(() => parsePublicResponse(stale, context)).toThrow(/canonical/);
  });

  it('requires a município fallback to resolve to the município', () => {
    const fallback = response({
      resolved_geography: { level: 'municipio', code: '010100', name: null },
      quality: { decision: 'fallback', size_band: 'lt_500', person_srmse_median: 0.04, reasons: ['population_below_500'], fallback_geography: { level: 'municipio', code: '010100', name: null }, minimum_cell: 0 },
    });
    expect(() => parsePublicResponse(fallback, context)).not.toThrow();
    expect(() => parsePublicResponse({ ...fallback, resolved_geography: { level: 'municipio', code: '010200', name: null } }, context)).toThrow(/fallback/);
  });

  it('refuses contract 1.0 data by name, and any other unknown major version, before a build publishes it', () => {
    expect(() => assertPublishable({ data_status: 'release', contract_version: '2.0' })).not.toThrow();
    expect(() => assertPublishable({ data_status: 'release', contract_version: '1.0', release_version: '1.0.3' }))
      .toThrow(/release 1\.0\.3\) is contract 1\.0; this site reads contract 2\.0 \(from release v1\.1 on\)/);
    expect(() => assertPublishable({ data_status: 'release', contract_version: '3.0' })).toThrow(/reads contract 2\.0/);
  });
});
