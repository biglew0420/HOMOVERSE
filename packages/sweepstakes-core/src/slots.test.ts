import { describe, expect, it } from 'vitest';
import { defaultConfig } from './config';
import { SweepSession } from './session';
import { SLOT_TITLES, resolveSlotSpin, slotById, emptyJackpots, settleHold } from './slots';
import { dayKey } from './challenges';
import { rankedBoard } from './leaderboard';

const NOW = Date.UTC(2026, 11, 24);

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

function adult(seed = 4) {
  const session = SweepSession.create('guest', defaultConfig(), fill(seed), NOW);
  session.setDob('1990-04-04');
  return session;
}

describe('slot catalog', () => {
  it('ships classic, video, hold-and-win, and jackpot titles', () => {
    expect(SLOT_TITLES.length).toBeGreaterThanOrEqual(16);
    expect(SLOT_TITLES.some((title) => title.kind === 'classic')).toBe(true);
    expect(SLOT_TITLES.some((title) => title.kind === 'hold')).toBe(true);
    expect(SLOT_TITLES.some((title) => title.kind === 'jackpot')).toBe(true);
    expect(SLOT_TITLES.some((title) => title.kind === 'cascade')).toBe(true);
    expect(slotById('vault-coin-lock')?.coin).toBe('coin');
    expect(slotById('homo-elves')?.bonusMark).toBe('ornament');
    expect(slotById('golden-hour')?.kind).toBe('classic');
    expect(slotById('leather-gold')?.reels).toBe(3);
    expect(slotById('pride-reels')?.kind).toBe('video');
    expect(slotById('pride-reels')?.tumble).toBeFalsy();
    expect(slotById('fountain-royale')?.kind).toBe('video');
    expect(slotById('fountain-royale')?.reels).toBe(5);
    expect(slotById('diva-disco')?.tumble).toBeFalsy();
    expect(slotById('four-tier-crowns')?.kind).toBe('jackpot');
    expect(slotById('house-mark-hold')?.kind).toBe('hold');
    expect(slotById('homo-elves')?.original).toBe(true);
    expect(slotById('circuit-after-dark')?.original).toBe(true);
    expect(slotById('the-regulars')?.original).toBe(true);
  });

  it('pays a full hold grid the locked values plus grand', () => {
    const settled = settleHold(
      Array.from({ length: 15 }, () => ({ value: 10 })),
      emptyJackpots('GC'),
    );
    expect(settled.jackpotWon).toBe('grand');
    expect(settled.payout).toBe(150 + emptyJackpots('GC').grand);
  });

  it('resolves a jackpot title from a forced mark-heavy draw', () => {
    const title = slotById('four-tier-crowns')!;
    const floats = Array.from({ length: 15 }, () => 0.999);
    const result = resolveSlotSpin(title, floats, 20, emptyJackpots('GC'));
    expect(result.grid).toHaveLength(5);
    expect(result.payout).toBeGreaterThanOrEqual(0);
  });
});

describe('sweepstakes slots', () => {
  it('debits Gold Coins and can pay a slot win in Gold Coins', () => {
    const session = adult();
    session.setCurrency('GC');
    const before = session.balances().gc;
    const result = session.playSlot('golden-hour', 20, 'slot-gc', NOW);
    expect(session.balances().gc).toBe(before - 20 + ('payout' in result ? result.payout : 0));
    expect(session.balances().scUnplayed).toBe(0);
    expect(session.balances().gc).toBeGreaterThanOrEqual(50_000 - 20);
    expect(session.balances().scRedeemable).toBe(200);
  });

  it('uses Sweeps Coins when that currency is selected and advances playthrough', () => {
    const session = adult();
    session.claimDaily(NOW);
    session.setCurrency('SC');
    const before = session.balances().scUnplayed + session.balances().scRedeemable;
    session.playSlot('pride-reels', 10, 'slot-sc', NOW);
    const after = session.balances().scUnplayed + session.balances().scRedeemable;
    expect(after).not.toBe(before - 10 + 10_000);
    expect(session.lots[0].wagerLeft).toBeLessThan(session.config.scDaily);
  });

  it('credits a paid package only with a payment id and only once', () => {
    const session = adult();
    expect(() => session.mockCheckout('salon', NOW)).toThrow(/confirmed checkout/);
    const gc = session.balances().gc;
    session.creditPaidPackage('salon', 'cs_test_123', NOW);
    expect(session.balances().gc).toBe(gc + 5000);
    expect(session.balances().scUnplayed).toBe(100);
    session.creditPaidPackage('salon', 'cs_test_123', NOW);
    expect(session.balances().gc).toBe(gc + 5000);
  });

  it('saves challenge progress and claimed rewards across restore', () => {
    const session = adult();
    session.setCurrency('GC');
    for (let i = 0; i < 10; i++) session.playSlot('leather-gold', 10, `spin-${i}`, NOW);
    const spin = session.challenges.items.find((item) => item.id === 'spin-slots')!;
    expect(spin.progress).toBe(10);
    session.claimChallenge('spin-slots', NOW);
    const restored = SweepSession.fromJSON(session.toJSON());
    expect(restored.challenges.day).toBe(dayKey(NOW));
    expect(restored.challenges.items.find((item) => item.id === 'spin-slots')?.claimed).toBe(true);
    expect(restored.balances().gc).toBe(session.balances().gc);
  });

  it('resets challenges on the next UTC day and keeps leaderboard history', () => {
    const session = adult();
    session.setPlayerName('Lewis');
    session.playSlot('fountain-royale', 10, 'day-one', NOW);
    const next = NOW + 24 * 60 * 60 * 1000;
    session.claimDaily(next);
    expect(session.challenges.day).toBe(dayKey(next));
    expect(session.challenges.items.find((item) => item.id === 'spin-slots')?.progress).toBe(0);
    expect(session.leaderboard.days[dayKey(NOW)]?.rounds).toBe(1);
    expect(session.leaderboard.playerName).toBe('Lewis');
  });

  it('ranks named players by biggest win and Sweeps wagered and keeps both after restore', () => {
    const session = adult();
    session.setPlayerName('Lewis');
    session.setCurrency('GC');
    session.playSlot('fountain-royale', 10, 'lewis-gc', NOW);
    session.setPlayerName('Guest');
    session.claimDaily(NOW);
    session.setCurrency('SC');
    session.playSlot('golden-hour', 10, 'guest-sc', NOW);
    const byWin = rankedBoard(session.leaderboard, NOW, 'daily', 'biggestWin');
    const bySc = rankedBoard(session.leaderboard, NOW, 'daily', 'scWagered');
    expect(byWin.map((row) => row.name).sort()).toEqual(['Guest', 'Lewis']);
    expect(bySc[0].name).toBe('Guest');
    expect(bySc[0].scWagered).toBe(10);
    const restored = SweepSession.fromJSON(session.toJSON());
    expect(rankedBoard(restored.leaderboard, NOW, 'weekly', 'scWagered')).toHaveLength(2);
    expect(restored.leaderboard.entries.map((entry) => entry.name).sort()).toEqual(['Guest', 'Lewis']);
  });
});
