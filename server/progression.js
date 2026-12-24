export const XP_PER_SPIN = 8;
export const XP_DUEL_WIN = 90;
export const XP_DUEL_LOSS = 30;
export const XP_DUEL_DRAW = 50;
export const XP_DAILY_CHALLENGE = 55;
export const MAX_LEVEL = 3;

/** XP required to REACH this level. Level 1 starts at 0. */
export const LEVEL_XP = {
  1: 0,
  2: 200,
  3: 500,
};

export function clampXp(value) {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(999999, Math.round(n));
}

export function levelFromXp(xp) {
  const value = clampXp(xp);
  if (value >= LEVEL_XP[3]) return 3;
  if (value >= LEVEL_XP[2]) return 2;
  return 1;
}

export function xpForLevel(level) {
  if (level >= 3) return LEVEL_XP[3];
  if (level >= 2) return LEVEL_XP[2];
  return LEVEL_XP[1];
}

export function nextLevelXp(level) {
  if (level >= 3) return LEVEL_XP[3];
  if (level >= 2) return LEVEL_XP[3];
  return LEVEL_XP[2];
}

export function xpProgress(xp) {
  const value = clampXp(xp);
  const level = levelFromXp(value);
  if (level >= MAX_LEVEL) {
    return { level, xp: value, into: value - LEVEL_XP[3], need: 0, ratio: 1, nextPlanet: null };
  }
  const start = xpForLevel(level);
  const next = nextLevelXp(level);
  const need = next - start;
  const into = value - start;
  return {
    level,
    xp: value,
    into,
    need,
    ratio: need <= 0 ? 1 : Math.max(0, Math.min(1, into / need)),
    nextPlanet: level === 1 ? 'emerald-velvet' : 'solaris-gold',
  };
}

export function awardXp(currentXp, amount) {
  const xp = clampXp(currentXp) + clampXp(amount);
  return { xp, level: levelFromXp(xp), progress: xpProgress(xp) };
}

export function duelXp(result) {
  if (result === 'win') return XP_DUEL_WIN;
  if (result === 'draw') return XP_DUEL_DRAW;
  return XP_DUEL_LOSS;
}
