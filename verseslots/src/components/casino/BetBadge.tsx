import { formatHgc, formatSc } from '@sweep';

export function betLabel(stake: number, currency: 'GC' | 'SC' | 'HOUSE'): string {
  if (currency === 'SC') return `${formatSc(stake)} SC`;
  if (currency === 'HOUSE') return `${stake} house credit${stake === 1 ? '' : 's'}`;
  return formatHgc(stake);
}

export function BetBadge({
  stake,
  currency,
  chips,
  min = 1,
  max = 50_000,
  step = 1,
  disabled = false,
  onChange,
  note,
}: {
  stake: number;
  currency: 'GC' | 'SC' | 'HOUSE';
  chips?: number[];
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  onChange: (next: number) => void;
  note?: string;
}) {
  const clamp = (value: number) => Math.max(min, Math.min(max, Math.round(value)));
  return (
    <div className="bet-badge-wrap" data-testid="bet-badge">
      <div className="bet-badge-row">
        <button type="button" className="bet-step" data-testid="bet-minus" disabled={disabled || stake <= min} onClick={() => onChange(clamp(stake - step))} aria-label="Decrease bet">−</button>
        <div className="bet-pill" data-testid="bet-readout">BET: {betLabel(stake, currency)}</div>
        <button type="button" className="bet-step" data-testid="bet-plus" disabled={disabled || stake >= max} onClick={() => onChange(clamp(stake + step))} aria-label="Increase bet">+</button>
      </div>
      {chips && chips.length > 0 && (
        <div className="bet-chips">
          {chips.map((chip) => (
            <button
              key={chip}
              type="button"
              className={`bet-chip ${chip === stake ? 'active' : ''}`}
              data-testid={`bet-chip-${chip}`}
              aria-pressed={chip === stake}
              disabled={disabled}
              onClick={() => onChange(clamp(chip))}
            >
              {betLabel(chip, currency)}
            </button>
          ))}
        </div>
      )}
      {note && <p className="bet-note">{note}</p>}
    </div>
  );
}
