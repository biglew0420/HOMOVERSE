import { useEffect, useMemo, useState } from 'react';
import {
  BET_TIERS,
  HGC_DISCLAIMER,
  PLINKO_THEMES,
  SCRATCH_TICKETS,
  formatHgc,
  formatSc,
  minStake,
  ticketsForTier,
  weekendWindow,
  type LoungeGameId,
  type PlinkoBoardId,
  type PlinkoRisk,
  type PlinkoRows,
  type PlinkoVariant,
} from '@sweep';
import { demoAudio } from '../../lib/audio';
import { BetBadge } from './BetBadge';
import { GameArt } from './GameArt';
import { PlinkoBoard } from './PlinkoBoard';
import { PlinkoControls } from './PlinkoControls';
import { useSweep } from './SweepProvider';

const PLINKO_GAMES: Array<{ id: LoungeGameId; variant: PlinkoBoardId; name: string; blurb: string }> = [
  { id: 'vault-plinko', variant: 'vault', name: 'Vault Plinko', blurb: 'Golden Re-Drop Portal warps a hit ball back to the top.' },
  { id: 'classic-gold-plinko', variant: 'classic', name: 'Classic Gold Plinko', blurb: 'Pure-action gold ball down twelve quiet rows.' },
  { id: 'twin-split-plinko', variant: 'twin-split', name: 'Twin-Split Plinko', blurb: 'A splitter gate sends two live energy orbs down together.' },
  { id: 'elves-plinko', variant: 'elves', name: 'Homo Elves Plinko Drop', blurb: 'Emerald bonus drop into jackpot pockets.' },
  { id: 'crown-bumper-plinko', variant: 'crown', name: 'Crown Bumper Plinko', blurb: 'Royal bumpers ricochet and lift the multiplier.' },
  { id: 'velvet-jackpot-plinko', variant: 'velvet', name: 'Velvet Jackpot Plinko', blurb: 'Edge buckets can open Mini, Minor, Major, or Grand.' },
  { id: 'turbo-rain-plinko', variant: 'turbo', name: 'Turbo Rain Plinko', blurb: 'Five streak balls rain down in one drop.' },
  { id: 'gates-plinko', variant: 'gates', name: 'Multiplier Gates Plinko', blurb: 'Laser gates stack ×2 → ×4 → ×6.' },
  { id: 'storm-plinko', variant: 'storm', name: '100-Ball Storm Plinko', blurb: 'Drop 100 balls and trigger the Golden Mega Bonus Ball.' },
];

const PENNY_GAMES: Array<{ id: LoungeGameId; name: string; blurb: string; emblem: string; testid: string }> = [
  { id: 'penny-slots', name: '1¢ Penny Slots', blurb: 'Classic copper reels. The first station in the lounge.', emblem: '1¢', testid: 'play-penny-slots' },
  { id: 'penny-slots-crown', name: '1¢ Copper Crown Slots', blurb: 'Crown pennies on a rose-gold cabinet.', emblem: '♛', testid: 'play-penny-slots-crown' },
  { id: 'penny-slots-rose', name: '1¢ Rose Gold Reels', blurb: 'Rose, gold, and penny lines.', emblem: '❀', testid: 'play-penny-slots-rose' },
  { id: 'penny-plinko', name: '1¢ Penny Plinko', blurb: 'Copper discs down the speakeasy pyramid.', emblem: '◉', testid: 'play-penny-plinko' },
  { id: 'penny-scratch', name: '1¢ Penny Scratch-Offs', blurb: 'Six copper foil tickets starting at one cent.', emblem: '✦', testid: 'play-penny-scratch' },
  { id: 'penny-bingo', name: '1¢ Penny Bingo', blurb: 'A copper hall with one to four cards.', emblem: 'B', testid: 'play-penny-bingo' },
  { id: 'penny-blackjack', name: '1¢ Penny Blackjack', blurb: 'Deal, hit, or stand for a penny stake.', emblem: 'A', testid: 'play-penny-blackjack' },
  { id: 'penny-dice', name: '1¢ Penny Dice', blurb: 'Roll under 50 for a penny purse.', emblem: '⚄', testid: 'play-penny-dice' },
  { id: 'penny-crash', name: '1¢ Penny Crash', blurb: 'Leave at 1.50× before the copper curve breaks.', emblem: '↗', testid: 'play-penny-crash' },
  { id: 'penny-wheel', name: '1¢ Penny Wheel', blurb: 'Spin the copper wheel for Miss, Copper, Gold, or Crown.', emblem: '◎', testid: 'play-penny-wheel' },
];

type BallPub = { path: number[]; drops?: Array<{ path: number[]; redrop: boolean; gateStack?: number }> };

export function LoungeHub({ lane }: { lane: 'plinko' | 'comedy' | 'bingo' | 'blackjack' | 'scratch' | 'penny' | 'race' | 'legal' }) {
  const sweep = useSweep();
  const snap = sweep.snap;
  const currency = snap?.profile.currency ?? 'GC';
  const [stake, setStake] = useState(currency === 'SC' ? 10 : 10);
  const [boost, setBoost] = useState(false);
  const [cards, setCards] = useState(1);
  const [rows, setRows] = useState<PlinkoRows>(12);
  const [risk, setRisk] = useState<PlinkoRisk>('medium');
  const [ticketId, setTicketId] = useState(lane === 'penny' ? 'copper-penny-foil' : 'classic-gold-scratch');
  const [message, setMessage] = useState('Pick a table.');
  const [paths, setPaths] = useState<BallPub[]>([]);
  const [stormBonusPath, setStormBonusPath] = useState<number[] | undefined>();
  const [activeBoard, setActiveBoard] = useState<PlinkoBoardId>(lane === 'penny' ? 'penny' : 'classic');
  const [scratch, setScratch] = useState<string[] | null>(null);
  const [revealed, setRevealed] = useState(0);
  const [scratchWin, setScratchWin] = useState(false);
  const [grid, setGrid] = useState<string[] | null>(null);
  const race = useMemo(() => weekendWindow(Date.now()), []);

  useEffect(() => {
    setPaths([]);
    setScratch(null);
    setGrid(null);
    setStormBonusPath(undefined);
    setMessage('Pick a table.');
    setStake(lane === 'penny' ? 1 : currency === 'SC' ? 10 : 10);
    setTicketId(lane === 'penny' ? 'copper-penny-foil' : 'classic-gold-scratch');
  }, [lane, currency]);

  if (!snap) return null;

  const chips = lane === 'penny' ? [1, 5, 10, 25] : currency === 'SC' ? [10, 20, 50, 100] : [10, 20, 50, 100, 200];
  const tickets = lane === 'penny' ? ticketsForTier('penny') : SCRATCH_TICKETS;

  const play = (game: LoungeGameId, extra: { variant?: PlinkoVariant; cards?: number; action?: 'stand' | 'hit'; comedy?: 'snail' | 'brunch' | 'groupchat'; ticketId?: string } = {}) => {
    const min = minStake(game, currency);
    const useStake = Math.max(stake, min);
    demoAudio.spin();
    const result = sweep.playLounge(game, useStake, { ...extra, boost, rows, risk, ticketId: extra.ticketId ?? ticketId });
    if (!result) {
      setMessage(sweep.notice || 'That play did not go through.');
      return;
    }
    const pub = result.public as { balls?: BallPub[]; stormBonus?: { path: number[] } | null; cells?: string[]; grid?: string[]; reels?: string[]; variant?: PlinkoBoardId };
    if (pub.balls) {
      setPaths(pub.balls);
      setActiveBoard(pub.variant ?? extra.variant ?? 'classic');
      setStormBonusPath(pub.stormBonus?.path);
      if (pub.stormBonus) demoAudio.stormFanfare();
      if (pub.balls.some((ball) => ball.drops?.some((drop) => drop.redrop))) demoAudio.warp();
      if (game === 'gates-plinko') demoAudio.gateChime();
    } else {
      setPaths([]);
      setStormBonusPath(undefined);
    }
    if (pub.cells) {
      setScratch(pub.cells);
      setRevealed(0);
      setScratchWin(result.payout > 0);
    }
    if (pub.grid || pub.reels) setGrid(pub.grid ?? pub.reels ?? null);
    setMessage(result.detail);
    if (result.payout > 0) demoAudio.win();
  };

  return (
    <section className="vault-card vault-span lounge-hub" data-testid={`lounge-${lane}`}>
      <p className="hgc-disclaimer">{HGC_DISCLAIMER}</p>
      <BetBadge
        stake={stake}
        currency={currency}
        chips={chips}
        min={lane === 'penny' ? 1 : minStake(lane === 'plinko' ? 'classic-gold-plinko' : lane === 'scratch' ? 'scratch-ticket' : lane === 'bingo' ? 'bingo' : lane === 'blackjack' ? 'blackjack' : 'comedy-snail', currency)}
        step={lane === 'penny' ? 1 : 10}
        onChange={setStake}
        note={lane === 'plinko' ? 'Storm charges 100 × this per-ball bet.' : undefined}
      />
      {(lane === 'plinko' || lane === 'penny') && (
        <PlinkoControls rows={rows} risk={risk} onRows={setRows} onRisk={setRisk} />
      )}
      <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <input data-testid="pool-boost" type="checkbox" checked={boost} onChange={(event) => setBoost(event.target.checked)} />
        +0.10 SC / +100 HGC Pool Boost
      </label>

      {lane === 'plinko' && (
        <div className="lounge-grid plinko-lounge-grid">
          {PLINKO_GAMES.map((game) => {
            const theme = PLINKO_THEMES[game.variant];
            return (
              <button key={game.id} type="button" className="game-card" data-testid={`play-${game.id}`} onClick={() => play(game.id, { variant: game.variant })}>
                <GameArt title={game.name} emblem={theme.emblem} accent={theme.rim} foil={theme.peg} bonus={Boolean(theme.bonusLabel)} kind={theme.bonusLabel ? 'Bonus board' : 'Pure action'} />
                <span>{game.blurb} Min {currency === 'SC' ? formatSc(minStake(game.id, 'SC')) : formatHgc(minStake(game.id, 'GC'))}.</span>
              </button>
            );
          })}
          <button type="button" className="storm-drop" data-testid="drop-storm-100" onClick={() => play('storm-plinko', { variant: 'storm' })}>
            DROP 100 BALLS — AUTO BONUS!
          </button>
          {paths.length > 0 && (
            <PlinkoBoard
              path={paths[0]?.path ?? []}
              paths={paths}
              rows={rows}
              risk={risk}
              board={activeBoard}
              dropKey={`${activeBoard}-${paths.map((ball) => ball.path.join('')).join('|')}`}
              stormBonusPath={stormBonusPath}
            />
          )}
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

      {lane === 'penny' && (
        <div className="lounge-grid penny-lounge-grid" data-testid="penny-stations">
          <div className="penny-hero" data-testid="penny-hero">
            <p className="penny-arch">1¢ PENNY SLOTS · 1¢ PENNY PLINKO · 1¢ PENNY SCRATCH-OFFS</p>
            <p className="penny-lead">Copper & Gold 1¢ Penny Lounge. Ten games, all starting at 0.01 SC or 1 HGC.</p>
            <div className="penny-hero-stations">
              <button type="button" className="game-card hero-station" data-testid="hero-penny-slots" onClick={() => play('penny-slots')}>
                <GameArt title="1¢ Penny Slots" emblem="1¢" accent="#e0b089" foil="#c4784a" kind="Start here" />
              </button>
              <button type="button" className="game-card hero-station" data-testid="hero-penny-plinko" onClick={() => play('penny-plinko', { variant: 'penny' })}>
                <GameArt title="1¢ Penny Plinko" emblem="◉" accent="#e0b089" foil="#c4784a" kind="Start here" />
              </button>
              <button type="button" className="game-card hero-station" data-testid="hero-penny-scratch" onClick={() => play('penny-scratch', { ticketId })}>
                <GameArt title="1¢ Penny Scratch-Offs" emblem="✦" accent="#e0b089" foil="#c4784a" kind="Start here" />
              </button>
            </div>
          </div>
          {PENNY_GAMES.map((game) => (
            <button
              key={game.id}
              type="button"
              className={`game-card ${game.id === 'penny-slots' || game.id === 'penny-plinko' || game.id === 'penny-scratch' ? 'hero-station' : ''}`}
              data-testid={game.testid}
              onClick={() => play(game.id, game.id === 'penny-plinko' ? { variant: 'penny' } : game.id === 'penny-scratch' ? { ticketId } : game.id === 'penny-bingo' ? { cards } : game.id === 'penny-blackjack' ? { action: 'stand' } : {})}
            >
              <GameArt title={game.name} emblem={game.emblem} accent="#e0b089" foil="#c4784a" kind="1¢ Penny" />
              <span>{game.blurb}</span>
            </button>
          ))}
          {grid && <div className="scratch-grid" data-testid="penny-reels">{grid.map((cell, index) => <span key={`${cell}-${index}`}>{cell}</span>)}</div>}
        </div>
      )}

      {(lane === 'scratch' || lane === 'penny') && (
        <div className="scratch-catalog" data-testid="scratch-catalog">
          <b className="vault-section-title">{lane === 'penny' ? '1¢ Penny Scratch-Offs' : 'Luxury Scratch-Off Tickets'}</b>
          <div className="scratch-ticket-grid">
            {tickets.map((ticket) => (
              <button
                key={ticket.id}
                type="button"
                className={`scratch-ticket ${ticketId === ticket.id ? 'active' : ''}`}
                data-testid={`scratch-ticket-${ticket.id}`}
                onClick={() => {
                  setTicketId(ticket.id);
                  play(lane === 'penny' ? 'penny-scratch' : 'scratch-ticket', { ticketId: ticket.id });
                }}
              >
                <GameArt title={ticket.name} emblem="FOIL" accent={ticket.accent} foil={ticket.foil} kind={`${ticket.tier} ticket`} />
              </button>
            ))}
          </div>
          {scratch && (
            <div className={`scratch-grid foil-grid ${scratchWin && revealed >= 9 ? 'scratch-win' : ''}`} data-testid="scratch-grid">
              {scratch.map((cell, index) => (
                <button
                  key={`${cell}-${index}`}
                  type="button"
                  className={index < revealed ? 'foil-open' : 'foil-coat'}
                  onClick={() => {
                    setRevealed((n) => Math.max(n, index + 1));
                    demoAudio.scratchReveal();
                    if (index === 8 && scratchWin) demoAudio.coinShower();
                  }}
                >
                  {index < revealed ? cell : '✦'}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {lane === 'penny' && paths.length > 0 && (
        <PlinkoBoard path={paths[0]?.path ?? []} paths={paths} rows={rows} risk={risk} board="penny" dropKey={`penny-${paths[0]?.path.join('')}`} />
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
      <p style={{ fontSize: 12 }}>{BET_TIERS.penny.label} stays on the ten penny games. Other floors keep their own minimums.</p>
    </section>
  );
}
