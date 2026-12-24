import { useEffect, useMemo, useState } from 'react';
import {
  BET_TIERS,
  HGC_DISCLAIMER,
  formatHgc,
  formatSc,
  minStake,
  weekendWindow,
  type LoungeGameId,
  type PlinkoVariant,
} from '@sweep';
import { demoAudio } from '../../lib/audio';
import { PlinkoBoard } from './PlinkoBoard';
import { useSweep } from './SweepProvider';

const PLINKO_GAMES: Array<{ id: LoungeGameId; variant: PlinkoVariant; name: string; blurb: string }> = [
  { id: 'classic-gold-plinko', variant: 'classic', name: 'Classic Gold Plinko', blurb: 'One gold ball, twelve quiet rows.' },
  { id: 'twin-split-plinko', variant: 'twin-split', name: 'Twin-Split Plinko', blurb: 'A splitter gate sends two live balls down together.' },
  { id: 'elves-plinko', variant: 'elves', name: 'Homo Elves Plinko Drop', blurb: 'Flagship drop into jackpot pockets.' },
  { id: 'crown-bumper-plinko', variant: 'crown', name: 'Crown Bumper Plinko', blurb: 'Gold bumpers ricochet and lift the multiplier.' },
  { id: 'velvet-jackpot-plinko', variant: 'velvet', name: 'Velvet Jackpot Plinko', blurb: 'Edge buckets can open Mini, Minor, Major, or Grand.' },
  { id: 'turbo-rain-plinko', variant: 'turbo', name: 'Turbo Rain Plinko', blurb: 'Five balls rain down in one drop.' },
];

export function LoungeHub({ lane }: { lane: 'plinko' | 'comedy' | 'bingo' | 'blackjack' | 'scratch' | 'penny' | 'race' | 'legal' }) {
  const sweep = useSweep();
  const snap = sweep.snap;
  const currency = snap?.profile.currency ?? 'GC';
  const [stake, setStake] = useState(currency === 'SC' ? 10 : 10);
  const [boost, setBoost] = useState(false);
  const [cards, setCards] = useState(1);
  const [message, setMessage] = useState('Pick a table.');
  const [paths, setPaths] = useState<number[][]>([]);
  const [scratch, setScratch] = useState<string[] | null>(null);
  const [revealed, setRevealed] = useState(0);
  const [grid, setGrid] = useState<string[] | null>(null);
  const race = useMemo(() => weekendWindow(Date.now()), []);

  useEffect(() => {
    setPaths([]);
    setScratch(null);
    setGrid(null);
    setMessage('Pick a table.');
  }, [lane]);

  if (!snap) return null;

  const play = (game: LoungeGameId, extra: { variant?: PlinkoVariant; cards?: number; action?: 'stand' | 'hit'; comedy?: 'snail' | 'brunch' | 'groupchat' } = {}) => {
    const min = minStake(game, currency);
    const useStake = Math.max(stake, min);
    demoAudio.spin();
    const result = sweep.playLounge(game, useStake, { ...extra, boost });
    if (!result) {
      setMessage(sweep.notice || 'That play did not go through.');
      return;
    }
    const pub = result.public as { balls?: Array<{ path: number[] }>; cells?: string[]; calls?: number[]; player?: string[]; dealer?: string[]; grid?: string[]; reels?: string[] };
    if (pub.balls) setPaths(pub.balls.map((ball) => ball.path));
    else setPaths([]);
    if (pub.cells) {
      setScratch(pub.cells);
      setRevealed(0);
    }
    if (pub.grid || pub.reels) setGrid(pub.grid ?? pub.reels ?? null);
    setMessage(result.detail);
    if (result.payout > 0) demoAudio.win();
  };

  return (
    <section className="vault-card vault-span lounge-hub" data-testid={`lounge-${lane}`}>
      <p className="hgc-disclaimer">{HGC_DISCLAIMER}</p>
      <label>Stake ({currency === 'SC' ? 'Sweeps cents' : 'HGC'})
        <input data-testid="lounge-stake" type="number" min={1} value={stake} onChange={(event) => setStake(Number(event.target.value))} />
      </label>
      <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <input data-testid="pool-boost" type="checkbox" checked={boost} onChange={(event) => setBoost(event.target.checked)} />
        +0.10 SC / +100 HGC Pool Boost
      </label>

      {lane === 'plinko' && (
        <div className="lounge-grid">
          {PLINKO_GAMES.map((game) => (
            <button key={game.id} type="button" data-testid={`play-${game.id}`} onClick={() => play(game.id, { variant: game.variant })}>
              <b>{game.name}</b>
              <span>{game.blurb} Min {currency === 'SC' ? formatSc(minStake(game.id, 'SC')) : formatHgc(minStake(game.id, 'GC'))}.</span>
            </button>
          ))}
          {paths.map((path, index) => <PlinkoBoard key={`${path.join('')}-${index}`} path={path} rows={Math.max(path.length, 8)} dropKey={`${index}-${path.join('')}`} bonus={false} />)}
        </div>
      )}

      {lane === 'comedy' && (
        <div className="lounge-grid">
          <p>Comedy Corner. The snail stays in this room.</p>
          <button type="button" data-testid="play-comedy-snail" onClick={() => play('comedy-snail', { comedy: 'snail' })}>Groovy Cloud Snail</button>
          <button type="button" data-testid="play-comedy-brunch" onClick={() => play('comedy-brunch', { comedy: 'brunch' })}>Bottomless Wait</button>
          <button type="button" data-testid="play-comedy-groupchat" onClick={() => play('comedy-groupchat', { comedy: 'groupchat' })}>Seen at 1:14</button>
          {grid && <div className="scratch-grid" data-testid="comedy-grid">{grid.map((cell, index) => <span key={`${cell}-${index}`}>{cell}</span>)}</div>}
        </div>
      )}

      {lane === 'bingo' && (
        <div>
          <p>HOMO Luxury Bingo Lounge. Elves call the cage. 1 to 4 cards.</p>
          <label>Cards
            <input data-testid="bingo-cards" type="number" min={1} max={4} value={cards} onChange={(event) => setCards(Number(event.target.value))} />
          </label>
          <button type="button" data-testid="play-bingo" onClick={() => play('bingo', { cards })}>Call the hall</button>
        </div>
      )}

      {lane === 'blackjack' && (
        <div className="lounge-grid">
          <button type="button" data-testid="play-blackjack-stand" onClick={() => play('blackjack', { action: 'stand' })}>Deal and stand</button>
          <button type="button" data-testid="play-blackjack-hit" onClick={() => play('blackjack', { action: 'hit' })}>Deal and hit</button>
        </div>
      )}

      {(lane === 'scratch' || lane === 'penny') && (
        <div className="lounge-grid">
          {lane === 'penny' && <p className="penny-arch">1¢ PENNY SLOTS · Copper and Gold Lounge</p>}
          {lane === 'penny' && <button type="button" data-testid="play-penny-slots" onClick={() => play('penny-slots')}>Penny Classic Slots</button>}
          {lane === 'penny' && grid && <div className="scratch-grid" data-testid="penny-reels">{grid.map((cell, index) => <span key={`${cell}-${index}`}>{cell}</span>)}</div>}
          {lane === 'penny' && <button type="button" data-testid="play-penny-plinko" onClick={() => play('penny-plinko', { variant: 'penny' })}>Penny Plinko</button>}
          <button type="button" data-testid="play-scratch" onClick={() => play('penny-scratch')}>Instant Gold Scratch-Off</button>
          {scratch && (
            <div className="scratch-grid" data-testid="scratch-grid">
              {scratch.map((cell, index) => (
                <button key={`${cell}-${index}`} type="button" onClick={() => { setRevealed((n) => Math.max(n, index + 1)); demoAudio.cascadePop(); }}>
                  {index < revealed ? cell : '✦'}
                </button>
              ))}
            </div>
          )}
          {paths.map((path, index) => <PlinkoBoard key={`penny-${index}`} path={path} rows={8} dropKey={`penny-${path.join('')}`} />)}
        </div>
      )}

      {lane === 'race' && (
        <div>
          <p>Weekend Race and Golden Raffle. {race.open ? 'The 48-hour window is open.' : 'The next weekend window is on the clock.'}</p>
          <p data-testid="raffle-tickets">Tickets on this device: {snap.raffleTickets}</p>
          <button type="button" data-testid="join-race" onClick={() => { sweep.joinWeekendRace(); setMessage('You joined the weekend race. A Golden Raffle ticket is on this device.'); }}>Join the race</button>
          <button type="button" data-testid="amoe-raffle" onClick={sweep.claimAmoeRaffle}>Mail-in raffle entry</button>
          <p>No purchase necessary. Mail-in entry uses the same raffle lane as play.</p>
        </div>
      )}

      {lane === 'legal' && (
        <div data-testid="legal-shield">
          <p>18+ , and 21+ where the house list requires it. Restricted states stay closed.</p>
          <p>Official Sweepstakes Rules: no purchase necessary. Mail-in free entry is on the Desk.</p>
          <p>Responsible play: cool-off and self-exclusion stay on the Desk. KYC is required before a redemption review. A payout provider is not connected.</p>
        </div>
      )}

      <p data-testid="lounge-result">{message}</p>
      <p style={{ fontSize: 12 }}>{BET_TIERS.penny.label} stays on the three penny games. Other floors keep their own minimums.</p>
    </section>
  );
}
