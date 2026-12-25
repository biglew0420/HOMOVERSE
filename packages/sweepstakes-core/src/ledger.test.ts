import { describe, expect, it } from 'vitest';
import { Ledger, journalTotals, userBalances } from './ledger';
import { applyScPlaythrough, openLot } from './playthrough';
import { defaultConfig } from './config';
import { SweepSession } from './session';
import { rollFloat } from './rng';

const NOW = Date.UTC(2026, 5, 1);

function fill(seed: number) {
  return (size: number) => {
    const out = new Uint8Array(size);
    let x = seed >>> 0 || 1;
    for (let i = 0; i < size; i++) {
      x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
      out[i] = x & 255;
    }
    return out;
  };
}

function adult(seed = 4, config = defaultConfig()) {
  const session = SweepSession.create('guest', config, fill(seed), NOW);
  session.setDob('1990-04-04');
  return session;
}

describe('ledger invariants', () => {
  it('keeps debits equal to credits and rejects a mixed or unbalanced entry', () => {
    const ledger = new Ledger();
    const entry = {
      id: 'g1',
      idempotencyKey: 'g1',
      at: '2026-06-01T00:00:00.000Z',
      currency: 'GC' as const,
      kind: 'signup',
      lines: [
        { account: 'house_gc' as const, owner: 'house', side: 'debit' as const, amount: 2000 },
        { account: 'gc_balance' as const, owner: 'guest', side: 'credit' as const, amount: 2000 },
      ],
    };
    ledger.post(entry);
    ledger.post({ ...entry, id: 'other' });
    expect(ledger.entries).toHaveLength(1);
    expect(() => ledger.post({
      ...entry,
      id: 'mix',
      idempotencyKey: 'mix',
      lines: [
        { account: 'gc_balance', owner: 'guest', side: 'debit', amount: 10 },
        { account: 'sc_unplayed_balance', owner: 'guest', side: 'credit', amount: 10 },
      ],
    })).toThrow(/mixed currency/);
    expect(() => ledger.post({
      ...entry,
      id: 'bad',
      idempotencyKey: 'bad',
      lines: [
        { account: 'gc_balance', owner: 'guest', side: 'debit', amount: 10 },
        { account: 'house_gc', owner: 'house', side: 'credit', amount: 9 },
      ],
    })).toThrow(/unbalanced/);
    const totals = journalTotals(ledger.entries);
    expect(totals.debit).toBe(totals.credit);
    expect(userBalances(ledger.entries, 'guest').gc).toBe(2000);
    expect(userBalances(ledger.entries, 'guest').scUnplayed).toBe(0);
  });

  it('has no path that converts GC, SC, and HOMO', () => {
    const session = adult();
    session.claimDaily(NOW);
    const gc = session.balances().gc;
    session.setCurrency('GC');
    session.playDice(20, { target: 40 }, 'gc-only', NOW);
    expect(session.balances().scUnplayed).toBe(session.config.scDaily);
    expect(session.balances().scRedeemable).toBe(200);
    expect(session.ledger.entries.every((entry) => entry.currency === 'GC' || entry.currency === 'SC')).toBe(true);
    expect(session.ledger.entries.some((entry) => /convert|exchange|homo/i.test(entry.kind))).toBe(false);
    expect(session.balances().gc).not.toBe(gc + session.config.scDaily);
    const totals = journalTotals(session.ledger.entries);
    expect(totals.debit).toBe(totals.credit);
    expect(totals.byCurrency.GC.debit).toBe(totals.byCurrency.GC.credit);
    expect(totals.byCurrency.SC.debit).toBe(totals.byCurrency.SC.credit);
  });
});

describe('playthrough', () => {
  it('releases the oldest grant first and leaves the next grant locked', () => {
    const lots = [openLot('a', 'daily', 100, 1), openLot('b', 'amoe', 50, 1)];
    const applied = applyScPlaythrough(lots, 0, 100);
    expect(applied.unlock).toBe(100);
    expect(applied.lots[0].wagerLeft).toBe(0);
    expect(applied.lots[1].wagerLeft).toBe(50);
    expect(applied.lots[1].locked).toBe(50);
  });

  it('keeps a 2x grant locked after a single pass of the principal', () => {
    const applied = applyScPlaythrough([openLot('a', 'daily', 100, 2)], 100, 100);
    expect(applied.unlock).toBe(0);
    expect(applied.lots[0].wagerLeft).toBe(100);
  });

  it('does not move Sweeps Coin lots when the stake is Gold Coins', () => {
    const session = adult();
    session.claimDaily(NOW);
    const before = session.lots.map((lot) => ({ ...lot }));
    session.setCurrency('GC');
    session.playDice(15, { target: 50 }, 'gc-play', NOW);
    expect(session.lots).toEqual(before);
  });
});

describe('redemption state machine', () => {
  it('requires identity, walks the legal path, and stops a demo payout', async () => {
    const config = defaultConfig();
    config.scDaily = 500;
    config.redemptionMinSc = 100;
    const session = adult(8, config);
    session.claimDaily(NOW);
    session.setCurrency('SC');
    for (let i = 0; i < 40; i++) {
      session.setClientSeed(`client-${i}`);
      const float = rollFloat(session.fair.serverSeed, session.fair.clientSeed, session.fair.nonce, 0);
      if (float * 100 < 40) break;
    }
    session.playDice(200, { target: 50 }, 'make-redeemable', NOW);
    expect(session.balances().scRedeemable).toBeGreaterThanOrEqual(100);
    expect(() => session.requestRedemption(100, NOW)).toThrow(/identity|kyc/i);
    session.submitMockKyc(NOW);
    expect(session.profile.kyc).toBe('pending');
    expect(() => session.requestRedemption(100, NOW)).toThrow(/identity|kyc/i);
    session.profile.kyc = 'approved';
    expect(() => session.requestRedemption(10, NOW)).toThrow(/minimum/i);
    const pending = session.requestRedemption(100, NOW);
    expect(pending.status).toBe('PENDING_REVIEW');
    expect(() => session.advanceRedemption(pending.id, 'COMPLETED', NOW)).toThrow(/cannot move|Completion/i);
    expect(() => session.advanceRedemption(pending.id, 'APPROVED', NOW)).toThrow(/cannot move/);
    session.advanceRedemption(pending.id, 'AML_COMPLIANCE_CHECK', NOW);
    session.advanceRedemption(pending.id, 'APPROVED', NOW);
    const { demoPayout } = await import('./redemption');
    const stopped = session.attemptPayout(pending.id, demoPayout, NOW);
    expect(stopped.result).toEqual({ ok: false, reason: 'demo_only' });
    expect(stopped.record.status).toBe('PROCESSING_PAYOUT');
    expect(stopped.record.payoutNote).toBe('A payout provider is not connected. Sweeps Coins stay on this account and no money is sent.');
    expect(session.balances().scPayable).toBe(100);
    session.advanceRedemption(pending.id, 'REJECTED', NOW);
    expect(session.balances().scPayable).toBe(0);
    expect(session.balances().scRedeemable).toBeGreaterThanOrEqual(100);

    const again = session.requestRedemption(100, NOW + 1);
    session.advanceRedemption(again.id, 'AML_COMPLIANCE_CHECK', NOW + 1);
    session.advanceRedemption(again.id, 'APPROVED', NOW + 1);
    const paid = session.attemptPayout(again.id, { send: () => ({ ok: true }) }, NOW + 1);
    expect(paid.record.status).toBe('COMPLETED');
    expect(session.balances().scPayable).toBe(0);
    const totals = journalTotals(session.ledger.entries);
    expect(totals.debit).toBe(totals.credit);
  });
});
