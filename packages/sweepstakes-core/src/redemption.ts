export type RedemptionStatus =
  | 'PENDING_REVIEW'
  | 'AML_COMPLIANCE_CHECK'
  | 'APPROVED'
  | 'PROCESSING_PAYOUT'
  | 'COMPLETED'
  | 'REJECTED';

export const REDEMPTION_NEXT: Record<RedemptionStatus, readonly RedemptionStatus[]> = {
  PENDING_REVIEW: ['AML_COMPLIANCE_CHECK', 'REJECTED'],
  AML_COMPLIANCE_CHECK: ['APPROVED', 'REJECTED'],
  APPROVED: ['PROCESSING_PAYOUT', 'REJECTED'],
  PROCESSING_PAYOUT: ['COMPLETED', 'REJECTED'],
  COMPLETED: [],
  REJECTED: [],
};

export class RedemptionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RedemptionError';
  }
}

export function assertTransition(from: RedemptionStatus, to: RedemptionStatus): void {
  if (!REDEMPTION_NEXT[from].includes(to)) throw new RedemptionError(`cannot move ${from} to ${to}`);
}

export type PayoutResult = { ok: true } | { ok: false; reason: 'demo_only' };

export interface PayoutPort {
  send(input: { redemptionId: string; userId: string; amount: number }): PayoutResult;
}

export const demoPayout: PayoutPort = {
  send() {
    return { ok: false, reason: 'demo_only' };
  },
};

export function holdsFunds(status: RedemptionStatus): boolean {
  return status === 'PENDING_REVIEW' || status === 'AML_COMPLIANCE_CHECK' || status === 'APPROVED' || status === 'PROCESSING_PAYOUT';
}
