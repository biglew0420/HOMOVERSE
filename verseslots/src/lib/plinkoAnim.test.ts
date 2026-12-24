import { describe, expect, it } from 'vitest';
import { bucketCenter, interpolatePath, plinkoBoardHeight, plinkoLayout, plinkoWaypoints } from './plinkoAnim';

describe('plinko animation path', () => {
  it('ends in the bucket counted by rightward steps', () => {
    const layout = plinkoLayout(640, 420, 8);
    const path = [0, 1, 0, 1, 0, 1, 0, 1];
    const points = plinkoWaypoints(path, layout);
    const end = points[points.length - 1];
    const start = interpolatePath(points, 0);
    const finish = interpolatePath(points, 1);
    expect(start.y).toBeLessThan(end.y);
    expect(finish.x).toBeCloseTo(end.x, 5);
    expect(path.reduce((sum, step) => sum + step, 0)).toBe(4);
  });

  it('records a peg impact on every row', () => {
    const layout = plinkoLayout(500, 380, 12);
    const path = Array.from({ length: 12 }, (_, i) => (i % 2) as 0 | 1);
    const impacts = plinkoWaypoints(path, layout).filter((point) => point.impact);
    expect(impacts).toHaveLength(12);
  });

  it('keeps edge buckets inside the canvas', () => {
    const layout = plinkoLayout(928, plinkoBoardHeight(8), 8);
    const first = bucketCenter(layout, 0);
    const last = bucketCenter(layout, 8);
    expect(first.x - layout.bucketW / 2).toBeGreaterThanOrEqual(0);
    expect(last.x + layout.bucketW / 2).toBeLessThanOrEqual(928);
    expect(layout.bucketY + 20).toBeLessThanOrEqual(plinkoBoardHeight(8));
  });
});
