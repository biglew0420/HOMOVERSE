/** Shared analog move vector. x/z in [-1, 1]. Joystick + WASD both write here. */
export const moveInput = { x: 0, z: 0, sprint: false };

export const SPRINT_MULT = 2;

/** Screen-space stick delta to camera-relative move axes. Up is forward (negative z). */
export function stickToMove(dx: number, dy: number, max: number): { x: number; z: number; knobX: number; knobY: number } {
  const len = Math.hypot(dx, dy) || 1;
  const clamped = Math.min(len, max);
  const knobX = (dx / len) * clamped;
  const knobY = (dy / len) * clamped;
  return {
    x: knobX / max,
    z: knobY / max,
    knobX,
    knobY,
  };
}
