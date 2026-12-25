import { describe, expect, it } from 'vitest';
import { defaultConfig } from './config';
import {
  HOUSE_RTP,
  assertStake,
  bingoWin,
  blackjackValue,
  dealBingoCard,
  fillElfBags,
  minStake,
  poolContribution,
  resolveBingo,
  resolveBlackjack,
  resolveComedySpin,
  resolveLoungePlinko,
  resolvePennySlots,
  resolveScratch,
  surpriseJackpotDrop,
  weekendWindow,
} from './lounge';
import { emptyJackpots } from './slots';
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

function adult() {
  const session = SweepSession.create('guest', defaultConfig(), fill(9), NOW);
  session.setDob('1990-04-04');
  return session;
}

describe('bet ladder', () => {
  it('keeps penny stakes exclusive to the Penny Lounge games', () => {
    expect(minStake('penny-slots', 'SC')).toBe(1);
    expect(minStake('penny-plinko', 'GC')).toBe(1);
    expect(minStake('comedy-snail', 'SC')).toBe(10);
    expect(minStake('comedy-munchies', 'SC')).toBe(10);
    expect(minStake('comedy-hotbox', 'GC')).toBe(10);
    expect(minStake('twin-split-plinko', 'SC')).toBe(20);
    expect(minStake('100-ball-storm-plinko', 'SC')).toBe(100);
    expect(minStake('homo-elves', 'SC')).toBe(100);
    expect(() => assertStake('homo-elves', 'SC', 20)).toThrow(/1.00 SC/);
    expect(() => assertStake('penny-scratch', 'SC', 1)).not.toThrow();
  });
});

describe('plinko lounge math', () => {
  it('splits Twin-Split into two live balls', () => {
    const floats = Array.from({ length: 25 }, (_, i) => (i % 2 === 0 ? 0.2 : 0.8));
    const result = resolveLoungePlinko(floats, 20, 'twin-split', HOUSE_RTP);
    expect(result.public.balls).toHaveLength(2);
    expect(result.public.balls[0].splitAt).toBeGreaterThanOrEqual(3);
  });

  it('drops five Turbo Rain balls and can mark Velvet jackpot edges', () => {
    const turbo = resolveLoungePlinko(Array.from({ length: 40 }, () => 0.4), 20, 'turbo');
    expect(turbo.public.balls).toHaveLength(5);
    const storm = resolveLoungePlinko(Array.from({ length: 800 }, () => 0.4), 100, 'storm');
    expect(storm.public.balls).toHaveLength(100);
    const gates = resolveLoungePlinko(Array.from({ length: 24 }, () => 0.9), 20, 'gates');
    expect(gates.public.balls).toHaveLength(1);
    const velvet = resolveLoungePlinko(Array.from({ length: 12 }, () => 0.01), 100, 'velvet');
    expect(velvet.public.jackpotWon).toBe('grand');
  });
});

describe('bingo blackjack scratch comedy', () => {
  it('deals a free-center bingo card and detects a line', () => {
    const card = dealBingoCard(Array.from({ length: 75 }, (_, i) => (i * 0.013) % 1));
    expect(card[2][2]).toBe(0);
    const called = new Set(card[0]);
    expect(bingoWin(card, called).line).toBe(true);
  });

  it('resolves bingo, blackjack, scratch, comedy, and penny slots', () => {
    const floats = Array.from({ length: 75 }, (_, i) => ((i * 17) % 100) / 100);
    expect(resolveBingo(floats, 10, 2).public.cards).toHaveLength(2);
    expect(blackjackValue(['AS', 'KH'])).toBe(21);
    expect(resolveBlackjack(floats, 100, 'stand').public.player).toHaveLength(2);
    expect(resolveScratch(floats, 1).public.cells).toHaveLength(9);
    expect(resolveScratch(floats, 1).public.cells.every((cell) => ['STAR', 'BAR', 'VAULT', 'DIAMOND', 'CROWN', 'HOMOCOIN'].includes(cell))).toBe(true);
    expect(resolveComedySpin(floats, 10, 'snail').public.grid).toHaveLength(9);
    expect(resolveComedySpin(floats, 10, 'munchies').public.reels).toHaveLength(3);
    expect(resolveComedySpin(floats, 10, 'hotbox').public.title).toBe('hotbox');
    expect(resolvePennySlots(floats, 1).public.reels).toHaveLength(3);
  });
});

describe('elves bags pools and raffle', () => {
  it('fills luxury bag meters and can burst into the drop bonus', () => {
    const filled = fillElfBags(['elf-gold', 'elf-emerald', 'elf-obsidian', 'elf-crown', 'elf-gold', 'elf-emerald', 'elf-obsidian', 'elf-crown', 'elf-gold', 'elf-emerald', 'elf-obsidian', 'elf-crown'], {
      gold: 0, emerald: 0, obsidian: 0, crown: 0,
    });
    expect(filled.burst).toBe(true);
  });

  it('feeds progressive pools and surprise jackpot drops', () => {
    expect(poolContribution(100, true, 'SC')).toBeGreaterThan(10);
    const miss = surpriseJackpotDrop(0.2, emptyJackpots('GC'));
    expect(miss.triggered).toBe(false);
    const hit = surpriseJackpotDrop(0.999, emptyJackpots('GC'));
    expect(hit.triggered).toBe(true);
    expect(weekendWindow(Date.UTC(2026, 11, 26)).open || weekendWindow(Date.UTC(2026, 11, 27)).open).toBe(true);
  });

  it('plays a penny scratch through the session ledger', () => {
    const session = adult();
    session.setCurrency('GC');
    const before = session.balances().gc;
    const result = session.playLounge('penny-scratch', 1, 'scratch-1', {}, NOW);
    expect(session.balances().gc).toBe(before - 1 + result.payout);
    expect(session.pools.GC.jackpot).toBeGreaterThan(5_000);
  });
});
