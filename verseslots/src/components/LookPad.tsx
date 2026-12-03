import { useCallback, useEffect, useRef } from 'react';
import { clampPitch, lookInput } from '../lib/lookInput';

/**
 * Drag to look. On a touch screen the look zone is the right half of the display
 * so it does not fight the left-hand move stick. Desktop can drag the whole pad.
 */
export function LookPad() {
  const pointerId = useRef<number | null>(null);
  const lastX = useRef(0);
  const lastY = useRef(0);

  const end = useCallback(() => {
    pointerId.current = null;
  }, []);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (pointerId.current !== e.pointerId) return;
      lookInput.yaw -= (e.clientX - lastX.current) * 0.008;
      lookInput.pitch = clampPitch(lookInput.pitch - (e.clientY - lastY.current) * 0.006);
      lastX.current = e.clientX;
      lastY.current = e.clientY;
    };
    const onUp = (e: PointerEvent) => {
      if (pointerId.current !== e.pointerId) return;
      end();
    };
    addEventListener('pointermove', onMove);
    addEventListener('pointerup', onUp);
    addEventListener('pointercancel', onUp);
    return () => {
      removeEventListener('pointermove', onMove);
      removeEventListener('pointerup', onUp);
      removeEventListener('pointercancel', onUp);
    };
  }, [end]);

  return (
    <div
      data-testid="look-pad"
      aria-label="Drag to look. On a phone, drag the right side of the screen."
      onPointerDown={(e) => {
        if (pointerId.current != null) return;
        const touchy = e.pointerType === 'touch' || e.pointerType === 'pen';
        if (touchy && e.clientX < window.innerWidth * 0.48) return;
        pointerId.current = e.pointerId;
        lastX.current = e.clientX;
        lastY.current = e.clientY;
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 12,
        touchAction: 'none',
      }}
    />
  );
}
