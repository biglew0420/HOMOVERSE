import { describe, expect, it } from 'vitest';
import { PITCH_MAX, PITCH_MIN, clampPitch } from './lookInput';

describe('look pitch', () => {
  it('clamps to a comfortable over-the-shoulder range', () => {
    expect(clampPitch(0)).toBe(0);
    expect(clampPitch(-4)).toBe(PITCH_MIN);
    expect(clampPitch(4)).toBe(PITCH_MAX);
    expect(clampPitch(Number.NaN)).toBe(0);
  });
});
