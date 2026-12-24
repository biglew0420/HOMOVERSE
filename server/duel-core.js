import { isPlanetId } from './planets.js';
import { readJson, storeMode, updateJson } from './blob-store.js';
import { spinOnce } from './slot-duel.js';
import { duelXp } from './progression.js';

export const DUELS_KEY = 'homoverse/duels.json';
export const DUEL_SPINS = 5;
export const CHALLENGE_TTL_MS = 45_000;
export const DUEL_TTL_MS = 10 * 60_000;

const EMPTY = { challenges: [], duels: {}, updatedAt: 0 };

function clipId(value) {
  if (typeof value !== 'string') return '';
  const id = value.trim().slice(0, 64);
  return /^[a-zA-Z0-9:_-]+$/.test(id) ? id : '';
}

function clipName(value) {
  if (typeof value !== 'string') return 'Guest';
  const name = value.trim().slice(0, 24);
  return name || 'Guest';
}

function makeId(prefix) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function prune(state, now) {
  const challenges = (state.challenges || []).filter((item) => {
    if (!item) return false;
    if (item.status === 'pending' && now - item.createdAt > CHALLENGE_TTL_MS) return false;
    return now - (item.updatedAt || item.createdAt) < DUEL_TTL_MS;
  });
  const duels = {};
  for (const [id, duel] of Object.entries(state.duels || {})) {
    if (!duel) continue;
    if (now - (duel.updatedAt || duel.createdAt) > DUEL_TTL_MS) continue;
    duels[id] = duel;
  }
  return { challenges, duels, updatedAt: now };
}

function publicDuel(duel) {
  if (!duel) return null;
  return { ...duel };
}

function finishIfReady(duel, now) {
  if (duel.challenger.spins >= DUEL_SPINS && duel.opponent.spins >= DUEL_SPINS) {
    duel.status = 'complete';
    if (duel.challenger.score > duel.opponent.score) duel.winnerId = duel.challenger.id;
    else if (duel.opponent.score > duel.challenger.score) duel.winnerId = duel.opponent.id;
    else duel.winnerId = 'draw';
    duel.xp = {
      [duel.challenger.id]: duelXp(duel.winnerId === 'draw' ? 'draw' : duel.winnerId === duel.challenger.id ? 'win' : 'loss'),
      [duel.opponent.id]: duelXp(duel.winnerId === 'draw' ? 'draw' : duel.winnerId === duel.opponent.id ? 'win' : 'loss'),
    };
    duel.updatedAt = now;
  }
  return duel;
}

export async function listDuels(playerId, now = Date.now()) {
  const id = clipId(playerId);
  const state = prune(await readJson(DUELS_KEY, EMPTY), now);
  const incoming = state.challenges.filter((item) => item.status === 'pending' && item.toId === id);
  const outgoing = state.challenges.filter((item) => item.status === 'pending' && item.fromId === id);
  const duels = Object.values(state.duels).filter((duel) => duel.challenger.id === id || duel.opponent.id === id);
  const active = duels.find((duel) => duel.status === 'active') || null;
  const recent = duels.filter((duel) => duel.status === 'complete').slice(-3);
  return {
    ok: true,
    mode: storeMode(),
    incoming,
    outgoing,
    active: publicDuel(active),
    recent: recent.map(publicDuel),
  };
}

export async function challengePlayer(raw, now = Date.now()) {
  const fromId = clipId(raw.fromId);
  const toId = clipId(raw.toId);
  if (!fromId || !toId) return { ok: false, error: 'Both players are required.' };
  if (fromId === toId) return { ok: false, error: 'You cannot challenge yourself.' };
  const planet = isPlanetId(raw.planet) ? raw.planet : 'obsidian-prime';
  const challenge = {
    id: makeId('ch'),
    fromId,
    fromName: clipName(raw.fromName),
    toId,
    toName: clipName(raw.toName),
    planet,
    status: 'pending',
    createdAt: now,
    updatedAt: now,
  };
  const state = await updateJson(DUELS_KEY, EMPTY, (current) => {
    const next = prune(current, now);
    const busy = Object.values(next.duels).some((duel) => duel.status === 'active' && (
      duel.challenger.id === fromId || duel.opponent.id === fromId || duel.challenger.id === toId || duel.opponent.id === toId
    ));
    if (busy) return next;
    next.challenges = next.challenges.filter((item) => !(item.status === 'pending' && item.fromId === fromId && item.toId === toId));
    next.challenges.push(challenge);
    next.updatedAt = now;
    return next;
  });
  const stored = state.challenges.find((item) => item.id === challenge.id);
  if (!stored) return { ok: false, error: 'One of you is already in a duel.' };
  return { ok: true, mode: storeMode(), challenge: stored };
}

export async function respondChallenge(raw, now = Date.now()) {
  const playerId = clipId(raw.playerId);
  const challengeId = typeof raw.challengeId === 'string' ? raw.challengeId : '';
  const accept = raw.accept === true;
  if (!playerId || !challengeId) return { ok: false, error: 'Challenge id is required.' };
  let result = { ok: false, error: 'Challenge not found.' };
  await updateJson(DUELS_KEY, EMPTY, (current) => {
    const next = prune(current, now);
    const challenge = next.challenges.find((item) => item.id === challengeId);
    if (!challenge || challenge.status !== 'pending') {
      result = { ok: false, error: 'Challenge not found.' };
      return next;
    }
    if (challenge.toId !== playerId) {
      result = { ok: false, error: 'Only the challenged player can answer.' };
      return next;
    }
    challenge.status = accept ? 'accepted' : 'declined';
    challenge.updatedAt = now;
    if (!accept) {
      result = { ok: true, mode: storeMode(), challenge, duel: null };
      return next;
    }
    const duel = {
      id: makeId('duel'),
      challengeId: challenge.id,
      planet: challenge.planet,
      status: 'active',
      spinsRequired: DUEL_SPINS,
      challenger: { id: challenge.fromId, name: challenge.fromName, score: 0, spins: 0, lastSpin: null },
      opponent: { id: challenge.toId, name: challenge.toName, score: 0, spins: 0, lastSpin: null },
      winnerId: null,
      xp: null,
      createdAt: now,
      updatedAt: now,
    };
    next.duels[duel.id] = duel;
    result = { ok: true, mode: storeMode(), challenge, duel };
    return next;
  });
  return result;
}

export async function spinDuel(raw, now = Date.now(), random = Math.random) {
  const playerId = clipId(raw.playerId);
  const duelId = typeof raw.duelId === 'string' ? raw.duelId : '';
  if (!playerId || !duelId) return { ok: false, error: 'Duel id is required.' };
  let result = { ok: false, error: 'Duel not found.' };
  await updateJson(DUELS_KEY, EMPTY, (current) => {
    const next = prune(current, now);
    const duel = next.duels[duelId];
    if (!duel || duel.status !== 'active') {
      result = { ok: false, error: 'Duel is not active.' };
      return next;
    }
    const seat = duel.challenger.id === playerId ? duel.challenger : duel.opponent.id === playerId ? duel.opponent : null;
    if (!seat) {
      result = { ok: false, error: 'You are not in this duel.' };
      return next;
    }
    if (seat.spins >= DUEL_SPINS) {
      result = { ok: false, error: 'Your five spins are done.', duel };
      return next;
    }
    const spin = spinOnce(random);
    seat.spins += 1;
    seat.score += spin.amount;
    seat.lastSpin = spin;
    duel.updatedAt = now;
    finishIfReady(duel, now);
    result = { ok: true, mode: storeMode(), spin, duel: publicDuel(duel) };
    return next;
  });
  return result;
}

export async function getDuel(duelId, now = Date.now()) {
  const state = prune(await readJson(DUELS_KEY, EMPTY), now);
  const duel = state.duels[duelId];
  if (!duel) return { ok: false, error: 'Duel not found.' };
  return { ok: true, mode: storeMode(), duel: publicDuel(duel) };
}
