import type { Currency } from './config';

export type Account =
  | 'gc_balance'
  | 'sc_unplayed_balance'
  | 'sc_redeemable_balance'
  | 'house_gc'
  | 'house_sc'
  | 'redemption_payable_sc';

export const HOUSE = 'house';

export type Line = {
  account: Account;
  owner: string;
  side: 'debit' | 'credit';
  amount: number;
};

export type JournalEntry = {
  id: string;
  idempotencyKey: string;
  at: string;
  currency: Currency;
  kind: string;
  lines: Line[];
};

export class LedgerError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LedgerError';
  }
}

export function accountCurrency(account: Account): Currency {
  if (account === 'gc_balance' || account === 'house_gc') return 'GC';
  return 'SC';
}

export function assertEntry(entry: JournalEntry): void {
  if (!entry.idempotencyKey) throw new LedgerError('idempotency key required');
  if (entry.currency !== 'GC' && entry.currency !== 'SC') throw new LedgerError('currency');
  if (!entry.lines.length) throw new LedgerError('empty entry');
  let debit = 0;
  let credit = 0;
  for (const line of entry.lines) {
    if (!Number.isInteger(line.amount) || line.amount <= 0) throw new LedgerError('amount');
    if (line.side !== 'debit' && line.side !== 'credit') throw new LedgerError('side');
    if (accountCurrency(line.account) !== entry.currency) throw new LedgerError('mixed currency');
    if (line.side === 'debit') debit += line.amount;
    else credit += line.amount;
  }
  if (debit !== credit) throw new LedgerError('unbalanced');
}

export class Ledger {
  readonly entries: JournalEntry[] = [];
  private readonly keys = new Map<string, JournalEntry>();

  post(entry: JournalEntry): JournalEntry {
    const existing = this.keys.get(entry.idempotencyKey);
    if (existing) return existing;
    assertEntry(entry);
    this.entries.push(entry);
    this.keys.set(entry.idempotencyKey, entry);
    return entry;
  }

  has(key: string): boolean {
    return this.keys.has(key);
  }
}

export function loadLedger(entries: readonly JournalEntry[]): Ledger {
  const ledger = new Ledger();
  for (const entry of entries) ledger.post(structuredClone(entry));
  return ledger;
}

export type Balances = {
  gc: number;
  scUnplayed: number;
  scRedeemable: number;
  scPayable: number;
};

export function summed(entries: readonly JournalEntry[], account: Account, owner: string): number {
  let total = 0;
  for (const entry of entries) {
    for (const line of entry.lines) {
      if (line.account !== account || line.owner !== owner) continue;
      total += line.side === 'credit' ? line.amount : -line.amount;
    }
  }
  return total;
}

export function userBalances(entries: readonly JournalEntry[], userId: string): Balances {
  return {
    gc: summed(entries, 'gc_balance', userId),
    scUnplayed: summed(entries, 'sc_unplayed_balance', userId),
    scRedeemable: summed(entries, 'sc_redeemable_balance', userId),
    scPayable: summed(entries, 'redemption_payable_sc', userId),
  };
}

export function journalTotals(entries: readonly JournalEntry[]) {
  const byCurrency = { GC: { debit: 0, credit: 0 }, SC: { debit: 0, credit: 0 } };
  for (const entry of entries) {
    for (const line of entry.lines) {
      byCurrency[entry.currency][line.side] += line.amount;
    }
  }
  return {
    debit: byCurrency.GC.debit + byCurrency.SC.debit,
    credit: byCurrency.GC.credit + byCurrency.SC.credit,
    byCurrency,
  };
}

export function splitScStake(balances: Balances, stake: number): { fromRedeemable: number; fromUnplayed: number } {
  const fromRedeemable = Math.min(balances.scRedeemable, stake);
  return { fromRedeemable, fromUnplayed: stake - fromRedeemable };
}
