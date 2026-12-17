import type { GeoSignals, PayoutResult } from '../../sweepstakes-core/src/index.ts';

/** Ports a later launch would point at vendors. This package only ships mocks. */

export interface GeoIpPort {
  lookup(ip: string): Promise<GeoSignals>;
}

export class MockGeoIp implements GeoIpPort {
  constructor(private signals: GeoSignals) {}
  async lookup(_ip: string): Promise<GeoSignals> {
    return this.signals;
  }
}

export interface KycPort {
  start(userId: string): Promise<{ status: 'approved' | 'rejected'; vendor: 'mock' }>;
}

export class MockKyc implements KycPort {
  async start(_userId: string): Promise<{ status: 'approved'; vendor: 'mock' }> {
    return { status: 'approved', vendor: 'mock' };
  }
}

export interface PaymentPort {
  checkout(input: { userId: string; packageId: string }): Promise<{ charged: false; reason: 'demo_only' }>;
}

export class MockPayments implements PaymentPort {
  async checkout(_input: { userId: string; packageId: string }): Promise<{ charged: false; reason: 'demo_only' }> {
    return { charged: false, reason: 'demo_only' };
  }
}

export interface PayoutPort {
  send(input: { redemptionId: string; userId: string; amount: number }): PayoutResult;
}

export class MockPayout implements PayoutPort {
  send(_input: { redemptionId: string; userId: string; amount: number }): PayoutResult {
    return { ok: false, reason: 'demo_only' };
  }
}

export interface StakingReader {
  stakedWholeTokens(address: string): Promise<bigint>;
}

export class MockStakingReader implements StakingReader {
  constructor(private balances = new Map<string, bigint>()) {}
  async stakedWholeTokens(address: string): Promise<bigint> {
    return this.balances.get(address.toLowerCase()) ?? 0n;
  }
}

/** Real RPC reads stay behind this class and are not used unless a URL is configured. */
export class RpcStakingReader implements StakingReader {
  constructor(private urls: { ethereum?: string; base?: string }) {}
  async stakedWholeTokens(): Promise<bigint> {
    if (!this.urls.ethereum && !this.urls.base) throw new Error('rpc_not_configured');
    throw new Error('rpc_reader_is_a_stub');
  }
}

export interface SeedVault {
  put(id: string, seed: string): Promise<void>;
  reveal(id: string): Promise<string | null>;
}

export class MemorySeedVault implements SeedVault {
  private rows = new Map<string, string>();
  async put(id: string, seed: string): Promise<void> {
    this.rows.set(id, seed);
  }
  async reveal(id: string): Promise<string | null> {
    return this.rows.get(id) ?? null;
  }
}
