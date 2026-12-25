import { describe, expect, it } from 'vitest';
import { wishVector } from './district';
import { stickToMove } from './moveInput';

describe('analog stick', () => {
  it('maps stick up to forward away from the camera at yaw 0', () => {
    const stick = stickToMove(0, -40, 32);
    expect(stick.z).toBeLessThan(0);
    const wish = wishVector(stick.x, stick.z, 0);
    expect(wish.dx).toBeCloseTo(0);
    expect(wish.dz).toBeLessThan(0);
  });

  it('maps stick down, left, and right to camera-relative back, left, and right', () => {
    const down = wishVector(0, stickToMove(0, 40, 32).z, 0);
    const left = wishVector(stickToMove(-40, 0, 32).x, 0, 0);
    const right = wishVector(stickToMove(40, 0, 32).x, 0, 0);
    expect(down.dz).toBeGreaterThan(0);
    expect(left.dx).toBeLessThan(0);
    expect(right.dx).toBeGreaterThan(0);
  });
});
