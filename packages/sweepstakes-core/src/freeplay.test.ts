import { describe, expect, it } from 'vitest';
import { dailyScReward, defaultConfig } from './config';
import { SweepSession } from './session';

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

describe('free play starter and daily SC', () => {
  it('starts new players on Free Play with 50,000 GC and 2.00 redeemable SC', () => {
    const session = SweepSession.create('guest', defaultConfig(), fill(3), NOW);
    expect(session.profile.currency).toBe('GC');
    expect(session.balances().gc).toBe(50_000);
    expect(session.balances().scRedeemable).toBe(200);
    expect(session.balances().scUnplayed).toBe(0);
  });

  it('pays a 7-day redeemable SC streak and refills low Gold Coins', () => {
    expect(dailyScReward(1)).toBe(50);
    expect(dailyScReward(7)).toBe(200);
    const session = SweepSession.create('guest', defaultConfig(), fill(4), NOW);
    session.setDob('1990-04-04');
    const first = session.claimDailySc(NOW);
    expect(first).toEqual({ streak: 1, amount: 50 });
    expect(session.balances().scRedeemable).toBe(250);
    expect(() => session.claimDailySc(NOW + 1000)).toThrow(/24 hours/);
    const second = session.claimDailySc(NOW + 24 * 60 * 60 * 1000);
    expect(second.streak).toBe(2);
    expect(second.amount).toBe(dailyScReward(2));
    session.setCurrency('GC');
    for (let i = 0; session.balances().gc >= 5_000 && i < 400; i++) {
      const gc = session.balances().gc;
      session.playDice(Math.max(1, gc - 1_000), { target: 2 }, `drain-gc-${i}`, NOW);
    }
    expect(session.balances().gc).toBeLessThan(5_000);
    session.claimFreePlayTopUp(NOW + 5);
    expect(session.balances().gc).toBeGreaterThanOrEqual(10_000);
  });
});
