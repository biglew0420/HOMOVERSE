import { canEnterPlanet, isPlanetId } from './planets.js';
import { clampXp, levelFromXp } from './progression.js';
import { readJson, storeMode, updateJson } from './blob-store.js';

export const PRESENCE_KEY = 'homoverse/presence.json';
export const PRESENCE_TTL_MS = 20_000;
export const MAX_PLAYERS = 80;

const EMPTY = { players: {}, updatedAt: 0 };

function clipName(value) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, 24);
}

function clipId(value) {
  if (typeof value !== 'string') return '';
  const id = value.trim().slice(0, 64);
  return /^[a-zA-Z0-9:_-]+$/.test(id) ? id : '';
}

function num(value, fallback = 0) {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export function sanitizePresence(raw, now = Date.now()) {
  if (!raw || typeof raw !== 'object') return null;
  const id = clipId(raw.id || raw.playerId);
  const name = clipName(raw.name);
  if (!id || !name) return null;
  const xp = clampXp(raw.xp);
  const level = levelFromXp(xp);
  const requested = isPlanetId(raw.planet) ? raw.planet : 'obsidian-prime';
  const planet = canEnterPlanet(level, requested) ? requested : 'obsidian-prime';
  const status = raw.status === 'idle' || raw.status === 'playing' ? raw.status : 'active';
  return {
    id,
    name,
    x: Math.min(20, Math.max(-20, num(raw.x))),
    z: Math.min(20, Math.max(-20, num(raw.z))),
    color: typeof raw.color === 'string' && raw.color ? raw.color.slice(0, 32) : '#C9A45B',
    planet,
    xp,
    level,
    status,
    updatedAt: now,
  };
}

export function prunePlayers(players, now = Date.now()) {
  const next = {};
  for (const [id, player] of Object.entries(players || {})) {
    if (!player || typeof player !== 'object') continue;
    if (now - Number(player.updatedAt || 0) > PRESENCE_TTL_MS) continue;
    next[id] = player;
  }
  return next;
}

export function planetCounts(players) {
  const counts = {
    'obsidian-prime': 0,
    'emerald-velvet': 0,
    'solaris-gold': 0,
  };
  for (const player of Object.values(players || {})) {
    if (player?.planet && counts[player.planet] != null) counts[player.planet] += 1;
  }
  return counts;
}

export async function heartbeat(raw, now = Date.now()) {
  const player = sanitizePresence(raw, now);
  if (!player) return { ok: false, error: 'A player id and name are required.' };
  const state = await updateJson(PRESENCE_KEY, EMPTY, (current) => {
    const players = prunePlayers(current.players, now);
    players[player.id] = player;
    const ids = Object.keys(players);
    if (ids.length > MAX_PLAYERS) {
      ids
        .sort((a, b) => (players[a].updatedAt || 0) - (players[b].updatedAt || 0))
        .slice(0, ids.length - MAX_PLAYERS)
        .forEach((id) => { delete players[id]; });
    }
    return { players, updatedAt: now };
  });
  const players = Object.values(state.players);
  return {
    ok: true,
    mode: storeMode(),
    you: player,
    players,
    counts: planetCounts(state.players),
    ttlMs: PRESENCE_TTL_MS,
  };
}

export async function listPresence(now = Date.now(), planet) {
  const state = await readJson(PRESENCE_KEY, EMPTY);
  const playersMap = prunePlayers(state.players, now);
  let players = Object.values(playersMap);
  if (planet && isPlanetId(planet)) players = players.filter((player) => player.planet === planet);
  return {
    ok: true,
    mode: storeMode(),
    players,
    counts: planetCounts(playersMap),
    ttlMs: PRESENCE_TTL_MS,
  };
}
