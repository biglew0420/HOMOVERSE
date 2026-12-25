import { beforeEach, describe, expect, it } from 'vitest';
import { resetMemoryStore, storeMode } from './blob-store.js';
import { heartbeat, listPresence, prunePlayers, sanitizePresence } from './presence-core.js';
import { challengePlayer, listDuels, respondChallenge, spinDuel } from './duel-core.js';
import { canEnterPlanet } from './planets.js';
import { awardXp, levelFromXp, xpProgress } from './progression.js';
import { resolveSpin } from './slot-duel.js';
import presenceHandler from '../api/presence.js';
import duelsHandler from '../api/duels.js';

function mockRes() {
  const out = { statusCode: 200, body: null };
  return {
    out,
    status(code) { out.statusCode = code; return this; },
    json(payload) { out.body = payload; },
  };
}

beforeEach(() => {
  resetMemoryStore();
  delete process.env.BLOB_READ_WRITE_TOKEN;
});

describe('presence core', () => {
  it('uses the memory fallback when the blob token is unset', () => {
    expect(storeMode()).toBe('memory');
  });

  it('rejects nameless heartbeats and never invents players', async () => {
    expect(sanitizePresence({ id: 'p1', name: '' })).toBeNull();
    const listed = await listPresence();
    expect(listed.players).toEqual([]);
    const bad = await heartbeat({ id: 'p1' });
    expect(bad.ok).toBe(false);
    expect((await listPresence()).players).toHaveLength(0);
  });

  it('counts two concurrent heartbeats on the same planet', async () => {
    await heartbeat({ id: 'pilot-a', name: 'Avery', x: 0, z: 4, planet: 'obsidian-prime', xp: 0, status: 'active' });
    const second = await heartbeat({ id: 'pilot-b', name: 'Blair', x: 1, z: 3, planet: 'obsidian-prime', xp: 8, status: 'playing' });
    expect(second.counts['obsidian-prime']).toBe(2);
    expect(second.players.map((player) => player.id).sort()).toEqual(['pilot-a', 'pilot-b']);
  });

  it('stores a real heartbeat and lists that player on their planet', async () => {
    const beat = await heartbeat({
      id: 'pilot-1',
      name: 'Lewis',
      x: 1.2,
      z: -3.4,
      planet: 'obsidian-prime',
      xp: 12,
      status: 'active',
    });
    expect(beat.ok).toBe(true);
    expect(beat.you.name).toBe('Lewis');
    const listed = await listPresence(Date.now(), 'obsidian-prime');
    expect(listed.players).toHaveLength(1);
    expect(listed.players[0].id).toBe('pilot-1');
    expect(listed.counts['obsidian-prime']).toBe(1);
  });

  it('drops stale players after the TTL', () => {
    const now = 50_000;
    const pruned = prunePlayers({
      live: { id: 'live', updatedAt: now - 1000 },
      gone: { id: 'gone', updatedAt: now - 30_000 },
    }, now);
    expect(Object.keys(pruned)).toEqual(['live']);
  });

  it('locks higher planets until the XP level allows them', async () => {
    const beat = await heartbeat({
      id: 'rookie',
      name: 'Rookie',
      planet: 'solaris-gold',
      xp: 0,
    });
    expect(beat.you.planet).toBe('obsidian-prime');
    expect(canEnterPlanet(1, 'emerald-velvet')).toBe(false);
    expect(canEnterPlanet(2, 'emerald-velvet')).toBe(true);
  });
});

describe('duel core', () => {
  it('runs a real challenge, accept, five-spin duel, and winner', async () => {
    await heartbeat({ id: 'a', name: 'Alex', planet: 'obsidian-prime', xp: 0 });
    await heartbeat({ id: 'b', name: 'Blair', planet: 'obsidian-prime', xp: 0 });
    const challenge = await challengePlayer({ fromId: 'a', fromName: 'Alex', toId: 'b', toName: 'Blair', planet: 'obsidian-prime' });
    expect(challenge.ok).toBe(true);
    const incoming = await listDuels('b');
    expect(incoming.incoming).toHaveLength(1);
    const accepted = await respondChallenge({ playerId: 'b', challengeId: challenge.challenge.id, accept: true });
    expect(accepted.ok).toBe(true);
    expect(accepted.duel.status).toBe('active');
    const duelId = accepted.duel.id;
    let last;
    for (let i = 0; i < 5; i++) {
      last = await spinDuel({ playerId: 'a', duelId }, Date.now(), () => 0);
      expect(last.ok).toBe(true);
      last = await spinDuel({ playerId: 'b', duelId }, Date.now(), () => 0.99);
    }
    expect(last.duel.status).toBe('complete');
    expect(last.duel.challenger.spins).toBe(5);
    expect(last.duel.opponent.spins).toBe(5);
    expect(['a', 'b', 'draw']).toContain(last.duel.winnerId);
    expect(last.duel.xp.a).toBeGreaterThan(0);
  });

  it('lets the challenged player decline', async () => {
    const challenge = await challengePlayer({ fromId: 'a', fromName: 'Alex', toId: 'b', toName: 'Blair' });
    const declined = await respondChallenge({ playerId: 'b', challengeId: challenge.challenge.id, accept: false });
    expect(declined.ok).toBe(true);
    expect(declined.challenge.status).toBe('declined');
    expect(declined.duel).toBeNull();
  });
});

describe('progression and slot helpers', () => {
  it('unlocks planets at levels 1, 2, and 3', () => {
    expect(levelFromXp(0)).toBe(1);
    expect(levelFromXp(199)).toBe(1);
    expect(levelFromXp(200)).toBe(2);
    expect(levelFromXp(500)).toBe(3);
    expect(xpProgress(100).nextPlanet).toBe('emerald-velvet');
    expect(awardXp(190, 20).level).toBe(2);
  });

  it('pays the same three-of-a-kind table as the lounge reels', () => {
    expect(resolveSpin(['hmark', 'hmark', 'hmark']).amount).toBe(10);
    expect(resolveSpin(['diamond', 'crown', 'hmark']).amount).toBe(0);
  });
});

describe('HTTP handlers', () => {
  it('heartbeats through /api/presence and lists the live player', async () => {
    const post = mockRes();
    await presenceHandler({ method: 'POST', body: { id: 'http-1', name: 'Nova', x: 0, z: 4, planet: 'obsidian-prime', xp: 0 } }, post);
    expect(post.out.statusCode).toBe(200);
    expect(post.out.body.you.name).toBe('Nova');
    const get = mockRes();
    await presenceHandler({ method: 'GET', url: '/api/presence' }, get);
    expect(get.out.body.players.some((player) => player.id === 'http-1')).toBe(true);
  });

  it('creates a challenge through /api/duels', async () => {
    const post = mockRes();
    await duelsHandler({
      method: 'POST',
      body: { action: 'challenge', fromId: 'a', fromName: 'Alex', toId: 'b', toName: 'Blair', planet: 'obsidian-prime' },
    }, post);
    expect(post.out.statusCode).toBe(200);
    const get = mockRes();
    await duelsHandler({ method: 'GET', url: '/api/duels?playerId=b' }, get);
    expect(get.out.body.incoming).toHaveLength(1);
  });
});
