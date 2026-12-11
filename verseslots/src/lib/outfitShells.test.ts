import { describe, expect, it } from 'vitest';
import { OUTFITS } from './avatarStyle';
import { OUTFIT_PARTS, regionOf } from './outfitShells';

describe('outfit shells', () => {
  it('maps the Quaternius humanoid joints to body regions', () => {
    expect(regionOf('spine_02')).toBe('torso');
    expect(regionOf('upperarm_l')).toBe('upperArm');
    expect(regionOf('thigh_r')).toBe('thigh');
    expect(regionOf('ball_l')).toBe('foot');
    expect(regionOf('Head')).toBeNull();
  });
  it('defines parts for every outfit and always covers the hips', () => {
    for (const id of OUTFITS) {
      const parts = OUTFIT_PARTS[id];
      expect(parts.length).toBeGreaterThan(0);
      expect(parts.some((p) => p.regions.includes('hips'))).toBe(true);
    }
  });
});
