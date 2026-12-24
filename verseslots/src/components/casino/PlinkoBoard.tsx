import { useEffect, useRef, useState } from 'react';
import { HOMO_ELVES_POCKETS, plinkoMultipliers } from '@sweep';
import { demoAudio } from '../../lib/audio';
import { bucketCenter, interpolatePath, pegPosition, plinkoBoardHeight, plinkoLayout, plinkoWaypoints } from '../../lib/plinkoAnim';

type Spark = { x: number; y: number; vx: number; vy: number; life: number; color: string };

export function PlinkoBoard({
  path,
  rows,
  stakeLabel,
  bonus = false,
  dropKey,
}: {
  path: number[];
  rows: number;
  stakeLabel?: string;
  bonus?: boolean;
  dropKey?: string;
}) {
  const host = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [landed, setLanded] = useState<number | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const el = host.current;
    if (!canvas || !el) return;
    const width = Math.max(280, Math.floor(el.clientWidth || 640));
    const height = plinkoBoardHeight(rows);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = '100%';
    canvas.style.height = `${height}px`;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const layout = plinkoLayout(width, height, rows);
    const multipliers = bonus
      ? HOMO_ELVES_POCKETS.map((pocket) => pocket.label)
      : plinkoMultipliers(rows as 8 | 12 | 16, 0.97).map((value) => `${value}`);
    const waypoints = path.length ? plinkoWaypoints(path, layout) : [];
    const flashes = new Map<string, number>();
    const sparks: Spark[] = [];
    let raf = 0;
    let start = 0;
    const duration = Math.max(1400, rows * 160);
    setLanded(null);

    const drawBoard = (ball: { x: number; y: number } | null, hitBucket: number | null, now: number) => {
      ctx.clearRect(0, 0, width, height);
      const bg = ctx.createLinearGradient(0, 0, 0, height);
      bg.addColorStop(0, bonus ? '#0d1a12' : '#14120e');
      bg.addColorStop(1, '#0b0b10');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      for (let row = 0; row < rows; row++) {
        for (let col = 0; col <= row; col++) {
          const peg = pegPosition(layout, row, col);
          const flash = flashes.get(`${row}:${col}`) ?? 0;
          const glow = Math.max(0, 1 - (now - flash) / 220);
          ctx.beginPath();
          ctx.arc(peg.x, peg.y, 4.2 + glow * 2.4, 0, Math.PI * 2);
          ctx.fillStyle = glow > 0 ? '#f6edd6' : '#c9a45b';
          ctx.shadowColor = '#e0c36a';
          ctx.shadowBlur = 6 + glow * 16;
          ctx.fill();
          ctx.shadowBlur = 0;
        }
      }

      const slots = rows + 1;
      for (let bucket = 0; bucket < slots; bucket++) {
        const center = bucketCenter(layout, bucket);
        const w = layout.bucketW;
        const hot = hitBucket === bucket;
        ctx.fillStyle = hot ? '#e0c36a' : '#1a1610';
        ctx.strokeStyle = '#c9a45b';
        ctx.lineWidth = hot ? 2.5 : 1;
        roundRect(ctx, center.x - w / 2, center.y - 16, w, 30, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = hot ? '#0b0b10' : '#f6edd6';
        ctx.font = `${w < 28 ? 9 : 11}px Georgia, serif`;
        ctx.textAlign = 'center';
        ctx.fillText(multipliers[bucket] ?? '', center.x, center.y + 3);
      }

      for (const spark of sparks) {
        ctx.globalAlpha = Math.max(0, spark.life);
        ctx.fillStyle = spark.color;
        ctx.beginPath();
        ctx.arc(spark.x, spark.y, 2.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      if (ball) {
        ctx.beginPath();
        ctx.arc(ball.x, ball.y, bonus ? 9 : 8, 0, Math.PI * 2);
        ctx.fillStyle = bonus ? '#d64545' : '#f4eee2';
        ctx.shadowColor = bonus ? '#e0c36a' : '#fff6';
        ctx.shadowBlur = 14;
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#e0c36a';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    };

    const tick = (now: number) => {
      if (!start) start = now;
      const t = path.length ? Math.min(1, (now - start) / duration) : 1;
      const pose = path.length ? interpolatePath(waypoints, t) : null;
      if (pose?.impact && pose.pegRow != null && pose.pegCol != null) {
        const key = `${pose.pegRow}:${pose.pegCol}`;
        if (!flashes.has(key)) {
          flashes.set(key, now);
          demoAudio.pegHit();
          for (let i = 0; i < 7; i++) {
            sparks.push({
              x: pose.x,
              y: pose.y,
              vx: (Math.random() - 0.5) * 2.4,
              vy: -Math.random() * 2.2,
              life: 1,
              color: i % 2 ? '#e0c36a' : '#f4eee2',
            });
          }
        }
      }
      for (const spark of sparks) {
        spark.x += spark.vx;
        spark.y += spark.vy;
        spark.vy += 0.08;
        spark.life -= 0.045;
      }
      const bucket = path.reduce((sum, step) => sum + (step ? 1 : 0), 0);
      const done = path.length > 0 && t >= 1;
      drawBoard(pose, done ? bucket : null, now);
      if (done) {
        setLanded(bucket);
        demoAudio.bucketHit();
        return;
      }
      raf = requestAnimationFrame(tick);
    };

    drawBoard(path.length ? { x: layout.originX, y: 8 } : null, null, 0);
    if (path.length) raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [path, rows, bonus, dropKey]);

  return (
    <div ref={host} className="plinko-board" data-testid="plinko-board" data-landed={landed ?? ''}>
      <canvas ref={canvasRef} data-testid="plinko-canvas" />
      {stakeLabel && <p className="plinko-caption">{stakeLabel}</p>}
      {landed != null && <p className="plinko-hit" data-testid="plinko-landed">Bucket {landed} hit.</p>}
    </div>
  );
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
