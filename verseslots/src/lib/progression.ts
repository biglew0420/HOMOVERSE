import { canEnterPlanet, type PlanetId } from './planets';

export const PROGRESS_STORAGE_KEY = 'homoverse.progress.v1';
export const PLAYER_ID_KEY = 'homoverse.player.v1';
export const XP_PER_SPIN = 8;
export const XP_DUEL_WIN = 90;
export const XP_DUEL_LOSS = 30;
export const XP_DUEL_DRAW = 50;
export const XP_DAILY_CHALLENGE = 55;
export const MAX_LEVEL = 3;

export const LEVEL_XP = { 1: 0, 2: 200, 3: 500 } as const;

export type ProgressState = {
  xp: number;
  planet: PlanetId;
  awardedDuels: string[];
  awardedChallenges: string[];
};

export function clampXp(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(999999, Math.round(n));
}

export function levelFromXp(xp: number): number {
  const value = clampXp(xp);
  if (value >= LEVEL_XP[3]) return 3;
  if (value >= LEVEL_XP[2]) return 2;
  return 1;
}

export function xpProgress(xp: number) {
  const value = clampXp(xp);
  const level = levelFromXp(value);
  if (level >= MAX_LEVEL) {
    return { level, xp: value, into: value - LEVEL_XP[3], need: 0, ratio: 1, nextPlanet: null as PlanetId | null };
  }
  const start = level === 1 ? LEVEL_XP[1] : LEVEL_XP[2];
  const next = level === 1 ? LEVEL_XP[2] : LEVEL_XP[3];
  const need = next - start;
  const into = value - start;
  return {
    level,
    xp: value,
    into,
    need,
    ratio: need <= 0 ? 1 : Math.max(0, Math.min(1, into / need)),
    nextPlanet: (level === 1 ? 'emerald-velvet' : 'solaris-gold') as PlanetId,
  };
}

export function defaultProgress(): ProgressState {
  return { xp: 0, planet: 'obsidian-prime', awardedDuels: [], awardedChallenges: [] };
}

export function loadProgress(raw: string | null): ProgressState {
  if (!raw) return defaultProgress();
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const xp = clampXp(parsed.xp);
    const level = levelFromXp(xp);
    const planet = typeof parsed.planet === 'string' && canEnterPlanet(level, parsed.planet)
      ? parsed.planet as PlanetId
      : 'obsidian-prime';
    return {
      xp,
      planet,
      awardedDuels: Array.isArray(parsed.awardedDuels) ? parsed.awardedDuels.filter((id) => typeof id === 'string').slice(-40) : [],
      awardedChallenges: Array.isArray(parsed.awardedChallenges) ? parsed.awardedChallenges.filter((id) => typeof id === 'string').slice(-40) : [],
    };
  } catch {
    return defaultProgress();
  }
}

export function readProgress(storage: Pick<Storage, 'getItem'> | null): ProgressState {
  if (!storage) return defaultProgress();
  try {
    return loadProgress(storage.getItem(PROGRESS_STORAGE_KEY));
  } catch {
    return defaultProgress();
  }
}

export function writeProgress(storage: Pick<Storage, 'setItem'> | null, state: ProgressState) {
  if (!storage) return;
  try {
    storage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* private mode */
  }
}

export function addXp(state: ProgressState, amount: number): ProgressState {
  const xp = clampXp(state.xp) + clampXp(amount);
  const level = levelFromXp(xp);
  const planet = canEnterPlanet(level, state.planet) ? state.planet : 'obsidian-prime';
  return { ...state, xp, planet };
}

export function duelXpFor(winnerId: string | null, playerId: string): number {
  if (winnerId === 'draw') return XP_DUEL_DRAW;
  if (winnerId === playerId) return XP_DUEL_WIN;
  return XP_DUEL_LOSS;
}

export function readPlayerId(storage: Pick<Storage, 'getItem' | 'setItem'> | null): string {
  if (!storage) return `guest-${Math.random().toString(36).slice(2, 10)}`;
  try {
    const existing = storage.getItem(PLAYER_ID_KEY);
    if (existing && /^[a-zA-Z0-9:_-]+$/.test(existing)) return existing.slice(0, 64);
    const id = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    storage.setItem(PLAYER_ID_KEY, id);
    return id;
  } catch {
    return `guest-${Math.random().toString(36).slice(2, 10)}`;
  }
}
