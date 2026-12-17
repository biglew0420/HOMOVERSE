export type InstantGame = 'dice' | 'plinko' | 'crash';

export type DiceParams = { target: number };
export type PlinkoParams = { rows: 8 | 12 | 16 };
export type CrashParams = { cashoutAt: number };
export type MinesParams = { mineCount: number };

const SHAPES: Record<8 | 12 | 16, number[]> = {
  8: [5.6, 2.1, 1.1, 1, 0.5, 1, 1.1, 2.1, 5.6],
  12: [10, 3, 1.6, 1.4, 1.1, 1, 0.5, 1, 1.1, 1.4, 1.6, 3, 10],
  16: [16, 9, 2, 1.4, 1.4, 1.2, 1.1, 1, 0.5, 1, 1.1, 1.2, 1.4, 1.4, 2, 9, 16],
};

export function binomialProbs(rows: number): number[] {
  const probs: number[] = [];
  for (let k = 0; k <= rows; k++) {
    let c = 1;
    for (let i = 0; i < k; i++) c = (c * (rows - i)) / (i + 1);
    probs.push(c / 2 ** rows);
  }
  return probs;
}

export function plinkoMultipliers(rows: 8 | 12 | 16, rtp: number): number[] {
  const shape = SHAPES[rows];
  const probs = binomialProbs(rows);
  const ev = shape.reduce((sum, weight, index) => sum + weight * probs[index], 0);
  return shape.map((weight) => Math.round(((weight * rtp) / ev) * 100) / 100);
}

export function plinkoExpectedReturn(rows: 8 | 12 | 16, rtp: number): number {
  const table = plinkoMultipliers(rows, rtp);
  return binomialProbs(rows).reduce((sum, prob, index) => sum + prob * table[index], 0);
}

export function diceOutcome(float: number, target: number, rtp: number) {
  if (target < 2 || target > 96) throw new Error('dice target');
  const roll = float * 100;
  const win = roll < target;
  const multiplier = (rtp * 100) / target;
  return { roll, win, multiplier };
}

export function crashPoint(float: number, rtp: number): number {
  if (!(float >= 0 && float < 1)) throw new Error('float');
  const edge = 1 - rtp;
  if (float < edge || float >= 1) return 1;
  const raw = (1 - edge) / (1 - float);
  return Math.max(1, Math.floor(raw * 100) / 100);
}

export function minePositions(floats: readonly number[], mineCount: number, grid = 25): number[] {
  if (mineCount < 1 || mineCount >= grid) throw new Error('mine count');
  if (floats.length < mineCount) throw new Error('floats');
  const bag = Array.from({ length: grid }, (_, index) => index);
  for (let i = 0; i < mineCount; i++) {
    const span = grid - i;
    const j = i + Math.min(span - 1, Math.floor(floats[i] * span));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  return bag.slice(0, mineCount).sort((a, b) => a - b);
}

export function minesMultiplier(safeReveals: number, mineCount: number, grid: number, rtp: number): number {
  const safe = grid - mineCount;
  if (safeReveals < 0 || safeReveals > safe) throw new Error('reveals');
  let multiplier = 1;
  for (let i = 0; i < safeReveals; i++) multiplier *= (grid - i) / (safe - i);
  return multiplier * rtp;
}

export function payoutUnits(stake: number, multiplier: number, win: boolean): number {
  if (!win) return 0;
  return Math.floor(stake * multiplier);
}

export function resolveDice(float: number, stake: number, params: DiceParams, rtp: number) {
  const outcome = diceOutcome(float, params.target, rtp);
  const payout = payoutUnits(stake, outcome.multiplier, outcome.win);
  const detail = outcome.win
    ? `Roll ${outcome.roll.toFixed(2)} under ${params.target}. Returned ${payout}.`
    : `Roll ${outcome.roll.toFixed(2)}. Target was under ${params.target}. No return this round.`;
  return { payout, detail, public: { roll: outcome.roll, target: params.target, multiplier: outcome.multiplier } };
}

export function resolvePlinko(floats: readonly number[], stake: number, params: PlinkoParams, rtp: number) {
  if (floats.length < params.rows) throw new Error('plinko floats');
  let rights = 0;
  const path: number[] = [];
  for (let row = 0; row < params.rows; row++) {
    const right = floats[row] >= 0.5 ? 1 : 0;
    path.push(right);
    rights += right;
  }
  const table = plinkoMultipliers(params.rows, rtp);
  const multiplier = table[rights];
  const payout = payoutUnits(stake, multiplier, multiplier > 0);
  const detail = payout > 0
    ? `Ball landed in slot ${rights}. Returned ${payout}.`
    : `Ball landed in slot ${rights}. No return this round.`;
  return { payout, detail, public: { path, bucket: rights, multiplier } };
}

export function resolveCrash(float: number, stake: number, params: CrashParams, rtp: number) {
  if (params.cashoutAt < 1.01) throw new Error('cashout');
  const point = crashPoint(float, rtp);
  const win = params.cashoutAt <= point;
  const payout = payoutUnits(stake, params.cashoutAt, win);
  const detail = win
    ? `Crash point ${point.toFixed(2)}. Leave-at ${params.cashoutAt.toFixed(2)} held. Returned ${payout}.`
    : `Crash point ${point.toFixed(2)}. Leave-at ${params.cashoutAt.toFixed(2)} was not reached. No return this round.`;
  return { payout, detail, public: { point, cashoutAt: params.cashoutAt } };
}
