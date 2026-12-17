import { formatGc, formatSc, stakingBonusCents, userBalances } from '@sweep';
import { theme } from '../../lib/theme';
import { useSweep } from './SweepProvider';

const chip: React.CSSProperties = {
  border: `1px solid ${theme.gold}`,
  borderRadius: 999,
  padding: '4px 10px',
  background: `${theme.black}cc`,
  color: theme.ivory,
  minHeight: 36,
};

export function CurrencyBar() {
  const sweep = useSweep();
  const snap = sweep.snap;
  if (!snap) return <span data-testid="currency-toggle">Demo coins loading</span>;
  const balances = userBalances(snap.entries, snap.userId);
  const pending = stakingBonusCents(BigInt(snap.profile.mockStaked || '0'), snap.config);
  const on = snap.config.stakingBonusEnabled;
  return (
    <div data-testid="currency-toggle" className="flex flex-wrap items-center gap-1.5" style={{ display: 'flex', flexWrap: 'wrap', gap: 6, pointerEvents: 'auto' }}>
      <button type="button" data-testid="gc-balance" aria-pressed={snap.profile.currency === 'GC'} style={{ ...chip, color: theme.goldBright, outline: snap.profile.currency === 'GC' ? `2px solid ${theme.goldBright}` : undefined }} onClick={() => sweep.setCurrency('GC')}>
        GC {formatGc(balances.gc)}
      </button>
      <button type="button" data-testid="sc-balance" aria-pressed={snap.profile.currency === 'SC'} style={{ ...chip, outline: snap.profile.currency === 'SC' ? `2px solid ${theme.blush}` : undefined }} onClick={() => sweep.setCurrency('SC')}>
        SC {formatSc(balances.scUnplayed + balances.scRedeemable)}
      </button>
      <span data-testid="staked-homo" style={{ fontSize: 11, color: theme.gold }}>Staked HOMO {snap.profile.mockStaked}</span>
      <span data-testid="pending-bonus-sc" style={{ fontSize: 11, color: theme.cream }}>
        Pending bonus SC {formatSc(pending)}{on ? '' : ' (off)'}
      </span>
    </div>
  );
}
