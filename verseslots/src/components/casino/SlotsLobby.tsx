import { useMemo, useState } from 'react';
import { HOMO_ORIGINAL_IDS, SLOT_TITLES, ageAllowed, evaluateGeofence, slotById, type SlotKind } from '@sweep';
import { CurrencyBar } from './CurrencyBar';
import { GameCard } from './GameCard';
import { SweepSlot } from './SweepSlot';
import { useSweep } from './SweepProvider';

type FilterId = 'all' | 'originals' | SlotKind;

const FILTERS: Array<{ id: FilterId; label: string }> = [
  { id: 'all', label: 'All slots' },
  { id: 'originals', label: 'HOMO Originals' },
  { id: 'classic', label: 'Classic' },
  { id: 'video', label: 'Video reels' },
  { id: 'cascade', label: 'Cascade' },
  { id: 'hold', label: 'Hold and win' },
  { id: 'jackpot', label: 'Jackpots' },
];

function kindLabel(kind: SlotKind) {
  if (kind === 'hold') return 'Hold and win';
  if (kind === 'jackpot') return 'Jackpot';
  if (kind === 'classic') return 'Classic';
  if (kind === 'cascade') return 'Cascade';
  return 'Video reels';
}

export function SlotsLobby({ onClose, embedded = false }: { onClose: () => void; embedded?: boolean }) {
  const sweep = useSweep();
  const snap = sweep.snap;
  const [filter, setFilter] = useState<FilterId>('all');
  const [openId, setOpenId] = useState<string | null>(snap?.openHold?.titleId ?? snap?.openBonus?.titleId ?? null);
  const [dob, setDob] = useState('1990-01-01');
  const titles = useMemo(() => SLOT_TITLES.filter((title) => {
    if (filter === 'all') return true;
    if (filter === 'originals') return Boolean(title.original) || (HOMO_ORIGINAL_IDS as readonly string[]).includes(title.id);
    return title.kind === filter;
  }), [filter]);
  const lockedId = snap?.openHold?.titleId ?? snap?.openBonus?.titleId ?? null;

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
      <p className="vault-lead">Original HOMOVERSE cabinets. Hold-and-win locks coins. Jackpot cabinets show Mini, Minor, Major, and Grand. Classic titles keep three quiet reels. Video titles play five themed reels. Cascade titles pop winners and drop new symbols in. HOMO Originals star Homo Elves, Circuit After Dark, and The Regulars.</p>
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
      {lockedId && !openId && <p className="vault-note" data-testid="feature-lock">Finish the open feature on {slotById(lockedId)?.name ?? 'that cabinet'} before opening another title.</p>}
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
              <GameCard
                key={title.id}
                slug={title.id}
                title={title.name}
                kind={title.original ? 'HOMO Original' : kindLabel(title.kind)}
                blurb={title.tagline}
                testId={`open-slot-${title.id}`}
                disabled={!ageOk || !geo.allowed || Boolean(lockedId && lockedId !== title.id)}
                trim={title.palette.trim}
                glow={title.palette.glow}
                onClick={() => setOpenId(title.id)}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
