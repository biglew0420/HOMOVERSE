/** Cascading / tumble resolution, free spins, and HOMOVERSE bonus features. */

import {
  drawGrid,
  pickSymbol,
  resolveSlotSpin,
  slotFloatCount,
  type JackpotMeters,
  type JackpotTier,
  type SlotGrid,
  type SlotSpinResult,
  type SlotTitle,
} from './slots';

export const CASCADE_MULTIPLIERS = [1, 2, 3, 5, 8, 10] as const;
export const MAX_CASCADES = 6;
export const MAX_FREE_SPINS = 16;
export const BONUS_PLINKO_ROWS = 8;

export type GridCell = { reel: number; row: number };

export type TumbleWin = {
  symbol: string;
  count: number;
  amount: number;
  cells: GridCell[];
};

export type CascadeStep = {
  grid: SlotGrid;
  wins: TumbleWin[];
  removed: GridCell[];
  multiplier: number;
  payout: number;
};

export type FreeSpinRound = {
  grid: SlotGrid;
  cascades: CascadeStep[];
  finalGrid: SlotGrid;
  payout: number;
  retrigger: number;
};

export type BonusPocketKind = 'mult' | 'coins' | 'jackpot';

export type BonusPocket = {
  kind: BonusPocketKind;
  label: string;
  mult?: number;
  tier?: JackpotTier;
};

export type BonusPlinkoDrop = {
  path: number[];
  bucket: number;
  pocket: BonusPocket;
  payout: number;
  jackpotWon: JackpotTier | null;
};

export const HOMO_ELVES_POCKETS: BonusPocket[] = [
  { kind: 'jackpot', tier: 'grand', label: 'GRAND' },
  { kind: 'mult', mult: 20, label: '20×' },
  { kind: 'mult', mult: 8, label: '8×' },
  { kind: 'coins', mult: 4, label: 'COINS' },
  { kind: 'mult', mult: 2, label: '2×' },
  { kind: 'coins', mult: 4, label: 'COINS' },
  { kind: 'mult', mult: 8, label: '8×' },
  { kind: 'mult', mult: 20, label: '20×' },
  { kind: 'jackpot', tier: 'mini', label: 'MINI' },
];

export const REGULARS_PICKS = [2, 3, 4, 5, 8, 12];

type Cursor = { floats: readonly number[]; i: number };

function nextFloat(cursor: Cursor): number {
  const value = cursor.floats[cursor.i] ?? 0;
  cursor.i += 1;
  return value;
}

function cloneGrid(grid: SlotGrid): SlotGrid {
  return grid.map((column) => [...column]);
}

function cellKey(cell: GridCell): string {
  return `${cell.reel}:${cell.row}`;
}

export function countSymbol(title: SlotTitle, grid: SlotGrid, symbol: string): { count: number; cells: GridCell[] } {
  const cells: GridCell[] = [];
  for (let reel = 0; reel < title.reels; reel++) {
    for (let row = 0; row < title.rows; row++) {
      if (grid[reel][row] === symbol) cells.push({ reel, row });
    }
  }
  return { count: cells.length, cells };
}

export function evaluateTumble(title: SlotTitle, grid: SlotGrid, stake: number, multiplier: number): { wins: TumbleWin[]; payout: number; removed: GridCell[] } {
  const minCount = title.minTumble ?? 8;
  const table = title.tumblePays ?? {};
  const wins: TumbleWin[] = [];
  const removed = new Map<string, GridCell>();
  const skip = new Set([title.scatter, title.bonusMark, title.coin, title.jackpotMark].filter(Boolean) as string[]);

  for (const symbol of Object.keys(table)) {
    if (skip.has(symbol)) continue;
    const cells: GridCell[] = [];
    for (let reel = 0; reel < title.reels; reel++) {
      for (let row = 0; row < title.rows; row++) {
        const cell = grid[reel][row];
        const wildHit = Boolean(title.wild && cell === title.wild && symbol !== title.wild);
        if (cell === symbol || wildHit) cells.push({ reel, row });
      }
    }
    if (cells.length < minCount) continue;
    const pays = table[symbol];
    let multiple = 0;
    for (const row of pays) {
      if (cells.length >= row.min) multiple = row.pay;
    }
    if (!multiple) continue;
    const amount = Math.floor(stake * multiple * multiplier);
    wins.push({ symbol, count: cells.length, amount, cells });
    for (const cell of cells) removed.set(cellKey(cell), cell);
  }

  return { wins, payout: wins.reduce((sum, win) => sum + win.amount, 0), removed: [...removed.values()] };
}

export function tumbleGrid(title: SlotTitle, grid: SlotGrid, removed: GridCell[], cursor: Cursor): SlotGrid {
  const gone = new Set(removed.map(cellKey));
  const next: SlotGrid = [];
  for (let reel = 0; reel < title.reels; reel++) {
    const kept: string[] = [];
    for (let row = 0; row < title.rows; row++) {
      if (!gone.has(`${reel}:${row}`)) kept.push(grid[reel][row]);
    }
    const missing = title.rows - kept.length;
    const incoming: string[] = [];
    for (let i = 0; i < missing; i++) incoming.push(pickSymbol(title, nextFloat(cursor)));
    next.push([...incoming, ...kept]);
  }
  return next;
}

export function resolveCascadeSequence(
  title: SlotTitle,
  start: SlotGrid,
  stake: number,
  cursor: Cursor,
  startMultiplierIndex = 0,
): { cascades: CascadeStep[]; finalGrid: SlotGrid; payout: number } {
  const cascades: CascadeStep[] = [];
  let grid = cloneGrid(start);
  let payout = 0;
  for (let step = 0; step < MAX_CASCADES; step++) {
    const multiplier = CASCADE_MULTIPLIERS[Math.min(CASCADE_MULTIPLIERS.length - 1, startMultiplierIndex + step)];
    const evaluated = evaluateTumble(title, grid, stake, multiplier);
    if (evaluated.wins.length === 0) break;
    cascades.push({
      grid: cloneGrid(grid),
      wins: evaluated.wins,
      removed: evaluated.removed,
      multiplier,
      payout: evaluated.payout,
    });
    payout += evaluated.payout;
    grid = tumbleGrid(title, grid, evaluated.removed, cursor);
  }
  return { cascades, finalGrid: grid, payout };
}

function fillGrid(title: SlotTitle, cursor: Cursor): SlotGrid {
  const floats: number[] = [];
  for (let i = 0; i < title.reels * title.rows; i++) floats.push(nextFloat(cursor));
  return drawGrid(title, floats, 0);
}

export function freeSpinAward(count: number): number {
  if (count >= 5) return 12;
  if (count === 4) return 10;
  if (count >= 3) return 8;
  return 0;
}

export function bonusBallAward(count: number): number {
  if (count >= 5) return 5;
  if (count === 4) return 4;
  if (count >= 3) return 3;
  return 0;
}

export function plinkoPathFromFloats(floats: readonly number[], rows: number, offset = 0): { path: number[]; bucket: number } {
  let bucket = 0;
  const path: number[] = [];
  for (let row = 0; row < rows; row++) {
    const right = (floats[offset + row] ?? 0) >= 0.5 ? 1 : 0;
    path.push(right);
    bucket += right;
  }
  return { path, bucket };
}

export function resolveBonusPlinkoDrop(
  floats: readonly number[],
  stake: number,
  meters: JackpotMeters,
  offset = 0,
): BonusPlinkoDrop {
  const { path, bucket } = plinkoPathFromFloats(floats, BONUS_PLINKO_ROWS, offset);
  const pocket = HOMO_ELVES_POCKETS[bucket] ?? HOMO_ELVES_POCKETS[4];
  if (pocket.kind === 'jackpot' && pocket.tier) {
    return { path, bucket, pocket, payout: meters[pocket.tier], jackpotWon: pocket.tier };
  }
  const payout = Math.floor(stake * (pocket.mult ?? 0));
  return { path, bucket, pocket, payout, jackpotWon: null };
}

export function shufflePicks(floats: readonly number[], values: readonly number[], offset = 0): number[] {
  const bag = [...values];
  for (let i = 0; i < bag.length; i++) {
    const span = bag.length - i;
    const j = i + Math.min(span - 1, Math.floor((floats[offset + i] ?? 0) * span));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  return bag;
}

export type TumbleSpinResult = {
  grid: SlotGrid;
  cascades: CascadeStep[];
  finalGrid: SlotGrid;
  cascadePayout: number;
  freeSpins: FreeSpinRound[];
  freeSpinPayout: number;
  scatterCount: number;
  bonusCount: number;
  bonusTriggered: boolean;
  bonusKind: SlotTitle['bonus'] | null;
  bonusBalls: number;
  pickBoard: number[] | null;
  payout: number;
  detail: string;
};

export function titleFloatCount(title: SlotTitle): number {
  return title.tumble ? tumbleFloatCount(title) : slotFloatCount(title);
}

export function resolveTitleSpin(
  title: SlotTitle,
  floats: readonly number[],
  stake: number,
  meters: JackpotMeters,
): SlotSpinResult {
  if (!title.tumble) return resolveSlotSpin(title, floats, stake, meters);
  const tumbled = resolveTumbleSpin(title, floats, stake, meters);
  return {
    grid: tumbled.grid,
    lineWins: [],
    linePayout: tumbled.cascadePayout,
    holdTriggered: false,
    coins: Array.from({ length: title.reels * title.rows }, () => null),
    jackpotWon: null,
    jackpotPayout: 0,
    payout: tumbled.payout,
    detail: tumbled.detail,
    tumble: true,
    cascades: tumbled.cascades,
    finalGrid: tumbled.finalGrid,
    freeSpins: tumbled.freeSpins,
    freeSpinPayout: tumbled.freeSpinPayout,
    scatterCount: tumbled.scatterCount,
    bonusCount: tumbled.bonusCount,
    bonusTriggered: tumbled.bonusTriggered,
    bonusKind: tumbled.bonusKind,
    bonusBalls: tumbled.bonusBalls,
    pickBoard: tumbled.pickBoard,
  };
}

export function tumbleFloatCount(title: SlotTitle): number {
  const cells = title.reels * title.rows;
  const oneSpin = cells * (1 + MAX_CASCADES);
  const free = title.scatter ? MAX_FREE_SPINS * oneSpin : 0;
  const bonus = title.bonus === 'plinko-drop' ? 5 * BONUS_PLINKO_ROWS : title.bonus === 'pick' ? 6 : 0;
  return oneSpin + free + bonus;
}

export function resolveTumbleSpin(
  title: SlotTitle,
  floats: readonly number[],
  stake: number,
  meters: JackpotMeters,
): TumbleSpinResult {
  const cursor: Cursor = { floats, i: 0 };
  const grid = fillGrid(title, cursor);
  const base = resolveCascadeSequence(title, grid, stake, cursor, 0);
  const scatterCount = title.scatter ? countSymbol(title, grid, title.scatter).count : 0;
  const bonusCount = title.bonusMark ? countSymbol(title, grid, title.bonusMark).count : 0;
  let freeLeft = title.scatter ? freeSpinAward(scatterCount) : 0;
  const freeSpins: FreeSpinRound[] = [];
  let freeSpinPayout = 0;
  let retriggers = 0;

  while (freeLeft > 0 && freeSpins.length < MAX_FREE_SPINS) {
    freeLeft -= 1;
    const spinGrid = fillGrid(title, cursor);
    const sequence = resolveCascadeSequence(title, spinGrid, stake, cursor, 1);
    const again = title.scatter ? countSymbol(title, spinGrid, title.scatter).count : 0;
    const retrigger = retriggers < 1 ? freeSpinAward(again) : 0;
    if (retrigger) {
      retriggers += 1;
      freeLeft += retrigger;
    }
    freeSpins.push({
      grid: spinGrid,
      cascades: sequence.cascades,
      finalGrid: sequence.finalGrid,
      payout: sequence.payout,
      retrigger,
    });
    freeSpinPayout += sequence.payout;
  }

  const bonusBalls = title.bonus === 'plinko-drop' ? bonusBallAward(bonusCount) : 0;
  const pickBoard = title.bonus === 'pick' && bonusCount >= 3
    ? shufflePicks(Array.from({ length: 6 }, () => nextFloat(cursor)), REGULARS_PICKS)
    : null;
  const bonusTriggered = bonusBalls > 0 || pickBoard != null;
  const payout = base.payout + freeSpinPayout;
  const bits = [
    payout > 0 ? `Cascade wins ${payout}` : 'No cascade win',
    freeSpins.length ? `${freeSpins.length} free spins` : null,
    bonusTriggered ? (title.bonus === 'plinko-drop' ? `Plinko Drop Bonus with ${bonusBalls} ornaments` : 'Last Call pick bonus') : null,
  ].filter(Boolean);

  void meters;
  return {
    grid,
    cascades: base.cascades,
    finalGrid: base.finalGrid,
    cascadePayout: base.payout,
    freeSpins,
    freeSpinPayout,
    scatterCount,
    bonusCount,
    bonusTriggered,
    bonusKind: bonusTriggered ? title.bonus ?? null : null,
    bonusBalls,
    pickBoard,
    payout,
    detail: bits.join('. ') + '.',
  };
}
