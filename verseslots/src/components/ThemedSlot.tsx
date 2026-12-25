import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { DEMO_STAKE } from '../lib/slotMath';
import { drawThemed, nearMiss, resolveThemed, type ThemedMachine } from '../lib/themedSlots';
import { ThemedGlyph } from './slot/ThemedSymbols';
import { BetBadge } from './casino/BetBadge';

export type SlotFx = 'full' | 'lite' | 'off';

const prefersReduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const RAINBOW = ['#e40303', '#ff8c00', '#ffed00', '#008026', '#004dff', '#750787'];

/**
 * A themed demo cabinet: reel blur + eased stops, anticipation on near misses,
 * win celebrations (confetti / gold coins / disco sweep), a bulb light chase and an idle attract mode.
 * Motion is off under prefers-reduced-motion; particle counts follow the quality tier.
 */
export function ThemedSlot({ machine, credits, epoch, fx, onSpend, onPayout, onClose }: {
  machine: ThemedMachine;
  credits: number;
  epoch: number;
  fx: SlotFx;
  onSpend: () => void;
  onPayout: (amount: number) => void;
  onClose: () => void;
}) {
  const ids = machine.symbols.map((s) => s.id);
  const [reels, setReels] = useState<[string, string, string]>([ids[0], ids[1], ids[2 % ids.length]]);
  const [spinningReels, setSpinningReels] = useState<[boolean, boolean, boolean]>([false, false, false]);
  const [anticipate, setAnticipate] = useState(false);
  const [result, setResult] = useState('Press spin. Stake is 1 house credit.');
  const [celebrate, setCelebrate] = useState(0);
  const [lastWin, setLastWin] = useState(0);
  const [idle, setIdle] = useState(false);
  const [reduced, setReduced] = useState(prefersReduced);
  const busy = useRef(false);
  const epochRef = useRef(epoch);
  epochRef.current = epoch;
  const effectiveFx: SlotFx = reduced ? 'off' : fx;
  const spinning = spinningReels.some(Boolean);

  useEffect(() => {
    if (typeof matchMedia === 'undefined') return;
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const on = () => setReduced(media.matches);
    media.addEventListener('change', on);
    return () => media.removeEventListener('change', on);
  }, []);

  // Idle attract mode after 6 s without a spin.
  useEffect(() => {
    if (spinning || effectiveFx === 'off') { setIdle(false); return; }
    const t = window.setTimeout(() => setIdle(true), 6000);
    return () => window.clearTimeout(t);
  }, [spinning, celebrate, effectiveFx]);

  const spin = () => {
    if (busy.current || credits < DEMO_STAKE) return;
    busy.current = true;
    setIdle(false);
    const seen = epochRef.current;
    onSpend();
    const final: [string, string, string] = [drawThemed(machine), drawThemed(machine), drawThemed(machine)];
    const tease = nearMiss(machine, final[0], final[1]);
    setResult('Spinning…');
    setLastWin(0);
    if (effectiveFx === 'off') {
      window.setTimeout(() => finish(final, seen), 160);
      return;
    }
    setSpinningReels([true, true, true]);
    const ticker = window.setInterval(() => {
      setReels((prev) => prev.map((v, i) => (stopped[i] ? v : drawThemed(machine))) as [string, string, string]);
    }, 70);
    const stopped = [false, false, false];
    const stops = [700, 1000, tease ? 2100 : 1300];
    stops.forEach((ms, i) => {
      window.setTimeout(() => {
        stopped[i] = true;
        setReels((prev) => { const n = [...prev] as [string, string, string]; n[i] = final[i]; return n; });
        setSpinningReels((prev) => { const n = [...prev] as [boolean, boolean, boolean]; n[i] = false; return n; });
        if (i === 1 && tease) setAnticipate(true);
        if (i === 2) {
          window.clearInterval(ticker);
          setAnticipate(false);
          finish(final, seen);
        }
      }, ms);
    });
  };

  const finish = (final: [string, string, string], seen: number) => {
    busy.current = false;
    setReels(final);
    if (epochRef.current !== seen) { setResult('Reset. That spin was discarded.'); return; }
    const r = resolveThemed(machine, final);
    setResult(r.amount > 0 ? `House win +${r.amount} house credits. ${r.detail}` : 'No win');
    if (r.amount > 0) {
      onPayout(r.amount);
      setLastWin(r.amount);
      setCelebrate((c) => c + 1);
    }
  };

  const particles = useMemo(() => {
    const n = effectiveFx === 'full' ? 42 : effectiveFx === 'lite' ? 16 : 0;
    return Array.from({ length: n }, (_, i) => ({
      left: (i * 37) % 100,
      delay: ((i * 53) % 60) / 100,
      dur: 1.1 + ((i * 29) % 70) / 100,
      color: machine.celebration === 'rainbow' ? RAINBOW[i % 6] : machine.celebration === 'coins' ? (i % 3 ? '#E0C36A' : '#D4AF37') : (i % 2 ? '#b48aff' : '#E8B8C8'),
      round: machine.celebration === 'coins',
      drift: ((i * 17) % 40) - 20,
    }));
  }, [effectiveFx, machine.celebration]);

  const p = machine.palette;
  const bulbs = effectiveFx === 'full' ? 18 : effectiveFx === 'lite' ? 10 : 0;
  const celebrating = lastWin > 0 && effectiveFx !== 'off';

  const shell: CSSProperties = {
    position: 'fixed', inset: 0, zIndex: 60, display: 'grid', placeItems: 'center', overflow: 'auto', padding: '40px 8px 52px',
    background: `radial-gradient(90% 70% at 50% 10%, ${p.glow}33, ${p.bg} 70%)`, color: p.text, fontFamily: 'system-ui, sans-serif',
  };
  return (
    <div style={shell} data-testid="themed-slot" data-machine={machine.id} data-fx={effectiveFx} data-idle={idle ? 'yes' : 'no'} data-celebrate={celebrating ? 'yes' : 'no'} data-anticipate={anticipate ? 'yes' : 'no'}>
      <style>{`
        @keyframes ts-blur { 0% { transform: translateY(-40%); } 100% { transform: translateY(40%); } }
        @keyframes ts-land { 0% { transform: translateY(-18%); } 60% { transform: translateY(6%); } 100% { transform: translateY(0); } }
        @keyframes ts-chase { 0%, 100% { opacity: 0.25; } 50% { opacity: 1; } }
        @keyframes ts-fall { 0% { transform: translate(0,-10vh) rotate(0); opacity: 1; } 100% { transform: translate(var(--dx), 95vh) rotate(540deg); opacity: 0.2; } }
        @keyframes ts-sweep { 0% { transform: translateX(-120%); } 100% { transform: translateX(120%); } }
        @keyframes ts-pulse { 0%,100% { box-shadow: 0 0 10px var(--glow); } 50% { box-shadow: 0 0 34px var(--glow), 0 0 4px #fff inset; } }
        @keyframes ts-idle { 0%,100% { filter: brightness(1); } 50% { filter: brightness(1.35) saturate(1.2); } }
        .ts-cab { position: relative; width: min(94vw, 520px); padding: 16px 14px 14px; border-radius: 22px; border: 3px solid ${p.trim};
          background: linear-gradient(180deg, #000a, ${p.bg}); box-shadow: 0 0 0 1px #0008, 0 20px 50px #000c; --glow: ${p.glow}; }
        .ts-cab.anticipate { animation: ts-pulse 0.5s ease-in-out infinite; }
        .ts-reels { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin: 10px 0; }
        .ts-reel { position: relative; height: 112px; overflow: hidden; border-radius: 12px; background: linear-gradient(180deg, #000, #1a1520 30%, #1a1520 70%, #000);
          border: 2px solid ${p.trim}88; display: grid; place-items: center; }
        .ts-reel.spin > div { animation: ts-blur 0.12s linear infinite; filter: blur(3px); }
        .ts-reel.landed > div { animation: ts-land 0.32s cubic-bezier(.2,1.4,.4,1); }
        .ts-reel.hot { box-shadow: 0 0 16px ${p.glow}; border-color: ${p.glow}; }
        .ts-bulb { position: absolute; width: 8px; height: 8px; border-radius: 50%; background: ${p.trim}; box-shadow: 0 0 8px ${p.glow}; animation: ts-chase 0.9s infinite; }
        .ts-cab.idle .ts-title { animation: ts-idle 1.6s ease-in-out infinite; }
        .ts-confetti { position: fixed; top: 0; width: 9px; height: 14px; pointer-events: none; animation: ts-fall var(--dur) ease-in forwards; z-index: 61; }
        .ts-sweep { position: absolute; inset: 0; border-radius: 20px; overflow: hidden; pointer-events: none; }
        .ts-sweep::after { content: ''; position: absolute; inset: 0; background: linear-gradient(100deg, transparent 20%, ${machine.celebration === 'rainbow' ? RAINBOW.map((c) => c + '66').join(',') : p.glow + '88'}, transparent 80%); animation: ts-sweep 1.1s ease-out 2; }
        .ts-btn { min-height: 48px; border-radius: 12px; border: 2px solid ${p.trim}; background: #0B0B10; color: ${p.text}; padding: 8px 14px; font-size: 15px; }
        .ts-spin { width: 100%; font-weight: 700; letter-spacing: 1px; background: linear-gradient(180deg, ${p.trim}, #6b5418); color: #0B0B10; }
        .ts-spin:disabled { opacity: 0.55; }
      `}</style>
      {celebrating && particles.map((q, i) => (
        <span key={`${celebrate}-${i}`} className="ts-confetti" aria-hidden
          style={{ left: `${q.left}%`, background: q.color, borderRadius: q.round ? '50%' : 2, width: q.round ? 12 : 8, height: q.round ? 12 : 14, animationDelay: `${q.delay}s`, ['--dur' as string]: `${q.dur}s`, ['--dx' as string]: `${q.drift}vw` }} />
      ))}
      <div className={`ts-cab ${anticipate ? 'anticipate' : ''} ${idle ? 'idle' : ''}`}>
        {Array.from({ length: bulbs }, (_, i) => {
          const t = i / bulbs;
          const pos: CSSProperties = t < 0.5 ? { top: -5, left: `${4 + t * 2 * 92}%` } : { bottom: -5, left: `${4 + (t - 0.5) * 2 * 92}%` };
          return <span key={i} className="ts-bulb" aria-hidden style={{ ...pos, animationDelay: `${(i % 6) * 0.15}s`, animationDuration: idle || celebrating ? '0.45s' : '0.9s' }} />;
        })}
        {celebrating && <div className="ts-sweep" aria-hidden />}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <button type="button" className="ts-btn" data-testid="close-slot" onClick={onClose}>Back to the lounge</button>
          <span data-testid="credits" style={{ border: `1px solid ${p.trim}`, borderRadius: 999, padding: '4px 10px', fontWeight: 600 }}>HOUSE CREDITS: {credits}</span>
        </div>
        <div className="ts-title" style={{ textAlign: 'center', marginTop: 10 }}>
          <div data-testid="slot-design" style={{ fontSize: 22, fontWeight: 800, color: p.trim, letterSpacing: 1 }}>{machine.name}</div>
          <div style={{ fontSize: 12, opacity: 0.85 }}>HOMOVERSE · {machine.tagline}</div>
        </div>
        <div className="ts-reels" data-testid="spin-reels" data-symbols={reels.join(',')}>
          {reels.map((id, i) => (
            <div key={i} className={`ts-reel ${spinningReels[i] ? 'spin' : 'landed'} ${anticipate && i === 2 ? 'hot' : ''}`}>
              <div key={spinningReels[i] ? 'spin' : `land-${id}-${celebrate}`}><ThemedGlyph id={id} size={80} /></div>
            </div>
          ))}
        </div>
        <div data-testid="spin-result" role="status" style={{ minHeight: 40, textAlign: 'center', fontWeight: lastWin ? 700 : 400, color: lastWin ? p.trim : p.text }}>{result}</div>
        <BetBadge stake={DEMO_STAKE} currency="HOUSE" min={1} max={1} disabled onChange={() => undefined} />
        <button type="button" className="ts-btn ts-spin" data-testid="spin-button" data-pressed={spinning || busy.current ? 'true' : 'false'} disabled={spinning || credits < DEMO_STAKE} onClick={spin}>
          {credits < DEMO_STAKE ? 'Out of house credits' : 'SPIN · 1 house credit'}
        </button>
        <details style={{ marginTop: 8, fontSize: 12 }} data-testid="paytable">
          <summary>Paytable (house credits, stake 1)</summary>
          <ul style={{ margin: '6px 0', paddingLeft: 18 }}>
            {machine.symbols.map((s) => <li key={s.id}>Three {s.label}: {machine.triple[s.id]}</li>)}
            {machine.wild && <li>Wild substitutes and doubles the line (max 20)</li>}
            {machine.pair && <li>Any two {machine.symbols.find((s) => s.id === machine.pair!.id)?.label}: {machine.pair.pays}</li>}
          </ul>
        </details>
        <p data-testid="disclaimer" style={{ fontSize: 11, margin: '8px 0 0', opacity: 0.85 }}>
          Lounge reels use the local lounge balance. The slots floor uses Gold Coins and Sweeps Coins.
        </p>
      </div>
    </div>
  );
}
