import { useEffect, useRef, useState } from 'react';
import {
  HOMO_ELVES_POCKETS,
  PLINKO_THEMES,
  gateRows,
  plinkoBoardMultipliers,
  plinkoPortal,
  type PlinkoBoardId,
  type PlinkoRisk,
  type PlinkoRows,
} from '@sweep';
import { demoAudio } from '../../lib/audio';
import { bucketCenter, interpolatePath, pegPosition, plinkoBoardHeight, plinkoLayout, plinkoWaypoints } from '../../lib/plinkoAnim';

type Spark = { x: number; y: number; vx: number; vy: number; life: number; color: string };
type DropChain = { path: number[]; drops?: Array<{ path: number[]; redrop: boolean; gateStack?: number }> };

export function PlinkoBoard({
  path,
  paths,
  rows,
  risk = 'medium',
  board = 'classic',
  stakeLabel,
  bonus = false,
  dropKey,
  stormBonusPath,
}: {
  path: number[];
  paths?: DropChain[];
  rows: number;
  risk?: PlinkoRisk;
  board?: PlinkoBoardId;
  stakeLabel?: string;
  bonus?: boolean;
  dropKey?: string;
  stormBonusPath?: number[];
}) {
  const host = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [landed, setLanded] = useState<number | null>(null);
  const theme = PLINKO_THEMES[board];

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
      : plinkoBoardMultipliers(board, (rows as PlinkoRows), risk).map((value) => `${value}`);
    const chains: DropChain[] = paths?.length ? paths : path.length ? [{ path }] : [];
    if (stormBonusPath?.length) chains.push({ path: stormBonusPath });
    const flashes = new Map<string, number>();
    const sparks: Spark[] = [];
    let raf = 0;
    let start = 0;
    const duration = Math.max(1400, rows * 160);
    const stagger = chains.length > 8 ? 28 : 90;
    setLanded(null);
    const portal = theme.bonus === 'redrop' ? plinkoPortal(rows) : null;
    const gates = theme.bonus === 'gates' ? gateRows(rows) : null;

    const drawBoard = (balls: Array<{ x: number; y: number; badge?: string; mega?: boolean }>, hitBucket: number | null, now: number) => {
      ctx.clearRect(0, 0, width, height);
      const bg = ctx.createLinearGradient(0, 0, 0, height);
      bg.addColorStop(0, bonus ? '#0d1a12' : theme.backdrop[0]);
      bg.addColorStop(1, theme.backdrop[1]);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      ctx.fillStyle = theme.rim;
      ctx.font = '700 13px Georgia, serif';
      ctx.textAlign = 'left';
      ctx.fillText(theme.emblem, 12, 16);
      if (theme.bonusLabel) {
        ctx.fillStyle = '#ffe08a';
        ctx.fillText(theme.bonusLabel, width - 62, 16);
      }

      if (gates) {
        for (const row of gates) {
          const peg = pegPosition(layout, row, Math.floor(row / 2));
          ctx.strokeStyle = theme.peg;
          ctx.lineWidth = 3;
          ctx.shadowColor = theme.ballGlow;
          ctx.shadowBlur = 12;
          ctx.beginPath();
          ctx.moveTo(peg.x - 18, peg.y);
          ctx.lineTo(peg.x + 18, peg.y);
          ctx.stroke();
          ctx.shadowBlur = 0;
        }
      }

      if (portal) {
        const peg = pegPosition(layout, portal.row, portal.col);
        const pulse = 10 + Math.sin(now / 180) * 4;
        ctx.strokeStyle = '#ffe08a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(peg.x, peg.y, pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(peg.x, peg.y, pulse + 6, 0, Math.PI * 2);
        ctx.stroke();
      }

      if (board === 'crown') {
        for (let row = 2; row < rows; row += 3) {
          const peg = pegPosition(layout, row, Math.floor(row / 2));
          ctx.fillStyle = '#c41e3a';
          ctx.beginPath();
          ctx.arc(peg.x + 10, peg.y, 6, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (board === 'twin-split') {
        ctx.strokeStyle = '#5ce1ff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(layout.originX - 16, 18);
        ctx.lineTo(layout.originX + 16, 18);
        ctx.stroke();
      }

      for (let row = 0; row < rows; row++) {
        for (let col = 0; col <= row; col++) {
          const peg = pegPosition(layout, row, col);
          const flash = flashes.get(`${row}:${col}`) ?? 0;
          const glow = Math.max(0, 1 - (now - flash) / 220);
          ctx.beginPath();
          ctx.arc(peg.x, peg.y, 4.2 + glow * 2.4, 0, Math.PI * 2);
          ctx.fillStyle = glow > 0 ? '#f6edd6' : theme.peg;
          ctx.shadowColor = theme.rim;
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
        ctx.fillStyle = hot ? theme.rim : '#1a1610';
        ctx.strokeStyle = theme.rim;
        ctx.lineWidth = hot ? 2.5 : 1;
        roundRect(ctx, center.x - w / 2, center.y - 16, w, 30, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = hot ? '#0b0b10' : '#f6edd6';
        ctx.font = `${w < 20 ? 7 : w < 28 ? 9 : 11}px Georgia, serif`;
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

      for (const ball of balls) {
        ctx.beginPath();
        ctx.arc(ball.x, ball.y, ball.mega ? 12 : bonus ? 9 : 8, 0, Math.PI * 2);
        ctx.fillStyle = ball.mega ? '#ffe08a' : theme.ball;
        ctx.shadowColor = theme.ballGlow;
        ctx.shadowBlur = 14;
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = theme.rim;
        ctx.lineWidth = 2;
        ctx.stroke();
        if (ball.badge) {
          ctx.fillStyle = '#ffe08a';
          ctx.font = '700 12px Georgia, serif';
          ctx.textAlign = 'center';
          ctx.fillText(ball.badge, ball.x, ball.y - 14);
        }
      }
    };

    const chainWaypoints = (chain: DropChain) => {
      const segments = chain.drops?.length ? chain.drops : [{ path: chain.path, redrop: false }];
      const points = [];
      for (const [index, segment] of segments.entries()) {
        const next = plinkoWaypoints(segment.path, layout);
        if (index > 0) {
          points.push({ x: layout.originX, y: layout.bucketY });
          points.push({ x: layout.originX, y: 8 });
        }
        points.push(...next);
      }
      return points;
    };

    const tick = (now: number) => {
      if (!start) start = now;
      const balls: Array<{ x: number; y: number; badge?: string; mega?: boolean }> = [];
      let doneCount = 0;
      let lastBucket: number | null = null;
      chains.forEach((chain, index) => {
        const localStart = start + index * stagger;
        const waypoints = chainWaypoints(chain);
        const t = Math.min(1, Math.max(0, (now - localStart) / duration));
        const pose = interpolatePath(waypoints, t);
        if (pose.impact && pose.pegRow != null && pose.pegCol != null) {
          const key = `${index}:${pose.pegRow}:${pose.pegCol}`;
          if (!flashes.has(key)) {
            flashes.set(key, now);
            if (chains.length < 12) demoAudio.pegHit();
            for (let i = 0; i < 5; i++) {
              sparks.push({
                x: pose.x,
                y: pose.y,
                vx: (Math.random() - 0.5) * 2.4,
                vy: -Math.random() * 2.2,
                life: 1,
                color: i % 2 ? theme.rim : theme.ball,
              });
            }
          }
        }
        const last = chain.drops?.[chain.drops.length - 1];
        const livePath = last?.path ?? chain.path;
        const bucket = livePath.reduce((sum, step) => sum + (step ? 1 : 0), 0);
        const stack = last?.gateStack ?? 1;
        balls.push({
          x: pose.x,
          y: pose.y,
          badge: stack > 1 ? `×${stack}` : undefined,
          mega: Boolean(stormBonusPath && index === chains.length - 1),
        });
        if (t >= 1) {
          doneCount += 1;
          lastBucket = bucket;
        }
      });
      for (const spark of sparks) {
        spark.x += spark.vx;
        spark.y += spark.vy;
        spark.vy += 0.08;
        spark.life -= 0.045;
      }
      const done = chains.length > 0 && doneCount === chains.length;
      drawBoard(balls, done ? lastBucket : null, now);
      if (done) {
        setLanded(lastBucket);
        demoAudio.bucketHit();
        if (stormBonusPath?.length) demoAudio.jackpot();
        return;
      }
      raf = requestAnimationFrame(tick);
    };

    drawBoard(chains.length ? [{ x: layout.originX, y: 8 }] : [], null, 0);
    if (chains.length) raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [path, paths, rows, risk, board, bonus, dropKey, stormBonusPath, theme]);

  return (
    <div ref={host} className={`plinko-board theme-${board}`} data-testid="plinko-board" data-board={board} data-rows={rows} data-risk={risk} data-landed={landed ?? ''}>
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
