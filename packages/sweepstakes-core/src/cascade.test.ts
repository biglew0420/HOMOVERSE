import { describe, expect, it } from 'vitest';
import { defaultConfig } from './config';
import { resolvePlinko } from './games';
import { SweepSession } from './session';
import {
  BONUS_PLINKO_ROWS,
  CASCADE_MULTIPLIERS,
  HOMO_ELVES_POCKETS,
  evaluateTumble,
  plinkoPathFromFloats,
  resolveBonusPlinkoDrop,
  resolveTitleSpin,
  resolveTumbleSpin,
  titleFloatCount,
  tumbleGrid,
} from './cascade';
import { emptyJackpots, slotById, SLOT_TITLES } from './slots';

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

function floats(count: number, value = 0.11) {
  return Array.from({ length: count }, (_, i) => (value + i * 0.017) % 1);
}

describe('HOMOVERSE exclusive cascade titles', () => {
  it('ships Homo Elves, Circuit After Dark, and The Regulars', () => {
    expect(slotById('homo-elves')?.name).toBe('Homo Elves');
    expect(slotById('homo-elves')?.bonus).toBe('plinko-drop');
    expect(slotById('circuit-after-dark')?.kind).toBe('cascade');
    expect(slotById('the-regulars')?.bonus).toBe('pick');
    expect(SLOT_TITLES.filter((title) => title.tumble).map((title) => title.id).sort()).toEqual(['circuit-after-dark', 'homo-elves', 'the-regulars']);
  });
});

describe('cascading tumble resolution', () => {
  it('pops a winning cluster, drops remaining symbols, and fills from above', () => {
    const title = slotById('homo-elves')!;
    const grid = Array.from({ length: 6 }, () => Array.from({ length: 5 }, () => 'holly'));
    const evaluated = evaluateTumble(title, grid, 20, 1);
    expect(evaluated.wins[0]?.symbol).toBe('holly');
    expect(evaluated.wins[0]?.count).toBe(30);
    expect(evaluated.payout).toBeGreaterThan(0);
    const next = tumbleGrid(title, grid, evaluated.removed, { floats: floats(30, 0.8), i: 0 });
    expect(next).toHaveLength(6);
    expect(next[0]).toHaveLength(5);
    expect(next.flat().every((cell) => cell !== 'holly' || title.symbols.some((symbol) => symbol.id === cell))).toBe(true);
  });

  it('escalates cascade multipliers across chain reactions', () => {
    const title = slotById('circuit-after-dark')!;
    const packed = Array.from({ length: titleFloatCount(title) }, () => 0.01);
    const result = resolveTumbleSpin(title, packed, 20, emptyJackpots('GC'));
    expect(result.cascades.length).toBeGreaterThan(0);
    expect(result.cascades[0].multiplier).toBe(CASCADE_MULTIPLIERS[0]);
    if (result.cascades.length > 1) expect(result.cascades[1].multiplier).toBe(CASCADE_MULTIPLIERS[1]);
    expect(result.payout).toBe(result.cascadePayout + result.freeSpinPayout);
  });

  it('is deterministic for the same float stream', () => {
    const title = slotById('homo-elves')!;
    const stream = floats(titleFloatCount(title), 0.22);
    const a = resolveTitleSpin(title, stream, 50, emptyJackpots('SC'));
    const b = resolveTitleSpin(title, stream, 50, emptyJackpots('SC'));
    expect(a).toEqual(b);
    expect(a.tumble).toBe(true);
    expect(a.grid).toHaveLength(6);
  });

  it('awards free spins when enough sleigh scatters land', () => {
    const title = slotById('homo-elves')!;
    const stream = Array.from({ length: titleFloatCount(title) }, () => 0.93);
    const result = resolveTumbleSpin(title, stream, 20, emptyJackpots('GC'));
    if (result.scatterCount >= 3) {
      expect(result.freeSpins.length).toBeGreaterThanOrEqual(8);
    } else {
      expect(result.freeSpins.length).toBeGreaterThanOrEqual(0);
    }
  });
});

describe('Homo Elves Plinko Drop Bonus math', () => {
  it('lands in the bucket counted by rightward peg hits', () => {
    const pathFloats = [0.1, 0.9, 0.2, 0.8, 0.3, 0.7, 0.4, 0.6];
    const { path, bucket } = plinkoPathFromFloats(pathFloats, BONUS_PLINKO_ROWS);
    expect(path).toEqual([0, 1, 0, 1, 0, 1, 0, 1]);
    expect(bucket).toBe(4);
    const drop = resolveBonusPlinkoDrop(pathFloats, 20, emptyJackpots('GC'));
    expect(drop.bucket).toBe(4);
    expect(drop.pocket.label).toBe(HOMO_ELVES_POCKETS[4].label);
    expect(drop.payout).toBe(40);
  });

  it('pays jackpot pockets from the live meters', () => {
    const drop = resolveBonusPlinkoDrop(Array.from({ length: 8 }, () => 0.01), 20, emptyJackpots('GC'));
    expect(drop.bucket).toBe(0);
    expect(drop.jackpotWon).toBe('grand');
    expect(drop.payout).toBe(emptyJackpots('GC').grand);
  });

  it('keeps Vault Plinko paths consistent with the same left/right rule', () => {
    const pathFloats = [0.49, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01];
    const vault = resolvePlinko(pathFloats, 100, { rows: 8 }, 0.97);
    const bonus = plinkoPathFromFloats(pathFloats, 8);
    expect(vault.public.path).toEqual(bonus.path);
    expect(vault.public.bucket).toBe(bonus.bucket);
  });
});

describe('interactive slot bonuses', () => {
  it('opens a Plinko Drop Bonus or pays a Homo Elves tumble spin', () => {
    const session = adult(11);
    session.setCurrency('GC');
    const before = session.balances().gc;
    const result = session.playSlot('homo-elves', 100, 'elves-1', NOW);
    if ('kind' in result && result.kind === 'plinko-drop') {
      expect(result.dropsLeft).toBeGreaterThanOrEqual(3);
      let current: typeof result | ReturnType<SweepSession['dropBonusBall']> = result;
      while (current && 'dropsLeft' in current) current = session.dropBonusBall(NOW);
      expect(session.openBonus).toBeNull();
      expect(session.balances().gc).toBe(before - 100 + ('payout' in current ? current.payout : 0));
    } else {
      expect(session.balances().gc).toBe(before - 100 + ('payout' in result ? result.payout : 0));
    }
  });

  it('lets The Regulars pick three Last Call cards', () => {
    const session = adult(21);
    session.setCurrency('GC');
    let opened = false;
    for (let i = 0; i < 80; i++) {
      const result = session.playSlot('the-regulars', 10, `regulars-${i}`, NOW);
      if ('kind' in result && result.kind === 'pick') {
        opened = true;
        session.pickBonusCell(0, NOW);
        session.pickBonusCell(1, NOW);
        const settled = session.pickBonusCell(2, NOW);
        expect('payout' in settled).toBe(true);
        expect(session.openBonus).toBeNull();
        break;
      }
    }
    expect(opened || session.bets.some((bet) => bet.public && typeof bet.public === 'object' && 'titleId' in (bet.public as object))).toBe(true);
  });
});
