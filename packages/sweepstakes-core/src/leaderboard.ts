import { dayKey } from './challenges';
import { weekKey } from './config';

export type BoardScore = {
  biggestWin: number;
  scWagered: number;
  gcWagered: number;
  slotSpins: number;
  rounds: number;
};

export type PlayerEntry = {
  name: string;
  days: Record<string, BoardScore>;
};

export type LeaderboardState = {
  playerName: string;
  days: Record<string, BoardScore>;
  entries: PlayerEntry[];
};

export type BoardRow = BoardScore & { period: string; label: string };
export type RankMetric = 'biggestWin' | 'scWagered';
export type RankedRow = BoardScore & { name: string; rank: number; current: boolean; period: string };

const EMPTY: BoardScore = { biggestWin: 0, scWagered: 0, gcWagered: 0, slotSpins: 0, rounds: 0 };

export function emptyLeaderboard(playerName = ''): LeaderboardState {
  return { playerName, days: {}, entries: [] };
}

export function normalizeLeaderboard(state: LeaderboardState | null | undefined): LeaderboardState {
  const next = state ?? emptyLeaderboard();
  return {
    playerName: next.playerName ?? '',
    days: next.days ?? {},
    entries: Array.isArray(next.entries) ? next.entries : [],
  };
}

function currentName(state: LeaderboardState): string {
  return state.playerName.trim() || 'Guest';
}

function upsertEntry(entries: PlayerEntry[], name: string, days: Record<string, BoardScore>): PlayerEntry[] {
  const next = entries.filter((entry) => entry.name !== name);
  next.push({ name, days: { ...days } });
  return next;
}

export function addScore(state: LeaderboardState, now: number, patch: Partial<BoardScore> & { win?: number }): LeaderboardState {
  const board = normalizeLeaderboard(state);
  const key = dayKey(now);
  const current = board.days[key] ?? { ...EMPTY };
  const days = {
    ...board.days,
    [key]: {
      biggestWin: Math.max(current.biggestWin, patch.win ?? 0, patch.biggestWin ?? 0),
      scWagered: current.scWagered + (patch.scWagered ?? 0),
      gcWagered: current.gcWagered + (patch.gcWagered ?? 0),
      slotSpins: current.slotSpins + (patch.slotSpins ?? 0),
      rounds: current.rounds + (patch.rounds ?? 0),
    },
  };
  return {
    playerName: board.playerName,
    days,
    entries: upsertEntry(board.entries, currentName(board), days),
  };
}

export function switchPlayer(state: LeaderboardState, name: string): LeaderboardState {
  const board = normalizeLeaderboard(state);
  const previous = currentName(board);
  let entries = board.entries;
  if (board.days && Object.keys(board.days).length > 0) entries = upsertEntry(entries, previous, board.days);
  const nextName = name.trim().slice(0, 24);
  const existing = entries.find((entry) => entry.name === (nextName || 'Guest'));
  return {
    playerName: nextName,
    days: existing ? { ...existing.days } : {},
    entries,
  };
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

function scoreFor(days: Record<string, BoardScore>, now: number, period: 'daily' | 'weekly'): BoardScore | null {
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

export function dailyBoard(state: LeaderboardState, now: number): BoardRow | null {
  const score = scoreFor(normalizeLeaderboard(state).days, now, 'daily');
  if (!score) return null;
  return { ...score, period: dayKey(now), label: 'Today' };
}

export function weeklyBoard(state: LeaderboardState, now: number): BoardRow | null {
  const score = scoreFor(normalizeLeaderboard(state).days, now, 'weekly');
  if (!score) return null;
  return { ...score, period: weekKey(now), label: 'This week' };
}

export function rankedBoard(
  state: LeaderboardState,
  now: number,
  period: 'daily' | 'weekly',
  metric: RankMetric,
): RankedRow[] {
  const board = normalizeLeaderboard(state);
  const current = currentName(board);
  const byName = new Map<string, Record<string, BoardScore>>();
  for (const entry of board.entries) byName.set(entry.name, entry.days);
  if (Object.keys(board.days).length > 0) byName.set(current, board.days);
  const rows: RankedRow[] = [];
  for (const [name, days] of byName) {
    const score = scoreFor(days, now, period);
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

export function currentRank(rows: RankedRow[]): number | null {
  return rows.find((row) => row.current)?.rank ?? null;
}

export function hasPlayedToday(state: LeaderboardState, now: number): boolean {
  return (normalizeLeaderboard(state).days[dayKey(now)]?.rounds ?? 0) > 0;
}
