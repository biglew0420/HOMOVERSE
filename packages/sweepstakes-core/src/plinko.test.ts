import { describe, expect, it } from 'vitest';
import {
  MAX_PLINKO_REDROPS,
  PLINKO_RISKS,
  PLINKO_ROWS,
  STORM_BALL_COUNT,
  gateStackMultiplier,
  gatesHit,
  loungePlinkoExpectedReturn,
  pathFromFloats,
  pathHitsPortal,
  plinkoBoardMultipliers,
  plinkoPortal,
  resolveBoardPlinko,
} from './plinko';
import { PENNY_GAMES, minStake, resolveLoungePlinko } from './lounge';
import { SCRATCH_TICKETS, scratchTicketReturn } from './scratch';

const BOARDS = ['vault', 'penny', 'classic', 'twin-split', 'elves', 'crown', 'velvet', 'turbo', 'gates', 'storm'] as const;

describe('plinko rows risk and rtp', () => {
  it('publishes a multiplier for every bucket on every rows and risk pair', () => {
    for (const rows of PLINKO_ROWS) {
      for (const risk of PLINKO_RISKS) {
        const table = plinkoBoardMultipliers('classic', rows, risk);
        expect(table).toHaveLength(rows + 1);
        expect(table[0]).toBeGreaterThan(table[Math.floor(rows / 2)]);
      }
    }
  });

  it('keeps every board, row, and risk near 94% to 95% RTP', () => {
    for (const board of BOARDS) {
      for (const rows of PLINKO_ROWS) {
        for (const risk of PLINKO_RISKS) {
          const rtp = loungePlinkoExpectedReturn(board, rows, risk);
          expect(rtp).toBeGreaterThanOrEqual(0.94);
          expect(rtp).toBeLessThanOrEqual(0.95);
        }
      }
    }
  });

  it('pays steadier centers on low risk and bigger edges on high risk', () => {
    const low = plinkoBoardMultipliers('classic', 16, 'low');
    const high = plinkoBoardMultipliers('classic', 16, 'high');
    expect(low[8]).toBeGreaterThan(high[8]);
    expect(high[0]).toBeGreaterThan(low[0] * 10);
    expect(high[0]).toBeGreaterThan(400);
  });
});

describe('re-drop portal', () => {
  it('warps a portal hit back to the top and caps the chain at 3 re-drops', () => {
    const rows = 8;
    const portal = plinkoPortal(rows);
    const hit = Array.from({ length: rows }, (_, row) => (row < portal.col ? 1 : 0));
    expect(pathHitsPortal(hit, rows)).toBe(true);
    const floats = [
      ...hit.map((step) => (step ? 0.9 : 0.1)),
      ...hit.map((step) => (step ? 0.9 : 0.1)),
      ...hit.map((step) => (step ? 0.9 : 0.1)),
      ...hit.map((step) => (step ? 0.9 : 0.1)),
    ];
    const result = resolveBoardPlinko(floats, 100, 'vault', rows, 'medium');
    const drops = result.public.balls[0].drops;
    expect(drops.filter((drop) => drop.redrop).length).toBe(MAX_PLINKO_REDROPS);
    expect(drops).toHaveLength(MAX_PLINKO_REDROPS + 1);
    expect(drops[drops.length - 1].redrop).toBe(false);
    expect(result.public.redrops).toBe(MAX_PLINKO_REDROPS);
  });
});

describe('multiplier gates', () => {
  it('stacks ×2 then ×4 then ×6 as the ball clears each laser gate', () => {
    expect(gateStackMultiplier(0)).toBe(1);
    expect(gateStackMultiplier(1)).toBe(2);
    expect(gateStackMultiplier(2)).toBe(4);
    expect(gateStackMultiplier(3)).toBe(6);
    const rows = 12;
    // Gate rows 2, 6, and 9 need 1, 3, and 4 rights before those pegs.
    const path = [1, 0, 1, 1, 0, 0, 1, 0, 0, 0, 0, 0];
    expect(gatesHit(path, rows)).toBe(3);
    const floats = path.map((step) => (step ? 0.9 : 0.1));
    const result = resolveBoardPlinko(floats, 20, 'gates', rows, 'medium');
    expect(result.public.balls[0].gatesHit).toBe(3);
    expect(result.public.balls[0].gateStack).toBe(6);
    const table = plinkoBoardMultipliers('gates', rows, 'medium');
    expect(result.public.balls[0].multiplier).toBe(Math.round(table[result.public.balls[0].bucket] * 6 * 100) / 100);
  });
});

describe('100-ball storm', () => {
  it('drops 100 balls and always triggers the Golden Mega Bonus Ball', () => {
    const rows = 8;
    const floats = Array.from({ length: STORM_BALL_COUNT * rows + rows }, (_, i) => ((i * 17) % 100) / 100);
    const result = resolveBoardPlinko(floats, 20, 'storm', rows, 'high');
    expect(result.public.balls).toHaveLength(STORM_BALL_COUNT);
    expect(result.public.stormBonus).not.toBeNull();
    expect(result.public.stormBonus?.path).toHaveLength(rows);
    expect(result.detail).toMatch(/Golden Mega Bonus Ball/);
    const lounge = resolveLoungePlinko(floats, 20, 'storm', 0.945, rows, 'high');
    expect(lounge.public.balls).toHaveLength(100);
    expect(lounge.public.stormBonus).not.toBeNull();
  });
});

describe('scratch catalog and penny lounge', () => {
  it('keeps 20 scratch tickets near the house RTP', () => {
    expect(SCRATCH_TICKETS).toHaveLength(20);
    for (const ticket of SCRATCH_TICKETS) {
      const rtp = scratchTicketReturn(ticket);
      expect(rtp).toBeGreaterThan(0.94);
      expect(rtp).toBeLessThan(0.95);
    }
  });

  it('opens 10 penny games at a 1¢ minimum', () => {
    expect(PENNY_GAMES).toHaveLength(10);
    for (const game of PENNY_GAMES) expect(minStake(game, 'SC')).toBe(1);
  });
});

void pathFromFloats;
