import { describe, expect, it } from 'vitest';
import { hashId } from './hash-id';

describe('hashId', () => {
  it('decodes the id a hash names', () => {
    expect(hashId('#passo-3')).toBe('passo-3');
    expect(hashId('#a-%C3%A9poca')).toBe('a-época');
  });
  it('is null without a hash and never throws on a malformed one', () => {
    expect(hashId('')).toBeNull();
    expect(hashId('#')).toBeNull();
    expect(hashId('#%E0%A4%A')).toBe('%E0%A4%A');
  });
});
