export type Currency = 'GC' | 'SC';

export type PackageDef = {
  id: string;
  gc: number;
  bonusSc: number;
  label: string;
  /** Test-mode checkout price in US cents. Live charges stay off until counsel and a live key are approved. */
  usdCents: number;
};

/** Demo policy numbers. Counsel has to replace these before any real launch. */
export type SweepConfig = {
  stakingBonusEnabled: boolean;
  playthroughMultiplier: number;
  gcSignup: number;
  scSignup: number;
  gcDaily: number;
  scDaily: number;
  gcGiveaway: number;
  gcLeaderboard: number;
  scContest: number;
  amoeTtlMs: number;
  dailyCooldownMs: number;
  scPerMillionHomoPerWeek: number;
  /** Requested cap. The effective cap is never above the free daily + AMOE week. */
  stakingWeeklyCap: number;
  packages: PackageDef[];
  redemptionMinSc: number;
  redemptionMaxSc: number;
  redemptionWeeklyCap: number;
  rtp: number;
  blockedRegions: string[];
  allowedCountries: string[];
  age21Regions: string[];
  blockVpn: boolean;
  minAge: number;
};

export const HOMO_TOKEN = {
  ethereum: '0x98D5C98c4BE04aD321C82Ab2adaA7dcd33E5168b',
  base: '0xb09c1F3bCDc8383f0b4E347346A2157Acd74d411',
} as const;

export const NPP_DISCLAIMER =
  'NO PURCHASE NECESSARY to enter or win. A purchase will not increase your chances of winning. Void where prohibited.';

export const HOUSE_BANNER = 'HOMOVERSE  ·  SOCIAL PLAY';

export const PAYOUT_HOLD_NOTE = 'A payout provider is not connected. Sweeps Coins stay on this account and no money is sent.';

/** @deprecated Use HOUSE_BANNER. Kept so older imports still resolve. */
export const DEMO_BANNER = HOUSE_BANNER;

/** @deprecated Use PAYOUT_HOLD_NOTE. */
export const DEMO_PAYOUT_STOP = PAYOUT_HOLD_NOTE;

export function defaultConfig(): SweepConfig {
  return {
    stakingBonusEnabled: false,
    playthroughMultiplier: 1,
    gcSignup: 50_000,
    scSignup: 200,
    gcDaily: 500,
    scDaily: 30,
    gcGiveaway: 1000,
    gcLeaderboard: 2500,
    scContest: 50,
    amoeTtlMs: 14 * 24 * 60 * 60 * 1000,
    dailyCooldownMs: 24 * 60 * 60 * 1000,
    scPerMillionHomoPerWeek: 100,
    stakingWeeklyCap: 1_000_000,
    packages: [
      { id: 'salon', gc: 5_000, bonusSc: 100, label: 'Salon stack', usdCents: 499 },
      { id: 'house', gc: 20_000, bonusSc: 200, label: 'House stack', usdCents: 1999 },
    ],
    redemptionMinSc: 100,
    redemptionMaxSc: 5000,
    redemptionWeeklyCap: 10000,
    rtp: 0.945,
    blockedRegions: ['WA', 'ID', 'MI', 'NV'],
    allowedCountries: ['US'],
    age21Regions: ['AL', 'AZ', 'IA', 'LA', 'MA'],
    blockVpn: true,
    minAge: 18,
  };
}

export function maxPackageBonus(config: SweepConfig): number {
  return config.packages.reduce((max, pkg) => Math.max(max, pkg.bonusSc), 0);
}

/** One daily claim plus one matching mail-in each day, for seven days. */
export function freePathWeeklySc(config: SweepConfig): number {
  return (config.scDaily + maxPackageBonus(config)) * 7;
}

/** Staking bonus cannot be larger than the free daily and mail-in paths combined. */
export function effectiveStakingCap(config: SweepConfig): number {
  return Math.min(config.stakingWeeklyCap, freePathWeeklySc(config));
}

export const HGC_DISCLAIMER =
  'HOMO Gold Coins (HGC) are fun-only in-game coins locked inside HOMOVERSE. They have zero cash value, cannot be withdrawn or traded, and are separate from on-chain HomoToken.';

export const FREE_PLAY_TOP_UP = 10_000;
export const FREE_PLAY_TOP_UP_BELOW = 5_000;

/** Day 1 = 0.50 SC through Day 7 = 2.00 SC, in Sweeps cents. */
export function dailyScReward(day: number): number {
  const streak = Math.max(1, Math.min(7, Math.trunc(day)));
  return Math.round(50 + ((streak - 1) * 150) / 6);
}

export function formatGc(units: number): string {
  return Math.trunc(units).toLocaleString('en-US');
}

export function formatHgc(units: number): string {
  return `${formatGc(units)} HGC`;
}

export function formatSc(cents: number): string {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(Math.trunc(cents));
  return `${sign}${(abs / 100).toFixed(2)}`;
}

export function weekKey(now: number): string {
  const date = new Date(now);
  const utc = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const sinceMonday = (utc.getUTCDay() + 6) % 7;
  utc.setUTCDate(utc.getUTCDate() - sinceMonday);
  return utc.toISOString().slice(0, 10);
}
