import { useEffect, useMemo, useState } from 'react';
import {
  BET_TIERS,
  HGC_DISCLAIMER,
  PLINKO_THEMES,
  SCRATCH_TICKETS,
  formatHgc,
  formatSc,
  minStake,
  scratchTicketById,
  ticketsForTier,
  weekendWindow,
  type LoungeGameId,
  type PlinkoBoardId,
  type PlinkoRisk,
  type PlinkoRows,
  type PlinkoVariant,
} from '@sweep';
import { demoAudio } from '../../lib/audio';
import { SCRATCH_TICKETS as SCRATCH_FACES } from '../../lib/thumbnails';
import { BetBadge } from './BetBadge';
import { ComedyCorner } from './ComedyCorner';
import { CurrencyBar } from './CurrencyBar';
import { GameCard, GameHero } from './GameCard';
import { PlinkoBoard } from './PlinkoBoard';
import { PlinkoControls } from './PlinkoControls';
import { ScratchTicket } from './ScratchTicket';
import { useSweep } from './SweepProvider';

const PLINKO_GAMES: Array<{ id: LoungeGameId; variant: PlinkoBoardId; slug: string; name: string; blurb: string }> = [
  { id: 'vault-plinko', variant: 'vault', slug: 'classic-gold-plinko', name: 'Vault Plinko', blurb: 'Golden Re-Drop Portal warps a hit ball back to the top.' },
  { id: 'classic-gold-plinko', variant: 'classic', slug: 'classic-gold-plinko', name: 'Classic Gold Plinko', blurb: 'Pure-action gold ball down the quiet rows.' },
  { id: 'twin-split-plinko', variant: 'twin-split', slug: 'twin-split-plinko', name: 'Twin-Split Plinko', blurb: 'A splitter gate sends two live energy orbs down together.' },
  { id: 'elves-plinko', variant: 'elves', slug: 'elves-plinko', name: 'Homo Elves Plinko Drop', blurb: 'Emerald bonus drop into jackpot pockets.' },
  { id: 'crown-bumper-plinko', variant: 'crown', slug: 'crown-bumper-plinko', name: 'Crown Bumper Plinko', blurb: 'Royal bumpers ricochet and lift the multiplier.' },
  { id: 'velvet-jackpot-plinko', variant: 'velvet', slug: 'velvet-jackpot-plinko', name: 'Velvet Jackpot Plinko', blurb: 'Edge buckets can open Mini, Minor, Major, or Grand.' },
  { id: 'turbo-rain-plinko', variant: 'turbo', slug: 'turbo-rain-plinko', name: 'Turbo Rain Plinko', blurb: 'Five streak balls rain down in one drop.' },
  { id: 'multiplier-gates-plinko', variant: 'gates', slug: 'multiplier-gates-plinko', name: 'Multiplier Gates Plinko', blurb: 'Laser gates stack ×2 → ×4 → ×6.' },
  { id: '100-ball-storm-plinko', variant: 'storm', slug: '100-ball-storm-plinko', name: '100-Ball Storm Plinko', blurb: 'Drop 100 balls and trigger the Golden Mega Bonus Ball.' },
];

const PENNY_GAMES: Array<{ id: LoungeGameId; name: string; blurb: string; slug: string; testid: string }> = [
  { id: 'penny-slots', name: '1¢ Penny Slots', blurb: 'Classic copper reels. The first station in the lounge.', slug: 'penny-slots', testid: 'play-penny-slots' },
  { id: 'penny-slots-crown', name: '1¢ Copper Crown Slots', blurb: 'Crown pennies on a rose-gold cabinet.', slug: 'penny-slots', testid: 'play-penny-slots-crown' },
  { id: 'penny-slots-rose', name: '1¢ Rose Gold Reels', blurb: 'Rose, gold, and penny lines.', slug: 'penny-slots', testid: 'play-penny-slots-rose' },
  { id: 'penny-plinko', name: '1¢ Penny Plinko', blurb: 'Copper discs down the speakeasy pyramid.', slug: 'penny-plinko', testid: 'play-penny-plinko' },
  { id: 'penny-scratch', name: '1¢ Penny Scratch-Offs', blurb: 'Six copper foil tickets starting at one cent.', slug: 'penny-scratch', testid: 'play-penny-scratch' },
  { id: 'penny-bingo', name: '1¢ Penny Bingo', blurb: 'A copper hall with one to four cards.', slug: 'bingo', testid: 'play-penny-bingo' },
  { id: 'penny-blackjack', name: '1¢ Penny Blackjack', blurb: 'Deal, hit, or stand for a penny stake.', slug: 'blackjack', testid: 'play-penny-blackjack' },
  { id: 'penny-dice', name: '1¢ Penny Dice', blurb: 'Roll under 50 for a penny purse.', slug: 'dice', testid: 'play-penny-dice' },
  { id: 'penny-crash', name: '1¢ Penny Crash', blurb: 'Leave at 1.50× before the copper curve breaks.', slug: 'crash', testid: 'play-penny-crash' },
  { id: 'penny-wheel', name: '1¢ Penny Wheel', blurb: 'Spin the copper wheel for Miss, Copper, Gold, or Crown.', slug: 'penny-slots', testid: 'play-penny-wheel' },
];

type BallPub = { path: number[]; drops?: Array<{ path: number[]; redrop: boolean; gateStack?: number }> };

function faceForTicket(ticketId: string): string {
  const ticket = scratchTicketById(ticketId);
  if (ticket.tier === 'penny') return SCRATCH_FACES['penny-scratch'].face;
  if (ticket.tier === 'twenty' || ticket.tier === 'dollar') return SCRATCH_FACES['obsidian-scratch'].face;
  return SCRATCH_FACES['gold-scratch'].face;
}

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
  const [scratch, setScratch] = useState<{ cells: string[]; match: string | null; payout: number; face: string } | null>(null);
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
  const stakeLabel = (game: LoungeGameId) => (currency === 'SC' ? formatSc(minStake(game, 'SC')) : formatHgc(minStake(game, 'GC')));

  const play = (game: LoungeGameId, extra: { variant?: PlinkoVariant; cards?: number; action?: 'stand' | 'hit'; ticketId?: string } = {}) => {
    const min = minStake(game, currency);
    const useStake = Math.max(stake, min);
    demoAudio.spin();
    const result = sweep.playLounge(game, useStake, { ...extra, boost, rows, risk, ticketId: extra.ticketId ?? ticketId });
    if (!result) {
      setMessage(sweep.notice || 'That play did not go through.');
      return;
    }
    const pub = result.public as { balls?: BallPub[]; stormBonus?: { path: number[] } | null; cells?: string[]; match?: string | null; grid?: string[]; reels?: string[]; variant?: PlinkoBoardId };
    if (pub.balls) {
      setPaths(pub.balls);
      setActiveBoard(pub.variant ?? extra.variant ?? 'classic');
      setStormBonusPath(pub.stormBonus?.path);
      if (pub.stormBonus) demoAudio.stormFanfare();
      if (pub.balls.some((ball) => ball.drops?.some((drop) => drop.redrop))) demoAudio.warp();
      if (game === 'multiplier-gates-plinko' || game === 'gates-plinko') demoAudio.gateChime();
    } else {
      setPaths([]);
      setStormBonusPath(undefined);
    }
    if (pub.cells) {
      const marks = ['STAR', 'BAR', 'VAULT', 'DIAMOND', 'CROWN', 'HOMOCOIN'];
      const cells = pub.cells.map((cell, index) => (marks.includes(cell) ? cell : marks[(cell.length + index) % marks.length]));
      const match = pub.match && marks.includes(pub.match) ? pub.match : pub.match ? marks[pub.match.length % marks.length] : null;
      setScratch({ cells, match, payout: result.payout, face: faceForTicket(extra.ticketId ?? ticketId) });
    }
    if (pub.grid || pub.reels) setGrid(pub.grid ?? pub.reels ?? null);
    setMessage(result.detail);
    if (result.payout > 0 && !pub.cells) demoAudio.win();
  };

  return (
    <section className="vault-card vault-span lounge-hub" data-testid={`lounge-${lane}`}>
      <CurrencyBar />
      <p className="hgc-disclaimer">{HGC_DISCLAIMER}</p>
      {lane !== 'comedy' && (
        <BetBadge
          stake={stake}
          currency={currency}
          chips={chips}
          min={lane === 'penny' ? 1 : minStake(lane === 'plinko' ? 'classic-gold-plinko' : lane === 'scratch' ? 'gold-scratch' : lane === 'bingo' ? 'bingo' : lane === 'blackjack' ? 'blackjack' : 'comedy-snail', currency)}
          step={lane === 'penny' ? 1 : 10}
          onChange={setStake}
          note={lane === 'plinko' ? 'Storm charges 100 × this per-ball bet.' : undefined}
        />
      )}
      {(lane === 'plinko' || lane === 'penny') && (
        <PlinkoControls rows={rows} risk={risk} onRows={setRows} onRisk={setRisk} />
      )}
      {lane !== 'comedy' && (
        <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <input data-testid="pool-boost" type="checkbox" checked={boost} onChange={(event) => setBoost(event.target.checked)} />
          +0.10 SC / +100 HGC Pool Boost
        </label>
      )}

      {lane === 'plinko' && (
        <div className="lounge-grid plinko-lounge-grid">
          {PLINKO_GAMES.map((game) => {
            const theme = PLINKO_THEMES[game.variant];
            return (
              <GameCard
                key={game.id}
                slug={game.slug}
                title={game.name}
                kind={theme.bonusLabel ? 'BONUS' : 'Pure action'}
                blurb={`${game.blurb} Min ${stakeLabel(game.id)}.`}
                testId={`play-${game.id}`}
                trim={theme.rim}
                glow={theme.peg}
                onClick={() => play(game.id, { variant: game.variant })}
              />
            );
          })}
          <button type="button" className="storm-drop" data-testid="drop-storm-100" onClick={() => play('100-ball-storm-plinko', { variant: 'storm' })}>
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

      {lane === 'penny' && (
        <div className="lounge-grid penny-lounge-grid" data-testid="penny-stations">
          <div className="penny-hero" data-testid="penny-hero">
            <p className="penny-arch">1¢ PENNY SLOTS · 1¢ PENNY PLINKO · 1¢ PENNY SCRATCH-OFFS</p>
            <p className="penny-lead">Copper & Gold 1¢ Penny Lounge. Ten games, all starting at 0.01 SC or 1 HGC.</p>
            <div className="penny-hero-stations">
              <GameCard slug="penny-slots" title="1¢ Penny Slots" kind="Start here" testId="hero-penny-slots" onClick={() => play('penny-slots')} />
              <GameCard slug="penny-plinko" title="1¢ Penny Plinko" kind="Start here" testId="hero-penny-plinko" onClick={() => play('penny-plinko', { variant: 'penny' })} />
              <GameCard slug="penny-scratch" title="1¢ Penny Scratch-Offs" kind="Start here" testId="hero-penny-scratch" onClick={() => play('penny-scratch', { ticketId })} />
            </div>
          </div>
          {PENNY_GAMES.map((game) => (
            <GameCard
              key={game.id}
              slug={game.slug}
              title={game.name}
              kind="1¢ Penny"
              blurb={game.blurb}
              testId={game.testid}
              onClick={() => play(game.id, game.id === 'penny-plinko' ? { variant: 'penny' } : game.id === 'penny-scratch' ? { ticketId } : game.id === 'penny-bingo' ? { cards } : game.id === 'penny-blackjack' ? { action: 'stand' } : {})}
            />
          ))}
          {grid && <div className="scratch-grid" data-testid="penny-reels">{grid.map((cell, index) => <span key={`${cell}-${index}`}>{cell}</span>)}</div>}
        </div>
      )}

      {(lane === 'scratch' || lane === 'penny') && (
        <div className="scratch-catalog" data-testid="scratch-catalog">
          <b className="vault-section-title">{lane === 'penny' ? '1¢ Penny Scratch-Offs' : 'Luxury Scratch-Off Tickets'}</b>
          {lane === 'scratch' && (
            <div className="lounge-grid">
              <GameCard slug="gold-scratch-off" title="Gold Vault Scratch-Off" kind="Scratch" blurb={`Foil ticket, image prizes. Min ${stakeLabel('gold-scratch')}.`} testId="play-gold-scratch" onClick={() => { setTicketId('classic-gold-scratch'); play('gold-scratch', { ticketId: 'classic-gold-scratch' }); }} />
              <GameCard slug="gold-scratch-off" title="Obsidian Crown Scratch-Off" kind="Scratch" blurb={`Obsidian ticket. Min ${stakeLabel('obsidian-scratch')}.`} testId="play-obsidian-scratch" onClick={() => { setTicketId('obsidian-luxe'); play('obsidian-scratch', { ticketId: 'obsidian-luxe' }); }} />
            </div>
          )}
          <div className="scratch-ticket-grid">
            {tickets.map((ticket) => (
              <GameCard
                key={ticket.id}
                slug={ticket.tier === 'penny' ? 'penny-scratch' : 'gold-scratch-off'}
                title={ticket.name}
                kind={`${ticket.tier} ticket`}
                testId={`scratch-ticket-${ticket.id}`}
                trim={ticket.accent}
                glow={ticket.foil}
                onClick={() => {
                  setTicketId(ticket.id);
                  play(lane === 'penny' ? 'penny-scratch' : 'scratch-ticket', { ticketId: ticket.id });
                }}
              />
            ))}
          </div>
          {scratch && (
            <ScratchTicket face={scratch.face} cells={scratch.cells} match={scratch.match} payout={scratch.payout} />
          )}
        </div>
      )}

      {lane === 'penny' && paths.length > 0 && (
        <PlinkoBoard path={paths[0]?.path ?? []} paths={paths} rows={rows} risk={risk} board="penny" dropKey={`penny-${paths[0]?.path.join('')}`} />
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
      {scratch && (lane === 'scratch' || lane === 'penny') && <p className="vault-note">Scratch the metallic foil or tap Reveal All.</p>}
      <p style={{ fontSize: 12 }}>{BET_TIERS.penny.label} stays on the ten penny games. Other floors keep their own minimums.</p>
    </section>
  );
}
