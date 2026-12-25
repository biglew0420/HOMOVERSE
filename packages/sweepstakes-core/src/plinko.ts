/** Plinko rows, risk curves, bonus boards, and RTP math. Play uses Gold Coins or Sweeps Coins. */

export const HOUSE_PLINKO_RTP = 0.945;
export const PLINKO_ROWS = [8, 10, 12, 14, 16] as const;
export const PLINKO_RISKS = ['low', 'medium', 'high'] as const;
export const MAX_PLINKO_REDROPS = 3;
export const STORM_BALL_COUNT = 100;
export const STORM_BALL_RTP = 0.9;
export const STORM_BONUS_RTP = 0.045;
export const GATE_STACK = [1, 2, 4, 6] as const;
export const CROWN_BUMP_CHANCE = 0.18;
export const CROWN_BUMP_ADD = 0.05;

export type PlinkoRows = (typeof PLINKO_ROWS)[number];
export type PlinkoRisk = (typeof PLINKO_RISKS)[number];
export type PlinkoBoardId =
  | 'vault'
  | 'penny'
  | 'classic'
  | 'twin-split'
  | 'elves'
  | 'crown'
  | 'velvet'
  | 'turbo'
  | 'gates'
  | 'storm';

export type PlinkoBonusKind = 'redrop' | 'elves' | 'velvet' | 'gates' | 'storm' | null;

export type PlinkoTheme = {
  id: PlinkoBoardId;
  name: string;
  bonus: PlinkoBonusKind;
  bonusLabel: string | null;
  backdrop: [string, string];
  peg: string;
  rim: string;
  ball: string;
  ballGlow: string;
  emblem: string;
};

export const PLINKO_THEMES: Record<PlinkoBoardId, PlinkoTheme> = {
  vault: {
    id: 'vault',
    name: 'Vault Plinko',
    bonus: 'redrop',
    bonusLabel: 'BONUS',
    backdrop: ['#1a1408', '#07060a'],
    peg: '#e0c36a',
    rim: '#f6edd6',
    ball: '#f4eee2',
    ballGlow: '#e0c36a',
    emblem: 'WARP',
  },
  penny: {
    id: 'penny',
    name: '1¢ Penny Plinko',
    bonus: null,
    bonusLabel: null,
    backdrop: ['#3a1c12', '#140c0a'],
    peg: '#e0b089',
    rim: '#c4784a',
    ball: '#d4894a',
    ballGlow: '#f0c090',
    emblem: '1¢',
  },
  classic: {
    id: 'classic',
    name: 'Classic Gold Plinko',
    bonus: null,
    bonusLabel: null,
    backdrop: ['#14120e', '#0b0b10'],
    peg: '#c9a45b',
    rim: '#e0c36a',
    ball: '#f6edd6',
    ballGlow: '#e0c36a',
    emblem: 'GOLD',
  },
  'twin-split': {
    id: 'twin-split',
    name: 'Twin-Split Plinko',
    bonus: null,
    bonusLabel: null,
    backdrop: ['#06202a', '#041018'],
    peg: '#5ce1ff',
    rim: '#e0c36a',
    ball: '#9af0ff',
    ballGlow: '#5ce1ff',
    emblem: 'TWIN',
  },
  elves: {
    id: 'elves',
    name: 'Homo Elves Plinko Drop',
    bonus: 'elves',
    bonusLabel: 'BONUS',
    backdrop: ['#0d1a12', '#07110c'],
    peg: '#7dcea0',
    rim: '#e0c36a',
    ball: '#e0c36a',
    ballGlow: '#b8f0c8',
    emblem: 'ELVES',
  },
  crown: {
    id: 'crown',
    name: 'Crown Bumper Plinko',
    bonus: null,
    bonusLabel: null,
    backdrop: ['#2a0c14', '#12080c'],
    peg: '#f0d48a',
    rim: '#c41e3a',
    ball: '#ff6b81',
    ballGlow: '#e0c36a',
    emblem: 'CROWN',
  },
  velvet: {
    id: 'velvet',
    name: 'Velvet Jackpot Plinko',
    bonus: 'velvet',
    bonusLabel: 'BONUS',
    backdrop: ['#1a0c28', '#0c0814'],
    peg: '#d4b4ff',
    rim: '#e0c36a',
    ball: '#f4eee2',
    ballGlow: '#c9a0ff',
    emblem: 'JACKPOT',
  },
  turbo: {
    id: 'turbo',
    name: 'Turbo Rain Plinko',
    bonus: null,
    bonusLabel: null,
    backdrop: ['#062016', '#04140e'],
    peg: '#3dffb0',
    rim: '#e0c36a',
    ball: '#d8ffe8',
    ballGlow: '#3dffb0',
    emblem: 'TURBO',
  },
  gates: {
    id: 'gates',
    name: 'Multiplier Gates Plinko',
    bonus: 'gates',
    bonusLabel: 'BONUS',
    backdrop: ['#22081f', '#100814'],
    peg: '#ff6ad5',
    rim: '#e0c36a',
    ball: '#ffd6f4',
    ballGlow: '#ff6ad5',
    emblem: '×6',
  },
  storm: {
    id: 'storm',
    name: '100-Ball Storm Plinko',
    bonus: 'storm',
    bonusLabel: 'BONUS',
    backdrop: ['#071428', '#040814'],
    peg: '#7eb6ff',
    rim: '#e0c36a',
    ball: '#ffe08a',
    ballGlow: '#7eb6ff',
    emblem: 'STORM',
  },
};

export function isPlinkoRows(value: number): value is PlinkoRows {
  return (PLINKO_ROWS as readonly number[]).includes(value);
}

export function isPlinkoRisk(value: string): value is PlinkoRisk {
  return (PLINKO_RISKS as readonly string[]).includes(value);
}

export function assertPlinkoRows(rows: number): PlinkoRows {
  if (!isPlinkoRows(rows)) throw new Error('plinko rows');
  return rows;
}

export function binomialProbs(rows: number): number[] {
  const probs: number[] = [];
  for (let k = 0; k <= rows; k++) {
    let c = 1;
    for (let i = 0; i < k; i++) c = (c * (rows - i)) / (i + 1);
    probs.push(c / 2 ** rows);
  }
  return probs;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

const SHAPES: Record<PlinkoRisk, Record<PlinkoRows, number[]>> = {
  low: {
    8: [5.6, 2.1, 1.1, 1, 0.5, 1, 1.1, 2.1, 5.6],
    10: [8.9, 3, 1.4, 1.1, 1, 0.5, 1, 1.1, 1.4, 3, 8.9],
    12: [10, 3, 1.6, 1.4, 1.1, 1, 0.5, 1, 1.1, 1.4, 1.6, 3, 10],
    14: [7.1, 4, 1.9, 1.4, 1.3, 1.1, 1, 0.5, 1, 1.1, 1.3, 1.4, 1.9, 4, 7.1],
    16: [16, 9, 2, 1.4, 1.4, 1.2, 1.1, 1, 0.5, 1, 1.1, 1.2, 1.4, 1.4, 2, 9, 16],
  },
  medium: {
    8: [13, 3, 1.3, 0.7, 0.4, 0.7, 1.3, 3, 13],
    10: [22, 5, 2, 1.4, 0.6, 0.4, 0.6, 1.4, 2, 5, 22],
    12: [33, 11, 4, 2, 1.1, 0.6, 0.3, 0.6, 1.1, 2, 4, 11, 33],
    14: [58, 15, 7, 4, 1.9, 1, 0.5, 0.2, 0.5, 1, 1.9, 4, 7, 15, 58],
    16: [110, 41, 10, 5, 3, 1.5, 1, 0.5, 0.3, 0.5, 1, 1.5, 3, 5, 10, 41, 110],
  },
  high: {
    8: [29, 4, 1.5, 0.3, 0.2, 0.3, 1.5, 4, 29],
    10: [76, 10, 3, 0.9, 0.3, 0.2, 0.3, 0.9, 3, 10, 76],
    12: [170, 24, 8.1, 2, 0.7, 0.2, 0.2, 0.2, 0.7, 2, 8.1, 24, 170],
    14: [420, 56, 18, 5, 1.9, 0.3, 0.2, 0.2, 0.2, 0.3, 1.9, 5, 18, 56, 420],
    16: [1000, 130, 26, 9, 4, 2, 0.2, 0.2, 0.2, 0.2, 0.2, 2, 4, 9, 26, 130, 1000],
  },
};

function shapeFor(rows: PlinkoRows, risk: PlinkoRisk): number[] {
  return SHAPES[risk][rows];
}

function tableEv(table: number[], rows: number): number {
  return binomialProbs(rows).reduce((sum, prob, index) => sum + prob * table[index], 0);
}

function normalizeTable(shape: number[], rows: number, rtp: number, floor = 0.1): number[] {
  const probs = binomialProbs(rows);
  const ev = shape.reduce((sum, weight, index) => sum + weight * probs[index], 0);
  const table = shape.map((weight) => Math.max(floor, round2((weight * rtp) / ev)));
  const ranked = probs
    .map((prob, index) => ({ prob, index }))
    .sort((a, b) => b.prob - a.prob);
  const hi = rtp + 0.0045;
  const lo = Math.max(floor, rtp - 0.0045);
  let guard = 0;
  while (tableEv(table, rows) > hi && guard < 800) {
    const slot = ranked[guard % ranked.length];
    if (table[slot.index] > floor) table[slot.index] = round2(table[slot.index] - 0.01);
    guard += 1;
  }
  guard = 0;
  while (tableEv(table, rows) < lo && guard < 800) {
    const slot = ranked[guard % ranked.length];
    table[slot.index] = round2(table[slot.index] + 0.01);
    guard += 1;
  }
  return table;
}

const multiplierCache = new Map<string, number[]>();

export function plinkoMultipliers(rows: PlinkoRows, risk: PlinkoRisk = 'medium', rtp = HOUSE_PLINKO_RTP): number[] {
  const key = `${rows}:${risk}:${rtp}`;
  const hit = multiplierCache.get(key);
  if (hit) return hit;
  const floor = rtp < 0.2 ? 0.01 : 0.1;
  const table = normalizeTable(shapeFor(rows, risk), rows, rtp, floor);
  multiplierCache.set(key, table);
  return table;
}

export function plinkoTableReturn(rows: PlinkoRows, risk: PlinkoRisk, rtp = HOUSE_PLINKO_RTP): number {
  const table = plinkoMultipliers(rows, risk, rtp);
  return binomialProbs(rows).reduce((sum, prob, index) => sum + prob * table[index], 0);
}

export function plinkoPortal(rows: number): { row: number; col: number } {
  const row = Math.max(3, Math.min(rows - 2, Math.round(rows * 0.62)));
  return { row, col: Math.floor(row / 2) };
}

export function pathHitsPortal(path: readonly number[], rows: number): boolean {
  const portal = plinkoPortal(rows);
  let rights = 0;
  for (let row = 0; row < path.length; row++) {
    if (row === portal.row && rights === portal.col) return true;
    rights += path[row] ? 1 : 0;
  }
  return false;
}

export function gateRows(rows: number): [number, number, number] {
  return [
    Math.max(1, Math.floor(rows * 0.22)),
    Math.max(2, Math.floor(rows * 0.5)),
    Math.min(rows - 2, Math.floor(rows * 0.78)),
  ];
}

export function gatesHit(path: readonly number[], rows: number): number {
  const gates = gateRows(rows);
  let rights = 0;
  let hits = 0;
  for (let row = 0; row < path.length; row++) {
    if (gates.includes(row) && rights === Math.floor(row / 2)) hits += 1;
    rights += path[row] ? 1 : 0;
  }
  return hits;
}

export function gateStackMultiplier(hits: number): number {
  return GATE_STACK[Math.max(0, Math.min(GATE_STACK.length - 1, hits))];
}

export function pathFromFloats(floats: readonly number[], rows: number, offset = 0): number[] {
  return Array.from({ length: rows }, (_, row) => ((floats[offset + row] ?? 0) >= 0.5 ? 1 : 0));
}

export function bucketOf(path: readonly number[]): number {
  return path.reduce((sum, step) => sum + (step ? 1 : 0), 0);
}

export type PlinkoDrop = {
  path: number[];
  bucket: number;
  multiplier: number;
  redrop: boolean;
  gatesHit: number;
  gateStack: number;
};

function payingDrop(
  floats: readonly number[],
  rows: PlinkoRows,
  risk: PlinkoRisk,
  rtp: number,
  offset: number,
  bonus: PlinkoBonusKind,
  board: PlinkoBoardId = 'classic',
): { drops: PlinkoDrop[]; used: number; payoutMult: number } {
  const drops: PlinkoDrop[] = [];
  let cursor = offset;
  let redrops = 0;
  const allowPortal = bonus === 'redrop';
  while (true) {
    const path = pathFromFloats(floats, rows, cursor);
    cursor += rows;
    const bucket = bucketOf(path);
    const table = bonus === 'storm' && rtp === STORM_BONUS_RTP
      ? stormBonusMultipliers(rows, risk)
      : plinkoBoardMultipliers(board, rows, risk);
    const hits = bonus === 'gates' ? gatesHit(path, rows) : 0;
    const stack = bonus === 'gates' ? gateStackMultiplier(hits) : 1;
    const portal = allowPortal && redrops < MAX_PLINKO_REDROPS && pathHitsPortal(path, rows);
    const multiplier = portal ? 0 : round2(table[bucket] * stack);
    drops.push({ path, bucket, multiplier, redrop: portal, gatesHit: hits, gateStack: stack });
    if (!portal) {
      return { drops, used: cursor - offset, payoutMult: multiplier };
    }
    redrops += 1;
  }
}

export function reservedPlinkoFloats(rows: number, balls: number, bonus: PlinkoBonusKind, crown = false): number {
  const perBall = rows * (bonus === 'redrop' ? 1 + MAX_PLINKO_REDROPS : 1);
  const crownExtra = crown ? rows * (bonus === 'redrop' ? 1 + MAX_PLINKO_REDROPS : 1) : 0;
  const stormBonus = bonus === 'storm' ? rows : 0;
  return balls * (perBall + crownExtra) + stormBonus + (balls === 2 ? 1 : 0);
}

export function elvesJackpotMult(bucket: number, rows: number): number {
  if (bucket === 0 || bucket === rows) return 8;
  if (bucket === 1 || bucket === rows - 1) return 3;
  return 0;
}

export function velvetJackpotMult(bucket: number, rows: number): number {
  if (bucket === 0) return 12;
  if (bucket === rows) return 6;
  if (bucket === 1) return 4;
  if (bucket === rows - 1) return 2;
  return 0;
}

function jackpotEv(rows: PlinkoRows, kind: 'elves' | 'velvet'): number {
  const probs = binomialProbs(rows);
  return probs.reduce((sum, prob, bucket) => sum + prob * (kind === 'elves' ? elvesJackpotMult(bucket, rows) : velvetJackpotMult(bucket, rows)), 0);
}

function gatesEvFactor(rows: PlinkoRows): number {
  const total = 2 ** rows;
  let sum = 0;
  for (let mask = 0; mask < total; mask++) {
    const path = Array.from({ length: rows }, (_, row) => (mask >> row) & 1);
    sum += gateStackMultiplier(gatesHit(path, rows));
  }
  return sum / total;
}

export function boardTableRtp(board: PlinkoBoardId, rows: PlinkoRows): number {
  if (board === 'storm') return STORM_BALL_RTP;
  if (board === 'gates') return HOUSE_PLINKO_RTP / gatesEvFactor(rows);
  if (board === 'elves') return Math.max(0.55, HOUSE_PLINKO_RTP - jackpotEv(rows, 'elves'));
  if (board === 'velvet') return Math.max(0.55, HOUSE_PLINKO_RTP - jackpotEv(rows, 'velvet'));
  if (board === 'crown') return Math.max(0.55, HOUSE_PLINKO_RTP - rows * CROWN_BUMP_CHANCE * CROWN_BUMP_ADD);
  return HOUSE_PLINKO_RTP;
}

function stackedGateReturn(table: number[], rows: PlinkoRows): number {
  const total = 2 ** rows;
  let sum = 0;
  for (let mask = 0; mask < total; mask++) {
    const path = Array.from({ length: rows }, (_, row) => (mask >> row) & 1);
    sum += table[bucketOf(path)] * gateStackMultiplier(gatesHit(path, rows));
  }
  return sum / total;
}

function fitTableToReturn(table: number[], rows: PlinkoRows, measure: (next: number[]) => number, floor = 0.1): number[] {
  const next = [...table];
  const ranked = binomialProbs(rows)
    .map((prob, index) => ({ prob, index }))
    .sort((a, b) => b.prob - a.prob);
  let guard = 0;
  while (measure(next) > 0.9495 && guard < 800) {
    const slot = ranked[guard % ranked.length];
    if (next[slot.index] > floor) next[slot.index] = round2(next[slot.index] - 0.01);
    guard += 1;
  }
  guard = 0;
  while (measure(next) < 0.9405 && guard < 800) {
    const slot = ranked[guard % ranked.length];
    next[slot.index] = round2(next[slot.index] + 0.01);
    guard += 1;
  }
  return next;
}

const boardCache = new Map<string, number[]>();

export function plinkoBoardMultipliers(board: PlinkoBoardId, rows: PlinkoRows, risk: PlinkoRisk): number[] {
  const key = `${board}:${rows}:${risk}`;
  const hit = boardCache.get(key);
  if (hit) return hit;
  const table = plinkoMultipliers(rows, risk, boardTableRtp(board, rows));
  let fitted = table;
  if (board === 'storm') {
    const mega = plinkoMultipliers(rows, risk, STORM_BONUS_RTP);
    fitted = fitTableToReturn(table, rows, (next) => tableEv(next, rows) + tableEv(mega, rows));
  } else if (board !== 'gates' && board !== 'elves' && board !== 'velvet' && board !== 'crown') {
    fitted = fitTableToReturn(table, rows, (next) => tableEv(next, rows));
  } else if (board === 'gates') fitted = fitTableToReturn(table, rows, (next) => stackedGateReturn(next, rows));
  else if (board === 'elves') fitted = fitTableToReturn(table, rows, (next) => tableEv(next, rows) + jackpotEv(rows, 'elves'));
  else if (board === 'velvet') fitted = fitTableToReturn(table, rows, (next) => tableEv(next, rows) + jackpotEv(rows, 'velvet'));
  else fitted = fitTableToReturn(table, rows, (next) => tableEv(next, rows) + rows * CROWN_BUMP_CHANCE * CROWN_BUMP_ADD);
  boardCache.set(key, fitted);
  return fitted;
}

export function stormBonusMultipliers(rows: PlinkoRows, risk: PlinkoRisk): number[] {
  return plinkoMultipliers(rows, risk, STORM_BONUS_RTP);
}

export function loungePlinkoExpectedReturn(board: PlinkoBoardId, rows: PlinkoRows, risk: PlinkoRisk): number {
  const table = plinkoBoardMultipliers(board, rows, risk);
  const base = tableEv(table, rows);
  if (board === 'gates') return stackedGateReturn(table, rows);
  if (board === 'elves') return base + jackpotEv(rows, 'elves');
  if (board === 'velvet') return base + jackpotEv(rows, 'velvet');
  if (board === 'crown') return base + rows * CROWN_BUMP_CHANCE * CROWN_BUMP_ADD;
  if (board === 'storm') return base + tableEv(stormBonusMultipliers(rows, risk), rows);
  return base;
}

export type ResolvedPlinkoBall = {
  path: number[];
  bucket: number;
  multiplier: number;
  splitAt?: number;
  drops: PlinkoDrop[];
  gatesHit: number;
  gateStack: number;
  jackpotBonus: number;
};

export function resolveBoardPlinko(
  floats: readonly number[],
  stake: number,
  board: PlinkoBoardId,
  rows: PlinkoRows,
  risk: PlinkoRisk,
): {
  payout: number;
  detail: string;
  public: {
    variant: PlinkoBoardId;
    balls: ResolvedPlinkoBall[];
    rows: PlinkoRows;
    risk: PlinkoRisk;
    jackpotWon: 'mini' | 'minor' | 'major' | 'grand' | null;
    stormBonus: ResolvedPlinkoBall | null;
    redrops: number;
    bonus: PlinkoBonusKind;
  };
} {
  const theme = PLINKO_THEMES[board];
  const rtp = boardTableRtp(board, rows);
  const balls: ResolvedPlinkoBall[] = [];
  let cursor = 0;
  let jackpotWon: 'mini' | 'minor' | 'major' | 'grand' | null = null;
  const ballCount = board === 'twin-split' ? 2 : board === 'turbo' ? 5 : board === 'storm' ? STORM_BALL_COUNT : 1;
  let splitAt: number | undefined;
  if (board === 'twin-split') {
    splitAt = 3 + Math.floor((floats[0] ?? 0) * 5);
    cursor = 1;
  }

  for (let i = 0; i < ballCount; i++) {
    const resolved = payingDrop(floats, rows, risk, rtp, cursor, theme.bonus, board);
    cursor += rows * (theme.bonus === 'redrop' ? 1 + MAX_PLINKO_REDROPS : 1);
    const last = resolved.drops[resolved.drops.length - 1];
    let multiplier = last.multiplier;
    let jackpotBonus = 0;
    if (board === 'crown') {
      const bumps = last.path.filter((_, row) => (floats[cursor + row] ?? 0) > 1 - CROWN_BUMP_CHANCE).length;
      cursor += rows;
      multiplier = round2(multiplier + bumps * CROWN_BUMP_ADD);
    }
    if (board === 'elves' || board === 'velvet') {
      jackpotBonus = board === 'elves' ? elvesJackpotMult(last.bucket, rows) : velvetJackpotMult(last.bucket, rows);
      multiplier = round2(multiplier + jackpotBonus);
      if (last.bucket === 0) jackpotWon = 'grand';
      else if (last.bucket === 1) jackpotWon = 'major';
      else if (last.bucket === rows - 1) jackpotWon = 'minor';
      else if (last.bucket === rows) jackpotWon = 'mini';
    }
    balls.push({
      path: last.path,
      bucket: last.bucket,
      multiplier,
      splitAt,
      drops: resolved.drops,
      gatesHit: last.gatesHit,
      gateStack: last.gateStack,
      jackpotBonus,
    });
  }

  let stormBonus: ResolvedPlinkoBall | null = null;
  if (board === 'storm') {
    const mega = payingDrop(floats, rows, risk, STORM_BONUS_RTP, cursor, 'storm', 'storm');
    const last = mega.drops[mega.drops.length - 1];
    stormBonus = {
      path: last.path,
      bucket: last.bucket,
      multiplier: last.multiplier,
      drops: mega.drops,
      gatesHit: 0,
      gateStack: 1,
      jackpotBonus: 0,
    };
  }

  const ballStake = board === 'storm' ? stake : stake;
  const wave = balls.reduce((sum, ball) => sum + ballStake * ball.multiplier, 0) / (board === 'twin-split' || board === 'turbo' || board === 'storm' ? balls.length : 1);
  const stormPay = stormBonus ? (board === 'storm' ? stake * STORM_BALL_COUNT * stormBonus.multiplier : 0) : 0;
  const raw = board === 'storm' ? wave * STORM_BALL_COUNT + stormPay : wave;
  const charge = board === 'storm' ? stake * STORM_BALL_COUNT : stake;
  const payout = Math.min(Math.floor(raw), charge * 250);
  const redrops = balls.reduce((sum, ball) => sum + ball.drops.filter((drop) => drop.redrop).length, 0);
  const detail = stormBonus
    ? `Storm Plinko rained ${STORM_BALL_COUNT} balls and the Golden Mega Bonus Ball paid ${payout}.`
    : `${theme.name} paid ${payout} across ${balls.length} ball${balls.length === 1 ? '' : 's'}${redrops ? ` after ${redrops} re-drop${redrops === 1 ? '' : 's'}` : ''}.`;
  return {
    payout,
    detail,
    public: { variant: board, balls, rows, risk, jackpotWon, stormBonus, redrops, bonus: theme.bonus },
  };
}
