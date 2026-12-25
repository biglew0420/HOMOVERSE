import { bumpChallenge, challengeById, ensureChallenges, freshChallenges, type ChallengeState } from './challenges';
import { FREE_PLAY_TOP_UP, FREE_PLAY_TOP_UP_BELOW, PAYOUT_HOLD_NOTE, dailyScReward, weekKey, type Currency, type SweepConfig } from './config';
import { minePositions, minesMultiplier, payoutUnits, resolveCrash, resolveDice, resolvePlinko, type CrashParams, type DiceParams, type MinesParams, type PlinkoParams } from './games';
import { HOUSE, Ledger, loadLedger, splitScStake, userBalances, type JournalEntry } from './ledger';
import { addScore, emptyLeaderboard, hasPlayedToday, normalizeLeaderboard, switchPlayer, type LeaderboardState } from './leaderboard';
import { applyScPlaythrough, openLot, type PlaythroughLot } from './playthrough';
import { ageAllowed, canPlayNow, evaluateGeofence, noteDevice, redemptionVelocity, type GeoSignals, type SarStub } from './policy';
import { assertTransition, demoPayout, holdsFunds, type PayoutPort, type RedemptionStatus } from './redemption';
import { createFair, drawFloats, type FairState } from './rng';
import { resolveBonusPlinkoDrop, resolveTitleSpin, titleFloatCount, type BonusPlinkoDrop } from './cascade';
import {
  HOUSE_RTP,
  assertStake,
  fillElfBags,
  loungePlinkoFloats,
  poolContribution,
  raffleTicketsFor,
  resolveBingo,
  resolveBlackjack,
  resolveComedySpin,
  resolveLoungePlinko,
  resolvePennySlots,
  resolvePennyWheel,
  resolveScratch,
  surpriseJackpotDrop,
  type LoungeGameId,
  type PlinkoVariant,
} from './lounge';
import { scratchTicketById } from './scratch';
import {
  contributeJackpots,
  emptyJackpots,
  holdRespinFloatCount,
  respinHoldGrid,
  settleHold,
  slotById,
  type CoinCell,
  type JackpotMeters,
  type SlotGrid,
} from './slots';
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
  game: 'dice' | 'plinko' | 'crash' | 'mines' | 'slots' | 'lounge';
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

export type OpenHold = {
  id: string;
  titleId: string;
  currency: Currency;
  stake: number;
  grid: SlotGrid;
  coins: Array<CoinCell | null>;
  respinsLeft: number;
  linePayout: number;
  nonce: number;
  clientSeed: string;
  serverSeedHash: string;
  idempotencyKey: string;
};

export type OpenBonus = {
  id: string;
  titleId: string;
  kind: 'plinko-drop' | 'pick';
  currency: Currency;
  stake: number;
  pendingPayout: number;
  bonusPayout: number;
  grid: SlotGrid;
  dropsLeft: number;
  dropsTotal: number;
  dropFloats: number[];
  drops: BonusPlinkoDrop[];
  picksLeft: number;
  pickBoard: number[];
  picked: Array<number | null>;
  nonce: number;
  clientSeed: string;
  serverSeedHash: string;
  idempotencyKey: string;
  publicSpin: unknown;
};

export type PaidPurchase = {
  paymentId: string;
  packageId: string;
  creditedAt: number;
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
  lastDailyScAt: number | null;
  dailyScStreak: number;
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
  legalName: string;
  playerName: string;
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
  openHold: OpenHold | null;
  openBonus: OpenBonus | null;
  jackpots: { GC: JackpotMeters; SC: JackpotMeters };
  pools: { GC: { jackpot: number; raffle: number; bingo: number }; SC: { jackpot: number; raffle: number; bingo: number } };
  raffleTickets: number;
  elfBags: { gold: number; emerald: number; obsidian: number; crown: number };
  challenges: ChallengeState;
  leaderboard: LeaderboardState;
  purchases: PaidPurchase[];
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
  openHold: OpenHold | null;
  openBonus: OpenBonus | null;
  jackpots: { GC: JackpotMeters; SC: JackpotMeters };
  pools: { GC: { jackpot: number; raffle: number; bingo: number }; SC: { jackpot: number; raffle: number; bingo: number } };
  raffleTickets: number;
  elfBags: { gold: number; emerald: number; obsidian: number; crown: number };
  challenges: ChallengeState;
  leaderboard: LeaderboardState;
  purchases: PaidPurchase[];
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
    this.openHold = clone(snapshot?.openHold ?? null);
    this.openBonus = clone(snapshot?.openBonus ?? null);
    this.jackpots = clone(snapshot?.jackpots ?? { GC: emptyJackpots('GC'), SC: emptyJackpots('SC') });
    this.pools = clone(snapshot?.pools ?? {
      GC: { jackpot: 5_000, raffle: 2_500, bingo: 1_500 },
      SC: { jackpot: 500, raffle: 250, bingo: 150 },
    });
    this.raffleTickets = snapshot?.raffleTickets ?? 0;
    this.elfBags = clone(snapshot?.elfBags ?? { gold: 0, emerald: 0, obsidian: 0, crown: 0 });
    this.challenges = snapshot?.challenges ? clone(snapshot.challenges) : freshChallenges(Date.now());
    this.leaderboard = normalizeLeaderboard(clone(snapshot?.leaderboard ?? emptyLeaderboard()));
    this.purchases = clone(snapshot?.purchases ?? []);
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
      lastDailyScAt: null,
      dailyScStreak: 0,
      lastGiveawayAt: null,
      lastLeaderboardAt: null,
      lastContestAt: null,
      lastPackageAt: {},
      lastAmoeAt: {},
      deviceId: 'device-local',
      mockConnected: false,
      mockAddress: null,
      mockStaked: '0',
      currency: 'GC',
      stakingBonusEnabled: false,
      legalName: '',
      playerName: '',
    });
    this.profile.legalName = this.profile.legalName ?? '';
    this.profile.playerName = this.profile.playerName ?? '';
    this.profile.lastDailyScAt = this.profile.lastDailyScAt ?? null;
    this.profile.dailyScStreak = this.profile.dailyScStreak ?? 0;
    this.profile.currency = this.profile.currency === 'SC' ? 'SC' : 'GC';
    if (!this.jackpots.GC) this.jackpots.GC = emptyJackpots('GC');
    if (!this.jackpots.SC) this.jackpots.SC = emptyJackpots('SC');
  }

  static create(userId: string, config: SweepConfig, fill: (size: number) => Uint8Array, now = Date.now()): SweepSession {
    const session = new SweepSession(userId, config);
    session.fair = createFair(fill);
    session.profile.deviceId = `device-${userId}`;
    session.profile.stakingBonusEnabled = config.stakingBonusEnabled;
    session.grantGc('signup', config.gcSignup, `signup:${userId}`, now);
    if (config.scSignup > 0) session.grantScRedeemable('signup', config.scSignup, `signup-sc:${userId}`, now);
    session.profile.currency = 'GC';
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
      openHold: clone(this.openHold),
      openBonus: clone(this.openBonus),
      jackpots: clone(this.jackpots),
      pools: clone(this.pools),
      raffleTickets: this.raffleTickets,
      elfBags: clone(this.elfBags),
      challenges: clone(this.challenges),
      leaderboard: clone(this.leaderboard),
      purchases: clone(this.purchases),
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
    this.profile.kyc = 'pending';
  }

  submitIdentity(legalName: string, now = Date.now()) {
    this.assertGate(now);
    const name = legalName.trim().slice(0, 80);
    if (name.length < 2) throw new SweepError('kyc', 'Enter the legal name for the identity review.');
    this.profile.legalName = name;
    this.profile.kyc = 'pending';
  }

  setPlayerName(name: string) {
    const next = name.trim().slice(0, 24);
    this.profile.playerName = next;
    this.leaderboard = switchPlayer(this.leaderboard, next);
  }

  markIdentity(status: 'approved' | 'rejected') {
    if (this.profile.kyc !== 'pending' && this.profile.kyc !== 'approved') {
      throw new SweepError('kyc', 'Submit the identity review before a decision.');
    }
    this.profile.kyc = status;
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
    if (!this.profile.mockConnected) throw new SweepError('wallet', 'Connect a local wallet first. Nothing is sent on chain.');
    if (whole < 0n) throw new SweepError('stake', 'Stake cannot be negative.');
    this.profile.mockStaked = whole.toString();
  }

  mockUnstake(whole: bigint) {
    const current = BigInt(this.profile.mockStaked || '0');
    if (whole <= 0n || whole > current) throw new SweepError('stake', 'That is more than the local staked balance.');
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
    this.rollDay(now);
    this.assertGate(now);
    this.assertCooldown(this.profile.lastDailyAt, now, 'Daily reload is available 24 hours after the last claim.');
    this.grantGc('daily', this.config.gcDaily, `daily:${this.userId}:${now}`, now);
    this.grantSc('daily', this.config.scDaily, `daily-sc:${this.userId}:${now}`, now);
    this.profile.lastDailyAt = now;
  }

  claimFreePlayTopUp(now = Date.now()) {
    if (this.balances().gc >= FREE_PLAY_TOP_UP_BELOW) {
      throw new SweepError('free-play', 'Free Play top-up is ready when Gold Coins drop below 5,000.');
    }
    this.grantGc('free_play_topup', FREE_PLAY_TOP_UP, `free-play:${this.userId}:${now}`, now);
    this.profile.currency = 'GC';
  }

  claimDailySc(now = Date.now()) {
    this.rollDay(now);
    this.assertGate(now);
    this.assertCooldown(this.profile.lastDailyScAt, now, 'Free daily Sweeps Coins are available 24 hours after the last claim.');
    const continued = this.profile.lastDailyScAt != null && now - this.profile.lastDailyScAt < this.config.dailyCooldownMs * 2;
    const streak = continued ? Math.min(7, (this.profile.dailyScStreak || 0) + 1) : 1;
    const amount = dailyScReward(streak);
    this.grantScRedeemable('daily_sc', amount, `daily-sc-free:${this.userId}:${now}`, now);
    this.profile.dailyScStreak = streak;
    this.profile.lastDailyScAt = now;
    this.profile.currency = 'SC';
    return { streak, amount };
  }

  claimGiveaway(now = Date.now()) {
    this.assertGate(now);
    this.assertCooldown(this.profile.lastGiveawayAt, now, 'This giveaway was already claimed in this window.');
    this.grantGc('giveaway', this.config.gcGiveaway, `giveaway:${this.userId}:${now}`, now);
    this.profile.lastGiveawayAt = now;
  }

  claimLeaderboard(now = Date.now()) {
    this.assertGate(now);
    this.rollDay(now);
    if (!hasPlayedToday(this.leaderboard, now)) throw new SweepError('leaderboard', 'Play a round today before claiming the leaderboard grant.');
    this.assertCooldown(this.profile.lastLeaderboardAt, now, 'This leaderboard grant was already claimed in this window.');
    this.grantGc('leaderboard', this.config.gcLeaderboard, `leaderboard:${this.userId}:${now}`, now);
    this.profile.lastLeaderboardAt = now;
  }

  claimContest(now = Date.now()) {
    this.assertGate(now);
    this.assertCooldown(this.profile.lastContestAt, now, 'This contest grant was already claimed in this window.');
    this.grantSc('contest', this.config.scContest, `contest:${this.userId}:${now}`, now);
    this.profile.lastContestAt = now;
  }

  mockCheckout(packageId: string, now = Date.now()) {
    throw new SweepError('payment', 'Gold Coin stacks credit only after a confirmed checkout.');
  }

  creditPaidPackage(packageId: string, paymentId: string, now = Date.now()) {
    const id = paymentId.trim();
    if (!id) throw new SweepError('payment', 'A confirmed payment id is required before coins are credited.');
    if (this.purchases.some((item) => item.paymentId === id) || this.ledger.has(`pay:${id}`)) {
      return this.purchases.find((item) => item.paymentId === id) ?? { paymentId: id, packageId, creditedAt: now };
    }
    const pkg = this.packageById(packageId);
    const key = `pay:${id}`;
    this.grantGc('gc_package', pkg.gc, key, now);
    this.grantSc('package_bonus', pkg.bonusSc, `${key}:bonus`, now);
    const record = { paymentId: id, packageId, creditedAt: now };
    this.purchases.push(record);
    this.profile.lastPackageAt[packageId] = now;
    return record;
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

  playSlot(titleId: string, stake: number, idempotencyKey: string, now = Date.now()): BetRecord | OpenHold | OpenBonus {
    const prior = this.bets.find((bet) => bet.idempotencyKey === idempotencyKey);
    if (prior) return prior;
    if (this.openHold && this.openHold.idempotencyKey === idempotencyKey) return this.openHold;
    if (this.openBonus && this.openBonus.idempotencyKey === idempotencyKey) return this.openBonus;
    this.assertGate(now);
    this.rollDay(now);
    if (this.openHold) throw new SweepError('slots', 'Finish the open hold-and-win feature first.');
    if (this.openBonus) throw new SweepError('slots', 'Finish the open bonus feature first.');
    const title = slotById(titleId);
    if (!title) throw new SweepError('slots', 'Unknown slot title.');
    const currency = this.profile.currency;
    try {
      if (titleId === 'homo-elves') assertStake('homo-elves', currency, stake);
      else if (title.kind === 'hold') assertStake('hold-slots', currency, stake);
      else if (title.kind === 'jackpot') assertStake('high-limit-jackpots', currency, stake);
      else assertStake('comedy-snail', currency, stake);
    } catch (error) {
      throw new SweepError('stake', error instanceof Error ? error.message : 'Stake is outside this table.');
    }
    const floats = drawFloats(this.fair, titleFloatCount(title));
    const meters = this.jackpots[currency];
    const resolved = resolveTitleSpin(title, floats, stake, meters);
    resolved.payout = Math.floor(resolved.payout * (this.config.rtp / 0.97));
    if (titleId === 'homo-elves') this.noteElfBags(resolved.grid.flat());
    const nonce = this.fair.nonce;
    const clientSeed = this.fair.clientSeed;
    const serverSeedHash = this.fair.serverSeedHash;
    const fromUnplayed = this.takeStake(currency, stake, `${idempotencyKey}:stake`, now);
    this.fair.nonce += 1;
    if (currency === 'SC') this.progress(fromUnplayed, stake, `${idempotencyKey}:unlock`, now);
    this.jackpots[currency] = contributeJackpots(this.jackpots[currency], stake);
    this.notePlay(currency, stake, 0, true, now);
    this.bump('spin-slots');
    if (currency === 'SC') this.bump('sweeps-play');
    const publicSpin = {
      titleId,
      grid: resolved.grid,
      lineWins: resolved.lineWins,
      jackpotWon: resolved.jackpotWon,
      coins: resolved.coins,
      tumble: resolved.tumble ?? false,
      cascades: resolved.cascades ?? [],
      finalGrid: resolved.finalGrid ?? resolved.grid,
      freeSpins: resolved.freeSpins ?? [],
      freeSpinPayout: resolved.freeSpinPayout ?? 0,
      scatterCount: resolved.scatterCount ?? 0,
      bonusCount: resolved.bonusCount ?? 0,
      bonusTriggered: resolved.bonusTriggered ?? false,
      bonusKind: resolved.bonusKind ?? null,
      bonusBalls: resolved.bonusBalls ?? 0,
    };
    if (resolved.holdTriggered) {
      this.openHold = {
        id: idempotencyKey,
        titleId,
        currency,
        stake,
        grid: resolved.grid,
        coins: resolved.coins,
        respinsLeft: 3,
        linePayout: resolved.linePayout,
        nonce,
        clientSeed,
        serverSeedHash,
        idempotencyKey,
      };
      return this.openHold;
    }
    if (resolved.bonusTriggered && resolved.bonusKind) {
      const bonusFloats = title.bonus === 'plinko-drop'
        ? floats.slice(floats.length - (resolved.bonusBalls ?? 0) * 8)
        : [];
      this.openBonus = {
        id: idempotencyKey,
        titleId,
        kind: resolved.bonusKind,
        currency,
        stake,
        pendingPayout: resolved.payout,
        bonusPayout: 0,
        grid: resolved.finalGrid ?? resolved.grid,
        dropsLeft: resolved.bonusBalls ?? 0,
        dropsTotal: resolved.bonusBalls ?? 0,
        dropFloats: bonusFloats,
        drops: [],
        picksLeft: resolved.bonusKind === 'pick' ? 3 : 0,
        pickBoard: resolved.pickBoard ?? [],
        picked: Array.from({ length: 6 }, () => null),
        nonce,
        clientSeed,
        serverSeedHash,
        idempotencyKey,
        publicSpin,
      };
      return this.openBonus;
    }
    if (resolved.jackpotWon) {
      this.jackpots[currency] = { ...this.jackpots[currency], [resolved.jackpotWon]: emptyJackpots(currency)[resolved.jackpotWon] };
      this.bump('jackpot-hit');
    }
    if (resolved.payout > 0) this.pay(currency, resolved.payout, `${idempotencyKey}:payout`, now);
    this.notePlay(currency, 0, resolved.payout, false, now);
    const record: BetRecord = {
      idempotencyKey,
      game: 'slots',
      currency,
      stake,
      payout: resolved.payout,
      nonce,
      clientSeed,
      serverSeedHash,
      floats,
      detail: `${title.name}. ${resolved.detail}`,
      public: publicSpin,
    };
    this.bets.push(record);
    return record;
  }

  dropBonusBall(now = Date.now()): OpenBonus | BetRecord {
    const bonus = this.openBonus;
    if (!bonus || bonus.kind !== 'plinko-drop') throw new SweepError('slots', 'There is no open Plinko Drop Bonus.');
    this.assertGate(now);
    if (bonus.dropsLeft < 1) throw new SweepError('slots', 'Every ornament has already dropped.');
    const index = bonus.drops.length;
    const drop = resolveBonusPlinkoDrop(bonus.dropFloats, bonus.stake, this.jackpots[bonus.currency], index * 8);
    bonus.drops.push(drop);
    bonus.dropsLeft -= 1;
    bonus.bonusPayout += drop.payout;
    if (drop.jackpotWon) {
      this.jackpots[bonus.currency] = { ...this.jackpots[bonus.currency], [drop.jackpotWon]: emptyJackpots(bonus.currency)[drop.jackpotWon] };
      this.bump('jackpot-hit');
    }
    if (bonus.dropsLeft > 0) return bonus;
    return this.settleBonus(now);
  }

  pickBonusCell(index: number, now = Date.now()): OpenBonus | BetRecord {
    const bonus = this.openBonus;
    if (!bonus || bonus.kind !== 'pick') throw new SweepError('slots', 'There is no open pick bonus.');
    this.assertGate(now);
    if (index < 0 || index > 5) throw new SweepError('slots', 'Pick one of the six cards.');
    if (bonus.picked[index] != null) throw new SweepError('slots', 'That card is already open.');
    if (bonus.picksLeft < 1) throw new SweepError('slots', 'The pick bonus is finished.');
    const multiplier = bonus.pickBoard[index] ?? 0;
    bonus.picked[index] = multiplier;
    bonus.picksLeft -= 1;
    bonus.bonusPayout += Math.floor(bonus.stake * multiplier);
    if (bonus.picksLeft > 0) return bonus;
    return this.settleBonus(now);
  }

  private settleBonus(now: number): BetRecord {
    const bonus = this.openBonus;
    if (!bonus) throw new SweepError('slots', 'There is no open bonus feature.');
    const title = slotById(bonus.titleId);
    const payout = bonus.pendingPayout + bonus.bonusPayout;
    if (payout > 0) this.pay(bonus.currency, payout, `${bonus.idempotencyKey}:payout`, now);
    this.notePlay(bonus.currency, 0, payout, false, now);
    const detail = bonus.kind === 'plinko-drop'
      ? `${title?.name ?? 'Bonus'}. Plinko Drop Bonus paid ${bonus.bonusPayout}. Total ${payout}.`
      : `${title?.name ?? 'Bonus'}. Last Call picks paid ${bonus.bonusPayout}. Total ${payout}.`;
    const record: BetRecord = {
      idempotencyKey: bonus.idempotencyKey,
      game: 'slots',
      currency: bonus.currency,
      stake: bonus.stake,
      payout,
      nonce: bonus.nonce,
      clientSeed: bonus.clientSeed,
      serverSeedHash: bonus.serverSeedHash,
      floats: bonus.dropFloats,
      detail,
      public: {
        ...(typeof bonus.publicSpin === 'object' && bonus.publicSpin ? bonus.publicSpin : {}),
        titleId: bonus.titleId,
        grid: bonus.grid,
        bonus: true,
        drops: bonus.drops,
        picked: bonus.picked,
        bonusPayout: bonus.bonusPayout,
      },
    };
    this.openBonus = null;
    this.bets.push(record);
    return record;
  }

  respinHold(now = Date.now()): OpenHold | BetRecord {
    const hold = this.openHold;
    if (!hold) throw new SweepError('slots', 'There is no open hold-and-win feature.');
    this.assertGate(now);
    const title = slotById(hold.titleId);
    if (!title) throw new SweepError('slots', 'Unknown slot title.');
    const floats = drawFloats(this.fair, holdRespinFloatCount(title, hold.coins));
    this.fair.nonce += 1;
    const spun = respinHoldGrid(title, hold.coins, floats, hold.stake);
    hold.grid = spun.grid;
    hold.coins = spun.coins;
    hold.respinsLeft = spun.landed > 0 ? 3 : hold.respinsLeft - 1;
    const filled = hold.coins.every(Boolean);
    if (!filled && hold.respinsLeft > 0) return hold;
    const settled = settleHold(hold.coins, this.jackpots[hold.currency]);
    const payout = hold.linePayout + settled.payout;
    if (settled.jackpotWon) {
      this.jackpots[hold.currency] = { ...this.jackpots[hold.currency], [settled.jackpotWon]: emptyJackpots(hold.currency)[settled.jackpotWon] };
      this.bump('jackpot-hit');
    }
    if (payout > 0) this.pay(hold.currency, payout, `${hold.idempotencyKey}:payout`, now);
    this.notePlay(hold.currency, 0, payout, false, now);
    this.bump('hold-feature');
    const record: BetRecord = {
      idempotencyKey: hold.idempotencyKey,
      game: 'slots',
      currency: hold.currency,
      stake: hold.stake,
      payout,
      nonce: hold.nonce,
      clientSeed: hold.clientSeed,
      serverSeedHash: hold.serverSeedHash,
      floats,
      detail: `${title.name}. ${settled.detail}`,
      public: { titleId: hold.titleId, grid: hold.grid, coins: hold.coins, hold: true, jackpotWon: settled.jackpotWon },
    };
    this.openHold = null;
    this.bets.push(record);
    return record;
  }

  claimChallenge(id: string, now = Date.now()) {
    this.assertGate(now);
    this.rollDay(now);
    const def = challengeById(id);
    const item = this.challenges.items.find((row) => row.id === id);
    if (!def || !item) throw new SweepError('challenge', 'Unknown daily challenge.');
    if (item.progress < def.target) throw new SweepError('challenge', 'That challenge is not finished yet.');
    if (item.claimed) throw new SweepError('challenge', 'That challenge reward was already claimed.');
    const key = `challenge:${this.userId}:${this.challenges.day}:${id}`;
    if (def.rewardCurrency === 'GC') this.grantGc('challenge', def.rewardAmount, key, now);
    else this.grantSc('challenge', def.rewardAmount, key, now);
    item.claimed = true;
    return item;
  }

  playPlinko(stake: number, params: PlinkoParams, idempotencyKey: string, now = Date.now()) {
    return this.playInstant('plinko', stake, idempotencyKey, now, params.rows * 4, (floats) => resolvePlinko(floats, stake, params, this.config.rtp));
  }

  feedPools(currency: Currency, stake: number, boost: boolean) {
    const add = poolContribution(stake, boost, currency);
    this.pools[currency] = {
      jackpot: this.pools[currency].jackpot + add,
      raffle: this.pools[currency].raffle + Math.max(1, Math.floor(add / 2)),
      bingo: this.pools[currency].bingo + Math.max(1, Math.floor(add / 2)),
    };
  }

  playLounge(
    game: LoungeGameId,
    stake: number,
    idempotencyKey: string,
    extra: { variant?: PlinkoVariant; cards?: number; action?: 'stand' | 'hit'; boost?: boolean; comedy?: 'snail' | 'munchies' | 'hotbox'; rows?: 8 | 10 | 12 | 14 | 16; risk?: 'low' | 'medium' | 'high'; ticketId?: string; cashoutAt?: number; target?: number } = {},
    now = Date.now(),
  ): BetRecord {
    const prior = this.bets.find((bet) => bet.idempotencyKey === idempotencyKey);
    if (prior) return prior;
    this.assertGate(now);
    this.rollDay(now);
    const currency = this.profile.currency;
    try {
      assertStake(game, currency, stake);
      if ((game === 'scratch-ticket' || game === 'penny-scratch') && extra.ticketId) {
        const ticket = scratchTicketById(extra.ticketId);
        const min = ticket.tier === 'penny' ? 1 : ticket.tier === 'dime' ? 10 : ticket.tier === 'twenty' ? 20 : 100;
        if (stake < min) throw new Error(`Stake starts at ${currency === 'SC' ? `${(min / 100).toFixed(2)} SC` : `${min} HGC`} for this ticket.`);
      }
    } catch (error) {
      throw new SweepError('stake', error instanceof Error ? error.message : 'Stake is outside this table.');
    }
    const variant = extra.variant ?? (
      game === 'penny-plinko' ? 'penny'
        : game === 'classic-gold-plinko' ? 'classic'
          : game === 'twin-split-plinko' ? 'twin-split'
            : game === 'crown-bumper-plinko' ? 'crown'
              : game === 'velvet-jackpot-plinko' ? 'velvet'
                : game === 'turbo-rain-plinko' ? 'turbo'
                  : game === 'elves-plinko' ? 'elves'
                    : game === 'gates-plinko' || game === 'multiplier-gates-plinko' ? 'gates'
                      : game === 'storm-plinko' || game === '100-ball-storm-plinko' ? 'storm'
                        : game === 'vault-plinko' ? 'vault'
                          : 'classic'
    );
    const rows = extra.rows ?? 12;
    const risk = extra.risk ?? 'medium';
    const charge = game === 'storm-plinko' || game === '100-ball-storm-plinko' ? stake * 100 : stake;
    let floats: number[] = [];
    let resolved: { payout: number; detail: string; public: unknown };
    if (game.includes('plinko')) {
      floats = drawFloats(this.fair, loungePlinkoFloats(variant, rows));
      resolved = resolveLoungePlinko(floats, stake, variant, this.config.rtp || HOUSE_RTP, rows, risk);
    } else if (game === 'bingo' || game === 'penny-bingo') {
      floats = drawFloats(this.fair, 75);
      resolved = resolveBingo(floats, stake, extra.cards ?? 1, this.config.rtp);
    } else if (game === 'blackjack' || game === 'penny-blackjack') {
      floats = drawFloats(this.fair, 52);
      resolved = resolveBlackjack(floats, stake, extra.action ?? 'stand', this.config.rtp);
    } else if (game === 'penny-scratch' || game === 'scratch-ticket' || game === 'gold-scratch' || game === 'obsidian-scratch') {
      floats = drawFloats(this.fair, 9);
      const fallback = game === 'penny-scratch' ? 'copper-penny-foil' : game === 'obsidian-scratch' ? 'obsidian-luxe' : 'classic-gold-scratch';
      resolved = resolveScratch(floats, stake, this.config.rtp, extra.ticketId ?? fallback);
    } else if (game === 'penny-slots' || game === 'penny-slots-crown' || game === 'penny-slots-rose') {
      floats = drawFloats(this.fair, 3);
      resolved = resolvePennySlots(floats, stake, this.config.rtp, game === 'penny-slots-crown' ? 'crown' : game === 'penny-slots-rose' ? 'rose' : 'classic');
    } else if (game === 'penny-dice') {
      floats = drawFloats(this.fair, 1);
      resolved = resolveDice(floats[0], stake, { target: extra.target ?? 50 }, this.config.rtp);
    } else if (game === 'penny-crash') {
      floats = drawFloats(this.fair, 1);
      resolved = resolveCrash(floats[0], stake, { cashoutAt: extra.cashoutAt ?? 1.5 }, this.config.rtp);
    } else if (game === 'penny-wheel') {
      floats = drawFloats(this.fair, 1);
      resolved = resolvePennyWheel(floats[0], stake, this.config.rtp);
    } else {
      floats = drawFloats(this.fair, 9);
      resolved = resolveComedySpin(floats, stake, extra.comedy ?? (game === 'comedy-munchies' ? 'munchies' : game === 'comedy-hotbox' ? 'hotbox' : 'snail'), this.config.rtp);
    }
    const fromUnplayed = this.takeStake(currency, charge, `${idempotencyKey}:stake`, now);
    this.fair.nonce += 1;
    if (currency === 'SC') this.progress(fromUnplayed, charge, `${idempotencyKey}:unlock`, now);
    this.feedPools(currency, charge, Boolean(extra.boost));
    if (resolved.payout > 0) this.pay(currency, resolved.payout, `${idempotencyKey}:payout`, now);
    this.notePlay(currency, charge, resolved.payout, false, now);
    this.bump('vault-tables');
    if (currency === 'SC') this.bump('sweeps-play');
    if (resolved.payout >= charge * 10) this.raffleTickets += raffleTicketsFor('bigwin');
    const record: BetRecord = {
      idempotencyKey,
      game: 'lounge',
      currency,
      stake: charge,
      payout: resolved.payout,
      nonce: this.fair.nonce - 1,
      clientSeed: this.fair.clientSeed,
      serverSeedHash: this.fair.serverSeedHash,
      floats,
      detail: resolved.detail,
      public: { game, ...((resolved.public && typeof resolved.public === 'object') ? resolved.public : { data: resolved.public }) },
    };
    this.bets.push(record);
    return record;
  }

  noteElfBags(grid: string[]) {
    const filled = fillElfBags(grid, this.elfBags);
    this.elfBags = filled.meters;
    if (filled.burst) this.elfBags = { gold: 0, emerald: 0, obsidian: 0, crown: 0 };
    return filled;
  }

  maybeSurpriseJackpot(currency: Currency, float: number) {
    return surpriseJackpotDrop(float, this.jackpots[currency]);
  }

  joinWeekendRace() {
    this.raffleTickets += raffleTicketsFor('join');
    return this.raffleTickets;
  }

  claimAmoeRaffle() {
    this.raffleTickets += raffleTicketsFor('amoe');
    return this.raffleTickets;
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
    this.rollDay(now);
    this.notePlay(currency, stake, 0, false, now);
    this.bump('vault-tables');
    if (currency === 'SC') this.bump('sweeps-play');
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
    if (this.profile.kyc !== 'approved') throw new SweepError('kyc', 'Identity review is required before the first redemption request.');
    if (!Number.isInteger(amount) || amount < this.config.redemptionMinSc) throw new SweepError('min', 'That amount is under the house minimum.');
    if (amount > this.config.redemptionMaxSc) throw new SweepError('max', 'That amount is over the per-request cap.');
    const openWeek = this.redemptions
      .filter((item) => item.status !== 'REJECTED' && now - item.createdAt < 7 * 24 * 60 * 60 * 1000)
      .reduce((sum, item) => sum + item.amount, 0);
    if (openWeek + amount > this.config.redemptionWeeklyCap) throw new SweepError('cap', 'That request would pass the weekly cap.');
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
      record.payoutNote = PAYOUT_HOLD_NOTE;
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
    record.payoutNote = 'Booked by a test adapter. No cash payout leaves this process.';
    return { record, result };
  }

  private finishMines(payout: number, detail: string): BetRecord {
    const round = this.openMines;
    if (!round || round.cashed) throw new SweepError('mines', 'There is no open Mines round.');
    if (payout > 0) this.pay(round.currency, payout, `${round.idempotencyKey}:payout`, Date.now());
    this.notePlay(round.currency, 0, payout, false, Date.now());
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
    this.rollDay(now);
    const currency = this.profile.currency;
    const balances = this.balances();
    const available = currency === 'GC' ? balances.gc : balances.scUnplayed + balances.scRedeemable;
    if (!Number.isInteger(stake) || stake <= 0) throw new SweepError('stake', 'Stake must be a positive whole number.');
    if (stake > available) throw new SweepError('insufficient', 'Not enough coins for that stake.');
    const floats = drawFloats(this.fair, floatCount);
    const resolved = resolve(floats);
    const nonce = this.fair.nonce;
    const clientSeed = this.fair.clientSeed;
    const serverSeedHash = this.fair.serverSeedHash;
    const fromUnplayed = this.takeStake(currency, stake, `${idempotencyKey}:stake`, now);
    this.fair.nonce += 1;
    if (currency === 'SC') this.progress(fromUnplayed, stake, `${idempotencyKey}:unlock`, now);
    if (resolved.payout > 0) this.pay(currency, resolved.payout, `${idempotencyKey}:payout`, now);
    this.notePlay(currency, stake, resolved.payout, false, now);
    this.bump('vault-tables');
    if (currency === 'SC') this.bump('sweeps-play');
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

  private rollDay(now: number) {
    this.challenges = ensureChallenges(this.challenges, now);
  }

  private bump(id: string) {
    this.challenges = bumpChallenge(this.challenges, id);
  }

  private notePlay(currency: Currency, stake: number, win: number, slot: boolean, now: number) {
    this.leaderboard = addScore(this.leaderboard, now, {
      win,
      scWagered: currency === 'SC' ? stake : 0,
      gcWagered: currency === 'GC' ? stake : 0,
      slotSpins: slot ? 1 : 0,
      rounds: stake > 0 ? 1 : 0,
    });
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

  private grantScRedeemable(kind: string, amount: number, key: string, now: number) {
    if (this.ledger.has(key)) return;
    this.post({
      id: key,
      idempotencyKey: key,
      at: at(now),
      currency: 'SC',
      kind,
      lines: [
        { account: 'house_sc', owner: HOUSE, side: 'debit', amount },
        { account: 'sc_redeemable_balance', owner: this.userId, side: 'credit', amount },
      ],
    });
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
    if (!geo.allowed) throw new SweepError('geofence', `Play is closed for this location (${geo.reasons.join(', ')}).`);
    if (!ageAllowed(this.profile.dob, this.profile.geo.ipRegion, now, this.config.minAge, this.config.age21Regions)) {
      throw new SweepError('age', 'Confirm an eligible date of birth before using the floor.');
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
