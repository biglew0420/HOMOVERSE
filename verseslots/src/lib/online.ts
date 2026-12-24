import type { PlanetId } from './planets';

export type LivePlayer = {
  id: string;
  name: string;
  x: number;
  z: number;
  color: string;
  planet: PlanetId;
  xp: number;
  level: number;
  status: 'active' | 'idle' | 'playing';
  updatedAt: number;
};

export type PlanetCounts = Record<PlanetId, number>;

export type DuelSeat = {
  id: string;
  name: string;
  score: number;
  spins: number;
  lastSpin: { reels: string[]; amount: number; detail: string } | null;
};

export type LiveDuel = {
  id: string;
  planet: PlanetId;
  status: 'active' | 'complete';
  spinsRequired: number;
  challenger: DuelSeat;
  opponent: DuelSeat;
  winnerId: string | null;
  xp: Record<string, number> | null;
};

export type IncomingChallenge = {
  id: string;
  fromId: string;
  fromName: string;
  toId: string;
  toName: string;
  planet: PlanetId;
  status: string;
};

async function parse(response: Response) {
  const json = await response.json().catch(() => ({}));
  return json;
}

export async function heartbeatPresence(body: Record<string, unknown>) {
  const response = await fetch('/api/presence', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return parse(response) as Promise<{ ok: boolean; players?: LivePlayer[]; counts?: PlanetCounts; you?: LivePlayer }>;
}

export async function fetchPresence(planet?: PlanetId) {
  const query = planet ? `?planet=${encodeURIComponent(planet)}` : '';
  const response = await fetch(`/api/presence${query}`);
  return parse(response) as Promise<{ ok: boolean; players?: LivePlayer[]; counts?: PlanetCounts }>;
}

export async function fetchDuels(playerId: string) {
  const response = await fetch(`/api/duels?playerId=${encodeURIComponent(playerId)}`);
  return parse(response) as Promise<{
    ok: boolean;
    incoming?: IncomingChallenge[];
    outgoing?: IncomingChallenge[];
    active?: LiveDuel | null;
    recent?: LiveDuel[];
  }>;
}

export async function postDuel(body: Record<string, unknown>) {
  const response = await fetch('/api/duels', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return parse(response) as Promise<{ ok: boolean; error?: string; challenge?: IncomingChallenge; duel?: LiveDuel; spin?: DuelSeat['lastSpin'] }>;
}

export const CHALLENGE_RANGE = 3.2;

export function nearbyPlayers(me: { x: number; z: number }, players: LivePlayer[], selfId: string, range = CHALLENGE_RANGE) {
  return players
    .filter((player) => player.id !== selfId)
    .map((player) => ({ player, dist: Math.hypot(player.x - me.x, player.z - me.z) }))
    .filter((row) => row.dist <= range)
    .sort((a, b) => a.dist - b.dist);
}
