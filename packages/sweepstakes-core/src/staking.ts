import { effectiveStakingCap, type SweepConfig } from './config';

/** Whole HOMO tokens, not wei. Bonus Sweeps Coins are integer cents. */
export function stakingBonusCents(stakedWhole: bigint, config: SweepConfig): number {
  if (stakedWhole < 0n) throw new Error('stake');
  const raw = Number((stakedWhole * BigInt(config.scPerMillionHomoPerWeek)) / 1_000_000n);
  return Math.min(raw, effectiveStakingCap(config));
}

export type StakingCreditDecision = {
  credited: boolean;
  reason: 'disabled' | 'geofence' | 'age' | 'kyc' | 'cooloff' | 'excluded' | 'zero' | 'already' | 'ok';
  amount: number;
};

export function decideStakingCredit(input: {
  enabled: boolean;
  geoAllowed: boolean;
  ageOk: boolean;
  kycApproved: boolean;
  playReason: 'ok' | 'cooloff' | 'excluded';
  amount: number;
  alreadyCredited: boolean;
}): StakingCreditDecision {
  if (!input.enabled) return { credited: false, reason: 'disabled', amount: input.amount };
  if (input.playReason === 'cooloff') return { credited: false, reason: 'cooloff', amount: 0 };
  if (input.playReason === 'excluded') return { credited: false, reason: 'excluded', amount: 0 };
  if (!input.geoAllowed) return { credited: false, reason: 'geofence', amount: 0 };
  if (!input.ageOk) return { credited: false, reason: 'age', amount: 0 };
  if (!input.kycApproved) return { credited: false, reason: 'kyc', amount: input.amount };
  if (input.alreadyCredited) return { credited: false, reason: 'already', amount: 0 };
  if (input.amount <= 0) return { credited: false, reason: 'zero', amount: 0 };
  return { credited: true, reason: 'ok', amount: input.amount };
}
