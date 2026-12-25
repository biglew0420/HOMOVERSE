import { FREE_PLAY_TOP_UP, FREE_PLAY_TOP_UP_BELOW, HGC_DISCLAIMER, dailyScReward, formatHgc, formatSc, userBalances } from '@sweep';
import { theme } from '../../lib/theme';
import { useSweep } from './SweepProvider';

const chip: React.CSSProperties = {
  border: `1px solid ${theme.gold}`,
  borderRadius: 999,
  padding: '6px 12px',
  background: `${theme.black}cc`,
  color: theme.ivory,
  minHeight: 40,
  letterSpacing: 0.4,
  fontWeight: 600,
};

export function CurrencyBar() {
  const sweep = useSweep();
  const snap = sweep.snap;
  if (!snap) return <span data-testid="currency-toggle">Balances loading</span>;
  const balances = userBalances(snap.entries, snap.userId);
  const gcOn = snap.profile.currency === 'GC';
  const scOn = snap.profile.currency === 'SC';
  const lowGc = balances.gc < FREE_PLAY_TOP_UP_BELOW;
  const nextStreak = nextDailyScStreak(snap.profile.lastDailyScAt, snap.profile.dailyScStreak, snap.config.dailyCooldownMs);
  const dailyReady = snap.profile.lastDailyScAt == null || Date.now() - snap.profile.lastDailyScAt >= snap.config.dailyCooldownMs;
  return (
    <div data-testid="currency-toggle" className="vault-currency" style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', pointerEvents: 'auto' }}>
      <button
        type="button"
        data-testid="gc-balance"
        aria-pressed={gcOn}
        style={{ ...chip, color: theme.goldBright, outline: gcOn ? `2px solid ${theme.goldBright}` : undefined, boxShadow: gcOn ? `0 0 16px ${theme.gold}66` : undefined }}
        onClick={() => sweep.setCurrency('GC')}
      >
        GC (Free Play) {formatHgc(balances.gc)}
      </button>
      <button
        type="button"
        data-testid="sc-balance"
        aria-pressed={scOn}
        style={{ ...chip, color: theme.blush, outline: scOn ? `2px solid ${theme.blush}` : undefined, boxShadow: scOn ? `0 0 16px ${theme.blush}66` : undefined }}
        onClick={() => sweep.setCurrency('SC')}
      >
        SC (Redeemable) {formatSc(balances.scUnplayed + balances.scRedeemable)}
      </button>
      <button
        type="button"
        data-testid="claim-daily-sc"
        className="daily-sc-claim"
        disabled={!dailyReady}
        onClick={sweep.claimDailySc}
      >
        {dailyReady ? `Claim Free Daily SC · Day ${nextStreak} · ${formatSc(dailyScReward(nextStreak))}` : `Daily SC claimed · streak ${snap.profile.dailyScStreak || 1}`}
      </button>
      {lowGc && (
        <button type="button" data-testid="free-play-topup" className="free-play-topup" onClick={sweep.claimFreePlayTopUp}>
          Free Play Top-Up (+{FREE_PLAY_TOP_UP.toLocaleString('en-US')} GC)
        </button>
      )}
      <span data-testid="hgc-disclaimer" style={{ fontSize: 11, color: theme.cream }}>{HGC_DISCLAIMER} No purchase necessary.</span>
      <span data-testid="sc-redeemable" style={{ fontSize: 12, color: theme.gold }}>Redeemable SC {formatSc(balances.scRedeemable)}</span>
    </div>
  );
}

function nextDailyScStreak(lastAt: number | null | undefined, streak: number | undefined, cooldown: number) {
  if (lastAt == null) return 1;
  if (Date.now() - lastAt >= cooldown * 2) return 1;
  return Math.min(7, (streak || 0) + 1);
}
