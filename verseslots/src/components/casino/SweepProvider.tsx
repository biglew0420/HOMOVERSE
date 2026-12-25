import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  SweepSession,
  journalTotals,
  type AmoeRequest,
  type BetRecord,
  type Currency,
  type GeoSignals,
  type LoungeGameId,
  type OpenBonus,
  type OpenHold,
  type PlinkoVariant,
  type RedemptionStatus,
  type SessionSnapshot,
} from '@sweep';
import { defaultConfig } from '@sweep';
import { browserFill } from '../../lib/sweepstakes/mockWallet';
import { confirmCheckout } from '../../lib/sweepstakes/checkout';
import { namedPlayerPayload, publishLeaderboardEntry } from '../../lib/sweepstakes/leaderboardSync';
import { clearIdb, clearLocal, loadBest, persist, type Envelope } from '../../lib/sweepstakes/storage';

type RunResult = BetRecord | OpenHold | OpenBonus | AmoeRequest | { detail?: string } | { revealed: number[] } | { status: string } | null;

type SweepApi = {
  snap: SessionSnapshot | null;
  notice: string | null;
  detail: string | null;
  ready: boolean;
  setCurrency: (currency: Currency) => void;
  setDob: (dob: string) => void;
  setGeo: (geo: GeoSignals) => void;
  setClientSeed: (seed: string) => void;
  rotateSeed: () => void;
  claimDaily: () => void;
  claimDailySc: () => void;
  claimFreePlayTopUp: () => void;
  claimGiveaway: () => void;
  claimLeaderboard: () => void;
  claimContest: () => void;
  creditPaidPackage: (packageId: string, paymentId: string) => void;
  requestAmoe: (packageId: string) => void;
  intakeAmoe: (code: string) => void;
  approveAmoe: (code: string) => void;
  playSlot: (titleId: string, stake: number) => BetRecord | OpenHold | OpenBonus | null;
  respinHold: () => BetRecord | OpenHold | null;
  dropBonusBall: () => BetRecord | OpenBonus | null;
  pickBonusCell: (index: number) => BetRecord | OpenBonus | null;
  claimChallenge: (id: string) => void;
  setPlayerName: (name: string) => void;
  submitIdentity: (legalName: string) => void;
  markIdentity: (status: 'approved' | 'rejected') => void;
  playDice: (stake: number, target: number) => void;
  playPlinko: (stake: number, rows: 8 | 10 | 12 | 14 | 16, risk?: 'low' | 'medium' | 'high') => void;
  playLounge: (game: LoungeGameId, stake: number, extra?: { variant?: PlinkoVariant; cards?: number; action?: 'stand' | 'hit'; boost?: boolean; comedy?: 'snail' | 'munchies' | 'hotbox'; rows?: 8 | 10 | 12 | 14 | 16; risk?: 'low' | 'medium' | 'high'; ticketId?: string; cashoutAt?: number; target?: number }) => BetRecord | null;
  joinWeekendRace: () => void;
  claimAmoeRaffle: () => void;
  playCrash: (stake: number, cashoutAt: number) => void;
  startMines: (stake: number, mineCount: number) => void;
  revealMine: (tile: number) => void;
  cashMines: () => void;
  submitKyc: () => void;
  requestRedemption: (amount: number) => void;
  advanceRedemption: (id: string, to: RedemptionStatus) => void;
  attemptPayout: (id: string) => void;
  coolOff: (hours: number) => void;
  selfExclude: () => void;
  connectWallet: () => void;
  disconnectWallet: () => void;
  mockStake: (whole: string) => void;
  mockUnstake: (whole: string) => void;
  setStakingPreview: (enabled: boolean) => void;
  creditStaking: () => void;
  reset: () => void;
};

const SweepContext = createContext<SweepApi | null>(null);

function fresh(): SweepSession {
  return SweepSession.create('device', defaultConfig(), browserFill);
}

export function SweepProvider({ children }: { children: ReactNode }) {
  const sessionRef = useRef<SweepSession | null>(null);
  const rev = useRef(0);
  const [snap, setSnap] = useState<SessionSnapshot | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [detail, setDetail] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  const commit = (session: SweepSession) => {
    const totals = journalTotals(session.ledger.entries);
    const balances = session.balances();
    if (totals.debit !== totals.credit || balances.gc < 0 || balances.scUnplayed < 0 || balances.scRedeemable < 0) {
      const replacement = fresh();
      sessionRef.current = replacement;
      session = replacement;
      setNotice('The house ledger on this device did not balance, so it was reset.');
    }
    rev.current += 1;
    const envelope: Envelope = { rev: rev.current, snap: session.toJSON() };
    void persist(envelope);
    setSnap(envelope.snap);
    if (namedPlayerPayload(envelope.snap.leaderboard)) {
      void publishLeaderboardEntry(envelope.snap.leaderboard).catch(() => undefined);
    }
  };

  useEffect(() => {
    let cancel = false;
    void (async () => {
      const stored = await loadBest();
      if (cancel) return;
      let session = fresh();
      if (stored) {
        try {
          const restored = SweepSession.fromJSON(stored.snap);
          const totals = journalTotals(restored.ledger.entries);
          const balances = restored.balances();
          if (totals.debit === totals.credit && balances.gc >= 0 && balances.scUnplayed >= 0 && balances.scRedeemable >= 0) {
            if (restored.profile.kyc === 'approved') restored.profile.kyc = 'pending';
            session = restored;
            rev.current = stored.rev;
          }
        } catch {
          session = fresh();
        }
      }
      sessionRef.current = session;
      if (rev.current === 0) {
        rev.current = 1;
        void persist({ rev: 1, snap: session.toJSON() });
      } else if (stored && session.profile.kyc === 'pending' && stored.snap.profile.kyc === 'approved') {
        void persist({ rev: rev.current, snap: session.toJSON() });
      }
      setSnap(session.toJSON());
      setReady(true);
      const params = new URLSearchParams(window.location.search);
      const sessionId = params.get('session_id');
      if (params.get('checkout') === 'success' && sessionId) {
        const confirmed = await confirmCheckout(sessionId);
        if (cancel) return;
        if (confirmed.paid && confirmed.paymentId && confirmed.packageId) {
          try {
            session.creditPaidPackage(confirmed.packageId, confirmed.paymentId, Date.now());
            commit(session);
            setDetail('Payment confirmed. Gold Coins and the Sweeps Coin bonus are on this balance.');
          } catch (error) {
            setNotice(error instanceof Error ? error.message : 'Payment was confirmed, but coins could not be credited.');
          }
        } else {
          setNotice(confirmed.error || 'Payment is not confirmed yet. Coins were not credited.');
        }
        params.delete('checkout');
        params.delete('session_id');
        window.history.replaceState({}, '', `${window.location.pathname}${params.toString() ? `?${params}` : ''}`);
      } else if (params.get('checkout') === 'cancel') {
        setNotice('Checkout was cancelled. No coins were credited.');
      }
    })();
    return () => {
      cancel = true;
    };
  }, []);

  const run = (fn: (session: SweepSession) => RunResult | void) => {
    const session = sessionRef.current;
    if (!session) return;
    try {
      const result = fn(session) ?? null;
      if (result && typeof result === 'object' && 'detail' in result && typeof result.detail === 'string') setDetail(result.detail);
      setNotice(null);
      commit(session);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'That action did not go through.');
    }
  };

  const key = () => `ui-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;

  const api: SweepApi = {
    snap,
    notice,
    detail,
    ready,
    setCurrency: (currency) => run((session) => session.setCurrency(currency)),
    setDob: (dob) => run((session) => session.setDob(dob)),
    setGeo: (geo) => run((session) => session.setGeo(geo)),
    setClientSeed: (seed) => run((session) => session.setClientSeed(seed)),
    rotateSeed: () => run((session) => {
      session.rotateSeed(browserFill);
      setDetail('Seed rotated. The previous server seed is now visible in the verifier.');
    }),
    claimDaily: () => run((session) => session.claimDaily(Date.now())),
    claimDailySc: () => run((session) => {
      const result = session.claimDailySc(Date.now());
      setDetail(`Free daily SC claimed. Day ${result.streak} added ${((result.amount) / 100).toFixed(2)} redeemable Sweeps Coins. No purchase necessary.`);
    }),
    claimFreePlayTopUp: () => run((session) => {
      session.claimFreePlayTopUp(Date.now());
      setDetail('Free Play top-up added 10,000 Gold Coins. Entertainment play stays free.');
    }),
    claimGiveaway: () => run((session) => session.claimGiveaway(Date.now())),
    claimLeaderboard: () => run((session) => session.claimLeaderboard(Date.now())),
    claimContest: () => run((session) => session.claimContest(Date.now())),
    creditPaidPackage: (packageId, paymentId) => run((session) => {
      session.creditPaidPackage(packageId, paymentId, Date.now());
      setDetail('Payment confirmed. Gold Coins and the Sweeps Coin bonus are on this balance.');
    }),
    requestAmoe: (packageId) => run((session) => session.requestAmoe(packageId, Date.now(), browserFill)),
    intakeAmoe: (code) => run((session) => session.intakeAmoe(code, Date.now())),
    approveAmoe: (code) => run((session) => session.approveAmoe(code, Date.now())),
    playSlot: (titleId, stake) => {
      let result: BetRecord | OpenHold | OpenBonus | null = null;
      run((session) => {
        result = session.playSlot(titleId, stake, key(), Date.now());
        if (result && 'kind' in result && (result.kind === 'plinko-drop' || result.kind === 'pick')) {
          return { detail: result.kind === 'plinko-drop' ? 'Plinko Drop Bonus. Drop each ornament.' : 'Last Call. Pick three cards.' };
        }
        return result && 'detail' in result ? result : { detail: 'Hold and win. Coins are locked. Respin to continue.' };
      });
      return result;
    },
    respinHold: () => {
      let result: BetRecord | OpenHold | null = null;
      run((session) => {
        result = session.respinHold(Date.now());
        return result && 'detail' in result ? result : { detail: 'Hold and win continues.' };
      });
      return result;
    },
    dropBonusBall: () => {
      let result: BetRecord | OpenBonus | null = null;
      run((session) => {
        result = session.dropBonusBall(Date.now());
        return result && 'detail' in result ? result : { detail: 'The ornament is still bouncing.' };
      });
      return result;
    },
    pickBonusCell: (index) => {
      let result: BetRecord | OpenBonus | null = null;
      run((session) => {
        result = session.pickBonusCell(index, Date.now());
        return result && 'detail' in result ? result : { detail: 'Last Call continues.' };
      });
      return result;
    },
    claimChallenge: (id) => run((session) => { session.claimChallenge(id, Date.now()); }),
    setPlayerName: (name) => run((session) => session.setPlayerName(name)),
    submitIdentity: (legalName) => run((session) => session.submitIdentity(legalName, Date.now())),
    markIdentity: (status) => run((session) => session.markIdentity(status)),
    playDice: (stake, target) => run((session) => session.playDice(stake, { target }, key(), Date.now())),
    playPlinko: (stake, rows, risk) => run((session) => session.playPlinko(stake, { rows, risk }, key(), Date.now())),
    playLounge: (game, stake, extra) => {
      let result: BetRecord | null = null;
      run((session) => {
        result = session.playLounge(game, stake, key(), extra ?? {}, Date.now());
        return result;
      });
      return result;
    },
    joinWeekendRace: () => run((session) => { session.joinWeekendRace(); }),
    claimAmoeRaffle: () => run((session) => { session.claimAmoeRaffle(); }),
    playCrash: (stake, cashoutAt) => run((session) => session.playCrash(stake, { cashoutAt }, key(), Date.now())),
    startMines: (stake, mineCount) => run((session) => session.startMines(stake, { mineCount }, key(), Date.now())),
    revealMine: (tile) => run((session) => session.revealMine(tile)),
    cashMines: () => run((session) => session.cashMines()),
    submitKyc: () => run((session) => session.submitMockKyc(Date.now())),
    requestRedemption: (amount) => run((session) => session.requestRedemption(amount, Date.now())),
    advanceRedemption: (id, to) => run((session) => session.advanceRedemption(id, to, Date.now())),
    attemptPayout: (id) => run((session) => {
      const result = session.attemptPayout(id, undefined, Date.now());
      setDetail(result.record.payoutNote);
      return result.record.payoutNote ? { detail: result.record.payoutNote } : null;
    }),
    coolOff: (hours) => run((session) => session.coolOff(hours, Date.now())),
    selfExclude: () => run((session) => session.selfExclude(Date.now())),
    connectWallet: () => run((session) => session.connectMockWallet()),
    disconnectWallet: () => run((session) => session.disconnectMockWallet()),
    mockStake: (whole) => run((session) => session.mockStake(BigInt(whole || '0'))),
    mockUnstake: (whole) => run((session) => session.mockUnstake(BigInt(whole || '0'))),
    setStakingPreview: (enabled) => run((session) => session.setStakingBonusEnabled(enabled)),
    creditStaking: () => run((session) => {
      const decision = session.creditStakingBonus(Date.now());
      setDetail(decision.credited ? 'Bonus posted to the unplayed Sweeps Coin balance.' : `Bonus not posted (${decision.reason}).`);
    }),
    reset: () => {
      const session = fresh();
      sessionRef.current = session;
      rev.current = 1;
      clearLocal();
      void clearIdb();
      void persist({ rev: 1, snap: session.toJSON() });
      setSnap(session.toJSON());
      setNotice(null);
      setDetail(null);
    },
  };

  return <SweepContext.Provider value={api}>{children}</SweepContext.Provider>;
}

export function useSweep(): SweepApi {
  const value = useContext(SweepContext);
  if (!value) throw new Error('The Vault is not ready');
  return value;
}
