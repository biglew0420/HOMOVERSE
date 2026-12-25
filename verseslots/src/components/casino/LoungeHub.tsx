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
import { SCRATCH_TICKETS } from '../../lib/thumbnails';
import { ComedyCorner } from './ComedyCorner';
import { GameCard, GameHero } from './GameCard';
import { PlinkoBoard } from './PlinkoBoard';
import { ScratchTicket } from './ScratchTicket';
import { CurrencyBar } from './CurrencyBar';
import { useSweep } from './SweepProvider';

const PLINKO_GAMES: Array<{ id: LoungeGameId; variant: PlinkoVariant; name: string; blurb: string }> = [
  { id: 'classic-gold-plinko', variant: 'classic', name: 'Classic Gold Plinko', blurb: 'One gold ball, twelve quiet rows.' },
  { id: 'twin-split-plinko', variant: 'twin-split', name: 'Twin-Split Plinko', blurb: 'A splitter gate sends two live balls down together.' },
  { id: 'elves-plinko', variant: 'elves', name: 'Homo Elves Plinko Drop', blurb: 'Flagship drop into jackpot pockets.' },
  { id: 'crown-bumper-plinko', variant: 'crown', name: 'Crown Bumper Plinko', blurb: 'Gold bumpers ricochet and lift the multiplier.' },
  { id: 'velvet-jackpot-plinko', variant: 'velvet', name: 'Velvet Jackpot Plinko', blurb: 'Edge buckets can open Mini, Minor, Major, or Grand.' },
  { id: 'turbo-rain-plinko', variant: 'turbo', name: 'Turbo Rain Plinko', blurb: 'Five balls rain down in one drop.' },
  { id: 'multiplier-gates-plinko', variant: 'gates', name: 'Multiplier Gates Plinko', blurb: 'Gold gates lift the multiplier as the ball drops.' },
  { id: '100-ball-storm-plinko', variant: 'storm', name: '100-Ball Storm Plinko', blurb: 'A hundred balls storm the pockets in one drop.' },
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
  const [scratch, setScratch] = useState<{ cells: string[]; match: string | null; payout: number; ticket: keyof typeof SCRATCH_TICKETS } | null>(null);
  const [grid, setGrid] = useState<string[] | null>(null);
  const [table, setTable] = useState<string | null>(null);
  const race = useMemo(() => weekendWindow(Date.now()), []);

  useEffect(() => {
    setPaths([]);
    setScratch(null);
    setGrid(null);
    setTable(null);
    setMessage('Pick a table.');
  }, [lane]);

  if (!snap) return null;

  const play = (game: LoungeGameId, extra: { variant?: PlinkoVariant; cards?: number; action?: 'stand' | 'hit' } = {}) => {
    const min = minStake(game, currency);
    const useStake = Math.max(stake, min);
    demoAudio.spin();
    const result = sweep.playLounge(game, useStake, { ...extra, boost });
    if (!result) {
      setMessage(sweep.notice || 'That play did not go through.');
      return;
    }
    const pub = result.public as { balls?: Array<{ path: number[] }>; cells?: string[]; match?: string | null; calls?: number[]; player?: string[]; dealer?: string[]; grid?: string[]; reels?: string[] };
    if (pub.balls) setPaths(pub.balls.map((ball) => ball.path));
    else setPaths([]);
    if (pub.cells) {
      const ticket = (game === 'gold-scratch' || game === 'obsidian-scratch' || game === 'penny-scratch' ? game : 'penny-scratch') as keyof typeof SCRATCH_TICKETS;
      setScratch({ cells: pub.cells, match: pub.match ?? null, payout: result.payout, ticket });
    }
    if (pub.grid || pub.reels) setGrid(pub.grid ?? pub.reels ?? null);
    setMessage(result.detail);
    if (result.payout > 0 && !pub.cells) demoAudio.win();
  };

  const stakeLabel = (game: LoungeGameId) => (currency === 'SC' ? formatSc(minStake(game, 'SC')) : formatHgc(minStake(game, 'GC')));

  return (
    <section className="vault-card vault-span lounge-hub" data-testid={`lounge-${lane}`}>
      <CurrencyBar />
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
            <GameCard
              key={game.id}
              slug={game.id}
              title={game.name}
              kind="Plinko"
              blurb={`${game.blurb} Min ${stakeLabel(game.id)}.`}
              testId={`play-${game.id}`}
              onClick={() => play(game.id, { variant: game.variant })}
            />
          ))}
          {paths.slice(0, 8).map((path, index) => <PlinkoBoard key={`${path.join('')}-${index}`} path={path} rows={Math.max(path.length, 8)} dropKey={`${index}-${path.join('')}`} bonus={false} />)}
          {paths.length > 8 && <p>{paths.length} balls dropped. Showing the first eight boards.</p>}
        </div>
      )}

      {lane === 'comedy' && <ComedyCorner stake={stake} boost={boost} />}

      {lane === 'bingo' && (
        <div className="lounge-grid">
          <GameHero slug="bingo" title="HOMO Luxury Bingo Lounge" blurb="Elves call the cage. 1 to 4 cards." />
          <label>Cards
            <input data-testid="bingo-cards" type="number" min={1} max={4} value={cards} onChange={(event) => setCards(Number(event.target.value))} />
          </label>
          <GameCard slug="bingo" title="Call the hall" kind="Bingo" blurb="Luxury bingo with a gold cage." testId="play-bingo" onClick={() => play('bingo', { cards })} />
        </div>
      )}

      {lane === 'blackjack' && (
        <div className="lounge-grid">
          <GameHero slug="blackjack" title="Blackjack" blurb="Deal, then stand or hit." />
          <GameCard slug="blackjack" title="Deal and stand" kind="Table" testId="play-blackjack-stand" onClick={() => play('blackjack', { action: 'stand' })} />
          <GameCard slug="blackjack" title="Deal and hit" kind="Table" testId="play-blackjack-hit" onClick={() => play('blackjack', { action: 'hit' })} />
        </div>
      )}

      {(lane === 'scratch' || lane === 'penny') && (
        <div className="lounge-grid">
          {lane === 'penny' && <p className="penny-arch">1¢ PENNY SLOTS · Copper and Gold Lounge</p>}
          {lane === 'penny' && (
            <GameCard slug="penny-slots" title="Penny Classic Slots" kind="Penny" blurb={`Three copper reels. Min ${stakeLabel('penny-slots')}.`} testId="play-penny-slots" onClick={() => play('penny-slots')} />
          )}
          {lane === 'penny' && grid && <div className="scratch-grid" data-testid="penny-reels">{grid.map((cell, index) => <span key={`${cell}-${index}`}>{cell}</span>)}</div>}
          {lane === 'penny' && (
            <GameCard slug="penny-plinko" title="Penny Plinko" kind="Penny" blurb={`Eight quiet rows. Min ${stakeLabel('penny-plinko')}.`} testId="play-penny-plinko" onClick={() => play('penny-plinko', { variant: 'penny' })} />
          )}
          {lane === 'scratch' && (
            <>
              <GameCard slug="gold-scratch-off" title="Gold Vault Scratch-Off" kind="Scratch" blurb={`Foil ticket, image prizes. Min ${stakeLabel('gold-scratch')}.`} testId="play-gold-scratch" onClick={() => { setTable('gold-scratch'); play('gold-scratch'); }} />
              <GameCard slug="gold-scratch-off" title="Obsidian Crown Scratch-Off" kind="Scratch" blurb={`Obsidian ticket, same prize marks. Min ${stakeLabel('obsidian-scratch')}.`} testId="play-obsidian-scratch" onClick={() => { setTable('obsidian-scratch'); play('obsidian-scratch'); }} />
            </>
          )}
          <GameCard
            slug="penny-scratch"
            title={lane === 'penny' ? 'Penny Scratch-Off' : 'Instant Copper Scratch-Off'}
            kind="Scratch"
            blurb={`Scratch the foil. Min ${stakeLabel('penny-scratch')}.`}
            testId="play-scratch"
            onClick={() => { setTable('penny-scratch'); play('penny-scratch'); }}
          />
          {scratch && (
            <ScratchTicket
              face={SCRATCH_TICKETS[scratch.ticket].face}
              cells={scratch.cells}
              match={scratch.match}
              payout={scratch.payout}
            />
          )}
          {paths.map((path, index) => <PlinkoBoard key={`penny-${index}`} path={path} rows={8} dropKey={`penny-${path.join('')}`} />)}
        </div>
      )}

      {lane === 'race' && (
        <div className="lounge-grid">
          <GameHero slug="weekend-race" title="Weekend Race" blurb={race.open ? 'The 48-hour window is open.' : 'The next weekend window is on the clock.'} />
          <p>Weekend Race and Golden Raffle. {race.open ? 'The 48-hour window is open.' : 'The next weekend window is on the clock.'}</p>
          <p data-testid="raffle-tickets">Tickets on this device: {snap.raffleTickets}</p>
          <GameCard slug="weekend-race" title="Join the race" kind="Event" testId="join-race" onClick={() => { sweep.joinWeekendRace(); setMessage('You joined the weekend race. A Golden Raffle ticket is on this device.'); }} />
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

      {lane !== 'comedy' && <p data-testid="lounge-result">{message}</p>}
      {table && lane === 'scratch' && <p className="vault-note">Scratch the metallic foil or tap Reveal All.</p>}
      <p style={{ fontSize: 12 }}>{BET_TIERS.penny.label} stays on the three penny games. Other floors keep their own minimums.</p>
    </section>
  );
}
