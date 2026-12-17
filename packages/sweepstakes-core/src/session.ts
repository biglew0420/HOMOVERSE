import { DEMO_PAYOUT_STOP, weekKey, type Currency, type SweepConfig } from './config';
import { minePositions, minesMultiplier, payoutUnits, resolveCrash, resolveDice, resolvePlinko, type CrashParams, type DiceParams, type MinesParams, type PlinkoParams } from './games';
import { HOUSE, Ledger, loadLedger, splitScStake, userBalances, type JournalEntry } from './ledger';
import { applyScPlaythrough, openLot, type PlaythroughLot } from './playthrough';
import { ageAllowed, canPlayNow, evaluateGeofence, noteDevice, redemptionVelocity, type GeoSignals, type SarStub } from './policy';
import { assertTransition, demoPayout, holdsFunds, type PayoutPort, type RedemptionStatus } from './redemption';
import { createFair, drawFloats, type FairState } from './rng';
import { decideStakingCredit, stakingBonusCents } from './staking';

export class SweepError extends Error {
  constructor(public code: string, message: string) {
    super(message);
    this.name = 'SweepError';
  }
}

export type AmoeStatus = 'AWAITING_POST' | 'QUEUED' | 'APPROVED' | 'REJECTED' | 'EXPIRED';

export type AmoeRequest = {
  code: string;
  packageId: string;
  scAmount: number;
  createdAt: number;
  expiresAt: number;
  status: AmoeStatus;
};

export type RedemptionRecord = {
  id: string;
  amount: number;
  status: RedemptionStatus;
  createdAt: number;
  updatedAt: number;
  payoutNote: string | null;
};

export type BetRecord = {
  idempotencyKey: string;
  game: 'dice' | 'plinko' | 'crash' | 'mines';
  currency: Currency;
  stake: number;
  payout: number;
  nonce: number;
  clientSeed: string;
  serverSeedHash: string;
  floats: number[];
  detail: string;
  public: unknown;
};

export type OpenMines = {
  id: string;
  currency: Currency;
  stake: number;
  mineCount: number;
  positions: number[];
  revealed: number[];
  busted: boolean;
  cashed: boolean;
  nonce: number;
  clientSeed: string;
  serverSeedHash: string;
  idempotencyKey: string;
};

export type Profile = {
  dob: string | null;
  kyc: 'none' | 'pending' | 'approved' | 'rejected';
  geo: GeoSignals;
  coolOffUntil: number | null;
  selfExcludeUntil: number | null;
  lastDailyAt: number | null;
  lastGiveawayAt: number | null;
  lastLeaderboardAt: number | null;
  lastContestAt: number | null;
  lastPackageAt: Record<string, number>;
  lastAmoeAt: Record<string, number>;
  deviceId: string;
  mockConnected: boolean;
  mockAddress: string | null;
  mockStaked: string;
  currency: Currency;
  stakingBonusEnabled: boolean;
};

export type RevealedSeed = { serverSeed: string; serverSeedHash: string; nonceReached: number };

export type SessionSnapshot = {
  version: 1;
  userId: string;
  entries: JournalEntry[];
  lots: PlaythroughLot[];
  fair: FairState;
  revealed: RevealedSeed[];
  bets: BetRecord[];
  openMines: OpenMines | null;
  amoe: AmoeRequest[];
  redemptions: RedemptionRecord[];
  sar: SarStub[];
  profile: Profile;
  config: SweepConfig;
};

const MOCK_ADDRESS = '0xA11CE0000000000000000000000000000000D00D';

function at(now: number): string {
  return new Date(now).toISOString();
}

function clone<T>(value: T): T {
  return structuredClone(value);
}

export class SweepSession {
  ledger: Ledger;
  lots: PlaythroughLot[];
  fair: FairState;
  revealed: RevealedSeed[];
  bets: BetRecord[];
  openMines: OpenMines | null;
  amoe: AmoeRequest[];
  redemptions: RedemptionRecord[];
  sar: SarStub[];
  profile: Profile;
  config: SweepConfig;
  readonly userId: string;

  private constructor(userId: string, config: SweepConfig, snapshot?: SessionSnapshot) {
    this.userId = userId;
    this.config = clone(config);
    this.ledger = loadLedger(snapshot?.entries ?? []);
    this.lots = clone(snapshot?.lots ?? []);
    this.fair = clone(snapshot?.fair ?? { serverSeed: '', serverSeedHash: '', clientSeed: 'homoverse', nonce: 0 });
    this.revealed = clone(snapshot?.revealed ?? []);
    this.bets = clone(snapshot?.bets ?? []);
    this.openMines = clone(snapshot?.openMines ?? null);
    this.amoe = clone(snapshot?.amoe ?? []);
    this.redemptions = clone(snapshot?.redemptions ?? []);
    this.sar = clone(snapshot?.sar ?? []);
    this.profile = clone(snapshot?.profile ?? {
      dob: null,
      kyc: 'none',
      geo: { ipCountry: 'US', ipRegion: 'CA', vpn: false, browserCountry: 'US', browserRegion: 'CA' },
      coolOffUntil: null,
      selfExcludeUntil: null,
      lastDailyAt: null,
      lastGiveawayAt: null,
      lastLeaderboardAt: null,
      lastContestAt: null,
      lastPackageAt: {},
      lastAmoeAt: {},
      deviceId: 'device-demo',
      mockConnected: false,
      mockAddress: null,
      mockStaked: '0',
      currency: 'GC',
      stakingBonusEnabled: false,
    });
  }

  static create(userId: string, config: SweepConfig, fill: (size: number) => Uint8Array, now = Date.now()): SweepSession {
    const session = new SweepSession(userId, config);
    session.fair = createFair(fill);
    session.profile.deviceId = `device-${userId}`;
    session.profile.stakingBonusEnabled = config.stakingBonusEnabled;
    session.grantGc('signup', config.gcSignup, `signup:${userId}`, now);
    return session;
  }

  static fromJSON(raw: SessionSnapshot): SweepSession {
    return new SweepSession(raw.userId, raw.config, raw);
  }

  toJSON(): SessionSnapshot {
    return {
      version: 1,
      userId: this.userId,
      entries: clone(this.ledger.entries),
      lots: clone(this.lots),
      fair: clone(this.fair),
      revealed: clone(this.revealed),
      bets: clone(this.bets),
      openMines: clone(this.openMines),
      amoe: clone(this.amoe),
      redemptions: clone(this.redemptions),
      sar: clone(this.sar),
      profile: clone(this.profile),
      config: clone(this.config),
    };
  }

  balances() {
    return userBalances(this.ledger.entries, this.userId);
  }

  setCurrency(currency: Currency) {
    this.profile.currency = currency;
  }

  setClientSeed(seed: string) {
    const next = seed.trim().slice(0, 64);
    if (!next) throw new SweepError('seed', 'Client seed needs at least one character.');
    this.fair.clientSeed = next;
  }

  rotateSeed(fill: (size: number) => Uint8Array) {
    this.revealed.push({ serverSeed: this.fair.serverSeed, serverSeedHash: this.fair.serverSeedHash, nonceReached: this.fair.nonce });
    const clientSeed = this.fair.clientSeed;
    this.fair = createFair(fill, clientSeed);
    return this.revealed[this.revealed.length - 1];
  }

  setGeo(geo: GeoSignals) {
    this.profile.geo = {
      ipCountry: geo.ipCountry.toUpperCase(),
      ipRegion: geo.ipRegion.toUpperCase(),
      vpn: geo.vpn,
      browserCountry: geo.browserCountry.toUpperCase(),
      browserRegion: geo.browserRegion.toUpperCase(),
    };
  }

  setDob(dob: string) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dob)) throw new SweepError('age', 'Use a date of birth as YYYY-MM-DD.');
    this.profile.dob = dob;
  }

  submitMockKyc(now = Date.now()) {
    this.assertGate(now);
    this.profile.kyc = 'approved';
  }

  coolOff(hours: number, now = Date.now()) {
    if (![24, 72, 168].includes(hours)) throw new SweepError('cooloff', 'Cool-off is 24 hours, 72 hours, or 7 days.');
    const until = now + hours * 60 * 60 * 1000;
    this.profile.coolOffUntil = Math.max(this.profile.coolOffUntil ?? 0, until);
  }

  selfExclude(now = Date.now()) {
    const until = now + 180 * 24 * 60 * 60 * 1000;
    this.profile.selfExcludeUntil = Math.max(this.profile.selfExcludeUntil ?? 0, until);
  }

  connectMockWallet() {
    this.profile.mockConnected = true;
    this.profile.mockAddress = MOCK_ADDRESS;
  }

  disconnectMockWallet() {
    this.profile.mockConnected = false;
    this.profile.mockAddress = null;
  }

  mockStake(whole: bigint) {
    if (!this.profile.mockConnected) throw new SweepError('wallet', 'Connect the mock wallet first. Nothing is sent on chain.');
    if (whole < 0n) throw new SweepError('stake', 'Stake cannot be negative.');
    this.profile.mockStaked = whole.toString();
  }

  mockUnstake(whole: bigint) {
    const current = BigInt(this.profile.mockStaked || '0');
    if (whole <= 0n || whole > current) throw new SweepError('stake', 'That is more than the mock staked balance.');
    this.profile.mockStaked = (current - whole).toString();
  }

  setStakingBonusEnabled(enabled: boolean) {
    this.profile.stakingBonusEnabled = enabled;
    this.config.stakingBonusEnabled = enabled;
  }

  pendingStakingBonus(): number {
    return stakingBonusCents(BigInt(this.profile.mockStaked || '0'), this.config);
  }

  claimDaily(now = Date.now()) {
    this.assertGate(now);
    this.assertCooldown(this.profile.lastDailyAt, now, 'Daily reload is available 24 hours after the last claim.');
    this.grantGc('daily', this.config.gcDaily, `daily:${this.userId}:${now}`, now);
    this.grantSc('daily', this.config.scDaily, `daily-sc:${this.userId}:${now}`, now);
    this.profile.lastDailyAt = now;
  }

  claimGiveaway(now = Date.now()) {
    this.assertGate(now);
    this.assertCooldown(this.profile.lastGiveawayAt, now, 'The demo giveaway was already claimed in this window.');
    this.grantGc('giveaway', this.config.gcGiveaway, `giveaway:${this.userId}:${now}`, now);
    this.profile.lastGiveawayAt = now;
  }

  claimLeaderboard(now = Date.now()) {
    this.assertGate(now);
    this.assertCooldown(this.profile.lastLeaderboardAt, now, 'The demo leaderboard grant was already claimed in this window.');
    this.grantGc('leaderboard', this.config.gcLeaderboard, `leaderboard:${this.userId}:${now}`, now);
    this.profile.lastLeaderboardAt = now;
  }

  claimContest(now = Date.now()) {
    this.assertGate(now);
    this.assertCooldown(this.profile.lastContestAt, now, 'The demo contest grant was already claimed in this window.');
    this.grantSc('contest', this.config.scContest, `contest:${this.userId}:${now}`, now);
    this.profile.lastContestAt = now;
  }

  mockCheckout(packageId: string, now = Date.now()) {
    this.assertGate(now);
    const pkg = this.packageById(packageId);
    this.assertCooldown(this.profile.lastPackageAt[packageId] ?? null, now, 'That mock stack was already checked out in this 24-hour window. No charge is ever made.');
    const key = `package:${this.userId}:${packageId}:${now}`;
    this.grantGc('gc_package', pkg.gc, key, now);
    this.grantSc('package_bonus', pkg.bonusSc, `${key}:bonus`, now);
    this.profile.lastPackageAt[packageId] = now;
  }

  requestAmoe(packageId: string, now = Date.now(), fill: (size: number) => Uint8Array) {
    this.assertGate(now);
    const pkg = this.packageById(packageId);
    this.assertCooldown(this.profile.lastAmoeAt[packageId] ?? null, now, 'A free mail-in request for that stack is already in this 24-hour window.');
    const code = amoeCode(fill);
    const request: AmoeRequest = {
      code,
      packageId,
      scAmount: pkg.bonusSc,
      createdAt: now,
      expiresAt: now + this.config.amoeTtlMs,
      status: 'AWAITING_POST',
    };
    this.amoe.push(request);
    this.profile.lastAmoeAt[packageId] = now;
    return request;
  }

  intakeAmoe(code: string, now = Date.now()) {
    const request = this.amoeByCode(code);
    this.assertAmoeLive(request, now);
    if (request.status !== 'AWAITING_POST') throw new SweepError('amoe', 'That code is not waiting for intake.');
    request.status = 'QUEUED';
  }

  approveAmoe(code: string, now = Date.now()) {
    const request = this.amoeByCode(code);
    this.assertAmoeLive(request, now);
    if (request.status !== 'QUEUED') throw new SweepError('amoe', 'Intake has to queue the code before it can be approved.');
    this.grantSc('amoe', request.scAmount, `amoe:${request.code}`, now);
    request.status = 'APPROVED';
  }

  rejectAmoe(code: string, now = Date.now()) {
    const request = this.amoeByCode(code);
    if (request.status === 'APPROVED') throw new SweepError('amoe', 'An approved code cannot be rejected.');
    if (now > request.expiresAt) request.status = 'EXPIRED';
    else request.status = 'REJECTED';
  }

  playDice(stake: number, params: DiceParams, idempotencyKey: string, now = Date.now()) {
    return this.playInstant('dice', stake, idempotencyKey, now, 1, (floats) => resolveDice(floats[0], stake, params, this.config.rtp));
  }

  playPlinko(stake: number, params: PlinkoParams, idempotencyKey: string, now = Date.now()) {
    return this.playInstant('plinko', stake, idempotencyKey, now, params.rows, (floats) => resolvePlinko(floats, stake, params, this.config.rtp));
  }

  playCrash(stake: number, params: CrashParams, idempotencyKey: string, now = Date.now()) {
    return this.playInstant('crash', stake, idempotencyKey, now, 1, (floats) => resolveCrash(floats[0], stake, params, this.config.rtp));
  }

  startMines(stake: number, params: MinesParams, idempotencyKey: string, now = Date.now()): OpenMines {
    this.assertGate(now);
    if (params.mineCount < 1 || params.mineCount > 24) throw new SweepError('mines', 'Choose 1 to 24 mines.');
    if (this.openMines && !this.openMines.cashed && this.openMines.idempotencyKey === idempotencyKey) return this.openMines;
    if (this.openMines && !this.openMines.cashed && !this.openMines.busted) throw new SweepError('mines', 'Finish the open Mines round first.');
    const currency = this.profile.currency;
    const fromUnplayed = this.takeStake(currency, stake, `${idempotencyKey}:stake`, now);
    if (currency === 'SC') this.progress(fromUnplayed, stake, `${idempotencyKey}:unlock`, now);
    const floats = drawFloats(this.fair, params.mineCount);
    const round: OpenMines = {
      id: idempotencyKey,
      currency,
      stake,
      mineCount: params.mineCount,
      positions: minePositions(floats, params.mineCount),
      revealed: [],
      busted: false,
      cashed: false,
      nonce: this.fair.nonce,
      clientSeed: this.fair.clientSeed,
      serverSeedHash: this.fair.serverSeedHash,
      idempotencyKey,
    };
    this.fair.nonce += 1;
    this.openMines = round;
    return round;
  }

  revealMine(tile: number): OpenMines {
    const round = this.requireOpenMines();
    if (round.revealed.includes(tile) || tile < 0 || tile > 24) throw new SweepError('mines', 'Pick an open tile.');
    if (round.positions.includes(tile)) {
      round.busted = true;
      round.revealed.push(tile);
      this.finishMines(0, 'Mine. No return this round.');
      return round;
    }
    round.revealed.push(tile);
    return round;
  }

  cashMines(): BetRecord {
    const round = this.requireOpenMines();
    if (round.revealed.length < 1) throw new SweepError('mines', 'Reveal at least one safe tile before taking the return.');
    const multiplier = minesMultiplier(round.revealed.length, round.mineCount, 25, this.config.rtp);
    const payout = payoutUnits(round.stake, multiplier, true);
    return this.finishMines(payout, `Safe tiles ${round.revealed.length}. Returned ${payout}.`);
  }

  creditStakingBonus(now = Date.now(), registry?: Map<string, Set<string>>) {
    const amount = this.pendingStakingBonus();
    const play = canPlayNow({ now, coolOffUntil: this.profile.coolOffUntil, selfExcludeUntil: this.profile.selfExcludeUntil });
    const geo = evaluateGeofence(this.profile.geo, this.config);
    const key = `staking:${this.userId}:${weekKey(now)}`;
    const decision = decideStakingCredit({
      enabled: this.config.stakingBonusEnabled,
      geoAllowed: geo.allowed,
      ageOk: ageAllowed(this.profile.dob, this.profile.geo.ipRegion, now, this.config.minAge, this.config.age21Regions),
      kycApproved: this.profile.kyc === 'approved',
      playReason: play.ok ? 'ok' : play.reason,
      amount,
      alreadyCredited: this.ledger.has(key),
    });
    if (registry && noteDevice(registry, this.profile.deviceId, this.userId)) {
      this.sar.push({ id: `sar-stake-${now}`, userId: this.userId, reasons: ['multi-account'], at: now, status: 'open' });
    }
    if (!decision.credited) return decision;
    this.grantSc('staking_bonus', decision.amount, key, now);
    return decision;
  }

  requestRedemption(amount: number, now = Date.now(), registry?: Map<string, Set<string>>) {
    this.assertGate(now);
    if (this.profile.kyc !== 'approved') throw new SweepError('kyc', 'A mock identity check is required before the first redemption request.');
    if (!Number.isInteger(amount) || amount < this.config.redemptionMinSc) throw new SweepError('min', 'That amount is under the demo minimum.');
    if (amount > this.config.redemptionMaxSc) throw new SweepError('max', 'That amount is over the demo per-request cap.');
    const openWeek = this.redemptions
      .filter((item) => item.status !== 'REJECTED' && now - item.createdAt < 7 * 24 * 60 * 60 * 1000)
      .reduce((sum, item) => sum + item.amount, 0);
    if (openWeek + amount > this.config.redemptionWeeklyCap) throw new SweepError('cap', 'That request would pass the demo weekly cap.');
    if (this.balances().scRedeemable < amount) throw new SweepError('insufficient', 'Redeemable Sweeps Coins are short of that amount.');
    const id = `redeem-${this.userId}-${now}`;
    this.post({
      id,
      idempotencyKey: id,
      at: at(now),
      currency: 'SC',
      kind: 'redemption_hold',
      lines: [
        { account: 'sc_redeemable_balance', owner: this.userId, side: 'debit', amount },
        { account: 'redemption_payable_sc', owner: this.userId, side: 'credit', amount },
      ],
    });
    const record: RedemptionRecord = { id, amount, status: 'PENDING_REVIEW', createdAt: now, updatedAt: now, payoutNote: null };
    this.redemptions.push(record);
    const reasons: string[] = [];
    if (redemptionVelocity(this.redemptions.map((item) => item.createdAt), now)) reasons.push('velocity');
    if (registry && noteDevice(registry, this.profile.deviceId, this.userId)) reasons.push('multi-account');
    if (reasons.length) this.sar.push({ id: `sar-${id}`, userId: this.userId, reasons, at: now, status: 'open' });
    return record;
  }

  advanceRedemption(id: string, to: RedemptionStatus, now = Date.now()) {
    const record = this.redemptionById(id);
    if (to === 'COMPLETED') throw new SweepError('payout', 'Completion only happens through the payout adapter.');
    assertTransition(record.status, to);
    if (to === 'REJECTED') this.refundRedemption(record, now);
    record.status = to;
    record.updatedAt = now;
    return record;
  }

  attemptPayout(id: string, port: PayoutPort = demoPayout, now = Date.now()) {
    const record = this.redemptionById(id);
    assertTransition(record.status, 'PROCESSING_PAYOUT');
    record.status = 'PROCESSING_PAYOUT';
    record.updatedAt = now;
    const result = port.send({ redemptionId: record.id, userId: this.userId, amount: record.amount });
    if (!result.ok) {
      record.payoutNote = DEMO_PAYOUT_STOP;
      return { record, result };
    }
    assertTransition(record.status, 'COMPLETED');
    this.post({
      id: `${record.id}:paid`,
      idempotencyKey: `${record.id}:paid`,
      at: at(now),
      currency: 'SC',
      kind: 'redemption_paid',
      lines: [
        { account: 'redemption_payable_sc', owner: this.userId, side: 'debit', amount: record.amount },
        { account: 'house_sc', owner: HOUSE, side: 'credit', amount: record.amount },
      ],
    });
    record.status = 'COMPLETED';
    record.payoutNote = 'Booked by a test adapter. No demo payout leaves this process.';
    return { record, result };
  }

  private finishMines(payout: number, detail: string): BetRecord {
    const round = this.openMines;
    if (!round || round.cashed) throw new SweepError('mines', 'There is no open Mines round.');
    if (payout > 0) this.pay(round.currency, payout, `${round.idempotencyKey}:payout`, Date.now());
    const record: BetRecord = {
      idempotencyKey: round.idempotencyKey,
      game: 'mines',
      currency: round.currency,
      stake: round.stake,
      payout,
      nonce: round.nonce,
      clientSeed: round.clientSeed,
      serverSeedHash: round.serverSeedHash,
      floats: [],
      detail,
      public: { revealed: [...round.revealed], busted: round.busted || payout === 0, mineCount: round.mineCount },
    };
    round.cashed = true;
    this.bets.push(record);
    return record;
  }

  private requireOpenMines(): OpenMines {
    if (!this.openMines || this.openMines.cashed) throw new SweepError('mines', 'There is no open Mines round.');
    if (this.openMines.busted) throw new SweepError('mines', 'That Mines round already ended.');
    return this.openMines;
  }

  private playInstant(
    game: 'dice' | 'plinko' | 'crash',
    stake: number,
    idempotencyKey: string,
    now: number,
    floatCount: number,
    resolve: (floats: number[]) => { payout: number; detail: string; public: unknown },
  ): BetRecord {
    const prior = this.bets.find((bet) => bet.idempotencyKey === idempotencyKey);
    if (prior) return prior;
    this.assertGate(now);
    const currency = this.profile.currency;
    const balances = this.balances();
    const available = currency === 'GC' ? balances.gc : balances.scUnplayed + balances.scRedeemable;
    if (!Number.isInteger(stake) || stake <= 0) throw new SweepError('stake', 'Stake must be a positive whole number.');
    if (stake > available) throw new SweepError('insufficient', 'Not enough demo coins for that stake.');
    const floats = drawFloats(this.fair, floatCount);
    const resolved = resolve(floats);
    const nonce = this.fair.nonce;
    const clientSeed = this.fair.clientSeed;
    const serverSeedHash = this.fair.serverSeedHash;
    const fromUnplayed = this.takeStake(currency, stake, `${idempotencyKey}:stake`, now);
    this.fair.nonce += 1;
    if (currency === 'SC') this.progress(fromUnplayed, stake, `${idempotencyKey}:unlock`, now);
    if (resolved.payout > 0) this.pay(currency, resolved.payout, `${idempotencyKey}:payout`, now);
    const record: BetRecord = {
      idempotencyKey,
      game,
      currency,
      stake,
      payout: resolved.payout,
      nonce,
      clientSeed,
      serverSeedHash,
      floats,
      detail: resolved.detail,
      public: resolved.public,
    };
    this.bets.push(record);
    return record;
  }

  private progress(fromUnplayed: number, stake: number, key: string, now: number) {
    const applied = applyScPlaythrough(this.lots, fromUnplayed, stake);
    this.lots = applied.lots;
    const move = Math.min(applied.unlock, this.balances().scUnplayed);
    if (move <= 0) return;
    this.post({
      id: key,
      idempotencyKey: key,
      at: at(now),
      currency: 'SC',
      kind: 'playthrough_unlock',
      lines: [
        { account: 'sc_unplayed_balance', owner: this.userId, side: 'debit', amount: move },
        { account: 'sc_redeemable_balance', owner: this.userId, side: 'credit', amount: move },
      ],
    });
  }

  private takeStake(currency: Currency, stake: number, key: string, now: number): number {
    if (!Number.isInteger(stake) || stake <= 0) throw new SweepError('stake', 'Stake must be a positive whole number.');
    const balances = this.balances();
    if (currency === 'GC') {
      if (balances.gc < stake) throw new SweepError('insufficient', 'Not enough Gold Coins for that stake.');
      this.post({
        id: key,
        idempotencyKey: key,
        at: at(now),
        currency: 'GC',
        kind: 'bet_stake',
        lines: [
          { account: 'gc_balance', owner: this.userId, side: 'debit', amount: stake },
          { account: 'house_gc', owner: HOUSE, side: 'credit', amount: stake },
        ],
      });
      return 0;
    }
    if (balances.scUnplayed + balances.scRedeemable < stake) throw new SweepError('insufficient', 'Not enough Sweeps Coins for that stake.');
    const split = splitScStake(balances, stake);
    const lines = [];
    if (split.fromRedeemable > 0) lines.push({ account: 'sc_redeemable_balance' as const, owner: this.userId, side: 'debit' as const, amount: split.fromRedeemable });
    if (split.fromUnplayed > 0) lines.push({ account: 'sc_unplayed_balance' as const, owner: this.userId, side: 'debit' as const, amount: split.fromUnplayed });
    lines.push({ account: 'house_sc' as const, owner: HOUSE, side: 'credit' as const, amount: stake });
    this.post({ id: key, idempotencyKey: key, at: at(now), currency: 'SC', kind: 'bet_stake', lines });
    return split.fromUnplayed;
  }

  private pay(currency: Currency, amount: number, key: string, now: number) {
    if (currency === 'GC') {
      this.grantGc('bet_payout', amount, key, now);
      return;
    }
    this.post({
      id: key,
      idempotencyKey: key,
      at: at(now),
      currency: 'SC',
      kind: 'bet_payout',
      lines: [
        { account: 'house_sc', owner: HOUSE, side: 'debit', amount },
        { account: 'sc_redeemable_balance', owner: this.userId, side: 'credit', amount },
      ],
    });
  }

  private grantGc(kind: string, amount: number, key: string, now: number) {
    this.post({
      id: key,
      idempotencyKey: key,
      at: at(now),
      currency: 'GC',
      kind,
      lines: [
        { account: 'house_gc', owner: HOUSE, side: 'debit', amount },
        { account: 'gc_balance', owner: this.userId, side: 'credit', amount },
      ],
    });
  }

  private grantSc(kind: string, amount: number, key: string, now: number) {
    if (this.ledger.has(key)) return;
    this.post({
      id: key,
      idempotencyKey: key,
      at: at(now),
      currency: 'SC',
      kind,
      lines: [
        { account: 'house_sc', owner: HOUSE, side: 'debit', amount },
        { account: 'sc_unplayed_balance', owner: this.userId, side: 'credit', amount },
      ],
    });
    this.lots.push(openLot(key, kind, amount, this.config.playthroughMultiplier));
  }

  private post(entry: JournalEntry) {
    this.ledger.post(entry);
    const balances = this.balances();
    if (balances.gc < 0 || balances.scUnplayed < 0 || balances.scRedeemable < 0 || balances.scPayable < 0) {
      throw new SweepError('insufficient', 'That posting would make a balance negative.');
    }
  }

  private refundRedemption(record: RedemptionRecord, now: number) {
    if (!holdsFunds(record.status)) return;
    this.post({
      id: `${record.id}:refund`,
      idempotencyKey: `${record.id}:refund`,
      at: at(now),
      currency: 'SC',
      kind: 'redemption_refund',
      lines: [
        { account: 'redemption_payable_sc', owner: this.userId, side: 'debit', amount: record.amount },
        { account: 'sc_redeemable_balance', owner: this.userId, side: 'credit', amount: record.amount },
      ],
    });
  }

  private redemptionById(id: string) {
    const record = this.redemptions.find((item) => item.id === id);
    if (!record) throw new SweepError('redemption', 'Unknown redemption.');
    return record;
  }

  private packageById(packageId: string) {
    const pkg = this.config.packages.find((item) => item.id === packageId);
    if (!pkg) throw new SweepError('package', 'Unknown stack.');
    return pkg;
  }

  private amoeByCode(code: string) {
    const request = this.amoe.find((item) => item.code === code);
    if (!request) throw new SweepError('amoe', 'Unknown mail-in code.');
    return request;
  }

  private assertAmoeLive(request: AmoeRequest, now: number) {
    if (now > request.expiresAt) {
      request.status = 'EXPIRED';
      throw new SweepError('amoe', 'That mail-in code has expired.');
    }
  }

  private assertCooldown(last: number | null, now: number, message: string) {
    if (last != null && now - last < this.config.dailyCooldownMs) throw new SweepError('cooldown', message);
  }

  private assertGate(now: number) {
    const play = canPlayNow({ now, coolOffUntil: this.profile.coolOffUntil, selfExcludeUntil: this.profile.selfExcludeUntil });
    if (!play.ok) throw new SweepError(play.reason, play.reason === 'excluded' ? 'Self-exclusion is still active on this device.' : 'A cool-off period is still active on this device.');
    const geo = evaluateGeofence(this.profile.geo, this.config);
    if (!geo.allowed) throw new SweepError('geofence', `Play is closed for this demo location (${geo.reasons.join(', ')}).`);
    if (!ageAllowed(this.profile.dob, this.profile.geo.ipRegion, now, this.config.minAge, this.config.age21Regions)) {
      throw new SweepError('age', 'Confirm an eligible date of birth before using the demo floor.');
    }
  }
}

function amoeCode(fill: (size: number) => Uint8Array): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = fill(8);
  let code = 'HV-';
  for (const byte of bytes) code += alphabet[byte % alphabet.length];
  return code;
}

export { MOCK_ADDRESS };
