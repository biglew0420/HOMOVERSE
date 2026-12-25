import { useEffect, useRef, useState } from 'react';
import { demoAudio } from '../../lib/audio';
import { SCRATCH_SYMBOL_SRC } from '../../lib/thumbnails';

type Particle = { x: number; y: number; vx: number; vy: number; life: number; hue: number };

export function ScratchTicket({
  face,
  cells,
  match,
  payout,
  onRevealed,
}: {
  face: string;
  cells: string[];
  match: string | null;
  payout: number;
  onRevealed?: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const drawing = useRef(false);
  const [cleared, setCleared] = useState(false);
  const [pop, setPop] = useState(false);
  const won = Boolean(match) && payout > 0;

  useEffect(() => {
    setCleared(false);
    setPop(false);
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const width = Math.max(280, Math.floor(wrap.clientWidth));
    const height = Math.round(width * 0.72);
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const foil = ctx.createLinearGradient(0, 0, width, height);
    foil.addColorStop(0, '#f4e4b3');
    foil.addColorStop(0.25, '#c9a45b');
    foil.addColorStop(0.5, '#fff4cc');
    foil.addColorStop(0.75, '#8a6d1f');
    foil.addColorStop(1, '#e0c36a');
    ctx.fillStyle = foil;
    ctx.fillRect(0, 0, width, height);
    ctx.globalAlpha = 0.28;
    for (let i = 0; i < 90; i++) {
      ctx.fillStyle = i % 2 ? '#fff8dc' : '#6b5418';
      ctx.fillRect((i * 47) % width, (i * 29) % height, 18, 2);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#3a2a10';
    ctx.font = '700 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SCRATCH THE GOLD FOIL', width / 2, height / 2);
  }, [cells, face]);

  const scratchAt = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas || cleared) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * canvas.width;
    const y = ((clientY - rect.top) / rect.height) * canvas.height;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(x, y, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    demoAudio.cascadePop();
    maybeFinish();
  };

  const scratchedRatio = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return 0;
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let clear = 0;
    for (let i = 3; i < data.length; i += 16) if (data[i] < 40) clear += 1;
    return clear / (data.length / 16);
  };

  const finish = () => {
    if (cleared) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    setCleared(true);
    onRevealed?.();
    if (won) {
      setPop(true);
      demoAudio.fanfare();
    }
  };

  const maybeFinish = () => {
    if (scratchedRatio() > 0.55) finish();
  };

  return (
    <div className={`scratch-ticket ${pop ? 'scratch-pop' : ''}`} data-testid="scratch-ticket" ref={wrapRef}>
      <img className="scratch-face" src={face} alt="" />
      <div className="scratch-symbols" data-testid="scratch-grid">
        {cells.map((cell, index) => (
          <span key={`${cell}-${index}`} className={match && cell === match ? 'scratch-hit' : ''}>
            <img src={SCRATCH_SYMBOL_SRC[cell] ?? SCRATCH_SYMBOL_SRC.STAR} alt={cell} />
          </span>
        ))}
      </div>
      {!cleared && (
        <canvas
          ref={canvasRef}
          className="scratch-foil"
          data-testid="scratch-foil"
          onPointerDown={(event) => {
            drawing.current = true;
            event.currentTarget.setPointerCapture(event.pointerId);
            scratchAt(event.clientX, event.clientY);
          }}
          onPointerMove={(event) => {
            if (drawing.current) scratchAt(event.clientX, event.clientY);
          }}
          onPointerUp={() => { drawing.current = false; }}
        />
      )}
      <div className="scratch-actions">
        <button type="button" data-testid="scratch-reveal-all" onClick={finish}>Reveal All</button>
      </div>
      {pop && <WinBurst />}
    </div>
  );
}

function WinBurst() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.width = canvas.clientWidth || 480;
    canvas.height = canvas.clientHeight || 280;
    const particles: Particle[] = Array.from({ length: 48 }, () => ({
      x: canvas.width / 2,
      y: canvas.height / 2,
      vx: (Math.random() - 0.5) * 8,
      vy: -Math.random() * 7 - 2,
      life: 1,
      hue: 42 + Math.random() * 18,
    }));
    let raf = 0;
    const tick = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.18;
        p.life -= 0.016;
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = `hsl(${p.hue} 80% 60%)`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (particles.some((p) => p.life > 0)) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <div className="scratch-burst" data-testid="scratch-win-burst" aria-hidden>
      <div className="scratch-glow" />
      <canvas ref={canvasRef} />
    </div>
  );
}
