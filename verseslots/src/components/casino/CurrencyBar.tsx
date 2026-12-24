import { HGC_DISCLAIMER, formatHgc, formatSc, stakingBonusCents, userBalances } from '@sweep';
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
  const pending = stakingBonusCents(BigInt(snap.profile.mockStaked || '0'), snap.config);
  const on = snap.config.stakingBonusEnabled;
  return (
    <div data-testid="currency-toggle" className="vault-currency" style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', pointerEvents: 'auto' }}>
      <button type="button" data-testid="gc-balance" aria-pressed={snap.profile.currency === 'GC'} style={{ ...chip, color: theme.goldBright, outline: snap.profile.currency === 'GC' ? `2px solid ${theme.goldBright}` : undefined }} onClick={() => sweep.setCurrency('GC')}>
        HOMO Gold {formatHgc(balances.gc)}
      </button>
      <span data-testid="hgc-disclaimer" style={{ fontSize: 11, color: theme.cream }}>HGC is fun-only and separate from on-chain HomoToken.</span>
      <button type="button" data-testid="sc-balance" aria-pressed={snap.profile.currency === 'SC'} style={{ ...chip, outline: snap.profile.currency === 'SC' ? `2px solid ${theme.blush}` : undefined }} onClick={() => sweep.setCurrency('SC')}>
        Sweeps Coins {formatSc(balances.scUnplayed + balances.scRedeemable)}
      </button>
      <span data-testid="staked-homo" style={{ fontSize: 12, color: theme.gold, letterSpacing: 0.3 }}>Staked HOMO {snap.profile.mockStaked}</span>
      <span data-testid="pending-bonus-sc" style={{ fontSize: 12, color: theme.cream }}>
        Pending bonus {formatSc(pending)} SC{on ? '' : ' · off'}
      </span>
    </div>
  );
}
