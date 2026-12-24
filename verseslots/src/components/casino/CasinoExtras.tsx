import { useEffect, useState, type CSSProperties } from 'react';
import {
  DAILY_CHALLENGES,
  NPP_DISCLAIMER,
  currentRank,
  formatGc,
  formatSc,
  rankedBoard,
  userBalances,
  type RankMetric,
  type RankedRow,
} from '@sweep';
import { confirmCheckout, readCheckoutStatus, startCheckout, type CheckoutStatus } from '../../lib/sweepstakes/checkout';
import { syncVaultLeaderboard, type LeaderboardMode } from '../../lib/sweepstakes/leaderboardSync';
import { theme } from '../../lib/theme';
import { useSweep } from './SweepProvider';

const button: CSSProperties = {
  minHeight: 44,
  background: theme.charcoal,
  color: theme.ivory,
  border: `1px solid ${theme.gold}`,
  borderRadius: 10,
  padding: '8px 14px',
};

export function PurchaseDesk() {
  const sweep = useSweep();
  const snap = sweep.snap;
  const [status, setStatus] = useState<CheckoutStatus | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    void readCheckoutStatus().then(setStatus);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get('session_id');
    const checkout = params.get('checkout');
    if (checkout === 'cancel') setNote('Checkout was cancelled. No coins were credited.');
    if (checkout === 'success' && sessionId && snap) {
      void confirmCheckout(sessionId).then((result) => {
        if (result.paid && result.paymentId && result.packageId) {
          sweep.creditPaidPackage(result.packageId, result.paymentId);
          setNote('Payment confirmed. Gold Coins and the Sweeps Coin bonus are on this balance.');
        } else {
          setNote(result.error || 'Payment is not confirmed yet. Coins were not credited.');
        }
        params.delete('checkout');
        params.delete('session_id');
        const next = `${window.location.pathname}${params.toString() ? `?${params}` : ''}`;
        window.history.replaceState({}, '', next);
      });
    }
  }, [snap, sweep]);

  if (!snap) return null;
  return (
    <section className="vault-card vault-span" data-testid="purchase-desk">
      <b className="vault-section-title">Gold Coin stacks</b>
      <p>Buy a Gold Coin stack through checkout. Sweeps Coins are a bonus, never sold on their own. Free daily coins and mail-in entry stay available. {status?.mode === 'test' ? 'Checkout is in Stripe test mode.' : status?.message}</p>
      {snap.config.packages.map((pkg) => (
        <button
          key={pkg.id}
          type="button"
          data-testid={`package-${pkg.id}`}
          style={{ ...button, marginRight: 8, marginBottom: 8 }}
          disabled={!status?.connected || busy === pkg.id}
          onClick={() => {
            setBusy(pkg.id);
            void startCheckout(pkg.id).then((session) => {
              window.location.href = session.url;
            }).catch((error: unknown) => {
              setNote(error instanceof Error ? error.message : 'Checkout could not start.');
              setBusy(null);
            });
          }}
        >
          {pkg.label}: {formatGc(pkg.gc)} GC + {formatSc(pkg.bonusSc)} SC bonus · ${(pkg.usdCents / 100).toFixed(2)}
        </button>
      ))}
      {note && <p data-testid="purchase-note">{note}</p>}
      <p style={{ fontSize: 12 }}>{NPP_DISCLAIMER}</p>
    </section>
  );
}

export function ChallengesPanel() {
  const sweep = useSweep();
  const snap = sweep.snap;
  if (!snap) return null;
  return (
    <section className="vault-card vault-span" data-testid="challenges-panel">
      <b className="vault-section-title">Daily challenges · {snap.challenges.day}</b>
      <p>Progress saves on this device with the house journal. A new UTC day starts a fresh set.</p>
      {DAILY_CHALLENGES.map((def) => {
        const item = snap.challenges.items.find((row) => row.id === def.id);
        const progress = item?.progress ?? 0;
        return (
          <div key={def.id} data-testid={`challenge-${def.id}`} style={{ borderTop: `1px solid ${theme.gold}33`, padding: '8px 0' }}>
            <b>{def.title}</b>
            <p>{def.detail} {progress}/{def.target}. Reward {def.rewardCurrency === 'SC' ? `${formatSc(def.rewardAmount)} SC` : `${formatGc(def.rewardAmount)} GC`}.</p>
            <button type="button" data-testid={`claim-${def.id}`} style={button} disabled={!item || item.claimed || progress < def.target} onClick={() => sweep.claimChallenge(def.id)}>
              {item?.claimed ? 'Claimed' : 'Claim reward'}
            </button>
          </div>
        );
      })}
    </section>
  );
}

export function LeaderboardPanel() {
  const sweep = useSweep();
  const snap = sweep.snap;
  const [view, setView] = useState<'daily' | 'weekly'>('daily');
  const [metric, setMetric] = useState<RankMetric>('biggestWin');
  const [mode, setMode] = useState<LeaderboardMode>('local');
  const [connected, setConnected] = useState(false);
  const [message, setMessage] = useState('Shared storage is not connected. This board shows named players saved on this device.');
  const [rows, setRows] = useState<RankedRow[]>([]);
  useEffect(() => {
    if (!snap) return;
    let cancel = false;
    const localRows = rankedBoard(snap.leaderboard, Date.now(), view, metric);
    setRows(localRows);
    void syncVaultLeaderboard({ local: snap.leaderboard, period: view, metric }).then((board) => {
      if (cancel) return;
      setMode(board.mode);
      setConnected(board.connected);
      setMessage(board.message);
      setRows(board.rows);
    });
    return () => {
      cancel = true;
    };
  }, [snap, view, metric]);
  if (!snap) return null;
  const rank = currentRank(rows);
  const name = snap.leaderboard.playerName || snap.profile.playerName || 'Guest';
  return (
    <section className="vault-card vault-span" data-testid="leaderboard-panel">
      <b className="vault-section-title">Leaderboard</b>
      <p data-testid="leaderboard-mode">{connected && mode === 'shared' ? 'Shared board · phones and computers use one ranking.' : 'Local board · this device only until shared storage is connected.'}</p>
      <p>{message} Named players are ranked by biggest win or by Sweeps Coins wagered. Daily and weekly views stay saved after a reload. This board does not invent other players.</p>
      <p data-testid="leaderboard-rank">{rank ? `${name} is rank ${rank} of ${rows.length} on this ${view} board.` : `${name} is not ranked yet on this ${view} board.`}</p>
      <div className="vault-actions">
        <button type="button" data-testid="board-daily" aria-pressed={view === 'daily'} style={button} onClick={() => setView('daily')}>Daily</button>
        <button type="button" data-testid="board-weekly" aria-pressed={view === 'weekly'} style={button} onClick={() => setView('weekly')}>Weekly</button>
        <button type="button" data-testid="board-biggest-win" aria-pressed={metric === 'biggestWin'} style={button} onClick={() => setMetric('biggestWin')}>Biggest win</button>
        <button type="button" data-testid="board-sc-wagered" aria-pressed={metric === 'scWagered'} style={button} onClick={() => setMetric('scWagered')}>Sweeps wagered</button>
        <button type="button" data-testid="claim-leaderboard" style={button} onClick={sweep.claimLeaderboard}>Claim leaderboard Gold Coins</button>
      </div>
      {rows.length === 0 ? (
        <p data-testid="leaderboard-empty">No ranked play yet for this {view} view. The board stays empty until a named player finishes a round.</p>
      ) : (
        <table className="board-table" data-testid="leaderboard-table">
          <thead>
            <tr><th>Rank</th><th>Player</th><th>Biggest win</th><th>SC wagered</th><th>GC wagered</th><th>Slot spins</th></tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.name} data-testid={row.current ? 'leaderboard-current' : undefined}>
                <td>{row.rank}</td>
                <td>{row.name}{row.current ? ' · you' : ''}</td>
                <td>{row.biggestWin}</td>
                <td>{formatSc(row.scWagered)}</td>
                <td>{formatGc(row.gcWagered)}</td>
                <td>{row.slotSpins}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

export function HistoryPanel() {
  const sweep = useSweep();
  const snap = sweep.snap;
  if (!snap) return null;
  const balances = userBalances(snap.entries, snap.userId);
  const rows = [...snap.entries].reverse().slice(0, 40);
  return (
    <section className="vault-card vault-span" data-testid="history-panel">
      <b className="vault-section-title">Account and balance history</b>
      <p>Gold {formatGc(balances.gc)}. Sweeps unplayed {formatSc(balances.scUnplayed)}. Sweeps redeemable {formatSc(balances.scRedeemable)}.</p>
      <table className="board-table">
        <thead><tr><th>When</th><th>Kind</th><th>Coin</th><th>Amount</th></tr></thead>
        <tbody>
          {rows.map((entry) => {
            const amount = entry.lines.find((line) => line.owner === snap.userId)?.amount ?? entry.lines[0]?.amount ?? 0;
            return (
              <tr key={entry.id}>
                <td>{entry.at.replace('T', ' ').slice(0, 19)}</td>
                <td>{entry.kind}</td>
                <td>{entry.currency}</td>
                <td>{entry.currency === 'SC' ? formatSc(amount) : formatGc(amount)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

export function RedemptionDesk() {
  const sweep = useSweep();
  const snap = sweep.snap;
  const [amount, setAmount] = useState(100);
  const [legalName, setLegalName] = useState(snap?.profile.legalName ?? '');
  if (!snap) return null;
  const balances = userBalances(snap.entries, snap.userId);
  const latest = snap.redemptions[snap.redemptions.length - 1];
  const playthroughLeft = snap.lots.reduce((sum, lot) => sum + lot.wagerLeft, 0);
  return (
    <section className="vault-card vault-span" data-testid="redemption-desk">
      <b className="vault-section-title">Sweeps Coin redemption</b>
      <p>Eligible redeemable Sweeps Coins can be requested after playthrough, the minimum, and identity review. Gold Coins cannot be redeemed. A payout provider is not connected, so a request can be reviewed here and still does not send money.</p>
      <ul>
        <li>Redeemable: {formatSc(balances.scRedeemable)} SC</li>
        <li>Playthrough still open: {formatSc(playthroughLeft)} SC wager</li>
        <li>Minimum request: {formatSc(snap.config.redemptionMinSc)} SC</li>
        <li>Identity: {snap.profile.kyc === 'none' ? 'Not started' : snap.profile.kyc === 'pending' ? 'In review' : snap.profile.kyc === 'approved' ? 'Cleared on this device' : 'Not accepted'}</li>
      </ul>
      <label>Legal name for identity review
        <input data-testid="identity-name" value={legalName} onChange={(event) => setLegalName(event.target.value)} style={{ ...button, width: '100%' }} />
      </label>
      <div className="vault-actions" style={{ marginTop: 8 }}>
        <button type="button" data-testid="kyc-mock" style={button} onClick={() => sweep.submitIdentity(legalName)}>Submit identity review</button>
        <button type="button" data-testid="kyc-approve" style={button} onClick={() => sweep.markIdentity('approved')}>Mark identity cleared</button>
        <button type="button" data-testid="kyc-reject" style={button} onClick={() => sweep.markIdentity('rejected')}>Mark identity not accepted</button>
      </div>
      <input data-testid="redeem-amount" aria-label="Redemption amount in cents" style={{ ...button, width: '100%', marginTop: 8 }} type="number" min={1} value={amount} onChange={(event) => setAmount(Number(event.target.value))} />
      <button type="button" data-testid="redeem-request" style={{ ...button, marginTop: 8 }} onClick={() => sweep.requestRedemption(amount)}>Request redemption</button>
      {latest && (
        <div data-testid="redeem-status" style={{ marginTop: 8 }}>
          <p>Request {latest.id}: {latest.status}. Amount {formatSc(latest.amount)} SC.</p>
          {latest.payoutNote && <p data-testid="redeem-hold-note" style={{ color: theme.gold }}>{latest.payoutNote}</p>}
          {latest.status === 'PENDING_REVIEW' && <button type="button" data-testid="redeem-compliance" style={button} onClick={() => sweep.advanceRedemption(latest.id, 'AML_COMPLIANCE_CHECK')}>Send to compliance check</button>}
          {latest.status === 'AML_COMPLIANCE_CHECK' && <button type="button" data-testid="redeem-approve" style={button} onClick={() => sweep.advanceRedemption(latest.id, 'APPROVED')}>Mark request cleared</button>}
          {latest.status === 'APPROVED' && <button type="button" data-testid="redeem-payout" style={button} onClick={() => sweep.attemptPayout(latest.id)}>Send to payout provider</button>}
          {latest.status === 'PROCESSING_PAYOUT' && <button type="button" style={button} onClick={() => sweep.advanceRedemption(latest.id, 'REJECTED')}>Close request and return coins</button>}
        </div>
      )}
    </section>
  );
}
