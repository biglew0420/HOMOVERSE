import { useCallback, useEffect, useRef, useState } from 'react';
import { moveInput, stickToMove } from '../lib/moveInput';

const KNOB = 48;

type DockAction = {
  id: 'run' | 'duel' | 'slots' | 'shop';
  label: string;
  testid: string;
};

const ACTIONS: DockAction[] = [
  { id: 'duel', label: 'DUEL', testid: 'dock-duel' },
  { id: 'slots', label: 'SLOTS', testid: 'dock-slots' },
  { id: 'run', label: 'RUN', testid: 'dock-run' },
  { id: 'shop', label: 'SHOP', testid: 'dock-shop' },
];

/** Bottom-left stick with a dark action dock. Up walks away from the camera. */
export function TouchJoystick({
  disabled = false,
  size = 112,
  onDuel,
  onSlots,
  onShop,
}: {
  disabled?: boolean;
  size?: number;
  onDuel: () => void;
  onSlots: () => void;
  onShop: () => void;
}) {
  const base = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [sprint, setSprint] = useState(moveInput.sprint);
  const pointerId = useRef<number | null>(null);
  const max = (size - KNOB) / 2;
  const dock = size + 92;

  const setVec = useCallback((dx: number, dy: number) => {
    const next = stickToMove(dx, dy, max);
    setKnob({ x: next.knobX, y: next.knobY });
    moveInput.x = next.x;
    moveInput.z = next.z;
  }, [max]);

  const end = useCallback(() => {
    pointerId.current = null;
    setKnob({ x: 0, y: 0 });
    moveInput.x = 0;
    moveInput.z = 0;
  }, []);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (pointerId.current !== e.pointerId || !base.current) return;
      const r = base.current.getBoundingClientRect();
      setVec(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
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
  }, [end, setVec]);

  useEffect(() => {
    if (disabled) end();
  }, [disabled, end]);

  const press = (id: DockAction['id']) => {
    if (id === 'run') {
      moveInput.sprint = !moveInput.sprint;
      setSprint(moveInput.sprint);
      return;
    }
    if (id === 'duel') onDuel();
    if (id === 'slots') onSlots();
    if (id === 'shop') onShop();
  };

  return (
    <div
      data-testid="move-dock"
      style={{
        position: 'fixed',
        left: 'max(8px, env(safe-area-inset-left))',
        bottom: 'max(28px, calc(env(safe-area-inset-bottom) + 16px))',
        width: dock,
        height: dock,
        zIndex: 40,
        pointerEvents: 'none',
      }}
    >
      <div
        aria-hidden
        style={{
          position: 'absolute',
          inset: 0,
          borderRadius: '50%',
          background: 'radial-gradient(circle at 50% 50%, rgba(12,10,8,0.82), rgba(8,7,10,0.55) 62%, transparent 74%)',
          border: '1px solid rgba(212,175,55,0.28)',
          boxShadow: '0 0 24px rgba(0,0,0,0.45)',
        }}
      />
      {ACTIONS.map((action) => {
        const pos = action.id === 'duel'
          ? { left: '50%', top: 4, transform: 'translateX(-50%)' }
          : action.id === 'run'
            ? { left: '50%', bottom: 4, transform: 'translateX(-50%)' }
            : action.id === 'shop'
              ? { left: 4, top: '50%', transform: 'translateY(-50%)' }
              : { right: 4, top: '50%', transform: 'translateY(-50%)' };
        const active = action.id === 'run' && sprint;
        return (
          <button
            key={action.id}
            type="button"
            data-testid={action.testid}
            aria-pressed={action.id === 'run' ? sprint : undefined}
            disabled={disabled}
            onClick={() => press(action.id)}
            style={{
              position: 'absolute',
              ...pos,
              pointerEvents: 'auto',
              width: 46,
              height: 46,
              borderRadius: '50%',
              border: `1.5px solid ${active ? '#ffe08a' : 'rgba(212,175,55,0.7)'}`,
              background: active ? 'linear-gradient(180deg, #e0c36a, #6b5418)' : 'linear-gradient(180deg, #1a1610, #0b0b10)',
              color: active ? '#0b0b10' : '#f6edd6',
              fontSize: 10,
              fontWeight: 800,
              letterSpacing: 0.6,
              boxShadow: active ? '0 0 16px #e0c36a' : '0 0 8px rgba(0,0,0,0.4)',
              touchAction: 'manipulation',
            }}
          >
            {action.label}
          </button>
        );
      })}
      <div
        ref={base}
        data-testid="move-stick"
        onPointerDown={(e) => {
          if (disabled || pointerId.current != null) return;
          e.preventDefault();
          pointerId.current = e.pointerId;
          base.current?.setPointerCapture?.(e.pointerId);
          const r = e.currentTarget.getBoundingClientRect();
          setVec(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
        }}
        style={{
          position: 'absolute',
          left: '50%',
          top: '50%',
          width: size,
          height: size,
          marginLeft: -size / 2,
          marginTop: -size / 2,
          opacity: disabled ? 0.35 : 1,
          borderRadius: '50%',
          background: 'rgba(0,0,0,0.45)',
          border: '2px solid rgba(212,175,55,0.55)',
          touchAction: 'none',
          pointerEvents: 'auto',
          userSelect: 'none',
        }}
        aria-label="Move joystick"
      >
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: '50%',
            width: KNOB,
            height: KNOB,
            marginLeft: -KNOB / 2 + knob.x,
            marginTop: -KNOB / 2 + knob.y,
            borderRadius: '50%',
            background: sprint ? 'rgba(255,224,138,0.95)' : 'rgba(212,175,55,0.85)',
            boxShadow: sprint ? '0 0 14px #e0c36a' : 'none',
            pointerEvents: 'none',
          }}
        />
      </div>
    </div>
  );
}
