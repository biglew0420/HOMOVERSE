import { describe, expect, it } from 'vitest';
import { emptyLeaderboard, type LeaderboardState } from '@sweep';
import { isRealNamedPlayer, namedPlayerPayload, syncVaultLeaderboard } from './leaderboardSync';

const NOW = Date.UTC(2026, 11, 24);
const DAY = '2026-12-24';

function board(name: string, win: number, sc = 0): LeaderboardState {
  const days = {
    [DAY]: { biggestWin: win, scWagered: sc, gcWagered: 10, slotSpins: 1, rounds: 1 },
  };
  return { playerName: name, days, entries: [{ name, days }] };
}

function jsonResponse(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), { status, headers: { 'Content-Type': 'application/json' } });
}

describe('vault leaderboard sync', () => {
  it('treats Guest as unnamed and only publishes a real named player who has played', () => {
    expect(isRealNamedPlayer('Guest')).toBe(false);
    expect(isRealNamedPlayer('')).toBe(false);
    expect(isRealNamedPlayer('Lewis')).toBe(true);
    expect(namedPlayerPayload(emptyLeaderboard('Lewis'))).toBeNull();
    expect(namedPlayerPayload(board('Guest', 20))).toBeNull();
    expect(namedPlayerPayload(board('Lewis', 20))?.name).toBe('Lewis');
  });

  it('falls back to the local board when shared storage is missing', async () => {
    const local = board('Lewis', 15);
    local.entries.push({ name: 'Guest', days: { [DAY]: { biggestWin: 9, scWagered: 0, gcWagered: 10, slotSpins: 1, rounds: 1 } } });
    const fetchImpl = (async () => jsonResponse({
      connected: false,
      mode: 'local',
      players: [],
      rows: [],
      message: 'Shared leaderboard storage is not connected. The Vault keeps this board on the device.',
    })) as typeof fetch;

    const result = await syncVaultLeaderboard({ local, period: 'daily', metric: 'biggestWin', now: NOW, fetchImpl });
    expect(result.mode).toBe('local');
    expect(result.connected).toBe(false);
    expect(result.rows.map((row) => row.name).sort()).toEqual(['Guest', 'Lewis']);
    expect(result.message).toMatch(/not connected/i);
  });

  it('falls back locally when the leaderboard API cannot be reached', async () => {
    const fetchImpl = (async () => {
      throw new Error('offline');
    }) as typeof fetch;
    const result = await syncVaultLeaderboard({
      local: board('Lewis', 15),
      period: 'daily',
      metric: 'biggestWin',
      now: NOW,
      fetchImpl,
    });
    expect(result.mode).toBe('local');
    expect(result.rows[0].name).toBe('Lewis');
  });

  it('posts a named player and ranks the shared board from server records', async () => {
    const calls: Array<{ url: string; method: string; body?: string }> = [];
    const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      calls.push({ url, method, body: typeof init?.body === 'string' ? init.body : undefined });
      if (method === 'POST') {
        return jsonResponse({ connected: true, mode: 'shared', player: { name: 'Lewis' } });
      }
      return jsonResponse({
        connected: true,
        mode: 'shared',
        players: [
          { name: 'Ada', days: { [DAY]: { biggestWin: 80, scWagered: 4, gcWagered: 0, slotSpins: 1, rounds: 1 } } },
          { name: 'Lewis', days: { [DAY]: { biggestWin: 15, scWagered: 0, gcWagered: 10, slotSpins: 1, rounds: 1 } } },
        ],
        rows: [],
      });
    }) as typeof fetch;

    const result = await syncVaultLeaderboard({
      local: board('Lewis', 15),
      period: 'daily',
      metric: 'biggestWin',
      now: NOW,
      fetchImpl,
    });
    expect(result.mode).toBe('shared');
    expect(result.connected).toBe(true);
    expect(result.rows.map((row) => row.name)).toEqual(['Ada', 'Lewis']);
    expect(result.rows[1].current).toBe(true);
    expect(calls.some((call) => call.method === 'POST' && call.body?.includes('Lewis'))).toBe(true);
    expect(calls.some((call) => call.body?.includes('Guest'))).toBe(false);
  });
});
