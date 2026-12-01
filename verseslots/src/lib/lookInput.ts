/** Camera yaw/pitch in radians. Yaw 0 looks toward -Z (down the promenade). Pitch 0 is level; positive looks up. */
export const PITCH_MIN = -0.62;
export const PITCH_MAX = 0.38;

export const lookInput = { yaw: 0, pitch: -0.1 };

export function clampPitch(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(PITCH_MAX, Math.max(PITCH_MIN, value));
}
