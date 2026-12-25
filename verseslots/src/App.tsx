import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Scene, type NavGoal, type Other } from './components/Scene';
import { TouchJoystick } from './components/TouchJoystick';
import { LookPad } from './components/LookPad';
import { Hud, useLandscape } from './components/Hud';
import { Interior, MembersBooth, FadeVeil } from './components/Interior';
import { Bingo } from './components/Bingo';
import { LegalChrome } from './components/casino/LegalChrome';
const CasinoFloor = lazy(() => import('./components/casino/CasinoFloor').then((mod) => ({ default: mod.CasinoFloor })));
const SlotsLobby = lazy(() => import('./components/casino/SlotsLobby').then((mod) => ({ default: mod.SlotsLobby })));
import { SweepProvider, useSweep } from './components/casino/SweepProvider';
import { ThemedSlot } from './components/ThemedSlot';
import { DressUp, DanceFloor } from './components/Activities';
import { machineById } from './lib/themedSlots';
import { BUILDINGS } from './lib/buildings';
import { GOLDEN_HOUR_ID, HOMOGAP_SHOP_URL } from './lib/shops';
import { acceptWinEvent, MAX_PLAY_PAYOUT, type SafeWin } from './lib/winEvent';
import { useGeolocation } from './hooks/useGeolocation';
import { DEFAULT_LAYOUT, isLayoutKey, layoutName, type AreaMode, type LayoutKey } from './lib/area';
import type { AvatarStyle } from './lib/avatarStyle';
import {
  DEMO_STORAGE_KEY,
  STARTING_CREDITS,
  clearDemoState,
  defaultDemoState,
  readDemoState,
  writeDemoState,
} from './lib/demoState';
import { buildDistrict, districtSignature, nearestEnterable, storeById, SPAWN } from './lib/district';
import { lookInput } from './lib/lookInput';
import { demoAudio } from './lib/audio';
import { QUALITY_STORAGE_KEY, autoQualityEnabled, browserHints, declineQuality, inclineQuality, initialAdaptive, loadQualityId, lockAdaptive, preferQuality, qualityNotice, qualitySettings, scaledDpr, writeQualityId, type QualityId, type QualitySettings } from './lib/quality';
import { theme } from './lib/theme';
import { useHomov } from './hooks/useHomov';
import { MULTIPLAYER, RoomProvider, useBroadcastEvent, useEventListener, useMyPresence, useOthers, useStatus, type Presence } from './liveblocks';
import { useOnlineWorld } from './hooks/useOnlineWorld';
import { DuelArena, IncomingChallengeModal } from './components/DuelArena';
import { canEnterPlanet, type PlanetId } from './lib/planets';
import {
  XP_DAILY_CHALLENGE,
  XP_PER_SPIN,
  addXp,
  defaultProgress,
  duelXpFor,
  levelFromXp,
  readPlayerId,
  readProgress,
  writeProgress,
  type ProgressState,
} from './lib/progression';
import type { LivePlayer } from './lib/online';

const OFFLINE_HOLD_MS = 20_000;

const randomMe = (): Presence => ({
  x: SPAWN.x,
  z: SPAWN.z,
  color: `hsl(${Math.floor(Math.random() * 360)},70%,60%)`,
  name: `Guest${Math.floor(Math.random() * 1000)}`,
  status: 'active',
});
type Win = SafeWin & { t: number };
type Activity = null | 'slot' | 'booth' | 'bingo' | 'pride' | 'leather' | 'diva' | 'dress' | 'dance' | 'casino' | 'slots';

function buildingName(id: string) {
  return BUILDINGS.find((b) => b.id === id)?.name ?? id;
}

function coercePresence(raw: unknown): Presence | null {
  if (!raw || typeof raw !== 'object') return null;
  const p = raw as Record<string, unknown>;
  if (typeof p.name !== 'string') return null;
  const name = p.name.trim().slice(0, 24);
  if (!name) return null;
  if (typeof p.x !== 'number' || !Number.isFinite(p.x)) return null;
  if (typeof p.z !== 'number' || !Number.isFinite(p.z)) return null;
  const status = p.status === 'idle' || p.status === 'offline' || p.status === 'active' ? p.status : 'active';
  const color = typeof p.color === 'string' && p.color.length > 0 ? p.color.slice(0, 32) : '#888';
  return {
    x: Math.min(20, Math.max(-20, p.x)),
    z: Math.min(20, Math.max(-20, p.z)),
    color,
    name,
    status,
  };
}

function useRecentOthers(): Other[] {
  const connections = useOthers();
  const live = useMemo(() => {
    const list: Other[] = [];
    for (const o of connections) {
      const presence = coercePresence(o.presence);
      if (presence) list.push({ ...presence, id: o.connectionId });
    }
    return list;
  }, [connections]);

  const prev = useRef<Map<number | string, Presence>>(new Map());
  const [ghosts, setGhosts] = useState<Array<Other & { until: number }>>([]);

  useEffect(() => {
    const ids = new Set(live.map((o) => o.id));
    const now = Date.now();
    const previous = prev.current;
    const snapshot = new Map<number | string, Presence>();
    for (const o of live) snapshot.set(o.id, o);
    prev.current = snapshot;
    setGhosts((existing) => {
      let changed = false;
      const next = existing.filter((g) => {
        const keep = g.until > now && !ids.has(g.id);
        if (!keep) changed = true;
        return keep;
      });
      for (const [id, presence] of previous) {
        if (!ids.has(id) && !next.some((g) => g.id === id)) {
          next.push({ ...presence, id, status: 'offline', until: now + OFFLINE_HOLD_MS });
          changed = true;
        }
      }
      return changed ? next : existing;
    });
  }, [live]);

  useEffect(() => {
    if (ghosts.length === 0) return;
    const delay = Math.max(0, Math.min(...ghosts.map((g) => g.until)) - Date.now());
    const t = window.setTimeout(() => {
      const now = Date.now();
      setGhosts((existing) => existing.filter((g) => g.until > now));
    }, delay + 30);
    return () => clearTimeout(t);
  }, [ghosts]);

  return useMemo(() => {
    const ids = new Set(live.map((o) => o.id));
    return [
      ...live,
      ...ghosts.filter((g) => !ids.has(g.id)).map((g) => ({
        id: g.id, x: g.x, z: g.z, color: g.color, name: g.name, status: 'offline' as const,
      })),
    ];
  }, [live, ghosts]);
}

function useIdle(setMe: (p: Partial<Presence>) => void) {
  useEffect(() => {
    let t: number;
    const reset = () => { clearTimeout(t); t = window.setTimeout(() => setMe({ status: 'idle' }), 30000); };
    reset();
    addEventListener('keydown', reset);
    addEventListener('pointerdown', reset);
    return () => { clearTimeout(t); removeEventListener('keydown', reset); removeEventListener('pointerdown', reset); };
  }, [setMe]);
}

function useWins() {
  const [wins, setWins] = useState<Win[]>([]);
  const pushWin = useCallback((w: SafeWin) => setWins((p) => [{ ...w, t: Date.now() + Math.random() }, ...p].slice(0, 8)), []);
  return { wins, pushWin };
}

function Game({ me, setMe, others, broadcast, wins, pushWin, online }: {
  me: Presence;
  setMe: (p: Partial<Presence>) => void;
  others: Other[];
  broadcast: (w: SafeWin) => void;
  wins: Win[];
  pushWin: (w: SafeWin) => void;
  online: string;
}) {
  const sweep = useSweep();
  const boot = useRef(readDemoState(typeof localStorage === 'undefined' ? null : localStorage)).current;
  const geo = useGeolocation();
  const landscape = useLandscape();
  const [credits, setCredits] = useState(boot.credits);
  const [layoutKey, setLayoutKey] = useState<LayoutKey>(boot.layoutKey);
  const [avatar, setAvatar] = useState<AvatarStyle>(boot.avatar);
  const [openId, setOpenId] = useState<string | null>(null);
  // One in-shop activity at a time. Flow: plaza -> shop interior (openId) -> activity -> back to interior -> plaza.
  const [activity, setActivity] = useState<Activity>(null);
  const [casinoTab, setCasinoTab] = useState<'slots' | 'penny' | 'comedy' | 'bingo'>('slots');
  const [tourOpen, setTourOpen] = useState(() => {
    try { return localStorage.getItem('homoverse.tour.v1') !== 'done'; } catch { return true; }
  });
  const standalone = typeof window !== 'undefined' && (window.matchMedia('(display-mode: standalone)').matches || Boolean((navigator as Navigator & { standalone?: boolean }).standalone));
  const [fading, setFading] = useState(false);
  const [displayName, setDisplayName] = useState(boot.displayName);
  const [nameDraft, setNameDraft] = useState(boot.displayName);
  const [namePrompt, setNamePrompt] = useState(!boot.displayName.trim());
  const [profile, setProfile] = useState<LivePlayer | null>(null);
  const [muted, setMuted] = useState(demoAudio.muted);
  const [adaptive, setAdaptive] = useState(() => initialAdaptive(loadQualityId(
    typeof localStorage === 'undefined' ? null : localStorage.getItem(QUALITY_STORAGE_KEY),
    browserHints(),
  )));
  const settings = qualitySettings(adaptive.effective, browserHints());
  const quality: QualitySettings = { ...settings, dpr: scaledDpr(settings.dpr, adaptive.dprScale) };
  const autoQuality = autoQualityEnabled();
  const [nav, setNav] = useState<NavGoal>(null);
  const playerId = useRef(readPlayerId(typeof localStorage === 'undefined' ? null : localStorage)).current;
  const [progress, setProgress] = useState<ProgressState>(() => readProgress(typeof localStorage === 'undefined' ? null : localStorage));
  const [playersOpen, setPlayersOpen] = useState(false);
  const [planetsOpen, setPlanetsOpen] = useState(false);
  const [dismissedDuel, setDismissedDuel] = useState<string | null>(null);
  const lastBets = useRef(0);
  const betsReady = useRef(false);
  const claimedReady = useRef(false);
  const epoch = useRef(0);
  const [epochTick, setEpochTick] = useState(0);
  const homov = useHomov();
  useIdle(setMe);

  useEffect(() => {
    writeDemoState(typeof localStorage === 'undefined' ? null : localStorage, { credits, layoutKey, avatar, displayName });
  }, [credits, layoutKey, avatar, displayName]);

  useEffect(() => {
    writeProgress(typeof localStorage === 'undefined' ? null : localStorage, progress);
  }, [progress]);

  useEffect(() => demoAudio.onMute(setMuted), []);
  useEffect(() => {
    const bootAudio = () => { void demoAudio.start(); };
    addEventListener('pointerdown', bootAudio, { once: true });
    addEventListener('keydown', bootAudio, { once: true });
    return () => {
      removeEventListener('pointerdown', bootAudio);
      removeEventListener('keydown', bootAudio);
    };
  }, []);
  useEffect(() => {
    if (displayName) setMe({ name: displayName.slice(0, 24) });
  }, [displayName, setMe]);

  useEffect(() => {
    if (sweep.ready) sweep.setPlayerName(displayName);
  }, [displayName, sweep.ready]);

  const areaMode: AreaMode = geo.cell ? 'gps' : layoutKey === DEFAULT_LAYOUT ? 'default' : 'manual';
  const district = useMemo(
    () => buildDistrict(geo.cell ? geo.cell.seed : layoutKey, geo.cell ? 'Coarse-area procedural district' : layoutName(layoutKey)),
    [geo.cell, layoutKey],
  );
  const near = useMemo(() => nearestEnterable(me.x, me.z, district), [me.x, me.z, district]);
  const openStore = district.storefronts.find((store) => store.id === openId && store.enterable) ?? null;
  const memberUnlocked = homov.verified && homov.member;
  const rank = memberUnlocked ? homov.rank.id : 'guest';
  useEffect(() => {
    const lounge = storeById(district, GOLDEN_HOUR_ID);
    if (!lounge) return;
    const nearLounge = Math.hypot(me.x - lounge.interactX, me.z - lounge.interactZ) < 5;
    demoAudio.setNearLounge(nearLounge);
  }, [district, me.x, me.z]);

  useEffect(() => {
    closeAll();
  }, [district.seed]);

  const closeAll = () => {
    setOpenId(null);
    setActivity(null);
  };

  const fadeTo = (work: () => void) => {
    setFading(true);
    window.setTimeout(() => {
      work();
      window.setTimeout(() => setFading(false), 80);
    }, 420);
  };

  const goToStore = (id: string, mode: 'walk' | 'jump') => {
    const store = storeById(district, id);
    if (!store) return;
    const dx = store.x - store.interactX;
    const dz = store.z - store.interactZ;
    const yaw = Math.atan2(dx, dz);
    setNav({ x: store.interactX, z: store.interactZ, mode, yaw });
  };

  const onWin = (machineId: string, amount: number) => {
    const building = BUILDINGS.find((b) => b.id === machineId);
    if (!building || !Number.isInteger(amount) || amount < 1 || amount > MAX_PLAY_PAYOUT) return;
    const w = { name: me.name.slice(0, 24), machine: building.id, amount };
    pushWin(w);
    broadcast(w);
  };

  const grantXp = (amount: number) => setProgress((current) => addXp(current, amount));
  const spend = () => {
    setCredits((c) => Math.max(0, c - 1));
    grantXp(XP_PER_SPIN);
  };
  const payout = (amount: number) => {
    if (!Number.isInteger(amount) || amount < 1 || amount > MAX_PLAY_PAYOUT) return;
    setCredits((c) => c + amount);
    if (openStore?.playable) onWin(openStore.id, amount);
  };

  useEffect(() => {
    const bets = sweep.snap?.bets.length ?? 0;
    if (betsReady.current && bets > lastBets.current) grantXp(XP_PER_SPIN * (bets - lastBets.current));
    lastBets.current = bets;
    betsReady.current = Boolean(sweep.snap);
    const claimed = sweep.snap?.challenges.items.filter((item) => item.claimed).map((item) => item.id) ?? [];
    if (claimedReady.current) {
      for (const id of claimed) {
        setProgress((current) => {
          if (current.awardedChallenges.includes(id)) return current;
          return { ...addXp(current, XP_DAILY_CHALLENGE), awardedChallenges: [...current.awardedChallenges, id] };
        });
      }
    }
    claimedReady.current = Boolean(sweep.snap);
  }, [sweep.snap]);

  const reset = () => {
    epoch.current += 1;
    setEpochTick(epoch.current);
    clearDemoState(typeof localStorage === 'undefined' ? null : localStorage);
    geo.forget();
    const fresh = defaultDemoState();
    setCredits(fresh.credits);
    setAvatar(fresh.avatar);
    setLayoutKey(fresh.layoutKey);
    closeAll();
    setDisplayName(fresh.displayName);
    setMe({ x: SPAWN.x, z: SPAWN.z, status: 'active', name: randomMe().name });
    setProgress(defaultProgress());
    sweep.reset();
  };

  const chooseLayout = (key: LayoutKey) => {
    if (!isLayoutKey(key)) return;
    geo.forget();
    setLayoutKey(key);
    closeAll();
  };

  const liveName = displayName || me.name;
  const world = useOnlineWorld({
    playerId,
    name: liveName,
    x: me.x,
    z: me.z,
    color: me.color,
    planet: progress.planet,
    xp: progress.xp,
    level: levelFromXp(progress.xp),
    status: activity === 'slots' || activity === 'casino' || activity === 'slot' ? 'playing' : me.status === 'idle' ? 'idle' : 'active',
  });
  const liveOthers: Other[] = world.players.map((player) => ({
    id: player.id,
    x: player.x,
    z: player.z,
    color: player.color,
    name: player.name,
    status: player.status === 'idle' ? 'idle' : 'active',
    liveStatus: player.status,
    level: player.level,
    xp: player.xp,
    planet: player.planet,
  }));
  const visibleOthers = liveOthers.length > 0 ? liveOthers : others;

  useEffect(() => {
    const duel = world.active ?? world.recent.find((item) => item.status === 'complete' && (item.challenger.id === playerId || item.opponent.id === playerId));
    if (!duel || duel.status !== 'complete' || !duel.winnerId) return;
    setProgress((current) => {
      if (current.awardedDuels.includes(duel.id)) return current;
      return { ...addXp(current, duelXpFor(duel.winnerId, playerId)), awardedDuels: [...current.awardedDuels, duel.id] };
    });
  }, [world.active, world.recent, playerId]);

  const travel = (id: PlanetId) => {
    if (!canEnterPlanet(levelFromXp(progress.xp), id)) return;
    setProgress((current) => ({ ...current, planet: id }));
    setPlanetsOpen(false);
    closeAll();
    setMe({ x: SPAWN.x, z: SPAWN.z });
  };

  const sendChallenge = (player: LivePlayer) => {
    void world.challenge(player);
    setPlayersOpen(false);
  };

  const here = visibleOthers.filter((o) => o.status !== 'offline').length + 1;
  const completedDuel = world.recent.find((duel) => duel.status === 'complete' && duel.id !== dismissedDuel && (duel.challenger.id === playerId || duel.opponent.id === playerId)) ?? null;
  const shownDuel = world.active ?? completedDuel;
  const overlayOpen = openStore != null || activity !== null || fading || Boolean(shownDuel) || world.incoming.length > 0 || namePrompt || Boolean(profile);

  const tagColor = !memberUnlocked ? undefined : rank === 'velvet' ? theme.mauve : rank === 'gold' ? theme.goldBright : theme.gold;

  return (
    <>
      <Scene
        me={me}
        setMe={setMe}
        others={visibleOthers}
        planetId={progress.planet}
        district={district}
        avatar={avatar}
        locked={overlayOpen}
        hotId={openStore?.id ?? near?.id ?? null}
        nav={nav}
        onArrived={() => setNav(null)}
        memberBadge={memberUnlocked}
        tagColor={tagColor}
        rank={rank}
        displayName={displayName || me.name}
        playerLevel={levelFromXp(progress.xp)}
        onSelectPlayer={(other) => {
          const live = world.players.find((player) => player.id === other.id);
          if (live) setProfile(live);
        }}
        quality={quality}
        autoQuality={autoQuality}
        onQualityDecline={() => setAdaptive((s) => declineQuality(s))}
        onQualityIncline={() => setAdaptive((s) => inclineQuality(s))}
        onQualityFallback={() => setAdaptive((s) => lockAdaptive(s))}
      />
      {!overlayOpen && <LookPad />}
      {!overlayOpen && (
        <TouchJoystick
          disabled={false}
          size={landscape ? 92 : 112}
          onDuel={() => { setPlayersOpen(true); setPlanetsOpen(false); }}
          onSlots={() => setActivity('slots')}
          onShop={() => { window.open(HOMOGAP_SHOP_URL, '_blank', 'noopener,noreferrer'); }}
        />
      )}
      <Hud
        online={world.online === 'online' ? 'online' : online}
        here={here}
        credits={credits}
        pos={{ x: me.x, z: me.z }}
        layoutKey={layoutKey}
        onLayout={chooseLayout}
        areaMode={areaMode}
        geoStatus={geo.status}
        geoFailure={geo.failure}
        onLocate={geo.request}
        avatar={avatar}
        onAvatar={setAvatar}
        districtSignature={districtSignature(district)}
        movementLocked={overlayOpen}
        nearName={near?.name ?? null}
        nearEnterable={Boolean(near)}
        slotOpen={activity === 'slot'}
        onEnterShop={() => { if (near) fadeTo(() => setOpenId(near.id)); }}
        onCloseSlot={() => setActivity(null)}
        epoch={epochTick}
        onSpend={spend}
        onPayout={payout}
        wins={wins.map((w) => ({ ...w, machine: buildingName(w.machine) }))}
        onReset={reset}
        muted={muted}
        onMute={() => demoAudio.toggle()}
        displayName={displayName}
        onDisplayName={setDisplayName}
        onEditName={() => { setNameDraft(displayName); setNamePrompt(true); }}
        onWalkTo={(id) => goToStore(id, 'walk')}
        onJumpTo={(id) => goToStore(id, 'jump')}
        homov={homov}
        onPennyLounge={() => { setCasinoTab('penny'); setActivity('casino'); }}
        vipLabel={memberUnlocked ? 'HOMO Black Card VIP' : standalone ? 'Home Screen VIP' : null}
        quality={quality}
        preferredQuality={adaptive.preferred}
        qualityNotice={qualityNotice(adaptive)}
        onQuality={(id) => {
          setAdaptive((s) => preferQuality(s, id));
          writeQualityId(typeof localStorage === 'undefined' ? null : localStorage, id);
        }}
        xp={progress.xp}
        planet={progress.planet}
        planetCounts={world.counts}
        livePlayers={world.players}
        nearbyPlayers={world.nearby.map((row) => row.player)}
        playersOpen={playersOpen}
        planetsOpen={planetsOpen}
        onTogglePlayers={() => { setPlayersOpen((open) => !open); setPlanetsOpen(false); }}
        onTogglePlanets={() => { setPlanetsOpen((open) => !open); setPlayersOpen(false); }}
        onPlanet={travel}
        onChallenge={sendChallenge}
      />
      {openStore && activity === null && (
        <Interior
          shopId={openStore.id}
          shopName={openStore.name}
          rank={rank}
          member={memberUnlocked}
          onExit={() => fadeTo(() => {
            const door = storeById(district, openStore.id);
            setOpenId(null);
            if (door) {
              setMe({ x: door.interactX, z: door.interactZ });
              lookInput.yaw = Math.atan2(door.x - door.interactX, door.z - door.interactZ);
            }
          })}
          onPlay={() => setActivity('slots')}
          onBooth={() => { if (memberUnlocked) setActivity('booth'); }}
          onPlayBingo={() => setActivity('bingo')}
          onPlayThemed={(id) => setActivity(id)}
          onSlots={() => setActivity('slots')}
          onDressUp={() => setActivity('dress')}
          onDance={() => setActivity('dance')}
          onCasino={() => { setCasinoTab(openId === 'penny-lounge' ? 'penny' : openId === 'comedy-corner' ? 'comedy' : openId === 'bingo-lounge' ? 'bingo' : 'slots'); setActivity('casino'); }}
          onPortal={() => { setOpenId(null); setPlanetsOpen(true); }}
          onArena={() => { setOpenId(null); setPlayersOpen(true); }}
        />
      )}
      {activity === 'booth' && <MembersBooth rank={rank} onExit={() => setActivity(null)} />}
      {activity === 'bingo' && (
        <Bingo
          rank={rank}
          verified={memberUnlocked}
          onClose={() => setActivity(null)}
          onReward={(amount) => {
            if (Number.isInteger(amount) && amount > 0) setCredits((c) => c + amount);
          }}
        />
      )}
      {(activity === 'pride' || activity === 'leather' || activity === 'diva') && machineById(activity) && (
        <ThemedSlot
          machine={machineById(activity)!}
          credits={credits}
          epoch={epochTick}
          fx={quality.id === 'high' ? 'full' : quality.id === 'medium' ? 'lite' : 'lite'}
          onSpend={spend}
          onPayout={payout}
          onClose={() => setActivity(null)}
        />
      )}
      {activity === 'dress' && <DressUp avatar={avatar} onAvatar={setAvatar} onClose={() => setActivity(null)} />}
      {activity === 'dance' && <DanceFloor reducedFx={quality.id === 'low'} onClose={() => setActivity(null)} />}
      {activity === 'casino' && (
        <Suspense fallback={<div data-testid="casino-loading" style={{ position: 'fixed', inset: 0, zIndex: 55, background: '#0B0B10', color: '#E0C36A', padding: '56px 24px 72px', letterSpacing: 1 }}>Opening The Vault…</div>}>
          <CasinoFloor startTab={casinoTab} onClose={() => setActivity(null)} />
        </Suspense>
      )}
      {activity === 'slots' && (
        <Suspense fallback={<div data-testid="slots-loading" style={{ position: 'fixed', inset: 0, zIndex: 58, background: '#0B0B10', color: '#E0C36A', padding: '56px 24px 72px' }}>Opening the slots floor…</div>}>
          <SlotsLobby onClose={() => setActivity(null)} />
        </Suspense>
      )}
      {world.incoming[0] && !world.active && (
        <IncomingChallengeModal
          fromName={world.incoming[0].fromName}
          onAccept={() => { void world.respond(world.incoming[0].id, true); }}
          onDecline={() => { void world.respond(world.incoming[0].id, false); }}
        />
      )}
      {shownDuel && (
        <DuelArena
          duel={shownDuel}
          playerId={playerId}
          onSpin={async () => {
            if (world.active) await world.spin(world.active.id);
          }}
          onClose={() => setDismissedDuel(shownDuel.id)}
        />
      )}
      {namePrompt && (
        <div data-testid="username-prompt" style={{ position: 'fixed', inset: 0, zIndex: 82, background: '#0B0B10cc', display: 'grid', placeItems: 'center', padding: 16 }}>
          <form
            style={{ width: 'min(420px, 100%)', background: '#0B0B10', border: '1px solid #C9A45B', borderRadius: 16, padding: 16, color: '#F4EEE2', display: 'grid', gap: 10 }}
            onSubmit={(event) => {
              event.preventDefault();
              const next = nameDraft.trim().slice(0, 24);
              if (next.length < 2) return;
              setDisplayName(next);
              setNamePrompt(false);
            }}
          >
            <b style={{ color: '#E0C36A' }}>Pick your HOMOVERSE username</b>
            <p style={{ margin: 0 }}>This name floats over your avatar and syncs to live players. You can edit it anytime from the HUD.</p>
            <input data-testid="username-input" value={nameDraft} maxLength={24} placeholder="Your name" onChange={(event) => setNameDraft(event.target.value)} style={{ minHeight: 44, borderRadius: 10, border: '1px solid #C9A45B', background: '#14120e', color: '#F4EEE2', padding: '8px 12px' }} />
            <button type="submit" data-testid="username-save" style={{ minHeight: 44, borderRadius: 10, border: '1px solid #C9A45B', background: '#E0C36A', color: '#0B0B10', fontWeight: 700 }}>Save &amp; Play</button>
          </form>
        </div>
      )}
      {profile && (
        <div data-testid="player-profile" style={{ position: 'fixed', inset: 0, zIndex: 76, background: '#0B0B10aa', display: 'grid', placeItems: 'center', padding: 16 }} onClick={() => setProfile(null)}>
          <div style={{ width: 'min(380px, 100%)', background: '#0B0B10', border: '1px solid #C9A45B', borderRadius: 16, padding: 16, color: '#F4EEE2', display: 'grid', gap: 8 }} onClick={(event) => event.stopPropagation()}>
            <b style={{ color: '#E0C36A' }}>{profile.name}</b>
            <div>Level {profile.level} · {profile.xp} XP</div>
            <div>Planet {profile.planet}</div>
            <div>Status {profile.status === 'playing' ? 'Playing' : profile.status === 'idle' ? 'Idle' : 'Active'}</div>
            <button type="button" data-testid="profile-challenge" style={{ minHeight: 44, borderRadius: 10, border: '1px solid #C9A45B', background: '#E0C36A', color: '#0B0B10', fontWeight: 700 }} onClick={() => { sendChallenge(profile); setProfile(null); }}>Challenge to 1v1 Slot Duel</button>
            <button type="button" data-testid="profile-close" style={{ minHeight: 40, borderRadius: 10, border: '1px solid #C9A45B', background: '#14120e', color: '#F4EEE2' }} onClick={() => setProfile(null)}>Close</button>
          </div>
        </div>
      )}
      {tourOpen && !namePrompt && (
        <div data-testid="welcome-tour" style={{ position: 'fixed', inset: 0, zIndex: 80, background: '#0B0B10cc', display: 'grid', placeItems: 'center', padding: 16 }}>
          <div style={{ width: 'min(420px, 100%)', background: '#0B0B10', border: '1px solid #C9A45B', borderRadius: 16, padding: 16, color: '#F4EEE2' }}>
            <b style={{ color: '#E0C36A' }}>Welcome to HOMOVERSE</b>
            <p>Walk the plaza, open The Vault, and try the 1¢ Penny Lounge. Guest play stays open. Wallet, Google, and Apple stay optional.</p>
            <button type="button" data-testid="tour-done" onClick={() => { try { localStorage.setItem('homoverse.tour.v1', 'done'); } catch { /* private */ } setTourOpen(false); }}>Start walking</button>
          </div>
        </div>
      )}
      <FadeVeil on={fading} />
    </>
  );
}

function Multiplayer() {
  const [me, update] = useMyPresence();
  const others = useRecentOthers();
  const broadcast = useBroadcastEvent();
  const status = useStatus();
  const { wins, pushWin } = useWins();
  const lastWinAt = useRef(new Map<number, number>());
  useEventListener(({ event, connectionId }) => {
    const win = acceptWinEvent(event, connectionId, lastWinAt.current);
    if (win) pushWin(win);
  });
  const setMe = useCallback((p: Partial<Presence>) => update(p), [update]);
  return <Game me={me} setMe={setMe} others={others} wins={wins} pushWin={pushWin} broadcast={(w) => broadcast({ type: 'win', ...w })} online={status === 'connected' ? 'online' : status} />;
}

function Solo() {
  const [me, set] = useState(randomMe);
  const setMe = useCallback((p: Partial<Presence>) => set((m) => ({ ...m, ...p })), []);
  const { wins, pushWin } = useWins();
  return <Game me={me} setMe={setMe} others={[]} wins={wins} pushWin={pushWin} broadcast={() => {}} online="solo, no Liveblocks key" />;
}

export default function App() {
  const game = !MULTIPLAYER
    ? <Solo />
    : <RoomProvider id="verseslots-mall-1" initialPresence={randomMe()}><Multiplayer /></RoomProvider>;
  return (
    <SweepProvider>
      {game}
      <LegalChrome />
    </SweepProvider>
  );
}

export { DEMO_STORAGE_KEY, STARTING_CREDITS };
