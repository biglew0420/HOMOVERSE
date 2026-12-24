/** Deterministic Plinko waypoints. The visual ball follows the proven left/right path into the paying bucket. */

export type PlinkoPoint = { x: number; y: number; pegRow?: number; pegCol?: number; impact?: boolean };

export type PlinkoLayout = {
  width: number;
  height: number;
  rows: number;
  pegGapX: number;
  pegGapY: number;
  originX: number;
  originY: number;
  bucketY: number;
  bucketW: number;
};

export function plinkoBoardHeight(rows: number): number {
  const pegGapY = rows >= 16 ? 16 : rows >= 12 ? 18 : 22;
  return 22 + rows * pegGapY + 58;
}

export function plinkoLayout(width: number, height: number, rows: number): PlinkoLayout {
  const slots = rows + 1;
  const bucketW = Math.max(26, Math.min(72, (width - 12) / slots - 4));
  const pad = bucketW / 2 + 6;
  const usable = Math.max(120, width - pad * 2);
  const pegGapX = usable / rows;
  const pegGapY = rows >= 16 ? 16 : rows >= 12 ? 18 : 22;
  return {
    width,
    height,
    rows,
    pegGapX,
    pegGapY,
    originX: width / 2,
    originY: 22,
    bucketY: 22 + rows * pegGapY + 28,
    bucketW,
  };
}

export function pegPosition(layout: PlinkoLayout, row: number, col: number): { x: number; y: number } {
  return {
    x: layout.originX + (col - row / 2) * layout.pegGapX,
    y: layout.originY + row * layout.pegGapY,
  };
}

export function bucketCenter(layout: PlinkoLayout, bucket: number): { x: number; y: number } {
  const slots = layout.rows + 1;
  const span = layout.rows * layout.pegGapX;
  const left = layout.originX - span / 2;
  const width = span / Math.max(slots - 1, 1);
  return { x: left + bucket * width, y: layout.bucketY };
}

/** Build a bounce path that hits one peg per row and finishes in `bucket`. */
export function plinkoWaypoints(path: readonly number[], layout: PlinkoLayout): PlinkoPoint[] {
  const points: PlinkoPoint[] = [{ x: layout.originX, y: 8 }];
  let rights = 0;
  path.forEach((step, row) => {
    const col = rights;
    const peg = pegPosition(layout, row, col);
    points.push({ x: peg.x, y: peg.y - 8, pegRow: row, pegCol: col });
    points.push({ x: peg.x, y: peg.y, pegRow: row, pegCol: col, impact: true });
    rights += step ? 1 : 0;
    const nextX = peg.x + (step ? layout.pegGapX / 2 : -layout.pegGapX / 2);
    points.push({ x: nextX, y: peg.y + layout.pegGapY * 0.42, pegRow: row, pegCol: col });
  });
  const bucket = path.reduce((sum, step) => sum + (step ? 1 : 0), 0);
  const land = bucketCenter(layout, bucket);
  points.push({ x: land.x, y: land.y });
  return points;
}

export function interpolatePath(points: readonly PlinkoPoint[], t: number): PlinkoPoint {
  if (points.length === 0) return { x: 0, y: 0 };
  if (t <= 0) return points[0];
  if (t >= 1) return points[points.length - 1];
  const scaled = t * (points.length - 1);
  const index = Math.min(points.length - 2, Math.floor(scaled));
  const local = scaled - index;
  const a = points[index];
  const b = points[index + 1];
  const ease = local * local * (3 - 2 * local);
  const bounce = Math.sin(local * Math.PI) * (b.impact || a.impact ? 5 : 2);
  return {
    x: a.x + (b.x - a.x) * ease,
    y: a.y + (b.y - a.y) * ease - bounce,
    impact: local > 0.82 && Boolean(b.impact),
    pegRow: b.pegRow,
    pegCol: b.pegCol,
  };
}
