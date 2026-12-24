import { useMemo, useState } from 'react';
import { SLOT_TITLES, ageAllowed, evaluateGeofence, type SlotKind } from '@sweep';
import { CurrencyBar } from './CurrencyBar';
import { SweepSlot } from './SweepSlot';
import { useSweep } from './SweepProvider';

const FILTERS: Array<{ id: 'all' | SlotKind; label: string }> = [
  { id: 'all', label: 'All slots' },
  { id: 'classic', label: 'Classic' },
  { id: 'video', label: 'Video reels' },
  { id: 'hold', label: 'Hold and win' },
  { id: 'jackpot', label: 'Jackpots' },
];

export function SlotsLobby({ onClose, embedded = false }: { onClose: () => void; embedded?: boolean }) {
  const sweep = useSweep();
  const snap = sweep.snap;
  const [filter, setFilter] = useState<'all' | SlotKind>('all');
  const [openId, setOpenId] = useState<string | null>(snap?.openHold?.titleId ?? null);
  const [dob, setDob] = useState('1990-01-01');
  const titles = useMemo(() => SLOT_TITLES.filter((title) => filter === 'all' || title.kind === filter), [filter]);

  if (!snap) return <div className={embedded ? 'slots-lobby embedded' : 'slots-lobby'} data-testid="slots-lobby">Opening the slots floor…</div>;

  const now = Date.now();
  const ageOk = ageAllowed(snap.profile.dob, snap.profile.geo.ipRegion, now, snap.config.minAge, snap.config.age21Regions);
  const geo = evaluateGeofence(snap.profile.geo, snap.config);

  return (
    <div className={embedded ? 'slots-lobby embedded' : 'slots-lobby'} data-testid="slots-lobby">
      <header className="slots-lobby-head">
        <div>
          <p className="vault-kicker">HOMOVERSE</p>
          <h1>Slots floor</h1>
        </div>
        {!embedded && <button type="button" data-testid="close-slots-lobby" onClick={onClose}>Back to the mall</button>}
      </header>
      {!embedded && <CurrencyBar />}
      <p className="vault-lead">Thirteen original cabinets. Gold Coins for entertainment. Sweeps Coins as promotional entries. Switch the coin, then pick a title. Hold-and-win locks coins. Jackpot cabinets show Mini, Minor, Major, and Grand.</p>
      {!ageOk && (
        <form className="vault-card" onSubmit={(event) => { event.preventDefault(); sweep.setDob(dob); }}>
          <b className="vault-section-title">Age check</b>
          <p>The slots floor is for adults. The date stays on this device.</p>
          <input data-testid="slots-age-dob" type="date" value={dob} onChange={(event) => setDob(event.target.value)} />
          <button type="submit" data-testid="slots-age-confirm">Confirm date of birth</button>
        </form>
      )}
      {ageOk && !geo.allowed && <p className="vault-note">Play is closed for this location ({geo.reasons.join(', ')}).</p>}
      {sweep.notice && <p className="vault-note" data-testid="slots-notice">{sweep.notice}</p>}
      {openId && ageOk && geo.allowed ? (
        <SweepSlot titleId={openId} onBack={() => setOpenId(null)} />
      ) : (
        <>
          <div className="slots-filters">
            {FILTERS.map((item) => (
              <button key={item.id} type="button" data-testid={`filter-${item.id}`} aria-pressed={filter === item.id} onClick={() => setFilter(item.id)}>{item.label}</button>
            ))}
          </div>
          <div className="slots-grid" data-testid="slots-grid-lobby">
            {titles.map((title) => (
              <button
                key={title.id}
                type="button"
                className="slot-card"
                data-testid={`open-slot-${title.id}`}
                disabled={!ageOk || !geo.allowed}
                onClick={() => setOpenId(title.id)}
                style={{ ['--slot-trim' as string]: title.palette.trim, ['--slot-glow' as string]: title.palette.glow, background: `linear-gradient(180deg, ${title.palette.bg}, #0b0b10)` }}
              >
                <span className="slot-card-kind">{title.kind === 'hold' ? 'Hold and win' : title.kind === 'jackpot' ? 'Jackpot' : title.kind === 'classic' ? 'Classic' : 'Video reels'}</span>
                <strong>{title.name}</strong>
                <span>{title.tagline}</span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
