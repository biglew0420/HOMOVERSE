import { describe, expect, it } from 'vitest';
import {
  autoQualityEnabled,
  declineQuality,
  detectDefaultQuality,
  dprRange,
  inclineQuality,
  initialAdaptive,
  isQualityId,
  loadQualityId,
  lodLevel,
  preferQuality,
  qualityNotice,
  qualitySettings,
  scaledDpr,
} from './quality';

describe('quality tiers', () => {
  it('defaults High on a desktop-class device, Medium on phones, Low on tiny GPUs', () => {
    expect(detectDefaultQuality({ deviceMemory: 8, hardwareConcurrency: 8, userAgent: 'Mozilla/5.0' })).toBe('high');
    expect(detectDefaultQuality({ deviceMemory: 4, hardwareConcurrency: 6, userAgent: 'Mozilla/5.0 (iPhone)' })).toBe('medium');
    expect(detectDefaultQuality({ deviceMemory: 2, hardwareConcurrency: 4, userAgent: 'Mozilla/5.0' })).toBe('low');
    expect(isQualityId('high') && isQualityId('medium') && isQualityId('low')).toBe(true);
    expect(isQualityId('ultra')).toBe(false);
  });

  it('caps device pixel ratio, especially on phones', () => {
    expect(dprRange('high', 3, false)).toEqual([1, 2]);
    expect(dprRange('high', 3, true)).toEqual([1, 1.5]);
    expect(dprRange('medium', 3, false)).toEqual([1, 1.5]);
    expect(dprRange('medium', 3, true)).toEqual([1, 1.25]);
    expect(dprRange('low', 3, true)).toEqual([1, 1]);
  });

  it('turns off the heavy passes on Low and keeps High with AO, bloom, shadows, and the HDRI', () => {
    const high = qualitySettings('high', { devicePixelRatio: 2 });
    const low = qualitySettings('low', { devicePixelRatio: 3, userAgent: 'iPhone' });
    expect(high.ao && high.bloom && high.env && high.shadows && high.softShadows && high.physicalMaterials && high.vignette && high.colorGrade).toBe(true);
    expect(high.toneMapping).toBe('agx');
    expect(low.ao || low.bloom || low.env || low.shadows || low.dust || low.physicalMaterials || low.vignette || low.colorGrade || low.smaa).toBe(false);
    expect(low.dpr).toEqual([1, 1]);
    expect(lodLevel(3, high)).toBe('near');
    expect(lodLevel(12, high)).toBe('mid');
    expect(lodLevel(22, high)).toBe('far');
    expect(loadQualityId('{"v":1,"id":"low"}')).toBe('low');
    expect(loadQualityId(null, { deviceMemory: 16, hardwareConcurrency: 12, userAgent: 'Desktop' })).toBe('high');
  });
});

describe('adaptive quality', () => {
  it('shrinks DPR first, then drops a tier, and never overwrites a manual Low', () => {
    let state = initialAdaptive('high');
    state = declineQuality(state);
    expect(state.effective).toBe('high');
    expect(state.dprScale).toBe(0.75);
    expect(state.autoLowered).toBe(true);
    expect(qualityNotice(state)).toMatch(/resolution/i);
    state = declineQuality(state);
    expect(state.effective).toBe('medium');
    expect(state.dprScale).toBe(1);
    expect(qualityNotice(state)).toMatch(/Medium/);
    state = declineQuality(state);
    expect(state.effective).toBe('low');
    state = declineQuality(state);
    expect(state.effective).toBe('low');
    const manualLow = preferQuality(state, 'low');
    expect(declineQuality(manualLow).effective).toBe('low');
    expect(inclineQuality(manualLow).effective).toBe('low');
    expect(qualityNotice(manualLow)).toBeNull();
  });

  it('can climb back toward the persisted preference, and honors autoQuality=0', () => {
    let state = declineQuality(declineQuality(initialAdaptive('high')));
    expect(state.effective).toBe('medium');
    state = inclineQuality(state);
    expect(state.effective).toBe('high');
    expect(state.autoLowered).toBe(false);
    expect(autoQualityEnabled('?autoQuality=0')).toBe(false);
    expect(autoQualityEnabled('?autoQuality=off')).toBe(false);
    expect(autoQualityEnabled('')).toBe(true);
    expect(scaledDpr([1, 2], 0.75)).toEqual([1, 1.5]);
  });
});
