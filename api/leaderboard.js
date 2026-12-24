import {
  blobConfigured,
  parseBoardQuery,
  parseUpsertPayload,
  rankedBoard,
} from '../server/leaderboard-core.js';
import { createBlobLeaderboardStore, upsertPlayerRecord } from '../server/leaderboard-store.js';

function localPayload(extra = {}) {
  return {
    connected: false,
    mode: 'local',
    players: [],
    rows: [],
    message: 'Shared leaderboard storage is not connected. The Vault keeps this board on the device.',
    ...extra,
  };
}

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') return req.body ? JSON.parse(req.body) : {};
  return {};
}

export function createLeaderboardHandler(options = {}) {
  const nowFn = options.now ?? (() => Date.now());
  const env = options.env ?? process.env;
  const storeFactory = options.createStore ?? (() => createBlobLeaderboardStore());

  return async function handler(req, res) {
    const connected = Boolean(options.store) || blobConfigured(env);
    const store = options.store ?? (connected ? storeFactory() : null);

    if (req.method === 'GET') {
      if (!store) {
        res.status(200).json(localPayload());
        return;
      }
      try {
        const query = parseBoardQuery(req.url || '/api/leaderboard');
        const now = nowFn();
        const players = (await store.listPlayers()).filter((entry) => entry?.name);
        const rows = rankedBoard(players, now, query.period, query.metric, query.player);
        res.status(200).json({
          connected: true,
          mode: 'shared',
          period: query.period,
          metric: query.metric,
          players: players.map((entry) => ({ name: entry.name, days: entry.days })),
          rows,
          message: 'Shared Vault leaderboard is connected.',
        });
      } catch (error) {
        res.status(500).json({
          connected: true,
          mode: 'shared',
          error: error.message || 'The shared leaderboard could not be read.',
          players: [],
          rows: [],
        });
      }
      return;
    }

    if (req.method !== 'POST') {
      res.status(405).json({ error: 'Use GET to read the leaderboard or POST to upsert a named player.' });
      return;
    }

    if (!store) {
      res.status(503).json(localPayload({ error: 'Shared leaderboard storage is not connected.' }));
      return;
    }

    let body;
    try {
      body = await readBody(req);
    } catch {
      res.status(400).json({ error: 'Send a JSON player record.', connected: true, mode: 'shared' });
      return;
    }

    const parsed = parseUpsertPayload(body);
    if (!parsed.ok) {
      res.status(400).json({ error: parsed.error, connected: true, mode: 'shared' });
      return;
    }

    try {
      const record = await upsertPlayerRecord(store, parsed.name, parsed.days, nowFn());
      const players = await store.listPlayers();
      const query = parseBoardQuery(req.url || '/api/leaderboard');
      const now = nowFn();
      res.status(200).json({
        connected: true,
        mode: 'shared',
        player: { name: record.name, days: record.days },
        players: players.map((entry) => ({ name: entry.name, days: entry.days })),
        rows: rankedBoard(players, now, query.period, query.metric, parsed.name),
      });
    } catch (error) {
      res.status(500).json({
        connected: true,
        mode: 'shared',
        error: error.message || 'The shared leaderboard could not save that player.',
      });
    }
  };
}

export default createLeaderboardHandler();
