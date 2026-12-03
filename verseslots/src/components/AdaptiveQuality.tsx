import { useRef } from 'react';
import { PerformanceMonitor } from '@react-three/drei';

type Props = {
  enabled: boolean;
  onDecline: () => void;
  onIncline: () => void;
  onFallback: () => void;
};

/** Drops or restores a quality step from inside the Canvas, using drei's sampler. */
export function AdaptiveQuality({ enabled, onDecline, onIncline, onFallback }: Props) {
  const decline = useRef(onDecline);
  const incline = useRef(onIncline);
  const fallback = useRef(onFallback);
  decline.current = onDecline;
  incline.current = onIncline;
  fallback.current = onFallback;
  if (!enabled) return null;
  return (
    <PerformanceMonitor
      iterations={12}
      ms={250}
      threshold={0.7}
      bounds={() => [24, 48]}
      flipflops={4}
      onDecline={() => decline.current()}
      onIncline={() => incline.current()}
      onFallback={() => fallback.current()}
    />
  );
}
