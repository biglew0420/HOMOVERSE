import { useState, type CSSProperties } from 'react';
import { theme } from '../lib/theme';
import type { LiveDuel } from '../lib/online';
import { demoAudio } from '../lib/audio';
import { thumbnailSrc } from '../lib/thumbnails';

const shell: CSSProperties = {
  position: 'fixed',
  inset: 0,
  zIndex: 70,
  background: `radial-gradient(80% 60% at 50% 0%, ${theme.dusk}, ${theme.black} 72%)`,
  color: theme.ivory,
  display: 'flex',
  flexDirection: 'column',
  padding: 'max(40px, calc(env(safe-area-inset-top) + 28px)) 16px 80px',
  gap: 12,
};

const button: CSSProperties = {
  minHeight: 44,
  background: theme.charcoal,
  color: theme.ivory,
  border: `1px solid ${theme.gold}`,
  borderRadius: 8,
  padding: '8px 12px',
};

export function IncomingChallengeModal({
  fromName,
  onAccept,
  onDecline,
}: {
  fromName: string;
  onAccept: () => void;
  onDecline: () => void;
}) {
  return (
    <div data-testid="incoming-challenge" style={{ position: 'fixed', inset: 0, zIndex: 75, background: '#0B0B10cc', display: 'grid', placeItems: 'center', padding: 16 }}>
      <div style={{ width: 'min(420px, 100%)', background: theme.black, border: `1px solid ${theme.gold}`, borderRadius: 16, padding: 16, display: 'grid', gap: 10 }}>
        <b style={{ color: theme.gold, letterSpacing: 1 }}>Incoming slot challenge</b>
        <p style={{ margin: 0 }}>{fromName} walked up and challenged you to a 5-spin slot duel.</p>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" data-testid="accept-challenge" style={button} onClick={() => { demoAudio.click(); onAccept(); }}>Accept</button>
          <button type="button" data-testid="decline-challenge" style={button} onClick={() => { demoAudio.click(); onDecline(); }}>Decline</button>
        </div>
      </div>
    </div>
  );
}

export function DuelArena({
  duel,
  playerId,
  onSpin,
  onClose,
}: {
  duel: LiveDuel;
  playerId: string;
  onSpin: () => Promise<void>;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const you = duel.challenger.id === playerId ? duel.challenger : duel.opponent;
  const them = duel.challenger.id === playerId ? duel.opponent : duel.challenger;
  const total = duel.spinsRequired * 2;
  const done = you.spins + them.spins;
  const finished = duel.status === 'complete';
  const winner = duel.winnerId === 'draw' ? 'Draw' : duel.winnerId === playerId ? 'You win' : duel.winnerId ? `${them.name} wins` : '';

  return (
    <div data-testid="duel-arena" style={shell}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <b style={{ color: theme.gold, letterSpacing: 1 }}>1v1 Slot Duel</b>
        {finished && <button type="button" data-testid="close-duel" style={button} onClick={onClose}>Back to the plaza</button>}
      </div>
      <div className="game-hero" data-testid="hero-duel-arena" style={{ maxWidth: 640 }}>
        <span className="game-card-art">
          <img src={thumbnailSrc('duel-arena')} alt="" width={640} height={360} />
          <span className="game-card-pill"><strong>1v1 Duel Arena</strong></span>
        </span>
      </div>
      <p style={{ margin: 0 }}>Five spins each on the same house reels. Scores sync live. Winner takes the progression XP.</p>
      <div data-testid="duel-progress" style={{ height: 10, borderRadius: 999, background: '#1a1612', border: `1px solid ${theme.gold}66`, overflow: 'hidden' }}>
        <div style={{ width: `${Math.round((done / total) * 100)}%`, height: '100%', background: `linear-gradient(90deg, ${theme.gold}, ${theme.goldBright})` }} />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <Seat title="You" name={you.name} score={you.score} spins={you.spins} required={duel.spinsRequired} last={you.lastSpin} />
        <Seat title="Rival" name={them.name} score={them.score} spins={them.spins} required={duel.spinsRequired} last={them.lastSpin} />
      </div>
      {!finished && (
        <button
          type="button"
          data-testid="duel-spin"
          style={{ ...button, background: theme.gold, color: theme.black, fontWeight: 700 }}
          disabled={busy || you.spins >= duel.spinsRequired}
          onClick={() => {
            setBusy(true);
            demoAudio.spin();
            void onSpin().finally(() => setBusy(false));
          }}
        >
          {you.spins >= duel.spinsRequired ? 'Waiting for rival…' : `Spin ${you.spins + 1} / ${duel.spinsRequired}`}
        </button>
      )}
      {finished && (
        <div data-testid="duel-winner" style={{ border: `1px solid ${theme.gold}`, borderRadius: 12, padding: 12 }}>
          <b style={{ color: theme.goldBright }}>{winner}</b>
          <div>Final score {you.score} – {them.score}. XP is added to your level progress.</div>
        </div>
      )}
    </div>
  );
}

function Seat({
  title,
  name,
  score,
  spins,
  required,
  last,
}: {
  title: string;
  name: string;
  score: number;
  spins: number;
  required: number;
  last: LiveDuel['challenger']['lastSpin'];
}) {
  return (
    <div style={{ border: `1px solid ${theme.gold}66`, borderRadius: 12, padding: 10, background: '#100e12' }}>
      <div style={{ color: theme.gold, fontSize: 12 }}>{title}</div>
      <b>{name}</b>
      <div>Score {score}</div>
      <div>{spins} / {required} spins</div>
      <div style={{ marginTop: 8, letterSpacing: 1 }}>{last ? last.reels.join(' · ') : 'Reels ready'}</div>
      <div style={{ fontSize: 12, opacity: 0.85 }}>{last?.detail ?? 'Waiting for a spin'}</div>
    </div>
  );
}
