import { useEffect, useRef } from 'react';
import { Application, Graphics, Text } from 'pixi.js';

export type GameScene =
  | { kind: 'dice'; label: string }
  | { kind: 'mines'; revealed: number[]; bustTile: number | null }
  | { kind: 'plinko'; path: number[] }
  | { kind: 'crash'; point: number; target: number };

export function GameCanvas({ scene }: { scene: GameScene }) {
  const host = useRef<HTMLDivElement>(null);
  const key = JSON.stringify(scene);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let dead = false;
    let app: Application | null = null;
    const width = Math.max(280, Math.floor(el.clientWidth || 640));
    const height = Math.max(220, Math.min(320, Math.floor(width * 0.42)));
    void (async () => {
      const next = new Application();
      await next.init({ width, height, background: '#0B0B10', antialias: true, resolution: Math.min(window.devicePixelRatio || 1, 2), autoDensity: true });
      if (dead) {
        next.destroy();
        return;
      }
      app = next;
      next.canvas.style.width = '100%';
      next.canvas.style.height = `${height}px`;
      el.replaceChildren(next.canvas);
      drawScene(next, scene, width, height);
    })().catch(() => {
      if (!dead && el) el.dataset.pixi = 'failed';
    });
    return () => {
      dead = true;
      app?.destroy();
    };
  }, [key]);

  return <div ref={host} data-testid="game-canvas" className="w-full overflow-hidden rounded-xl" style={{ width: '100%', minHeight: 220, border: '1px solid #C9A45B', borderRadius: 14, background: '#0B0B10', boxShadow: 'inset 0 0 40px #0008' }} />;
}

function drawScene(app: Application, scene: GameScene, width: number, height: number) {
  const g = new Graphics();
  app.stage.addChild(g);
  if (scene.kind === 'dice') {
    g.roundRect(width / 2 - 62, height / 2 - 62, 124, 124, 18).fill(0x14120e).stroke({ width: 3, color: 0xc9a45b });
    const label = new Text({ text: scene.label, style: { fill: '#E0C36A', fontSize: scene.label.length > 6 ? 22 : 28, fontFamily: 'Georgia, serif' } });
    label.anchor = 0.5;
    label.x = width / 2;
    label.y = height / 2;
    app.stage.addChild(label);
    return;
  }
  if (scene.kind === 'mines') {
    const size = Math.min(40, Math.floor((height - 36) / 5));
    const originX = width / 2 - (5 * size) / 2;
    const originY = (height - 5 * size) / 2;
    for (let i = 0; i < 25; i++) {
      const x = originX + (i % 5) * size;
      const y = originY + Math.floor(i / 5) * size;
      const revealed = scene.revealed.includes(i);
      const bust = scene.bustTile === i;
      g.roundRect(x, y, size - 5, size - 5, 5).fill(bust ? 0x3a2433 : revealed ? 0xc9a45b : 0x14120e).stroke({ width: 1, color: 0xe0c36a });
    }
    return;
  }
  if (scene.kind === 'plinko') {
    const rows = Math.max(scene.path.length, 8);
    const gapY = Math.min(18, (height - 36) / rows);
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col <= row; col++) {
        const x = width / 2 + (col - row / 2) * 18;
        const y = 22 + row * gapY;
        g.circle(x, y, 3).fill(0xc9a45b);
      }
    }
    let x = width / 2;
    scene.path.forEach((step, index) => {
      x += step ? 9 : -9;
      g.circle(x, 18 + index * gapY, 6).fill(0xf4eee2);
    });
    return;
  }
  const end = Math.min(scene.point, scene.target);
  const span = Math.max(scene.point, scene.target, 2);
  g.moveTo(24, height - 28);
  for (let i = 1; i <= 24; i++) {
    const t = i / 24;
    const mult = 1 + (end - 1) * t;
    g.lineTo(24 + t * (width - 48), height - 28 - ((mult - 1) / (span - 1 || 1)) * (height - 56));
  }
  g.stroke({ width: 3, color: 0xe0c36a });
  const caption = new Text({ text: `${end.toFixed(2)}×`, style: { fill: '#F4EEE2', fontSize: 20, fontFamily: 'Georgia, serif' } });
  caption.x = 24;
  caption.y = 16;
  app.stage.addChild(caption);
}
