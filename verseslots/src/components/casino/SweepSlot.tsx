import { useEffect, useMemo, useState } from 'react';
import {
  HIGH_ROLLER_STAKES,
  HGC_DISCLAIMER,
  SLOT_STAKES,
  formatGc,
  formatHgc,
  formatSc,
  slotById,
  userBalances,
  type BetRecord,
  type CascadeStep,
  type CoinCell,
  type FreeSpinRound,
  type OpenBonus,
  type OpenHold,
  type SlotGrid,
} from '@sweep';
import { demoAudio } from '../../lib/audio';
import { SlotGlyph } from '../slot/SlotGlyphs';
import { BetBadge } from './BetBadge';
import { PlinkoBoard } from './PlinkoBoard';
import { CurrencyBar } from './CurrencyBar';
import { useSweep } from './SweepProvider';

function isHold(value: BetRecord | OpenHold | OpenBonus | null): value is OpenHold {
  return Boolean(value && 'respinsLeft' in value);
}

function isBonus(value: BetRecord | OpenHold | OpenBonus | null): value is OpenBonus {
  return Boolean(value && 'kind' in value && (value.kind === 'plinko-drop' || value.kind === 'pick'));
}

function coinText(coin: CoinCell | null, currency: 'GC' | 'SC') {
  if (!coin) return undefined;
  if (coin.tier) return coin.tier.toUpperCase();
  return currency === 'SC' ? formatSc(coin.value) : formatGc(coin.value);
}

type SpinPublic = {
  grid?: SlotGrid;
  coins?: Array<CoinCell | null>;
  jackpotWon?: string | null;
  cascades?: CascadeStep[];
  finalGrid?: SlotGrid;
  freeSpins?: FreeSpinRound[];
  lineWins?: Array<{ line: number }>;
};

export function SweepSlot({ titleId, onBack }: { titleId: string; onBack: () => void }) {
  const sweep = useSweep();
  const snap = sweep.snap;
  const title = slotById(titleId);
  const [stake, setStake] = useState(20);
  const [grid, setGrid] = useState<SlotGrid | null>(null);
  const [coins, setCoins] = useState<Array<CoinCell | null>>([]);
  const [spinning, setSpinning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [stopped, setStopped] = useState(0);
  const [message, setMessage] = useState('Choose a stake and spin.');
  const [celebrate, setCelebrate] = useState(false);
  const [winCells, setWinCells] = useState<Set<string>>(new Set());
  const [popup, setPopup] = useState<string | null>(null);
  const [cascadeLabel, setCascadeLabel] = useState<string | null>(null);
  const [cascadePhase, setCascadePhase] = useState<'idle' | 'pulse' | 'pop' | 'drop'>('idle');
  const [gapCells, setGapCells] = useState<Set<string>>(new Set());
  const [clusterPay, setClusterPay] = useState<string | null>(null);
  const [bonusPath, setBonusPath] = useState<number[]>([]);
  const [bonusDropKey, setBonusDropKey] = useState('idle');
  const [spinTick, setSpinTick] = useState(0);

  const currency = snap?.profile.currency ?? 'GC';
  const hold = snap?.openHold && snap.openHold.titleId === titleId ? snap.openHold : null;
  const bonus = snap?.openBonus && snap.openBonus.titleId === titleId ? snap.openBonus : null;
  const stakes = (titleId === 'homo-elves' || slotById(titleId)?.kind === 'jackpot' ? HIGH_ROLLER_STAKES : SLOT_STAKES)[currency];
  const [speech, setSpeech] = useState<string | null>(null);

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

  useEffect(() => {
    if (!spinning) return;
    const id = window.setInterval(() => setSpinTick((tick) => tick + 1), 45);
    return () => window.clearInterval(id);
  }, [spinning]);

  useEffect(() => {
    if (bonus) {
      setGrid(bonus.grid);
      setMessage(bonus.kind === 'plinko-drop'
        ? `Plinko Drop Bonus. ${bonus.dropsLeft} ornament${bonus.dropsLeft === 1 ? '' : 's'} left.`
        : `Last Call. Pick ${bonus.picksLeft} more card${bonus.picksLeft === 1 ? '' : 's'}.`);
    }
  }, [bonus]);

  const meters = snap?.jackpots[currency];
  const balances = snap ? userBalances(snap.entries, snap.userId) : null;

  const shown = useMemo(() => {
    if (grid) return grid;
    if (!title) return [];
    return Array.from({ length: title.reels }, (_, reel) => Array.from({ length: title.rows }, (_, row) => title.symbols[(reel + row) % title.symbols.length].id));
  }, [grid, title]);

  if (!title || !snap) return null;

  const playCascade = async (steps: CascadeStep[], finalGrid: SlotGrid) => {
    for (const [index, step] of steps.entries()) {
      setGrid(step.grid);
      setWinCells(new Set(step.removed.map((cell) => `${cell.reel}:${cell.row}`)));
      setGapCells(new Set());
      setCascadePhase('pulse');
      setCascadeLabel(`Cascade ×${step.multiplier}`);
      setClusterPay(`+${currency === 'SC' ? formatSc(step.payout) : step.payout}`);
      setPopup(`+${currency === 'SC' ? formatSc(step.payout) : step.payout}`);
      await wait(350);
      setCascadePhase('pop');
      demoAudio.cascadePop();
      await wait(300);
      setWinCells(new Set());
      setGapCells(new Set(step.removed.map((cell) => `${cell.reel}:${cell.row}`)));
      setCascadePhase('drop');
      const nextGrid = steps[index + 1]?.grid ?? finalGrid;
      await wait(80);
      setGrid(nextGrid);
      demoAudio.reelStop();
      await wait(380);
      setGapCells(new Set());
      setClusterPay(null);
    }
    setGrid(finalGrid);
    setCascadePhase('idle');
    setCascadeLabel(null);
  };

  const play = () => {
    if (spinning || busy) return;
    const available = currency === 'SC'
      ? (balances?.scUnplayed ?? 0) + (balances?.scRedeemable ?? 0)
      : (balances?.gc ?? 0);
    if (!hold && !bonus && stake > available) {
      setMessage(currency === 'SC' ? 'Not enough Sweeps Coins for that stake.' : 'Not enough Gold Coins for that stake.');
      return;
    }
    demoAudio.spin();
    setSpinning(true);
    setBusy(true);
    setCelebrate(false);
    setPopup(null);
    setStopped(0);
    const reelCount = title.reels;
    for (let reel = 1; reel <= reelCount; reel++) {
      window.setTimeout(() => {
        setStopped(reel);
        demoAudio.reelStop();
      }, 280 + reel * 140);
    }
    window.setTimeout(() => {
      void (async () => {
        const result = hold ? sweep.respinHold() : sweep.playSlot(title.id, stake);
        setSpinning(false);
        if (!result) {
          setBusy(false);
          setMessage(sweep.notice || 'That spin did not go through.');
          return;
        }
        if (isHold(result)) {
          setGrid(result.grid);
          setCoins(result.coins);
          demoAudio.coinLock();
          setMessage(`Hold and win. ${result.respinsLeft} respin${result.respinsLeft === 1 ? '' : 's'} left.`);
          setBusy(false);
          return;
        }
        if (isBonus(result)) {
          const pub = result.publicSpin as SpinPublic;
          if (pub.grid) setGrid(pub.grid);
          if (pub.cascades?.length) await playCascade(pub.cascades, pub.finalGrid ?? result.grid);
          else setGrid(result.grid);
          setMessage(result.kind === 'plinko-drop'
            ? `Plinko Drop Bonus. ${result.dropsLeft} ornaments ready.`
            : 'Last Call. Pick three cards.');
          setBusy(false);
          return;
        }
        const pub = result.public as SpinPublic;
        if (pub.grid) setGrid(pub.grid);
        setCoins(pub.coins ?? []);
        if (pub.cascades?.length) await playCascade(pub.cascades, pub.finalGrid ?? pub.grid ?? []);
        if (pub.freeSpins?.length) {
          for (const [index, spin] of pub.freeSpins.entries()) {
            setMessage(`Free spin ${index + 1} of ${pub.freeSpins.length}.`);
            setGrid(spin.grid);
            await wait(280);
            if (spin.cascades.length) await playCascade(spin.cascades, spin.finalGrid);
            else setGrid(spin.finalGrid);
          }
        }
        setMessage(result.detail);
        if (title.id === 'homo-elves') {
          const line = result.payout > 0 ? 'Crown: The rail noticed. Keep the bags close.' : 'Gold: Quiet spin. The workshop stays open.';
          setSpeech(line);
          if (!demoAudio.muted && 'speechSynthesis' in window) {
            const utter = new SpeechSynthesisUtterance(line);
            utter.rate = 0.95;
            window.speechSynthesis.speak(utter);
          }
        }
        if (result.payout > 0) {
          setCelebrate(true);
          setPopup(`+${currency === 'SC' ? formatSc(result.payout) : result.payout}`);
          if (pub.jackpotWon) demoAudio.jackpot();
          else demoAudio.win();
        }
        setBusy(false);
      })();
    }, 280 + reelCount * 140 + 80);
  };

  const dropOrnament = () => {
    if (!bonus || bonus.kind !== 'plinko-drop' || spinning) return;
    const result = sweep.dropBonusBall();
    if (!result) return;
    const drops = 'drops' in result ? result.drops : [];
    const lastDrop = drops[drops.length - 1];
    if (lastDrop) {
      setBonusPath(lastDrop.path);
      setBonusDropKey(`${drops.length}-${lastDrop.bucket}`);
    }
    if ('payout' in result && !('dropsLeft' in result)) {
      setCelebrate(true);
      setPopup(`+${currency === 'SC' ? formatSc(result.payout) : result.payout}`);
      setMessage(result.detail);
      demoAudio.win();
    }
  };

  return (
    <div className={`sweep-slot ${celebrate ? 'celebrate' : ''}`} data-testid="sweep-slot" data-title={title.id} data-kind={title.kind} style={{ ['--slot-bg' as string]: title.palette.bg, ['--slot-trim' as string]: title.palette.trim, ['--slot-glow' as string]: title.palette.glow }}>
      <div className="sweep-slot-top">
        <button type="button" data-testid="slot-back" onClick={onBack}>Back to lobby</button>
        <strong>{title.name}</strong>
        <span data-testid="slot-balance">{currency === 'SC' ? `Sweeps ${formatSc((balances?.scUnplayed ?? 0) + (balances?.scRedeemable ?? 0))}` : formatHgc(balances?.gc ?? 0)}</span>
      </div>
      <CurrencyBar />
      <p className="sweep-slot-tag">{title.tagline}</p>
      {title.id === 'homo-elves' && (
        <div className="elf-showcase" data-testid="elf-showcase">
          {(['elf-gold', 'elf-emerald', 'elf-obsidian', 'elf-crown'] as const).map((id) => (
            <figure key={id}>
              <img src={`./assets/homo-elves/${id}.jpg`} alt={id} />
              <figcaption>{id.replace('elf-', '')} bag {snap.elfBags?.[id.replace('elf-', '') as 'gold'] ?? 0}/5</figcaption>
            </figure>
          ))}
          {speech && <p className="elf-speech" data-testid="elf-speech">{speech}</p>}
          <p className="hgc-disclaimer">{HGC_DISCLAIMER}</p>
        </div>
      )}
      {meters && (title.kind === 'jackpot' || title.kind === 'hold' || title.id === 'homo-elves') && (
        <div className="jackpot-rail" data-testid="jackpot-rail">
          {(['grand', 'major', 'minor', 'mini'] as const).map((tier) => (
            <div key={tier} data-testid={`jackpot-${tier}`}>
              <span>{tier}</span>
              <b>{currency === 'SC' ? formatSc(meters[tier]) : formatGc(meters[tier])}</b>
            </div>
          ))}
        </div>
      )}
      <div className={`slot-grid reels-${title.reels} rows-${title.rows} ${spinning ? 'spinning' : ''} cascade-${cascadePhase}`} data-testid="slot-grid" data-cascade-phase={cascadePhase}>
        {shown.map((column, reel) => (
          <div key={reel} className={`slot-reel ${spinning && stopped <= reel ? 'reel-spin' : 'reel-stop'} ${cascadePhase === 'drop' ? 'cascade-drop' : ''}`} style={{ animationDelay: `${reel * 40}ms` }}>
            {column.map((symbol, row) => {
              const index = reel * title.rows + row;
              const locked = coins[index];
              const win = winCells.has(`${reel}:${row}`);
              const gap = gapCells.has(`${reel}:${row}`);
              const spinningReel = spinning && stopped <= reel;
              const shownSymbol = spinningReel ? title.symbols[(spinTick + reel * 3 + row) % title.symbols.length].id : symbol;
              return (
                <div key={row} className={`slot-cell ${locked ? 'locked' : ''} ${win ? 'win-pop cascade-pulse' : ''} ${cascadePhase === 'pop' && win ? 'cascade-shatter' : ''} ${gap ? 'cascade-gap' : ''} ${cascadePhase === 'drop' ? 'cascade-land' : ''}`} data-locked={locked ? 'yes' : 'no'}>
                  {!gap && <SlotGlyph id={locked ? 'coin' : shownSymbol} size={title.rows === 1 ? 88 : title.rows === 5 ? 42 : 62} coinLabel={coinText(locked, currency)} />}
                  {locked && <span className="lock-tag">LOCKED</span>}
                  {win && clusterPay && <span className="cluster-pay">{clusterPay}</span>}
                </div>
              );
            })}
          </div>
        ))}
      </div>
      {cascadeLabel && <p className="cascade-label slam" data-testid="cascade-label">{cascadeLabel}</p>}
      {popup && <div className="win-popup" data-testid="win-popup">{popup}</div>}
      {hold && <p data-testid="hold-status" className="hold-status">Locked coins stay. A new coin resets respins to 3. A full grid awards Grand.</p>}
      {bonus?.kind === 'plinko-drop' && (
        <div className="bonus-panel" data-testid="elves-plinko-bonus">
          <p>Drop each ornament. The bounce follows the proven peg path into a multiplier, coin, or jackpot pocket.</p>
          <PlinkoBoard path={bonusPath} rows={8} bonus board="elves" dropKey={bonusDropKey} />
          <button type="button" data-testid="drop-ornament" onClick={dropOrnament} disabled={bonus.dropsLeft < 1}>Drop ornament · {bonus.dropsLeft} left</button>
        </div>
      )}
      {bonus?.kind === 'pick' && (
        <div className="bonus-panel" data-testid="regulars-pick-bonus">
          <p>Last Call. Pick three cards. Each card shows a stake multiple.</p>
          <div className="pick-grid">
            {bonus.picked.map((value, index) => (
              <button key={index} type="button" data-testid={`pick-card-${index}`} disabled={value != null || bonus.picksLeft < 1} onClick={() => {
                const result = sweep.pickBonusCell(index);
                if (result && 'payout' in result && !('picksLeft' in result)) {
                  setCelebrate(true);
                  setPopup(`+${currency === 'SC' ? formatSc(result.payout) : result.payout}`);
                  setMessage(result.detail);
                  demoAudio.win();
                }
              }}>
                {value == null ? 'Card' : `${value}×`}
              </button>
            ))}
          </div>
        </div>
      )}
      <p data-testid="slot-result" className="slot-result">{message}</p>
      <div className="slot-controls">
        <BetBadge stake={stake} currency={currency} chips={stakes} min={stakes[0]} max={stakes[stakes.length - 1]} step={stakes[0]} disabled={Boolean(hold) || Boolean(bonus) || spinning} onChange={setStake} />
        <select className="sr-only" data-testid="slot-stake" value={stake} onChange={(event) => setStake(Number(event.target.value))} disabled={Boolean(hold) || Boolean(bonus) || spinning}>
          {stakes.map((value) => <option key={value} value={value}>{currency === 'SC' ? `${formatSc(value)} SC` : formatHgc(value)}</option>)}
        </select>
        <button type="button" className="slot-spin" data-testid="slot-spin" disabled={spinning || busy || Boolean(bonus)} onClick={play}>
          {spinning || busy ? '…' : hold ? 'RESPIN' : 'SPIN'}
        </button>
      </div>
      <p className="slot-legal">Play uses the selected {currency === 'SC' ? 'Sweeps Coins' : 'Gold Coins'}. Wins credit that same balance. No purchase is necessary. A purchase does not change the odds.</p>
    </div>
  );
}

function wait(ms: number) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}
