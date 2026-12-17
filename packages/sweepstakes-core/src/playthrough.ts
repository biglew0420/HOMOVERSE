export type PlaythroughLot = {
  id: string;
  source: string;
  principal: number;
  locked: number;
  wagerLeft: number;
};

export function openLot(id: string, source: string, amount: number, multiplier: number): PlaythroughLot {
  if (!Number.isInteger(amount) || amount <= 0) throw new Error('lot amount');
  if (!Number.isInteger(multiplier) || multiplier < 1) throw new Error('lot multiplier');
  return { id, source, principal: amount, locked: amount, wagerLeft: amount * multiplier };
}

/**
 * Redeemable Sweeps Coins are staked first. Unplayed coins are spent only when redeemable is short.
 * The full stake advances the oldest grants first. A finished grant releases whatever of it is still unplayed.
 */
export function applyScPlaythrough(lots: readonly PlaythroughLot[], fromUnplayed: number, stake: number): { lots: PlaythroughLot[]; unlock: number } {
  const next = lots.map((lot) => ({ ...lot }));
  let spend = fromUnplayed;
  for (const lot of next) {
    if (spend <= 0) break;
    const used = Math.min(lot.locked, spend);
    lot.locked -= used;
    spend -= used;
  }
  let wager = stake;
  let unlock = 0;
  for (const lot of next) {
    if (wager <= 0) break;
    if (lot.wagerLeft <= 0) continue;
    const used = Math.min(lot.wagerLeft, wager);
    lot.wagerLeft -= used;
    wager -= used;
    if (lot.wagerLeft === 0 && lot.locked > 0) {
      unlock += lot.locked;
      lot.locked = 0;
    }
  }
  return { lots: next, unlock };
}
