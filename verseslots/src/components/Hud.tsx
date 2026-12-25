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
  onEditName: () => void;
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

const GUIDE_TOPICS = [
  {
    id: 'mall',
    label: '3D Mall',
    title: '3D Mall Navigation',
    body: 'Walk the plaza with the stick, WASD, or arrows. Search a venue and tap Walk to… so you curve around the fountain. Planets unlock with level from the Planets button.',
  },
  {
    id: 'games',
    label: 'Games',
    title: 'Games Guide',
    body: 'Play Slots, Plinko Lounge, 1¢ Penny Lounge, 3D Scratch-Offs, HOMO Luxury Bingo, and 3D Comedy Corner. Every card uses custom art. No purchase is necessary.',
  },
  {
    id: 'coins',
    label: 'Coins',
    title: 'Coins & Free Play',
    body: 'GC (Free Play) is entertainment Gold. New players start with 50,000 GC and 2.00 redeemable SC. Claim Free Daily SC from the currency bar. If GC drops below 5,000, tap Free Play Top-Up.',
  },
  {
    id: 'live',
    label: 'Live',
    title: 'Live Multiplayer & Profiles',
    body: 'Pick a username on first join. Floating gold tags show name and level. Click another player’s 3D avatar to open their profile and Challenge to 1v1 Slot Duel.',
  },
] as const;

export function Hud(props: Props) {
  const landscape = useLandscape();
  const [avatarOpen, setAvatarOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [guideTopic, setGuideTopic] = useState<(typeof GUIDE_TOPICS)[number]['id']>('mall');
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
  const closeDrawers = () => {
    setGuideOpen(false);
    setMenuOpen(false);
    setSearchOpen(false);
    setUserOpen(false);
    setAvatarOpen(false);
    if (props.planetsOpen) props.onTogglePlanets();
    if (props.playersOpen) props.onTogglePlayers();
  };
  const drawerOpen = guideOpen || menuOpen || searchOpen || userOpen || avatarOpen || props.planetsOpen || props.playersOpen;
  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeDrawers();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawerOpen, props.planetsOpen, props.playersOpen]);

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
    maxHeight: '80vh',
    overflow: 'auto',
    background: theme.black,
    color: theme.ivory,
    border: `1px solid ${theme.gold}`,
    boxShadow: `0 0 0 1px ${theme.blush}66`,
    borderRadius: 12,
    padding: 0,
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
              data-testid="guide-toggle"
              aria-expanded={guideOpen}
              aria-label="Guide"
              onClick={() => { setGuideOpen((open) => !open); demoAudio.click(); }}
              style={{ ...button, minHeight: 36, borderRadius: 999, padding: '4px 10px', color: theme.goldBright }}
            >
              ? Guide
            </button>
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
          <button type="button" data-testid="username-pill" style={{ ...button, minHeight: 36, borderRadius: 999, padding: '3px 10px', color: theme.goldBright }} onClick={() => { props.onEditName(); demoAudio.click(); }}>{props.displayName || 'Pick username'}</button>
          <span data-testid="player-level" style={{ border: `1px solid ${theme.gold}`, borderRadius: 999, padding: '3px 10px', background: `${theme.black}cc`, color: theme.goldBright }}>Level {progress.level}</span>
          <span data-testid="player-planet" style={{ color: theme.ivory }}>{planet.name}</span>
          <span data-testid="xp-bar" style={{ flex: '1 1 120px', minWidth: 120, height: 8, borderRadius: 999, background: '#1a1612', border: `1px solid ${theme.gold}66`, overflow: 'hidden' }}>
            <span style={{ display: 'block', width: `${Math.round(progress.ratio * 100)}%`, height: '100%', background: theme.gold }} />
          </span>
          <span data-testid="xp-label" style={{ fontSize: 11 }}>{progress.need ? `${progress.into}/${progress.need} XP to next planet` : `${progress.xp} XP · citadel open`}</span>
          <button type="button" data-testid="planet-toggle" style={{ ...button, minHeight: 36 }} onClick={() => { props.onTogglePlanets(); demoAudio.click(); }}>Planets</button>
          <button type="button" data-testid="players-toggle" style={{ ...button, minHeight: 36 }} onClick={() => { props.onTogglePlayers(); demoAudio.click(); }}>Live players ({Math.max(1, props.planetCounts[props.planet] ?? props.livePlayers.length + 1)})</button>
        </div>
        <div data-testid="disclaimer" style={{ color: theme.ivory, fontSize: 10, lineHeight: 1.3, marginTop: 4, padding: '3px 8px', borderRadius: 8, background: `${theme.black}cc`, display: 'inline-block', maxWidth: '100%' }}>
          Gold Coins are for entertainment. Sweeps Coins are promotional entries. Lounge credits stay separate. No purchase necessary.
        </div>
        {props.qualityNotice ? <div data-testid="quality-notice" style={{ color: theme.gold, fontSize: 10 }}>{props.qualityNotice}</div> : null}
        <div data-testid="menu-panel" style={{ display: menuOpen ? 'block' : 'none', marginTop: 6, maxHeight: '80vh', overflow: 'auto', borderRadius: 12, border: `1px solid ${theme.gold}66`, background: `${theme.black}f2`, pointerEvents: 'auto' }}>
        <DrawerHeader title="Menu" testId="menu-close" onClose={() => setMenuOpen(false)} />
        <div style={{ padding: 8 }}>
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
        </div>
        <span data-testid="player-pos" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden' }}>{props.pos.x.toFixed(2)},{props.pos.z.toFixed(2)}</span>
        <span data-testid="district-signature" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden' }}>{props.districtSignature}</span>
        <span data-testid="avatar-applied" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden' }}>{props.avatar.outfit}</span>
      </div>

      {drawerOpen && <div data-testid="hud-backdrop" onClick={closeDrawers} style={{ position: 'fixed', inset: 0, zIndex: 28, background: '#0b0b1066', pointerEvents: 'auto' }} />}

      {searchOpen && (
        <div data-testid="search-panel" style={panel}>
          <DrawerHeader title="Search the ring" testId="search-close" onClose={() => setSearchOpen(false)} />
          <div style={{ padding: 10, display: 'grid', gap: 8 }}>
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
        </div>
      )}

      {userOpen && (
        <UserPanel
          style={panel}
          displayName={props.displayName}
          onDisplayName={props.onDisplayName}
          credits={props.credits}
          avatarOpen={() => { setAvatarOpen(true); setUserOpen(false); }}
          onClose={() => setUserOpen(false)}
          field={field}
          button={button}
          homov={props.homov}
          paste={paste}
          setPaste={setPaste}
        />
      )}

      {avatarOpen && (
        <div data-testid="avatar-panel" style={panel}>
          <DrawerHeader title="Avatar" testId="avatar-close" onClose={() => setAvatarOpen(false)} />
          <div style={{ padding: 10, display: 'grid', gap: 8 }}>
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
          <button type="button" data-testid="avatar-done" style={{ ...button, background: theme.gold, color: theme.black, fontWeight: 700 }} onClick={() => { setAvatarOpen(false); demoAudio.click(); }}>Done</button>
          </div>
        </div>
      )}

      {props.planetsOpen && (
        <div data-testid="planet-panel" style={panel}>
          <DrawerHeader title="Planet selector" testId="planet-close" onClose={props.onTogglePlanets} />
          <div style={{ padding: 10, display: 'grid', gap: 8 }}>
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
        </div>
      )}

      {props.playersOpen && (
        <div data-testid="players-panel" style={panel}>
          <DrawerHeader title="Live online players" testId="players-close" onClose={props.onTogglePlayers} />
          <div style={{ padding: 10, display: 'grid', gap: 8 }}>
          <span style={{ fontSize: 11 }}>Real guests currently heartbeating on this planet. You are counted as live. Challenges stay on other players.</span>
          <div data-testid="live-player-you" style={{ display: 'flex', justifyContent: 'space-between', gap: 8, borderTop: `1px solid ${theme.gold}33`, paddingTop: 6 }}>
            <span>
              <strong>You (online)</strong>
              <span style={{ display: 'block', fontSize: 11 }}>{props.displayName || 'Guest'} · Level {progress.level}</span>
            </span>
          </div>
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

      <div
        data-testid="guide-root"
        style={{
          position: 'fixed',
          top: 'max(78px, calc(env(safe-area-inset-top) + 70px))',
          right: 8,
          zIndex: 36,
          pointerEvents: 'auto',
          display: 'grid',
          justifyItems: 'end',
          gap: 8,
        }}
      >
        {guideOpen && (
          <div
            data-testid="guide-panel"
            style={{
              width: 'min(280px, calc(100vw - 24px))',
              background: '#0b0b10f2',
              border: `1px solid ${theme.gold}`,
              borderRadius: 14,
              color: theme.ivory,
              boxShadow: '0 12px 28px #000a',
              animation: 'guideDrop 0.22s ease',
              maxHeight: '80vh',
              overflow: 'auto',
              padding: 0,
            }}
          >
            <DrawerHeader title="Guide" testId="guide-close" onClose={() => setGuideOpen(false)} />
            <div style={{ padding: 10 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
              {GUIDE_TOPICS.map((topic) => (
                <button
                  key={topic.id}
                  type="button"
                  data-testid={`guide-topic-${topic.id}`}
                  aria-pressed={guideTopic === topic.id}
                  onClick={() => { setGuideTopic(topic.id); demoAudio.click(); }}
                  style={{
                    ...button,
                    minHeight: 30,
                    borderRadius: 999,
                    padding: '3px 8px',
                    fontSize: 11,
                    color: guideTopic === topic.id ? theme.black : theme.goldBright,
                    background: guideTopic === topic.id ? theme.gold : `${theme.black}cc`,
                  }}
                >
                  {topic.label}
                </button>
              ))}
            </div>
            <b style={{ color: theme.gold, display: 'block', marginBottom: 4 }}>{GUIDE_TOPICS.find((topic) => topic.id === guideTopic)?.title}</b>
            <p style={{ margin: 0, fontSize: 12, lineHeight: 1.4 }}>{GUIDE_TOPICS.find((topic) => topic.id === guideTopic)?.body}</p>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

function DrawerHeader({ title, testId, onClose }: { title: string; testId: string; onClose: () => void }) {
  return (
    <div style={{ position: 'sticky', top: 0, zIndex: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, padding: '8px 10px', background: '#0b0b10', borderBottom: `1px solid ${theme.gold}66` }}>
      <b style={{ color: theme.gold }}>{title}</b>
      <button
        type="button"
        data-testid={testId}
        aria-label={`Close ${title}`}
        onClick={() => { demoAudio.click(); onClose(); }}
        style={{
          position: 'sticky',
          top: 0,
          minHeight: 36,
          minWidth: 36,
          borderRadius: 999,
          border: `1px solid ${theme.gold}`,
          background: theme.gold,
          color: theme.black,
          fontWeight: 800,
          fontSize: 16,
          lineHeight: 1,
        }}
      >
        ✕
      </button>
    </div>
  );
}

function UserPanel({
  style,
  displayName,
  onDisplayName,
  credits,
  avatarOpen,
  onClose,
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
  onClose: () => void;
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
      <DrawerHeader title="User" testId="user-close" onClose={onClose} />
      <div style={{ padding: 10, display: 'grid', gap: 8 }}>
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
    </div>
  );
}
