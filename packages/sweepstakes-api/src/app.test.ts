import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildApp } from './app';
import { MemoryKv } from './kv';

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

describe('sweepstakes api', () => {
  it('plays a demo bet, keeps staking off, and has no conversion route', async () => {
    const app = await buildApp({ kv: new MemoryKv(), now: () => NOW, stakingBonusEnabled: false, fill: fill(4) });
    const health = await app.inject({ method: 'GET', url: '/health' });
    expect(health.json()).toMatchObject({ ok: true, stakingBonusEnabled: false, payments: 'checkout' });

    await app.inject({ method: 'POST', url: '/v1/age', payload: { dob: '1990-01-01' } });
    const bet = await app.inject({
      method: 'POST',
      url: '/v1/bets',
      payload: { game: 'dice', stake: 25, idempotencyKey: 'bet-1', params: { target: 48 } },
    });
    expect(bet.statusCode).toBe(200);
    const first = bet.json();
    const replay = await app.inject({
      method: 'POST',
      url: '/v1/bets',
      payload: { game: 'dice', stake: 25, idempotencyKey: 'bet-1', params: { target: 48 } },
    });
    expect(replay.json().payout).toBe(first.payout);
    const balance = await app.inject({ method: 'GET', url: '/v1/balance' });
    expect(balance.json().balances.gc).toBeGreaterThan(0);
    expect(balance.json().balances.scUnplayed).toBe(0);

    const credit = await app.inject({ method: 'POST', url: '/v1/staking/credit' });
    expect(credit.json().reason).toBe('disabled');
    const after = await app.inject({ method: 'GET', url: '/v1/balance' });
    expect(after.json().balances.scUnplayed).toBe(0);
    expect(after.json().balances.gc).toBe(balance.json().balances.gc);

    await app.inject({
      method: 'POST',
      url: '/v1/geo',
      payload: { ipCountry: 'US', ipRegion: 'NV', vpn: false, browserCountry: 'US', browserRegion: 'NV' },
    });
    const blocked = await app.inject({
      method: 'POST',
      url: '/v1/bets',
      payload: { game: 'crash', stake: 10, idempotencyKey: 'bet-2', params: { cashoutAt: 1.5 } },
    });
    expect(blocked.statusCode).toBe(400);
    expect(blocked.json().error).toBe('geofence');

    const missing = await app.inject({ method: 'POST', url: '/v1/convert', payload: {} });
    expect(missing.statusCode).toBe(404);
    await app.close();
  });
});

describe('migration', () => {
  it('creates the immutable balances the ledger needs', () => {
    const sql = readFileSync(new URL('../migrations/001_init.sql', import.meta.url), 'utf8');
    expect(sql).toContain('gc_balance');
    expect(sql).toContain('sc_unplayed_balance');
    expect(sql).toContain('sc_redeemable_balance');
    expect(sql).toContain('idempotency_key');
    expect(sql).toContain('journal is immutable');
    expect(sql).toContain("'staking_bonus', false");
    expect(sql).not.toMatch(/currency text NOT NULL CHECK \(currency IN \('GC', 'SC', 'HOMO'\)\)/);
  });
});
