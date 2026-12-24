import { useEffect, useState, type CSSProperties } from 'react';
import { OUTFITS, OUTFIT_LABELS, outfitColors, type AvatarStyle } from '../lib/avatarStyle';
import { theme } from '../lib/theme';
import { demoAudio } from '../lib/audio';

const shell: CSSProperties = {
  position: 'fixed', inset: 0, zIndex: 60, display: 'flex', flexDirection: 'column', gap: 10, padding: 'max(40px, calc(env(safe-area-inset-top) + 32px)) 12px max(52px, calc(env(safe-area-inset-bottom) + 36px))',
  color: theme.ivory, fontFamily: 'system-ui, sans-serif', overflow: 'auto',
};
const btn: CSSProperties = { minHeight: 44, background: theme.charcoal, color: theme.ivory, border: `1px solid ${theme.gold}`, borderRadius: 10, padding: '8px 12px' };

/** Free dress-up boutique tied to the avatar outfit system. Saves locally with the rest of the demo state. */
export function DressUp({ avatar, onAvatar, onClose }: { avatar: AvatarStyle; onAvatar: (next: AvatarStyle) => void; onClose: () => void }) {
  return (
    <div style={{ ...shell, background: `radial-gradient(80% 60% at 50% 0%, ${theme.velvet}, ${theme.black} 75%)` }} data-testid="dress-up">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <strong style={{ color: theme.gold, fontSize: 18 }}>Maison Mirror · Dress-up</strong>
        <button type="button" style={btn} data-testid="close-dress-up" onClick={onClose}>Back</button>
      </div>
      <p style={{ margin: 0, fontSize: 13 }}>Pick a look. It applies to your man in the plaza right away and saves on this device only. Free, nothing for sale.</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: 10 }}>
        {OUTFITS.map((id) => {
          const c = outfitColors({ ...avatar, outfit: id });
          const on = avatar.outfit === id;
          return (
            <button key={id} type="button" data-testid={`outfit-${id}`} aria-pressed={on}
              onClick={() => { demoAudio.click(); onAvatar({ ...avatar, outfit: id }); }}
              style={{ ...btn, display: 'grid', gap: 6, justifyItems: 'center', padding: 10, borderWidth: on ? 2 : 1, boxShadow: on ? `0 0 14px ${theme.gold}88` : 'none' }}>
              <svg viewBox="0 0 60 90" width="54" height="80" aria-hidden>
                <circle cx="30" cy="12" r="9" fill="#c99a76" />
                <rect x="16" y="22" width="28" height="30" rx="8" fill={c.jacket} stroke={c.accent} strokeWidth="2" />
                <rect x="18" y="52" width="10" height="30" rx="4" fill={c.pants} />
                <rect x="32" y="52" width="10" height="30" rx="4" fill={c.pants} />
                <rect x="16" y="82" width="13" height="5" rx="2" fill={c.shoes} />
                <rect x="31" y="82" width="13" height="5" rx="2" fill={c.shoes} />
              </svg>
              <span>{OUTFIT_LABELS[id]}</span>
            </button>
          );
        })}
      </div>
      <div data-testid="dress-up-current" style={{ color: theme.gold }}>Wearing: {OUTFIT_LABELS[avatar.outfit]}</div>
      <div data-testid="outfit-turntable" style={{ width: 160, height: 160, margin: '8px auto', borderRadius: '50%', border: `1px solid ${theme.gold}`, background: `conic-gradient(from 40deg, #141210, ${outfitColors(avatar).accent}, #0b0b10)`, boxShadow: `0 0 28px ${theme.gold}66`, animation: 'spinTurn 8s linear infinite' }} />
      <p style={{ margin: 0, fontSize: 12, textAlign: 'center' }}>Studio rim-lit turntable. Velvet, leather, satin, and gold H trim read on the plaza man.</p>
    </div>
  );
}

const MOVES = ['Vogue arms', 'Two-step', 'Body roll', 'Spin and dip', 'Death drop (soft)', 'Shoulder shimmy'];

/** Free dance floor: a lit grid under a disco ball, pose buttons, no credits involved. */
export function DanceFloor({ onClose, reducedFx }: { onClose: () => void; reducedFx: boolean }) {
  const [move, setMove] = useState<string | null>(null);
  const [count, setCount] = useState(0);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (reducedFx) return;
    const id = window.setInterval(() => setTick((t) => t + 1), 420);
    return () => window.clearInterval(id);
  }, [reducedFx]);
  const colors = ['#e40303', '#ff8c00', '#ffed00', '#008026', '#004dff', '#750787', theme.gold];
  return (
    <div style={{ ...shell, background: '#07050a' }} data-testid="dance-floor">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <strong style={{ color: theme.gold, fontSize: 18 }}>Rainbow Arcade · Dance floor</strong>
        <button type="button" style={btn} data-testid="close-dance-floor" onClick={onClose}>Back</button>
      </div>
      <div aria-hidden style={{ alignSelf: 'center', width: 70, height: 70, borderRadius: '50%', background: 'radial-gradient(circle at 35% 35%, #fff, #b8b8c8 40%, #55556a)', boxShadow: `0 0 40px ${colors[tick % colors.length]}aa`, transform: `rotate(${tick * 18}deg)` }} />
      <div aria-hidden style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 4, perspective: 400, transform: 'rotateX(35deg)', margin: '0 auto', width: 'min(92vw, 520px)' }}>
        {Array.from({ length: 36 }, (_, i) => (
          <div key={i} style={{ height: 34, borderRadius: 4, background: colors[(i + tick + Math.floor(i / 6)) % colors.length], opacity: reducedFx ? 0.5 : ((i * 7 + tick) % 3 === 0 ? 0.95 : 0.35), transition: 'opacity 0.3s' }} />
        ))}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
        {MOVES.map((m) => (
          <button key={m} type="button" style={btn} data-testid="dance-move" onClick={() => { demoAudio.click(); setMove(m); setCount((c) => c + 1); }}>{m}</button>
        ))}
      </div>
      <div data-testid="dance-status" role="status" style={{ textAlign: 'center', color: theme.gold }}>
        {move ? `${move}! Moves tonight: ${count}` : 'Pick a move. Free play, nothing to win.'}
      </div>
    </div>
  );
}
