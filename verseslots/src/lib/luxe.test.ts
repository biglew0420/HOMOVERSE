import { describe, expect, it } from 'vitest';
import { PRIDE_STRIPES, lampLight, parseAccent } from './luxe';

describe('luxe theme layer', () => {
  it('defaults to gold and accepts pride', () => {
    expect(parseAccent(null)).toBe('gold');
    expect(parseAccent('nope')).toBe('gold');
    expect(parseAccent('pride')).toBe('pride');
  });
  it('has six pride stripes and warm lamp light', () => {
    expect(PRIDE_STRIPES).toHaveLength(6);
    expect(lampLight('low').intensity).toBeLessThan(lampLight('high').intensity);
  });
});
