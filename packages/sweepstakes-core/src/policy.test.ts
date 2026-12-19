import { describe, expect, it } from 'vitest';
import { crashPoint, diceOutcome, minePositions, plinkoExpectedReturn, resolveCrash, resolveDice, resolvePlinko } from './games';
import { defaultConfig, effectiveStakingCap, freePathWeeklySc } from './config';
import { evaluateGeofence, ageAllowed } from './policy';
import { stakingBonusCents } from './staking';
import { SweepSession } from './session';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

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

describe('game mappers', () => {
  it('keeps dice, crash, plinko, and mines deterministic', () => {
    expect(diceOutcome(0, 50, 0.97).win).toBe(true);
    expect(diceOutcome(0.5, 50, 0.97).win).toBe(false);
    expect(resolveDice(0, 100, { target: 50 }, 0.97).payout).toBe(194);
    expect(crashPoint(0, 0.97)).toBe(1);
    const crash = resolveCrash(0.5, 100, { cashoutAt: 1.5 }, 0.97);
    expect(resolveCrash(0.5, 100, { cashoutAt: 1.5 }, 0.97)).toEqual(crash);
    const plinko = resolvePlinko([0.1, 0.9, 0.2, 0.8, 0.1, 0.9, 0.2, 0.8], 50, { rows: 8 }, 0.97);
    expect(resolvePlinko([0.1, 0.9, 0.2, 0.8, 0.1, 0.9, 0.2, 0.8], 50, { rows: 8 }, 0.97).public).toEqual(plinko.public);
    expect(minePositions([0.1, 0.2, 0.3], 3)).toEqual(minePositions([0.1, 0.2, 0.3], 3));
    expect(plinkoExpectedReturn(8, 0.97)).toBeGreaterThan(0.9);
    expect(plinkoExpectedReturn(8, 0.97)).toBeLessThan(1.05);
    expect(plinkoExpectedReturn(12, 0.97)).toBeGreaterThan(0.9);
    expect(plinkoExpectedReturn(16, 0.97)).toBeLessThan(1.05);
  });
});

describe('geofence and age', () => {
  it('blocks the configured states, VPNs, and underage players', () => {
    const policy = defaultConfig();
    expect(evaluateGeofence({ ipCountry: 'US', ipRegion: 'CA', vpn: false, browserCountry: 'US', browserRegion: 'CA' }, policy).allowed).toBe(true);
    for (const region of ['WA', 'ID', 'MI', 'NV']) {
      expect(evaluateGeofence({ ipCountry: 'US', ipRegion: region, vpn: false, browserCountry: 'US', browserRegion: region }, policy).allowed).toBe(false);
    }
    expect(evaluateGeofence({ ipCountry: 'US', ipRegion: 'CA', vpn: true, browserCountry: 'US', browserRegion: 'CA' }, policy).reasons).toContain('vpn');
    expect(evaluateGeofence({ ipCountry: 'FR', ipRegion: 'CA', vpn: false, browserCountry: 'US', browserRegion: 'CA' }, policy).reasons).toContain('country');
    expect(ageAllowed('1990-01-01', 'CA', NOW, 18, policy.age21Regions)).toBe(true);
    expect(ageAllowed('2008-07-01', 'CA', NOW, 18, policy.age21Regions)).toBe(false);
    expect(ageAllowed('2006-01-01', 'AL', NOW, 18, policy.age21Regions)).toBe(false);
    expect(ageAllowed('2007-01-01', 'CA', NOW, 18, policy.age21Regions)).toBe(true);
  });

  it('stops a session in a blocked region', () => {
    const session = SweepSession.create('guest', defaultConfig(), fill(3), NOW);
    session.setDob('1990-01-01');
    session.setGeo({ ipCountry: 'US', ipRegion: 'WA', vpn: false, browserCountry: 'US', browserRegion: 'WA' });
    expect(() => session.playDice(10, { target: 50 }, 'blocked', NOW)).toThrow(expect.objectContaining({ code: 'geofence' }));
  });
});

describe('staking bonus', () => {
  it('stays off, stays under the free-path cap, and never moves GC or HOMO', () => {
    const config = defaultConfig();
    expect(config.stakingBonusEnabled).toBe(false);
    expect(effectiveStakingCap(config)).toBeLessThanOrEqual(freePathWeeklySc(config));
    config.stakingWeeklyCap = 9_999_999;
    expect(effectiveStakingCap(config)).toBe(freePathWeeklySc(config));
    expect(stakingBonusCents(50_000_000n, config)).toBe(effectiveStakingCap(config));

    const session = SweepSession.create('guest', defaultConfig(), fill(5), NOW);
    session.setDob('1990-01-01');
    session.connectMockWallet();
    session.mockStake(2_000_000n);
    const gc = session.balances().gc;
    const denied = session.creditStakingBonus(NOW);
    expect(denied.reason).toBe('disabled');
    expect(session.balances().scUnplayed).toBe(0);
    expect(session.balances().gc).toBe(gc);

    session.setStakingBonusEnabled(true);
    expect(session.creditStakingBonus(NOW).reason).toBe('kyc');
    session.submitMockKyc(NOW);
    expect(session.profile.kyc).toBe('pending');
    expect(session.creditStakingBonus(NOW).reason).toBe('kyc');
    session.profile.kyc = 'approved';
    const credited = session.creditStakingBonus(NOW);
    expect(credited.credited).toBe(true);
    expect(credited.amount).toBeLessThanOrEqual(effectiveStakingCap(session.config));
    expect(session.balances().scUnplayed).toBe(credited.amount);
    expect(session.balances().gc).toBe(gc);
    expect(session.creditStakingBonus(NOW + 1000).reason).toBe('already');
    expect(session.ledger.entries.some((entry) => entry.currency !== 'GC' && entry.currency !== 'SC')).toBe(false);
    expect(session.ledger.entries.some((entry) => /convert|withdraw_homo|buy_homo/i.test(entry.kind))).toBe(false);
    const house = session.requestAmoe('house', NOW, fill(6));
    const pkg = session.config.packages.find((item) => item.id === 'house');
    expect(house.scAmount).toBe(pkg?.bonusSc);
  });

  it('contract has stake and unstake and no admin seize', () => {
    const source = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../../staking/src/HomoStaking.sol'), 'utf8');
    expect(source).toContain('function stake');
    expect(source).toContain('function unstake');
    expect(source).toContain('function stakedBalance');
    expect(source).not.toMatch(/function\s+(seize|sweep|recover|owner|withdrawToken)\b/);
    expect(source).toContain('0x98D5C98c4BE04aD321C82Ab2adaA7dcd33E5168b');
    expect(source).toContain('0xb09c1F3bCDc8383f0b4E347346A2157Acd74d411');
  });
});
