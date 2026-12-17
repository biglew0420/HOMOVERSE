import { describe, expect, it } from 'vitest';
import { hmacSha256Hex, sha256Hex } from './hash';
import { createFair, rollFloat, verifyRoll } from './rng';
import { SweepSession } from './session';
import { defaultConfig } from './config';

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

describe('sha256', () => {
  it('matches known digests', () => {
    expect(sha256Hex('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    expect(sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    expect(hmacSha256Hex('key', 'The quick brown fox jumps over the lazy dog')).toBe('f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8');
  });
});

describe('provably fair rng', () => {
  it('is deterministic and the verifier matches the roll', () => {
    const fair = createFair(fill(7), 'client');
    expect(fair.nonce).toBe(0);
    expect(fair.serverSeedHash).toBe(sha256Hex(fair.serverSeed));
    expect(fair.serverSeedHash).not.toBe(fair.serverSeed);
    const first = rollFloat(fair.serverSeed, fair.clientSeed, 0, 0);
    const again = rollFloat(fair.serverSeed, fair.clientSeed, 0, 0);
    expect(again).toBe(first);
    expect(first).toBeGreaterThanOrEqual(0);
    expect(first).toBeLessThan(1);
    const verified = verifyRoll(fair.serverSeed, fair.clientSeed, 0, 0, fair.serverSeedHash);
    expect(verified.float).toBe(first);
    expect(verified.hashMatches).toBe(true);
    expect(verified.message).toBe('client:0:0');
    expect(rollFloat(fair.serverSeed, fair.clientSeed, 0, 1)).not.toBe(first);
  });

  it('keeps two sessions with the same seed in parity', () => {
    const now = Date.UTC(2026, 5, 1);
    const left = SweepSession.create('a', defaultConfig(), fill(11), now);
    const right = SweepSession.create('b', defaultConfig(), fill(11), now);
    left.setDob('1990-01-01');
    right.setDob('1990-01-01');
    const a = left.playDice(25, { target: 49 }, 'dice-1', now);
    const b = right.playDice(25, { target: 49 }, 'dice-1', now);
    expect(a.floats).toEqual(b.floats);
    expect(a.payout).toBe(b.payout);
    expect(a.nonce).toBe(0);
    const check = verifyRoll(left.fair.serverSeed, a.clientSeed, a.nonce, 0, a.serverSeedHash);
    expect(check.float).toBe(a.floats[0]);
    const revealed = left.rotateSeed(fill(12));
    expect(revealed.serverSeedHash).toBe(sha256Hex(revealed.serverSeed));
    expect(left.fair.nonce).toBe(0);
    expect(left.fair.serverSeed).not.toBe(revealed.serverSeed);
  });
});
