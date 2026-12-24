import { useEffect, useMemo, useState } from 'react';
import { SLOT_STAKES, formatGc, formatSc, slotById, userBalances, type BetRecord, type CoinCell, type OpenHold, type SlotGrid } from '@sweep';
import { demoAudio } from '../../lib/audio';
import { SlotGlyph } from '../slot/SlotGlyphs';
import { useSweep } from './SweepProvider';

function isHold(value: BetRecord | OpenHold | null): value is OpenHold {
  return Boolean(value && 'respinsLeft' in value);
}

function coinText(coin: CoinCell | null, currency: 'GC' | 'SC') {
  if (!coin) return undefined;
  if (coin.tier) return coin.tier.toUpperCase();
  return currency === 'SC' ? formatSc(coin.value) : formatGc(coin.value);
}

export function SweepSlot({ titleId, onBack }: { titleId: string; onBack: () => void }) {
  const sweep = useSweep();
  const snap = sweep.snap;
  const title = slotById(titleId);
  const [stake, setStake] = useState(20);
  const [grid, setGrid] = useState<SlotGrid | null>(null);
  const [coins, setCoins] = useState<Array<CoinCell | null>>([]);
  const [spinning, setSpinning] = useState(false);
  const [message, setMessage] = useState('Choose a stake and spin.');
  const [celebrate, setCelebrate] = useState(false);

  const currency = snap?.profile.currency ?? 'GC';
  const hold = snap?.openHold && snap.openHold.titleId === titleId ? snap.openHold : null;
  const stakes = SLOT_STAKES[currency];

  useEffect(() => {
    if (!stakes.includes(stake)) setStake(stakes[0]);
  }, [currency, stake, stakes]);

  useEffect(() => {
    if (hold) {
      setGrid(hold.grid);
      setCoins(hold.coins);
      setMessage(`Hold and win. ${hold.respinsLeft} respin${hold.respinsLeft === 1 ? '' : 's'} left.`);
    }
  }, [hold]);

  const meters = snap?.jackpots[currency];
  const balances = snap ? userBalances(snap.entries, snap.userId) : null;

  const shown = useMemo(() => {
    if (grid) return grid;
    if (!title) return [];
    return Array.from({ length: title.reels }, (_, reel) => Array.from({ length: title.rows }, (_, row) => title.symbols[(reel + row) % title.symbols.length].id));
  }, [grid, title]);

  if (!title || !snap) return null;

  const play = () => {
    if (spinning) return;
    const available = currency === 'SC'
      ? (balances?.scUnplayed ?? 0) + (balances?.scRedeemable ?? 0)
      : (balances?.gc ?? 0);
    if (!hold && stake > available) {
      setMessage(currency === 'SC' ? 'Not enough Sweeps Coins for that stake.' : 'Not enough Gold Coins for that stake.');
      return;
    }
    demoAudio.spin();
    setSpinning(true);
    setCelebrate(false);
    window.setTimeout(() => {
      const result = hold ? sweep.respinHold() : sweep.playSlot(title.id, stake);
      demoAudio.reelStop();
      setSpinning(false);
      if (!result) {
        setMessage(sweep.notice || 'That spin did not go through.');
        return;
      }
      if (isHold(result)) {
        setGrid(result.grid);
        setCoins(result.coins);
        demoAudio.coinLock();
        setMessage(`Hold and win. ${result.respinsLeft} respin${result.respinsLeft === 1 ? '' : 's'} left.`);
        return;
      }
      const pub = result.public as { grid?: SlotGrid; coins?: Array<CoinCell | null>; jackpotWon?: string | null };
      if (pub.grid) setGrid(pub.grid);
      setCoins(pub.coins ?? []);
      setMessage(result.detail);
      if (result.payout > 0) {
        setCelebrate(true);
        if (pub.jackpotWon) demoAudio.jackpot();
        else demoAudio.win();
      }
    }, 700);
  };

  return (
    <div className={`sweep-slot ${celebrate ? 'celebrate' : ''}`} data-testid="sweep-slot" data-title={title.id} data-kind={title.kind} style={{ ['--slot-bg' as string]: title.palette.bg, ['--slot-trim' as string]: title.palette.trim, ['--slot-glow' as string]: title.palette.glow }}>
      <div className="sweep-slot-top">
        <button type="button" data-testid="slot-back" onClick={onBack}>Back to lobby</button>
        <strong>{title.name}</strong>
        <span data-testid="slot-balance">{currency === 'SC' ? `Sweeps ${formatSc((balances?.scUnplayed ?? 0) + (balances?.scRedeemable ?? 0))}` : `Gold ${formatGc(balances?.gc ?? 0)}`}</span>
      </div>
      <p className="sweep-slot-tag">{title.tagline}</p>
      {meters && (title.kind === 'jackpot' || title.kind === 'hold') && (
        <div className="jackpot-rail" data-testid="jackpot-rail">
          {(['grand', 'major', 'minor', 'mini'] as const).map((tier) => (
            <div key={tier} data-testid={`jackpot-${tier}`}>
              <span>{tier}</span>
              <b>{currency === 'SC' ? formatSc(meters[tier]) : formatGc(meters[tier])}</b>
            </div>
          ))}
        </div>
      )}
      <div className={`slot-grid reels-${title.reels} rows-${title.rows} ${spinning ? 'spinning' : ''}`} data-testid="slot-grid">
        {shown.map((column, reel) => (
          <div key={reel} className="slot-reel">
            {column.map((symbol, row) => {
              const index = reel * title.rows + row;
              const locked = coins[index];
              return (
                <div key={row} className={`slot-cell ${locked ? 'locked' : ''}`} data-locked={locked ? 'yes' : 'no'}>
                  <SlotGlyph id={locked ? 'coin' : symbol} size={title.rows === 1 ? 88 : 62} coinLabel={coinText(locked, currency)} />
                  {locked && <span className="lock-tag">LOCKED</span>}
                </div>
              );
            })}
          </div>
        ))}
      </div>
      {hold && <p data-testid="hold-status" className="hold-status">Locked coins stay. A new coin resets respins to 3. A full grid awards Grand.</p>}
      <p data-testid="slot-result" className="slot-result">{message}</p>
      <div className="slot-controls">
        <label>Stake
          <select data-testid="slot-stake" value={stake} onChange={(event) => setStake(Number(event.target.value))} disabled={Boolean(hold) || spinning}>
            {stakes.map((value) => <option key={value} value={value}>{currency === 'SC' ? `${formatSc(value)} SC` : `${value} GC`}</option>)}
          </select>
        </label>
        <button type="button" className="slot-spin" data-testid="slot-spin" disabled={spinning} onClick={play}>
          {spinning ? '…' : hold ? 'RESPIN' : 'SPIN'}
        </button>
      </div>
      <p className="slot-legal">Play uses the selected {currency === 'SC' ? 'Sweeps Coins' : 'Gold Coins'}. Wins credit that same balance. No purchase is necessary. A purchase does not change the odds.</p>
    </div>
  );
}
