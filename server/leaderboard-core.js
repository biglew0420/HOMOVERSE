/** Shared Vault leaderboard rules. Ranking matches packages/sweepstakes-core/src/leaderboard.ts. */

export const NAME_MAX = 24;
export const MAX_DAY_KEYS = 90;
export const MAX_SCORE = 1_000_000_000_000;
export const PLAYER_PREFIX = 'vault-leaderboard/v1/players/';

const EMPTY = { biggestWin: 0, scWagered: 0, gcWagered: 0, slotSpins: 0, rounds: 0 };
const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/;
const SCORE_FIELDS = ['biggestWin', 'scWagered', 'gcWagered', 'slotSpins', 'rounds'];

export function dayKey(now) {
  return new Date(now).toISOString().slice(0, 10);
}

export function weekKey(now) {
  const date = new Date(now);
  const utc = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const sinceMonday = (utc.getUTCDay() + 6) % 7;
  utc.setUTCDate(utc.getUTCDate() - sinceMonday);
  return utc.toISOString().slice(0, 10);
}

export function sanitizePlayerName(raw) {
  if (typeof raw !== 'string') return null;
  const name = raw.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, NAME_MAX);
  if (!name) return null;
  if (name.toLowerCase() === 'guest') return null;
  return name;
}

export function playerPath(name) {
  return `${PLAYER_PREFIX}${encodeURIComponent(name)}.json`;
}

function isScoreNumber(value) {
  return typeof value === 'number' && Number.isFinite(value) && Number.isInteger(value) && value >= 0 && value <= MAX_SCORE;
}

export function parseScore(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const score = { ...EMPTY };
  for (const field of SCORE_FIELDS) {
    if (raw[field] === undefined) continue;
    if (!isScoreNumber(raw[field])) return null;
    score[field] = raw[field];
  }
  return score;
}

export function parseDays(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const keys = Object.keys(raw);
  if (keys.length === 0 || keys.length > MAX_DAY_KEYS) return null;
  const days = {};
  for (const key of keys) {
    if (!DAY_KEY.test(key)) return null;
    const score = parseScore(raw[key]);
    if (!score) return null;
    days[key] = score;
  }
  return days;
}

export function parseUpsertPayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, error: 'Send a JSON object with a player name and day scores.' };
  }
  const name = sanitizePlayerName(body.name);
  if (!name) {
    return { ok: false, error: 'A real player name of 1 to 24 characters is required. Guest is not ranked on the shared board.' };
  }
  const days = parseDays(body.days);
  if (!days) {
    return { ok: false, error: 'Day scores must be dated YYYY-MM-DD with whole numbers from 0 up to the score cap.' };
  }
  const played = Object.values(days).some((score) => score.rounds > 0);
  if (!played) {
    return { ok: false, error: 'A named player must finish a round before joining the shared board.' };
  }
  return { ok: true, name, days };
}

export function parsePlayerRecord(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const name = sanitizePlayerName(raw.name);
  const days = parseDays(raw.days);
  if (!name || !days) return null;
  return { name, days, updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : null };
}

export function mergeDays(existing, incoming) {
  const keys = new Set([...Object.keys(existing || {}), ...Object.keys(incoming || {})]);
  const days = {};
  for (const key of keys) {
    const left = existing?.[key] ?? EMPTY;
    const right = incoming?.[key] ?? EMPTY;
    days[key] = {
      biggestWin: Math.max(left.biggestWin, right.biggestWin),
      scWagered: Math.max(left.scWagered, right.scWagered),
      gcWagered: Math.max(left.gcWagered, right.gcWagered),
      slotSpins: Math.max(left.slotSpins, right.slotSpins),
      rounds: Math.max(left.rounds, right.rounds),
    };
  }
  return days;
}

function sumDays(days, keys) {
  return keys.reduce((acc, key) => {
    const row = days[key];
    if (!row) return acc;
    return {
      biggestWin: Math.max(acc.biggestWin, row.biggestWin),
      scWagered: acc.scWagered + row.scWagered,
      gcWagered: acc.gcWagered + row.gcWagered,
      slotSpins: acc.slotSpins + row.slotSpins,
      rounds: acc.rounds + row.rounds,
    };
  }, { ...EMPTY });
}

function scoreFor(days, now, period) {
  if (period === 'daily') {
    const score = days[dayKey(now)];
    if (!score || score.rounds === 0) return null;
    return score;
  }
  const week = weekKey(now);
  const keys = Object.keys(days).filter((day) => weekKey(Date.parse(`${day}T00:00:00.000Z`)) === week);
  const score = sumDays(days, keys);
  if (score.rounds === 0) return null;
  return score;
}

export function rankedBoard(players, now, period, metric, currentName = '') {
  const current = (currentName || '').trim() || 'Guest';
  const rows = [];
  for (const entry of players) {
    const name = sanitizePlayerName(entry?.name);
    if (!name || !entry.days) continue;
    const score = scoreFor(entry.days, now, period);
    if (!score) continue;
    rows.push({
      ...score,
      name,
      rank: 0,
      current: name === current,
      period: period === 'daily' ? dayKey(now) : weekKey(now),
    });
  }
  rows.sort((a, b) => {
    const delta = b[metric] - a[metric];
    if (delta !== 0) return delta;
    return a.name.localeCompare(b.name);
  });
  return rows.map((row, index) => ({ ...row, rank: index + 1 }));
}

export function parseBoardQuery(url) {
  const parsed = new URL(url, 'http://localhost');
  const period = parsed.searchParams.get('period') === 'weekly' ? 'weekly' : 'daily';
  const metric = parsed.searchParams.get('metric') === 'scWagered' ? 'scWagered' : 'biggestWin';
  const player = sanitizePlayerName(parsed.searchParams.get('player') || '') || '';
  return { period, metric, player };
}

export function blobConfigured(env = process.env) {
  const token = String(env.BLOB_READ_WRITE_TOKEN || '').trim();
  if (token) return true;
  const storeId = String(env.BLOB_STORE_ID || '').trim();
  const oidc = String(env.VERCEL_OIDC_TOKEN || '').trim();
  return Boolean(storeId && oidc);
}
