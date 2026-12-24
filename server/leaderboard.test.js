import { describe, expect, it } from 'vitest';
import { createLeaderboardHandler } from '../api/leaderboard.js';
import { createMemoryLeaderboardStore } from './leaderboard-store.js';
import { rankedBoard, sanitizePlayerName } from './leaderboard-core.js';

const NOW = Date.UTC(2026, 11, 24);
const DAY = '2026-12-24';

function score( partial = {}) {
  return {
    biggestWin: 0,
    scWagered: 0,
    gcWagered: 0,
    slotSpins: 0,
    rounds: 1,
    ...partial,
  };
}

function mockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

async function call(handler, method, { url = '/api/leaderboard', body } = {}) {
  const res = mockRes();
  await handler({ method, url, body }, res);
  return res;
}

describe('shared leaderboard API', () => {
  it('reports local mode and invents no players when blob storage is missing', async () => {
    const handler = createLeaderboardHandler({ env: {}, now: () => NOW });
    const get = await call(handler, 'GET');
    expect(get.statusCode).toBe(200);
    expect(get.body.connected).toBe(false);
    expect(get.body.mode).toBe('local');
    expect(get.body.players).toEqual([]);
    expect(get.body.rows).toEqual([]);

    const post = await call(handler, 'POST', { body: { name: 'Lewis', days: { [DAY]: score({ biggestWin: 40 }) } } });
    expect(post.statusCode).toBe(503);
    expect(post.body.connected).toBe(false);
    expect(post.body.mode).toBe('local');
  });

  it('rejects Guest, empty names, and bad scores', async () => {
    const handler = createLeaderboardHandler({ store: createMemoryLeaderboardStore(), now: () => NOW });
    expect(sanitizePlayerName('Guest')).toBeNull();
    expect(sanitizePlayerName('  ')).toBeNull();
    expect(sanitizePlayerName('Lewis Hamilton Extra Long Name')).toHaveLength(24);

    const guest = await call(handler, 'POST', { body: { name: 'Guest', days: { [DAY]: score() } } });
    expect(guest.statusCode).toBe(400);

    const bad = await call(handler, 'POST', { body: { name: 'Lewis', days: { today: score() } } });
    expect(bad.statusCode).toBe(400);

    const negative = await call(handler, 'POST', { body: { name: 'Lewis', days: { [DAY]: score({ scWagered: -4 }) } } });
    expect(negative.statusCode).toBe(400);

    const empty = await call(handler, 'POST', { body: { name: 'Lewis', days: {} } });
    expect(empty.statusCode).toBe(400);
  });

  it('upserts named players and ranks by the existing biggest-win and Sweeps rules', async () => {
    const store = createMemoryLeaderboardStore();
    const handler = createLeaderboardHandler({ store, now: () => NOW });

    await call(handler, 'POST', { body: { name: 'Lewis', days: { [DAY]: score({ biggestWin: 25, scWagered: 10, gcWagered: 10, slotSpins: 1 }) } } });
    await call(handler, 'POST', { body: { name: 'Ada', days: { [DAY]: score({ biggestWin: 80, scWagered: 4, gcWagered: 0, slotSpins: 1 }) } } });
    await call(handler, 'POST', { body: { name: 'Lewis', days: { [DAY]: score({ biggestWin: 40, scWagered: 30, gcWagered: 10, slotSpins: 2, rounds: 2 }) } } });

    const byWin = await call(handler, 'GET', { url: '/api/leaderboard?period=daily&metric=biggestWin&player=Lewis' });
    expect(byWin.statusCode).toBe(200);
    expect(byWin.body.connected).toBe(true);
    expect(byWin.body.mode).toBe('shared');
    expect(byWin.body.rows.map((row) => row.name)).toEqual(['Ada', 'Lewis']);
    expect(byWin.body.rows[1].current).toBe(true);
    expect(byWin.body.rows[1].biggestWin).toBe(40);
    expect(byWin.body.players.map((entry) => entry.name).sort()).toEqual(['Ada', 'Lewis']);

    const bySc = await call(handler, 'GET', { url: '/api/leaderboard?period=daily&metric=scWagered' });
    expect(bySc.body.rows.map((row) => row.name)).toEqual(['Lewis', 'Ada']);
    expect(bySc.body.rows[0].scWagered).toBe(30);

    const weekly = rankedBoard(byWin.body.players, NOW, 'weekly', 'biggestWin', 'Ada');
    expect(weekly[0].name).toBe('Ada');
    expect(weekly[0].current).toBe(true);
  });

  it('keeps concurrent updates from different players and merges the same player safely', async () => {
    const store = createMemoryLeaderboardStore();
    const handler = createLeaderboardHandler({ store, now: () => NOW });

    await Promise.all([
      call(handler, 'POST', { body: { name: 'Lewis', days: { [DAY]: score({ biggestWin: 12, scWagered: 10, rounds: 1 }) } } }),
      call(handler, 'POST', { body: { name: 'Ada', days: { [DAY]: score({ biggestWin: 18, scWagered: 20, rounds: 1 }) } } }),
      call(handler, 'POST', { body: { name: 'Lewis', days: { [DAY]: score({ biggestWin: 50, scWagered: 8, rounds: 2 }) } } }),
    ]);

    const get = await call(handler, 'GET', { url: '/api/leaderboard?period=daily&metric=biggestWin' });
    expect(get.body.players.map((entry) => entry.name).sort()).toEqual(['Ada', 'Lewis']);
    const lewis = get.body.players.find((entry) => entry.name === 'Lewis');
    expect(lewis.days[DAY].biggestWin).toBe(50);
    expect(lewis.days[DAY].scWagered).toBe(10);
    expect(lewis.days[DAY].rounds).toBe(2);
    expect(get.body.rows.map((row) => row.name)).toEqual(['Lewis', 'Ada']);
  });
});
