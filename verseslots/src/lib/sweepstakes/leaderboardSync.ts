import { rankedBoard, type LeaderboardState, type PlayerEntry, type RankMetric, type RankedRow } from '@sweep';

export type LeaderboardMode = 'shared' | 'local';

export type SharedLeaderboardResponse = {
  connected: boolean;
  mode: LeaderboardMode;
  players: PlayerEntry[];
  rows: RankedRow[];
  message?: string;
  error?: string;
};

export type VaultLeaderboardView = {
  connected: boolean;
  mode: LeaderboardMode;
  rows: RankedRow[];
  message: string;
};

type FetchLike = typeof fetch;

const LOCAL_MESSAGE = 'Shared storage is not connected. This board shows named players saved on this device.';
const SHARED_MESSAGE = 'Shared board across phones and computers. Only real named players who finish a round appear here.';

export function isRealNamedPlayer(name: string | null | undefined): boolean {
  const trimmed = (name ?? '').trim();
  return trimmed.length > 0 && trimmed.toLowerCase() !== 'guest';
}

export function namedPlayerPayload(state: LeaderboardState): { name: string; days: LeaderboardState['days'] } | null {
  const name = (state.playerName || '').trim().slice(0, 24);
  if (!isRealNamedPlayer(name)) return null;
  const days = state.days ?? {};
  const played = Object.values(days).some((score) => (score?.rounds ?? 0) > 0);
  if (!played) return null;
  return { name, days };
}

function localView(state: LeaderboardState, now: number, period: 'daily' | 'weekly', metric: RankMetric, message = LOCAL_MESSAGE): VaultLeaderboardView {
  return {
    connected: false,
    mode: 'local',
    rows: rankedBoard(state, now, period, metric),
    message,
  };
}

function sharedState(local: LeaderboardState, players: PlayerEntry[]): LeaderboardState {
  const byName = new Map<string, PlayerEntry>();
  for (const entry of players) {
    if (!isRealNamedPlayer(entry.name)) continue;
    byName.set(entry.name, { name: entry.name, days: entry.days ?? {} });
  }
  const current = (local.playerName || '').trim();
  if (isRealNamedPlayer(current) && Object.keys(local.days ?? {}).length > 0) {
    const existing = byName.get(current);
    byName.set(current, { name: current, days: existing?.days ?? local.days });
  }
  return {
    playerName: local.playerName,
    days: local.days,
    entries: [...byName.values()],
  };
}

export async function readSharedLeaderboard(
  query: { period?: 'daily' | 'weekly'; metric?: RankMetric; player?: string } = {},
  fetchImpl: FetchLike = fetch,
): Promise<SharedLeaderboardResponse> {
  const params = new URLSearchParams();
  if (query.period) params.set('period', query.period);
  if (query.metric) params.set('metric', query.metric);
  if (query.player) params.set('player', query.player);
  const suffix = params.toString() ? `?${params}` : '';
  const response = await fetchImpl(`/api/leaderboard${suffix}`);
  const json = await response.json() as SharedLeaderboardResponse;
  return {
    connected: Boolean(json.connected) && json.mode === 'shared',
    mode: json.connected && json.mode === 'shared' ? 'shared' : 'local',
    players: Array.isArray(json.players) ? json.players.filter((entry) => isRealNamedPlayer(entry?.name)) : [],
    rows: Array.isArray(json.rows) ? json.rows.filter((row) => isRealNamedPlayer(row?.name)) : [],
    message: json.message,
    error: json.error,
  };
}

export async function publishLeaderboardEntry(
  state: LeaderboardState,
  fetchImpl: FetchLike = fetch,
): Promise<boolean> {
  const payload = namedPlayerPayload(state);
  if (!payload) return false;
  const response = await fetchImpl('/api/leaderboard', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return response.ok;
}

export async function syncVaultLeaderboard(options: {
  local: LeaderboardState;
  period: 'daily' | 'weekly';
  metric: RankMetric;
  now?: number;
  fetchImpl?: FetchLike;
}): Promise<VaultLeaderboardView> {
  const now = options.now ?? Date.now();
  const fetchImpl = options.fetchImpl ?? fetch;
  try {
    const status = await readSharedLeaderboard({
      period: options.period,
      metric: options.metric,
      player: options.local.playerName,
    }, fetchImpl);
    if (!status.connected || status.mode !== 'shared') {
      return localView(options.local, now, options.period, options.metric, status.message || LOCAL_MESSAGE);
    }
    if (namedPlayerPayload(options.local)) {
      await publishLeaderboardEntry(options.local, fetchImpl);
    }
    const shared = await readSharedLeaderboard({
      period: options.period,
      metric: options.metric,
      player: options.local.playerName,
    }, fetchImpl);
    if (!shared.connected || shared.mode !== 'shared') {
      return localView(options.local, now, options.period, options.metric);
    }
    const board = sharedState(options.local, shared.players);
    return {
      connected: true,
      mode: 'shared',
      rows: rankedBoard(board, now, options.period, options.metric).filter((row) => isRealNamedPlayer(row.name)),
      message: SHARED_MESSAGE,
    };
  } catch {
    return localView(options.local, now, options.period, options.metric);
  }
}
