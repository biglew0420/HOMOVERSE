import type { Currency } from './config';

export type ChallengeDef = {
  id: string;
  title: string;
  detail: string;
  target: number;
  rewardCurrency: Currency;
  rewardAmount: number;
};

export type ChallengeProgress = {
  id: string;
  progress: number;
  claimed: boolean;
};

export type ChallengeState = {
  day: string;
  items: ChallengeProgress[];
};

export const DAILY_CHALLENGES: ChallengeDef[] = [
  { id: 'spin-slots', title: 'Spin the floor', detail: 'Play 10 slot spins in either coin.', target: 10, rewardCurrency: 'GC', rewardAmount: 250 },
  { id: 'hold-feature', title: 'Lock the coins', detail: 'Finish one hold-and-win feature.', target: 1, rewardCurrency: 'GC', rewardAmount: 400 },
  { id: 'jackpot-hit', title: 'Take a tier', detail: 'Win a mini, minor, major, or grand jackpot.', target: 1, rewardCurrency: 'SC', rewardAmount: 25 },
  { id: 'vault-tables', title: 'Walk the Vault', detail: 'Play 5 Dice, Mines, Plinko, or Crash rounds.', target: 5, rewardCurrency: 'GC', rewardAmount: 150 },
  { id: 'sweeps-play', title: 'Sweeps in motion', detail: 'Place 5 Sweeps Coin wagers.', target: 5, rewardCurrency: 'SC', rewardAmount: 15 },
];

export function dayKey(now: number): string {
  return new Date(now).toISOString().slice(0, 10);
}

export function freshChallenges(now: number): ChallengeState {
  return {
    day: dayKey(now),
    items: DAILY_CHALLENGES.map((item) => ({ id: item.id, progress: 0, claimed: false })),
  };
}

export function ensureChallenges(state: ChallengeState | null | undefined, now: number): ChallengeState {
  const day = dayKey(now);
  if (!state || state.day !== day) return freshChallenges(now);
  const known = new Set(state.items.map((item) => item.id));
  const items = DAILY_CHALLENGES.map((def) => state.items.find((item) => item.id === def.id) ?? { id: def.id, progress: 0, claimed: false });
  for (const item of state.items) {
    if (!known.has(item.id) && !items.some((row) => row.id === item.id)) items.push(item);
  }
  return { day, items };
}

export function bumpChallenge(state: ChallengeState, id: string, amount = 1): ChallengeState {
  const def = DAILY_CHALLENGES.find((item) => item.id === id);
  if (!def) return state;
  return {
    ...state,
    items: state.items.map((item) => item.id === id ? { ...item, progress: Math.min(def.target, item.progress + amount) } : item),
  };
}

export function challengeById(id: string): ChallengeDef | undefined {
  return DAILY_CHALLENGES.find((item) => item.id === id);
}
