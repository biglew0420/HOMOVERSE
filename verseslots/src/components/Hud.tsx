import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { LAYOUTS, areaNotice, geoFailureCopy, type AreaMode, type GeoFailure, type LayoutKey } from '../lib/area';
import { HAIR_COLORS, HAIR_STYLES, OUTFITS, OUTFIT_LABELS, SKIN_TONES, type AvatarStyle } from '../lib/avatarStyle';
import { frameStats } from '../lib/frameStats';
import { SlotMachine } from './SlotMachine';
import { searchShops } from '../lib/shops';
import { theme, cssVars } from '../lib/theme';
import { HOMOV_CONFIG, type HomovRank } from '../lib/homov';
import { demoAudio } from '../lib/audio';
import type { HomovState } from '../hooks/useHomov';
import { setAccent, useAccent } from '../lib/luxe';
import { QUALITY_IDS, type QualityId, type QualitySettings } from '../lib/quality';
import { CurrencyBar } from './casino/CurrencyBar';
import { PLANETS, canEnterPlanet, type PlanetId } from '../lib/planets';
import { xpProgress } from '../lib/progression';
import type { LivePlayer, PlanetCounts } from '../lib/online';

export function useLandscape() {
  const [on, setOn] = useState(() => window.innerWidth > window.innerHeight);
  useEffect(() => {
    const apply = () => setOn(window.innerWidth > window.innerHeight);
    window.addEventListener('resize', apply);
    window.addEventListener('orientationchange', apply);
    return () => {
      window.removeEventListener('resize', apply);
      window.removeEventListener('orientationchange', apply);
    };
  }, []);
  return on;
}

const button: CSSProperties = {
  pointerEvents: 'auto',
  touchAction: 'manipulation',
  background: theme.charcoal,
  color: theme.ivory,
  border: `1px solid ${theme.gold}`,
  borderRadius: 8,
  minHeight: 44,
};
const field: CSSProperties = { ...button, minHeight: 44, maxWidth: '100%' };

type Props = {
  online: string;
  here: number;
  credits: number;
  pos: { x: number; z: number };
  layoutKey: LayoutKey;
  onLayout: (key: LayoutKey) => void;
  areaMode: AreaMode;
  geoStatus: string;
  geoFailure: GeoFailure | null;
  onLocate: () => void;
  avatar: AvatarStyle;
  onAvatar: (next: AvatarStyle) => void;
  districtSignature: string;
  movementLocked: boolean;
  nearName: string | null;
  nearEnterable: boolean;
  slotOpen: boolean;
  onEnterShop: () => void;
  onCloseSlot: () => void;
  epoch: number;
  onSpend: () => void;
  onPayout: (amount: number) => void;
  wins: { t: number; name: string; amount: number; machine: string }[];
  onReset: () => void;
  muted: boolean;
  onMute: () => void;
  displayName: string;
  onDisplayName: (name: string) => void;
  onWalkTo: (id: string) => void;
  onJumpTo: (id: string) => void;
  homov: HomovState & {
    connectWallet: () => Promise<void>;
    pasteAddress: (value: string) => Promise<void>;
    proveOwnership: () => Promise<void>;
    disconnect: () => void;
  };
  quality: QualitySettings;
  preferredQuality: QualityId;
  qualityNotice?: string | null;
  onQuality: (id: QualityId) => void;
  xp: number;
  planet: PlanetId;
  planetCounts: PlanetCounts;
  livePlayers: LivePlayer[];
  nearbyPlayers: LivePlayer[];
  playersOpen: boolean;
  planetsOpen: boolean;
  onTogglePlayers: () => void;
  onTogglePlanets: () => void;
  onPlanet: (id: PlanetId) => void;
  onChallenge: (player: LivePlayer) => void;
  onPennyLounge?: () => void;
  vipLabel?: string | null;
};

export function Hud(props: Props) {
  const landscape = useLandscape();
  const [avatarOpen, setAvatarOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const accent = useAccent();
  const solo = props.online.startsWith('solo') && props.here <= 1;
  const [userOpen, setUserOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [paste, setPaste] = useState('');
  const [frames, setFrames] = useState(0);
  const [step, setStep] = useState(0);
  const [fps, setFps] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => {
      setFrames(frameStats.frames);
      setStep(frameStats.lastStep);
      setFps(frameStats.fps);
    }, 200);
    return () => window.clearInterval(id);
  }, []);

  const results = useMemo(() => searchShops(query), [query]);
  const notice = props.geoFailure ? geoFailureCopy(props.geoFailure) : areaNotice(props.areaMode);
  const progress = xpProgress(props.xp);
  const planet = PLANETS.find((item) => item.id === props.planet) ?? PLANETS[0];

  if (props.slotOpen) {
    return (
      <>
        <span data-testid="player-pos" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden' }}>{props.pos.x.toFixed(2)},{props.pos.z.toFixed(2)}</span>
        <span data-testid="hud" data-movement-locked="yes" data-layout-mode={props.areaMode} style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden' }} />
        <SlotMachine
          name="Golden Hour Lounge"
          credits={props.credits}
          epoch={props.epoch}
          onSpend={props.onSpend}
          onPayout={props.onPayout}
          onClose={props.onCloseSlot}
        />
      </>
    );
  }

  const shell: CSSProperties = {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 30,
    pointerEvents: 'none',
    padding: 'max(34px, calc(env(safe-area-inset-top) + 28px)) 8px 6px',
    background: `linear-gradient(${theme.black}e6, ${theme.black}99 70%, transparent)`,
    color: theme.ivory,
    fontSize: 12,
    lineHeight: 1.3,
  };

  const panel: CSSProperties = {
    position: 'fixed',
    zIndex: 130,
    left: 8,
    right: 8,
    bottom: landscape ? 44 : 148,
    maxHeight: landscape ? '58vh' : '38vh',
    overflow: 'auto',
    background: theme.black,
    color: theme.ivory,
    border: `1px solid ${theme.gold}`,
    boxShadow: `0 0 0 1px ${theme.blush}66`,
    borderRadius: 12,
    padding: 10,
    display: 'grid',
    gap: 8,
    pointerEvents: 'auto',
  };

  return (
    <>
      <div style={{ ['--x' as string]: 0, ...{ } }} />
      <div
        style={{ ...shell, ...Object.fromEntries(cssVars().split(';').map((pair) => {
          const [k, v] = pair.split(':');
          return [k, v];
        })) }}
        data-testid="hud"
        data-frames={frames}
        data-step={step.toFixed(4)}
        data-quality={props.quality.id}
        data-quality-preferred={props.preferredQuality}
        data-fps={fps.toFixed(1)}
        data-layout-mode={props.areaMode}
        data-movement-locked={props.movementLocked ? 'yes' : 'no'}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
          <b style={{ color: theme.gold, fontSize: 15, letterSpacing: 2 }}>HOMOVERSE</b>
          <span style={{ display: 'flex', gap: 6, alignItems: 'center', pointerEvents: 'auto' }}>
            <span
              data-testid="credits"
              style={{ border: `1px solid ${theme.gold}`, borderRadius: 999, padding: '3px 10px', background: `${theme.black}cc`, color: theme.goldBright, fontWeight: 600, fontSize: 12 }}
            >HOUSE CREDITS: {props.credits}</span>
            {props.onPennyLounge && (
              <span className="penny-quick-jumps" style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                <button type="button" data-testid="penny-jump" style={{ ...button, minHeight: 36, padding: '4px 10px', fontSize: 12, color: '#e0b089', borderColor: '#c4784a' }} onClick={props.onPennyLounge}>
                  1¢ Penny Lounge
                </button>
                <button type="button" data-testid="penny-slots-jump" style={{ ...button, minHeight: 36, padding: '4px 8px', fontSize: 11, color: '#ffe0c2', borderColor: '#c4784a' }} onClick={props.onPennyLounge}>
                  1¢ Penny Slots
                </button>
                <button type="button" data-testid="penny-plinko-jump" style={{ ...button, minHeight: 36, padding: '4px 8px', fontSize: 11, color: '#ffe0c2', borderColor: '#c4784a' }} onClick={props.onPennyLounge}>
                  1¢ Penny Plinko
                </button>
                <button type="button" data-testid="penny-scratch-jump" style={{ ...button, minHeight: 36, padding: '4px 8px', fontSize: 11, color: '#ffe0c2', borderColor: '#c4784a' }} onClick={props.onPennyLounge}>
                  1¢ Penny Scratch-Offs
                </button>
              </span>
            )}
            {props.vipLabel && <span data-testid="vip-badge" style={{ color: theme.goldBright, fontSize: 11 }}>{props.vipLabel}</span>}
            <button
              type="button"
              data-testid="menu-toggle"
              aria-expanded={menuOpen}
              aria-label="Menu"
              style={{ ...button, minHeight: 36, minWidth: 44, padding: '4px 10px', fontSize: 16 }}
              onClick={() => { setMenuOpen((o) => !o); demoAudio.click(); }}
            >{menuOpen ? '✕' : '☰'}</button>
          </span>
        </div>
        <div style={{ marginTop: 4 }}>
          <CurrencyBar />
        </div>
        <div data-testid="progress-strip" style={{ marginTop: 6, display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', pointerEvents: 'auto' }}>
          <span data-testid="player-level" style={{ border: `1px solid ${theme.gold}`, borderRadius: 999, padding: '3px 10px', background: `${theme.black}cc`, color: theme.goldBright }}>Level {progress.level}</span>
          <span data-testid="player-planet" style={{ color: theme.ivory }}>{planet.name}</span>
          <span data-testid="xp-bar" style={{ flex: '1 1 120px', minWidth: 120, height: 8, borderRadius: 999, background: '#1a1612', border: `1px solid ${theme.gold}66`, overflow: 'hidden' }}>
            <span style={{ display: 'block', width: `${Math.round(progress.ratio * 100)}%`, height: '100%', background: theme.gold }} />
          </span>
          <span data-testid="xp-label" style={{ fontSize: 11 }}>{progress.need ? `${progress.into}/${progress.need} XP to next planet` : `${progress.xp} XP · citadel open`}</span>
          <button type="button" data-testid="planet-toggle" style={{ ...button, minHeight: 36 }} onClick={() => { props.onTogglePlanets(); demoAudio.click(); }}>Planets</button>
          <button type="button" data-testid="players-toggle" style={{ ...button, minHeight: 36 }} onClick={() => { props.onTogglePlayers(); demoAudio.click(); }}>Live players ({props.livePlayers.length})</button>
        </div>
        <div data-testid="disclaimer" style={{ color: theme.ivory, fontSize: 10, lineHeight: 1.3, marginTop: 4, padding: '3px 8px', borderRadius: 8, background: `${theme.black}cc`, display: 'inline-block', maxWidth: '100%' }}>
          Gold Coins are for entertainment. Sweeps Coins are promotional entries. Lounge credits stay separate. No purchase necessary.
        </div>
        {props.qualityNotice ? <div data-testid="quality-notice" style={{ color: theme.gold, fontSize: 10 }}>{props.qualityNotice}</div> : null}
        <div data-testid="menu-panel" style={{ display: menuOpen ? 'block' : 'none', marginTop: 6, padding: 8, borderRadius: 12, border: `1px solid ${theme.gold}66`, background: `${theme.black}f2`, pointerEvents: 'auto' }}>
        <div style={{ opacity: 0.9 }}>{props.online}{solo ? '' : ` · ${props.here} here`} · <span data-testid="fps">{fps ? `${Math.round(fps)} fps` : '… fps'}</span></div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6, pointerEvents: 'auto' }}>
          <select data-testid="layout-select" aria-label="Procedural district" style={field} value={props.layoutKey} onChange={(e) => props.onLayout(e.target.value as LayoutKey)}>
            {LAYOUTS.map((layout) => (
              <option key={layout.key} value={layout.key}>{layout.name}</option>
            ))}
          </select>
          <button type="button" style={button} data-testid="search-toggle" onClick={() => { setSearchOpen((o) => !o); setUserOpen(false); setAvatarOpen(false); setMenuOpen(false); demoAudio.click(); }}>Search</button>
          <button type="button" style={button} data-testid="user-toggle" onClick={() => { setUserOpen((o) => !o); setSearchOpen(false); setMenuOpen(false); demoAudio.click(); }}>User</button>
          <button type="button" style={button} data-testid="avatar-toggle" onClick={() => { setAvatarOpen((o) => !o); setSearchOpen(false); setMenuOpen(false); demoAudio.click(); }}>Avatar</button>
          <button type="button" style={button} data-testid="locate" onClick={props.onLocate} disabled={props.geoStatus === 'pending' || props.geoStatus === 'unsupported'}>
            {props.geoStatus === 'pending' ? 'Checking location…' : 'Use my location'}
          </button>
          <select data-testid="quality-select" aria-label="Quality" style={field} value={props.preferredQuality} onChange={(e) => props.onQuality(e.target.value as QualityId)}>
            {QUALITY_IDS.map((id) => (
              <option key={id} value={id}>{id[0].toUpperCase() + id.slice(1)}</option>
            ))}
          </select>
          <select data-testid="accent-select" aria-label="Theme accent" style={field} value={accent} onChange={(e) => setAccent(e.target.value === 'pride' ? 'pride' : 'gold')}>
            <option value="gold">Black &amp; Gold</option>
            <option value="pride">Gold + Pride</option>
          </select>
          <button type="button" style={button} data-testid="mute-toggle" aria-pressed={props.muted} onClick={props.onMute}>
            {props.muted ? 'Sound off' : 'Sound on'}
          </button>
          <button type="button" style={button} data-testid="reset-demo" onClick={props.onReset}>Reset this device</button>
        </div>
        <div data-testid="area-notice" data-geo={props.geoStatus}>{notice}</div>
        <div style={{ opacity: 0.9 }}>On this device only. Not an account. {props.wins[0] ? `Last house win +${props.wins[0].amount} house credits` : 'No house wins yet.'}</div>
        </div>
        <span data-testid="player-pos" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden' }}>{props.pos.x.toFixed(2)},{props.pos.z.toFixed(2)}</span>
        <span data-testid="district-signature" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden' }}>{props.districtSignature}</span>
        <span data-testid="avatar-applied" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden' }}>{props.avatar.outfit}</span>
      </div>

      {searchOpen && (
        <div data-testid="search-panel" style={panel}>
          <b style={{ color: theme.gold }}>Search the ring</b>
          <input data-testid="search-input" aria-label="Search stores" placeholder="Golden Hour, tailor, café…" value={query} onChange={(e) => setQuery(e.target.value)} style={field} />
          {results.map((shop) => (
            <div key={shop.id} data-testid={`search-result-${shop.id}`} style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', justifyContent: 'space-between', borderTop: `1px solid ${theme.gold}33`, paddingTop: 6 }}>
              <span>
                <strong>{shop.name}</strong>
                <span style={{ display: 'block', fontSize: 11, color: theme.blush }}>{shop.searchHint}{shop.enterable ? ' · enterable' : ' · facade only'}</span>
              </span>
              <span style={{ display: 'flex', gap: 6 }}>
                <button type="button" style={button} onClick={() => { demoAudio.click(); props.onWalkTo(shop.id); setSearchOpen(false); }}>Walk</button>
                <button type="button" style={button} onClick={() => { demoAudio.click(); props.onJumpTo(shop.id); setSearchOpen(false); }}>Jump</button>
              </span>
            </div>
          ))}
        </div>
      )}

      {userOpen && (
        <UserPanel
          style={panel}
          displayName={props.displayName}
          onDisplayName={props.onDisplayName}
          credits={props.credits}
          avatarOpen={() => { setAvatarOpen(true); setUserOpen(false); }}
          field={field}
          button={button}
          homov={props.homov}
          paste={paste}
          setPaste={setPaste}
        />
      )}

      {avatarOpen && (
        <div data-testid="avatar-panel" style={panel}>
          <b style={{ color: theme.gold }}>Avatar</b>
          <span style={{ fontSize: 11 }}>Stylized mannequin. Not a scan of a real person. Applies immediately on this device.</span>
          <label>Skin
            <select data-testid="avatar-skin" style={{ ...field, width: '100%' }} value={props.avatar.skin} onChange={(e) => props.onAvatar({ ...props.avatar, skin: Number(e.target.value) })}>
              {SKIN_TONES.map((color, index) => <option key={color} value={index}>Tone {index + 1}</option>)}
            </select>
          </label>
          <label>Hair
            <select data-testid="avatar-hair" style={{ ...field, width: '100%' }} value={props.avatar.hair} onChange={(e) => props.onAvatar({ ...props.avatar, hair: e.target.value as AvatarStyle['hair'] })}>
              {HAIR_STYLES.map((hair) => <option key={hair} value={hair}>{hair}</option>)}
            </select>
          </label>
          <label>Hair color
            <select data-testid="avatar-hair-color" style={{ ...field, width: '100%' }} value={props.avatar.hairColor} onChange={(e) => props.onAvatar({ ...props.avatar, hairColor: Number(e.target.value) })}>
              {HAIR_COLORS.map((color, index) => <option key={color} value={index}>Color {index + 1}</option>)}
            </select>
          </label>
          <label>Outfit
            <select data-testid="avatar-outfit" style={{ ...field, width: '100%' }} value={props.avatar.outfit} onChange={(e) => props.onAvatar({ ...props.avatar, outfit: e.target.value as AvatarStyle['outfit'] })}>
              {OUTFITS.map((outfit) => <option key={outfit} value={outfit}>{OUTFIT_LABELS[outfit]}</option>)}
            </select>
          </label>
        </div>
      )}

      {props.planetsOpen && (
        <div data-testid="planet-panel" style={panel}>
          <b style={{ color: theme.gold }}>Planet selector</b>
          {PLANETS.map((item) => {
            const open = canEnterPlanet(progress.level, item.id);
            return (
              <div key={item.id} data-testid={`planet-${item.id}`} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, borderTop: `1px solid ${theme.gold}33`, paddingTop: 6 }}>
                <span>
                  <strong>{item.name}</strong>
                  <span style={{ display: 'block', fontSize: 11, color: theme.blush }}>{item.tagline} · Level {item.unlockLevel} · {props.planetCounts[item.id] ?? 0} online</span>
                </span>
                <button type="button" style={button} disabled={!open} onClick={() => { demoAudio.click(); props.onPlanet(item.id); }}>
                  {props.planet === item.id ? 'Here' : open ? 'Travel' : `Locked · Level ${item.unlockLevel}`}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {props.playersOpen && (
        <div data-testid="players-panel" style={panel}>
          <b style={{ color: theme.gold }}>Live online players</b>
          <span style={{ fontSize: 11 }}>Real guests currently heartbeating on this planet. Empty means nobody else is here.</span>
          {props.livePlayers.length === 0 && <div data-testid="players-empty">No other online players on {planet.name} right now.</div>}
          {props.livePlayers.map((player) => (
            <div key={player.id} data-testid={`live-player-${player.id}`} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, borderTop: `1px solid ${theme.gold}33`, paddingTop: 6 }}>
              <span>
                <strong>{player.name}</strong>
                <span style={{ display: 'block', fontSize: 11 }}>Level {player.level} · {player.status}</span>
              </span>
              <button type="button" style={button} data-testid={`challenge-${player.id}`} onClick={() => { demoAudio.click(); props.onChallenge(player); }}>Challenge to Slots</button>
            </div>
          ))}
        </div>
      )}

      {props.nearbyPlayers[0] && !props.movementLocked && (
        <button
          type="button"
          data-testid="challenge-nearby"
          onClick={() => { demoAudio.click(); props.onChallenge(props.nearbyPlayers[0]); }}
          style={{
            position: 'fixed',
            zIndex: 34,
            left: landscape ? 196 : 220,
            bottom: landscape ? 48 : 56,
            maxWidth: '58vw',
            pointerEvents: 'auto',
            ...button,
            boxShadow: `0 0 12px ${theme.gold}55`,
          }}
        >
          Challenge {props.nearbyPlayers[0].name} to Slots
        </button>
      )}

      {props.nearName && props.nearEnterable && (
        <button
          type="button"
          data-testid="enter-shop"
          onClick={() => { demoAudio.enter(); props.onEnterShop(); }}
          style={{
            position: 'fixed',
            zIndex: 34,
            right: 12,
            bottom: landscape ? 56 : 150,
            maxWidth: '58vw',
            pointerEvents: 'auto',
            ...button,
            boxShadow: `0 0 12px ${theme.blush}55`,
          }}
        >
          Enter {props.nearName}
        </button>
      )}
    </>
  );
}

function UserPanel({
  style,
  displayName,
  onDisplayName,
  credits,
  avatarOpen,
  field,
  button,
  homov,
  paste,
  setPaste,
}: {
  style: CSSProperties;
  displayName: string;
  onDisplayName: (name: string) => void;
  credits: number;
  avatarOpen: () => void;
  field: CSSProperties;
  button: CSSProperties;
  homov: Props['homov'];
  paste: string;
  setPaste: (v: string) => void;
}) {
  const rank: HomovRank = homov.rank;
  const chainNote = homov.chainId && parseInt(homov.chainId, 16) !== HOMOV_CONFIG.chainId
    ? `Wallet chain ${homov.chainId}. Balance is still read from Base, not from that chain.`
    : null;
  return (
    <div data-testid="user-panel" style={style}>
      <b style={{ color: theme.gold }}>User</b>
      <label>Local name
        <input data-testid="display-name" style={{ ...field, width: '100%' }} value={displayName} maxLength={24} placeholder="Guest" onChange={(e) => onDisplayName(e.target.value)} />
      </label>
      <div data-testid="user-credits">House credits: {credits}</div>
      <button type="button" style={button} onClick={avatarOpen}>Avatar</button>
      <div style={{ fontSize: 13 }}>Accounts coming soon</div>
      <hr style={{ borderColor: `${theme.gold}55`, width: '100%' }} />
      <b style={{ color: theme.gold }}>HOMOV membership (read-only)</b>
      <p style={{ margin: 0, fontSize: 12 }}>{HOMOV_CONFIG.emblemCopy}</p>
      <p data-testid="homov-disclaimer" style={{ margin: 0, fontSize: 12 }}>{HOMOV_CONFIG.disclaimer}</p>
      {homov.address && (
        <div data-testid="homov-status">
          <div style={{ wordBreak: 'break-all' }}>{homov.address}{homov.source === 'paste' ? ' (pasted look-up)' : ''}</div>
          <div data-testid="homov-balance">{homov.balance == null ? '…' : `${homov.balance} HOMOV`}</div>
          <div data-testid="homov-rank">Rank: {rank.label}</div>
          {homov.verified && homov.member && <div data-testid="homo-member-badge">HOMO Member</div>}
          {homov.source === 'paste' && <div>Pasted addresses are a look-up only. Connect a wallet to wear the badge and enter the Members' Booth.</div>}
        </div>
      )}
      {chainNote && <div>{chainNote}</div>}
      {homov.error && <div data-testid="homov-error">{homov.error}</div>}
      <button type="button" style={button} data-testid="connect-wallet" onClick={() => { demoAudio.click(); void homov.connectWallet(); }} disabled={homov.status === 'working'}>
        Connect wallet
      </button>
      <form
        onSubmit={(e) => { e.preventDefault(); demoAudio.click(); void homov.pasteAddress(paste); }}
        style={{ display: 'grid', gap: 6 }}
      >
        <input data-testid="paste-address" style={field} placeholder="Paste address or basename" value={paste} onChange={(e) => setPaste(e.target.value)} />
        <button type="submit" style={button} data-testid="paste-address-go">Look up (read-only)</button>
      </form>
      {homov.address && !homov.verified && (
        <button type="button" style={button} data-testid="prove-wallet" onClick={() => void homov.proveOwnership()}>
          Prove wallet (free signature, no gas)
        </button>
      )}
      {homov.address && <button type="button" style={button} onClick={homov.disconnect}>Disconnect</button>}
    </div>
  );
}
