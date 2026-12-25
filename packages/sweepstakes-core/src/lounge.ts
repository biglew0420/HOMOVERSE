/** Lounge games, bet ladder, pools, and raffle math. Play uses HGC or Sweeps Coins. */

import { payoutUnits, resolveCrash, resolveDice, resolvePlinko, type PlinkoParams } from './games';
import {
  PLINKO_THEMES,
  reservedPlinkoFloats,
  resolveBoardPlinko,
  type PlinkoBoardId,
  type PlinkoRisk,
  type PlinkoRows,
} from './plinko';
import { resolveScratchTicket } from './scratch';
import { JACKPOT_TIERS, type JackpotMeters, type JackpotTier } from './slots';

export const HOUSE_RTP = 0.945;
export const POOL_SLICE = 0.015;
export const POOL_BOOST_SC = 10;
export const POOL_BOOST_HGC = 100;

export type BetTier = 'penny' | 'dime' | 'twenty' | 'dollar';
export type LoungeGameId =
  | 'penny-slots'
  | 'penny-slots-crown'
  | 'penny-slots-rose'
  | 'penny-plinko'
  | 'penny-scratch'
  | 'penny-bingo'
  | 'penny-blackjack'
  | 'penny-dice'
  | 'penny-crash'
  | 'penny-wheel'
  | 'gold-scratch'
  | 'obsidian-scratch'
  | 'comedy-snail'
  | 'comedy-munchies'
  | 'comedy-hotbox'
  | 'classic-gold-plinko'
  | 'bingo'
  | 'twin-split-plinko'
  | 'crown-bumper-plinko'
  | 'velvet-jackpot-plinko'
  | 'turbo-rain-plinko'
  | 'gates-plinko'
  | 'storm-plinko'
  | 'vault-plinko'
  | 'multiplier-gates-plinko'
  | '100-ball-storm-plinko'
  | 'hold-slots'
  | 'homo-elves'
  | 'elves-plinko'
  | 'blackjack'
  | 'scratch-ticket'
  | 'high-limit-jackpots';

export const BET_TIERS: Record<BetTier, { scMin: number; hgcMin: number; label: string }> = {
  penny: { scMin: 1, hgcMin: 1, label: '1¢ Penny Lounge' },
  dime: { scMin: 10, hgcMin: 10, label: '10¢ floor' },
  twenty: { scMin: 20, hgcMin: 20, label: '20¢ floor' },
  dollar: { scMin: 100, hgcMin: 100, label: '$1 high-roller' },
};

export const GAME_TIER: Record<LoungeGameId, BetTier> = {
  'penny-slots': 'penny',
  'penny-slots-crown': 'penny',
  'penny-slots-rose': 'penny',
  'penny-plinko': 'penny',
  'penny-scratch': 'penny',
  'penny-bingo': 'penny',
  'penny-blackjack': 'penny',
  'penny-dice': 'penny',
  'penny-crash': 'penny',
  'penny-wheel': 'penny',
  'gold-scratch': 'dime',
  'obsidian-scratch': 'twenty',
  'comedy-snail': 'dime',
  'comedy-munchies': 'dime',
  'comedy-hotbox': 'dime',
  'classic-gold-plinko': 'dime',
  bingo: 'dime',
  'twin-split-plinko': 'twenty',
  'crown-bumper-plinko': 'twenty',
  'velvet-jackpot-plinko': 'twenty',
  'turbo-rain-plinko': 'twenty',
  'gates-plinko': 'twenty',
  'storm-plinko': 'dollar',
  'vault-plinko': 'dime',
  'multiplier-gates-plinko': 'twenty',
  '100-ball-storm-plinko': 'dollar',
  'hold-slots': 'twenty',
  'homo-elves': 'dollar',
  'elves-plinko': 'dollar',
  blackjack: 'dollar',
  'scratch-ticket': 'dime',
  'high-limit-jackpots': 'dollar',
};

export const PENNY_GAMES: LoungeGameId[] = [
  'penny-slots',
  'penny-slots-crown',
  'penny-slots-rose',
  'penny-plinko',
  'penny-scratch',
  'penny-bingo',
  'penny-blackjack',
  'penny-dice',
  'penny-crash',
  'penny-wheel',
];

export const MAX_PAYOUT_MULT = 250;

export function minStake(game: LoungeGameId, currency: 'GC' | 'SC'): number {
  const tier = BET_TIERS[GAME_TIER[game]];
  return currency === 'SC' ? tier.scMin : tier.hgcMin;
}

export function assertStake(game: LoungeGameId, currency: 'GC' | 'SC', stake: number) {
  const min = minStake(game, currency);
  if (!Number.isInteger(stake) || stake < min) {
    throw new Error(`Stake starts at ${currency === 'SC' ? `${(min / 100).toFixed(2)} SC` : `${min} HGC`} for this game.`);
  }
  const max = currency === 'SC' ? 10_000 : 50_000;
  if (stake > max) throw new Error('That stake is above the table maximum.');
}

export function capPayout(stake: number, payout: number): number {
  return Math.min(payout, stake * MAX_PAYOUT_MULT);
}

export function poolContribution(stake: number, boost: boolean, currency: 'GC' | 'SC'): number {
  const slice = Math.max(1, Math.floor(stake * POOL_SLICE));
  const extra = boost ? (currency === 'SC' ? POOL_BOOST_SC : POOL_BOOST_HGC) : 0;
  return slice + extra;
}

export type PlinkoVariant = PlinkoBoardId;

export type LiveBall = {
  path: number[];
  bucket: number;
  multiplier: number;
  splitAt?: number;
  drops?: Array<{ path: number[]; bucket: number; multiplier: number; redrop: boolean; gatesHit: number; gateStack: number }>;
  gatesHit?: number;
  gateStack?: number;
};

export function resolveLoungePlinko(
  floats: readonly number[],
  stake: number,
  variant: PlinkoVariant,
  rtp = HOUSE_RTP,
  rows: PlinkoRows = 12,
  risk: PlinkoRisk = 'medium',
): { payout: number; detail: string; public: { variant: PlinkoVariant; balls: LiveBall[]; rows: number; risk: PlinkoRisk; jackpotWon: JackpotTier | null; stormBonus: LiveBall | null; redrops: number; bonus: string | null } } {
  void rtp;
  const board = variant === 'classic' ? 'classic' : variant;
  const resolved = resolveBoardPlinko(floats, stake, board, rows, risk);
  const balls: LiveBall[] = resolved.public.balls.map((ball) => ({
    path: ball.path,
    bucket: ball.bucket,
    multiplier: ball.multiplier,
    splitAt: ball.splitAt,
    drops: ball.drops,
    gatesHit: ball.gatesHit,
    gateStack: ball.gateStack,
  }));
  const stormBonus = resolved.public.stormBonus
    ? { path: resolved.public.stormBonus.path, bucket: resolved.public.stormBonus.bucket, multiplier: resolved.public.stormBonus.multiplier, drops: resolved.public.stormBonus.drops }
    : null;
  return {
    payout: resolved.payout,
    detail: resolved.detail,
    public: {
      variant,
      balls,
      rows,
      risk,
      jackpotWon: resolved.public.jackpotWon,
      stormBonus,
      redrops: resolved.public.redrops,
      bonus: PLINKO_THEMES[board].bonus,
    },
  };
}

export function loungePlinkoFloats(variant: PlinkoVariant, rows: PlinkoRows = 12): number {
  const board = variant;
  const balls = board === 'twin-split' ? 2 : board === 'turbo' ? 5 : board === 'storm' ? 100 : 1;
  return reservedPlinkoFloats(rows, balls, PLINKO_THEMES[board].bonus, board === 'crown');
}

export type BingoCard = number[][];

export function dealBingoCard(floats: readonly number[], offset = 0): BingoCard {
  const bag = Array.from({ length: 75 }, (_, i) => i + 1);
  for (let i = 0; i < 75; i++) {
    const span = 75 - i;
    const j = i + Math.min(span - 1, Math.floor((floats[offset + i] ?? 0) * span));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  const card: BingoCard = [];
  for (let col = 0; col < 5; col++) {
    const start = col * 15 + 1;
    const picks = bag.filter((n) => n >= start && n < start + 15).slice(0, 5);
    const column: number[] = [];
    for (let row = 0; row < 5; row++) {
      if (col === 2 && row === 2) column.push(0);
      else column.push(picks[row] ?? start + row);
    }
    card.push(column);
  }
  return card;
}

export function bingoCalls(floats: readonly number[], offset = 0): number[] {
  const bag = Array.from({ length: 75 }, (_, i) => i + 1);
  for (let i = 0; i < 75; i++) {
    const span = 75 - i;
    const j = i + Math.min(span - 1, Math.floor((floats[offset + i] ?? 0) * span));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  return bag;
}

export function bingoWin(card: BingoCard, called: ReadonlySet<number>): { line: boolean; blackout: boolean; oneAway: boolean } {
  const hit = (col: number, row: number) => card[col][row] === 0 || called.has(card[col][row]);
  let line = false;
  let missing = 0;
  for (let i = 0; i < 5; i++) {
    if ([0, 1, 2, 3, 4].every((j) => hit(i, j))) line = true;
    if ([0, 1, 2, 3, 4].every((j) => hit(j, i))) line = true;
  }
  if ([0, 1, 2, 3, 4].every((i) => hit(i, i))) line = true;
  if ([0, 1, 2, 3, 4].every((i) => hit(i, 4 - i))) line = true;
  let filled = 0;
  for (let col = 0; col < 5; col++) for (let row = 0; row < 5; row++) {
    if (hit(col, row)) filled += 1;
    else missing += 1;
  }
  return { line, blackout: filled === 25, oneAway: !line && missing <= 5 };
}

export function resolveBingo(
  floats: readonly number[],
  stake: number,
  cards: number,
  rtp = HOUSE_RTP,
): { payout: number; detail: string; public: { cards: BingoCard[]; calls: number[]; wins: number; blackout: boolean; plinko: boolean } } {
  const dealt = Array.from({ length: cards }, (_, i) => dealBingoCard(floats, i * 8));
  const calls = bingoCalls(floats, 40);
  const drawn = new Set(calls.slice(0, 32));
  let wins = 0;
  let blackout = false;
  for (const card of dealt) {
    const result = bingoWin(card, drawn);
    if (result.line) wins += 1;
    if (result.blackout) blackout = true;
  }
  const multiple = blackout ? 40 : wins > 0 ? 4 * wins : 0;
  const payout = capPayout(stake, Math.floor(stake * multiple * rtp));
  const plinko = (floats[70] ?? 0) > 0.92;
  return {
    payout,
    detail: blackout ? `Blackout jackpot. Returned ${payout}.` : wins ? `Bingo on ${wins} card${wins === 1 ? '' : 's'}. Returned ${payout}.` : 'No bingo this hall.',
    public: { cards: dealt, calls: calls.slice(0, 32), wins, blackout, plinko },
  };
}

const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

export function blackjackValue(cards: string[]): number {
  let total = 0;
  let aces = 0;
  for (const card of cards) {
    const rank = card.slice(0, -1);
    if (rank === 'A') {
      aces += 1;
      total += 11;
    } else if (rank === 'K' || rank === 'Q' || rank === 'J') total += 10;
    else total += Number(rank);
  }
  while (total > 21 && aces > 0) {
    total -= 10;
    aces -= 1;
  }
  return total;
}

export function dealBlackjack(floats: readonly number[]): { player: string[]; dealer: string[]; shoe: string[] } {
  const shoe: string[] = [];
  for (const suit of ['S', 'H', 'D', 'C']) for (const rank of RANKS) shoe.push(`${rank}${suit}`);
  for (let i = 0; i < shoe.length; i++) {
    const span = shoe.length - i;
    const j = i + Math.min(span - 1, Math.floor((floats[i] ?? 0) * span));
    [shoe[i], shoe[j]] = [shoe[j], shoe[i]];
  }
  return { player: [shoe[0], shoe[2]], dealer: [shoe[1], shoe[3]], shoe: shoe.slice(4) };
}

export function resolveBlackjack(
  floats: readonly number[],
  stake: number,
  action: 'stand' | 'hit' = 'stand',
  rtp = HOUSE_RTP,
): { payout: number; detail: string; public: { player: string[]; dealer: string[]; playerTotal: number; dealerTotal: number } } {
  const dealt = dealBlackjack(floats);
  const player = [...dealt.player];
  const dealer = [...dealt.dealer];
  let cursor = 0;
  if (action === 'hit') player.push(dealt.shoe[cursor++]);
  while (blackjackValue(dealer) < 17) dealer.push(dealt.shoe[cursor++]);
  const playerTotal = blackjackValue(player);
  const dealerTotal = blackjackValue(dealer);
  let payout = 0;
  if (playerTotal <= 21 && (dealerTotal > 21 || playerTotal > dealerTotal)) {
    const bj = player.length === 2 && playerTotal === 21;
    payout = Math.floor(stake * (bj ? 2.4 : 1.9) * rtp);
  } else if (playerTotal <= 21 && playerTotal === dealerTotal) payout = stake;
  payout = capPayout(stake, payout);
  return {
    payout,
    detail: `Blackjack ${playerTotal} vs ${dealerTotal}. Returned ${payout}.`,
    public: { player, dealer, playerTotal, dealerTotal },
  };
}

export const SCRATCH_MARKS = ['STAR', 'BAR', 'VAULT', 'DIAMOND', 'CROWN', 'HOMOCOIN'] as const;
export type ScratchMark = (typeof SCRATCH_MARKS)[number];

export const SCRATCH_PAY: Record<ScratchMark, number> = {
  STAR: 3,
  BAR: 4,
  VAULT: 6,
  DIAMOND: 8,
  CROWN: 10,
  HOMOCOIN: 12,
};

export function resolveScratch(
  floats: readonly number[],
  stake: number,
  rtp = HOUSE_RTP,
  ticketId?: string,
): { payout: number; detail: string; public: { cells: string[]; match: string | null; ticketId?: string; ticketName?: string } } {
  if (ticketId) {
    const resolved = resolveScratchTicket(floats, stake, ticketId, rtp);
    return { payout: capPayout(stake, resolved.payout), detail: resolved.detail, public: resolved.public };
  }
  const marks = SCRATCH_MARKS;
  const cells = Array.from({ length: 9 }, (_, i) => marks[Math.min(marks.length - 1, Math.floor((floats[i] ?? 0) * marks.length))]);
  const counts = new Map<string, number>();
  for (const cell of cells) counts.set(cell, (counts.get(cell) ?? 0) + 1);
  let match: string | null = null;
  let multiple = 0;
  for (const [mark, count] of counts) {
    if (count >= 3) {
      match = mark;
      multiple = Math.max(multiple, SCRATCH_PAY[mark as ScratchMark] ?? 3);
    }
  }
  const payout = capPayout(stake, Math.floor(stake * multiple * rtp));
  return { payout, detail: match ? `Scratch match ${match}. Returned ${payout}.` : 'No scratch match.', public: { cells, match } };
}

export function resolvePennySlots(
  floats: readonly number[],
  stake: number,
  rtp = HOUSE_RTP,
  theme: 'classic' | 'crown' | 'rose' = 'classic',
): { payout: number; detail: string; public: { reels: string[]; theme: string } } {
  const symbols = theme === 'crown' ? ['copper', 'crown', 'hgc', 'penny'] : theme === 'rose' ? ['rose', 'gold', 'hgc', 'penny'] : ['copper', 'gold', 'hgc', 'penny'];
  const reels = [0, 1, 2].map((i) => symbols[Math.min(3, Math.floor((floats[i] ?? 0) * 4))]);
  const win = reels[0] === reels[1] && reels[1] === reels[2];
  const multiple = win ? (reels[0] === 'penny' ? 20 : reels[0] === 'hgc' || reels[0] === 'crown' ? 12 : 6) : 0;
  const payout = capPayout(stake, Math.floor(stake * multiple * rtp));
  return { payout, detail: win ? `Penny line ${reels[0]}. Returned ${payout}.` : 'No penny line.', public: { reels, theme } };
}

export function resolvePennyWheel(
  float: number,
  stake: number,
  rtp = HOUSE_RTP,
): { payout: number; detail: string; public: { slice: string; multiplier: number } } {
  const slices = [
    { slice: 'Miss', multiplier: 0, weight: 65 },
    { slice: 'Copper', multiplier: 1.5, weight: 20 },
    { slice: 'Gold', multiplier: 3, weight: 10 },
    { slice: 'Crown', multiplier: 8, weight: 5 },
  ];
  const total = slices.reduce((sum, item) => sum + item.weight, 0);
  let cursor = float * total;
  let picked = slices[0];
  for (const slice of slices) {
    cursor -= slice.weight;
    if (cursor <= 0) {
      picked = slice;
      break;
    }
  }
  const payout = capPayout(stake, Math.floor(stake * picked.multiplier * rtp));
  return { payout, detail: `Penny Wheel landed ${picked.slice}. Returned ${payout}.`, public: { slice: picked.slice, multiplier: picked.multiplier } };
}

export type ComedyTitle = 'snail' | 'munchies' | 'hotbox';

export const COMEDY_BAGS: Record<ComedyTitle, readonly string[]> = {
  snail: ['cloud', 'snail', 'munchie', 'lava', 'groove'],
  munchies: ['couch', 'nacho', 'vogue', 'disco', 'crown'],
  hotbox: ['neon', 'star', 'sash', 'spotlight', 'superstar'],
};

export function resolveComedySpin(
  floats: readonly number[],
  stake: number,
  title: ComedyTitle,
  rtp = HOUSE_RTP,
): { payout: number; detail: string; public: { grid: string[]; reels: string[]; title: string } } {
  const bag = COMEDY_BAGS[title];
  const grid = Array.from({ length: 9 }, (_, i) => bag[Math.min(bag.length - 1, Math.floor((floats[i] ?? 0) * bag.length))]);
  const reels = [grid[1], grid[4], grid[7]];
  const line = reels[0] === reels[1] && reels[1] === reels[2];
  const counts = new Map<string, number>();
  for (const cell of grid) counts.set(cell, (counts.get(cell) ?? 0) + 1);
  let best = 0;
  for (const count of counts.values()) best = Math.max(best, count);
  const multiple = line ? 10 : best >= 6 ? 8 : best >= 5 ? 4 : best >= 4 ? 2 : 0;
  const payout = capPayout(stake, Math.floor(stake * multiple * rtp));
  const detail = line
    ? `${title} line ${reels[0]}. Returned ${payout}.`
    : `${title} window count ${best}. Returned ${payout}.`;
  return { payout, detail, public: { grid, reels, title } };
}

export type ElfId = 'gold' | 'emerald' | 'obsidian' | 'crown';
export const ELF_IDS: ElfId[] = ['gold', 'emerald', 'obsidian', 'crown'];

export function fillElfBags(grid: readonly string[], meters: Record<ElfId, number>): { meters: Record<ElfId, number>; burst: boolean; lines: string[] } {
  const next = { ...meters };
  const lines: string[] = [];
  for (const cell of grid) {
    if (cell === 'elf-gold' || cell === 'gold') next.gold = Math.min(5, next.gold + 1);
    if (cell === 'elf-emerald' || cell === 'emerald') next.emerald = Math.min(5, next.emerald + 1);
    if (cell === 'elf-obsidian' || cell === 'obsidian') next.obsidian = Math.min(5, next.obsidian + 1);
    if (cell === 'elf-crown' || cell === 'headelf' || cell === 'crown') next.crown = Math.min(5, next.crown + 1);
  }
  if (next.gold) lines.push('Gold: The bag is doing the talking.');
  if (next.emerald) lines.push('Emerald: Collect the room, then the rail.');
  if (next.obsidian) lines.push('Obsidian: Quiet luxury. Loud landing.');
  if (next.crown) lines.push('Crown: The workshop noticed.');
  const burst = ELF_IDS.every((id) => next[id] >= 3) || ELF_IDS.some((id) => next[id] >= 5);
  return { meters: next, burst, lines };
}

export function surpriseJackpotDrop(float: number, meters: JackpotMeters): { triggered: boolean; tier: JackpotTier | null; payout: number } {
  if (float < 0.97) return { triggered: false, tier: null, payout: 0 };
  const tier = JACKPOT_TIERS[Math.min(3, Math.floor((float - 0.97) / 0.0075))] ?? 'mini';
  return { triggered: true, tier, payout: meters[tier] };
}

export function weekendWindow(now: number): { start: number; end: number; open: boolean } {
  const date = new Date(now);
  const day = date.getUTCDay();
  const start = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() - ((day + 1) % 7), 0, 0, 0);
  const end = start + 48 * 60 * 60 * 1000;
  return { start, end, open: now >= start && now < end };
}

export function raffleTicketsFor(kind: 'join' | 'milestone' | 'bigwin' | 'amoe'): number {
  if (kind === 'bigwin') return 5;
  if (kind === 'milestone') return 3;
  return 1;
}

export { resolvePlinko, resolveDice, resolveCrash };
export type { PlinkoParams, PlinkoRisk, PlinkoRows };
void payoutUnits;
