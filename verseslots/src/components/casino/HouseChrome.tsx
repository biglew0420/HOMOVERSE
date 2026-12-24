import { useEffect, useState } from 'react';
import { formatHgc, formatSc } from '@sweep';
import { useHomov } from '../../hooks/useHomov';

type Pools = { GC: { jackpot: number; raffle: number; bingo: number }; SC: { jackpot: number; raffle: number; bingo: number } };

export function HouseChrome() {
  const homov = useHomov();
  const [pools, setPools] = useState<Pools | null>(null);
  const [auth, setAuth] = useState<{ google: boolean; apple: boolean; message: string } | null>(null);
  const [chat, setChat] = useState<Array<{ id: string; name: string; text: string }>>([]);
  const [line, setLine] = useState('');
  const [shareNote, setShareNote] = useState<string | null>(null);

  useEffect(() => {
    void fetch('/api/house?view=pools').then((res) => res.json()).then((json) => setPools(json.pools)).catch(() => undefined);
    void fetch('/api/house?view=auth').then((res) => res.json()).then(setAuth).catch(() => undefined);
    void fetch('/api/house?view=chat').then((res) => res.json()).then((json) => setChat(json.chat ?? [])).catch(() => undefined);
  }, []);

  return (
    <div className="house-chrome" data-testid="house-chrome">
      {pools && (
        <div className="pool-rail" data-testid="pool-rail">
          <span>Jackpot {formatHgc(pools.GC.jackpot)} · {formatSc(pools.SC.jackpot)} SC</span>
          <span>Raffle {formatHgc(pools.GC.raffle)} · {formatSc(pools.SC.raffle)} SC</span>
          <span>Bingo {formatHgc(pools.GC.bingo)} · {formatSc(pools.SC.bingo)} SC</span>
        </div>
      )}
      <div className="vault-actions">
        <button type="button" data-testid="homo-vip" onClick={() => void homov.connectWallet()}>
          {homov.member ? 'HOMO Black Card VIP' : 'HOMO VIP'}
        </button>
        <button type="button" data-testid="auth-google" disabled={!auth?.google}>
          {auth?.google ? 'Continue with Google' : 'Google sign-in ready when keys are set'}
        </button>
        <button type="button" data-testid="auth-apple" disabled={!auth?.apple}>
          {auth?.apple ? 'Continue with Apple' : 'Apple sign-in ready when keys are set'}
        </button>
        <button type="button" data-testid="share-home" onClick={() => {
          const text = 'HOMOVERSE social play';
          if (navigator.share) void navigator.share({ title: 'HOMOVERSE', text, url: window.location.href });
          else setShareNote('On iPhone: Share, then Add to Home Screen. On Android: menu, then Install app.');
        }}>Share / Add to Home Screen</button>
      </div>
      {shareNote && <p data-testid="share-note">{shareNote}</p>}
      {auth && <p style={{ fontSize: 12 }}>{auth.message} Guest play stays open.</p>}
      <div data-testid="lobby-chat">
        {chat.slice(-4).map((row) => <p key={row.id} style={{ margin: 0, fontSize: 12 }}>{row.name}: {row.text}</p>)}
        <form onSubmit={(event) => {
          event.preventDefault();
          void fetch('/api/house', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'chat', name: 'Guest', text: line }) })
            .then((res) => res.json())
            .then((json) => { if (json.chat) setChat(json.chat); setLine(''); });
        }}>
          <input data-testid="chat-input" value={line} onChange={(event) => setLine(event.target.value)} placeholder="Lobby chat" />
          <button type="submit">Send</button>
        </form>
      </div>
    </div>
  );
}
