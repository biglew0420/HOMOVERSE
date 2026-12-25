import {
  HOUSE_PLINKO_RTP,
  assertPlinkoRows,
  binomialProbs,
  plinkoBoardMultipliers,
  resolveBoardPlinko,
  type PlinkoRisk,
  type PlinkoRows,
} from './plinko';

export type InstantGame = 'dice' | 'plinko' | 'crash';

export type DiceParams = { target: number };
export type PlinkoParams = { rows: PlinkoRows; risk?: PlinkoRisk };
export type CrashParams = { cashoutAt: number };
export type MinesParams = { mineCount: number };

export { binomialProbs };

export function plinkoMultipliers(rows: PlinkoRows, rtp: number): number[] {
  return plinkoBoardMultipliers('classic', rows, 'medium').map((value) => Math.round(value * (rtp / HOUSE_PLINKO_RTP) * 100) / 100);
}

export function plinkoExpectedReturn(rows: PlinkoRows, rtp: number): number {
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
  const rows = assertPlinkoRows(params.rows);
  if (floats.length < rows) throw new Error('plinko floats');
  const resolved = resolveBoardPlinko(floats, stake, 'vault', rows, params.risk ?? 'medium');
  const last = resolved.public.balls[0];
  const scale = rtp / HOUSE_PLINKO_RTP;
  const payout = payoutUnits(stake, last.multiplier * scale, last.multiplier > 0);
  const detail = payout > 0
    ? `Ball landed in slot ${last.bucket}. Returned ${payout}.`
    : `Ball landed in slot ${last.bucket}. No return this round.`;
  return { payout, detail, public: { path: last.path, bucket: last.bucket, multiplier: last.multiplier, rows, risk: params.risk ?? 'medium', drops: last.drops, redrops: resolved.public.redrops } };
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
