import { dayKey } from './challenges';
import { weekKey } from './config';

export type BoardScore = {
  biggestWin: number;
  scWagered: number;
  gcWagered: number;
  slotSpins: number;
  rounds: number;
};

export type LeaderboardState = {
  playerName: string;
  days: Record<string, BoardScore>;
};

export type BoardRow = BoardScore & { period: string; label: string };

const EMPTY: BoardScore = { biggestWin: 0, scWagered: 0, gcWagered: 0, slotSpins: 0, rounds: 0 };

export function emptyLeaderboard(playerName = ''): LeaderboardState {
  return { playerName, days: {} };
}

export function addScore(state: LeaderboardState, now: number, patch: Partial<BoardScore> & { win?: number }): LeaderboardState {
  const key = dayKey(now);
  const current = state.days[key] ?? { ...EMPTY };
  const next: BoardScore = {
    biggestWin: Math.max(current.biggestWin, patch.win ?? 0, patch.biggestWin ?? 0),
    scWagered: current.scWagered + (patch.scWagered ?? 0),
    gcWagered: current.gcWagered + (patch.gcWagered ?? 0),
    slotSpins: current.slotSpins + (patch.slotSpins ?? 0),
    rounds: current.rounds + (patch.rounds ?? 0),
  };
  return { ...state, days: { ...state.days, [key]: next } };
}

function sumDays(days: Record<string, BoardScore>, keys: string[]): BoardScore {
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

export function dailyBoard(state: LeaderboardState, now: number): BoardRow | null {
  const period = dayKey(now);
  const score = state.days[period];
  if (!score || score.rounds === 0) return null;
  return { ...score, period, label: 'Today' };
}

export function weeklyBoard(state: LeaderboardState, now: number): BoardRow | null {
  const week = weekKey(now);
  const keys = Object.keys(state.days).filter((day) => weekKey(Date.parse(`${day}T00:00:00.000Z`)) === week);
  const score = sumDays(state.days, keys);
  if (score.rounds === 0) return null;
  return { ...score, period: week, label: 'This week' };
}

export function hasPlayedToday(state: LeaderboardState, now: number): boolean {
  return (state.days[dayKey(now)]?.rounds ?? 0) > 0;
}
