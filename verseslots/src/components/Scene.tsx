import { useEffect, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, SoftShadows } from '@react-three/drei';
import { ACESFilmicToneMapping, AgXToneMapping, PCFSoftShadowMap, Raycaster, Vector3, type Object3D } from 'three';
import { SceneEffects } from './SceneEffects';
import { AdaptiveQuality } from './AdaptiveQuality';
import { hdriUrl } from '../lib/pbr';
import { type QualitySettings } from '../lib/quality';
import { Avatar } from './Avatar';
import { DistrictView } from './DistrictView';
import type { AvatarStyle } from '../lib/avatarStyle';
import { sanitizeAvatar } from '../lib/avatarStyle';
import {
  AVATAR_RADIUS,
  SPAWN,
  WALK_SPEED,
  autopilotStep,
  blocked,
  frameStep,
  tryMove,
  wishVector,
  type District,
} from '../lib/district';
import { frameStats, tickFrameStats } from '../lib/frameStats';
import { lookInput } from '../lib/lookInput';
import { SPRINT_MULT, moveInput } from '../lib/moveInput';
import type { Presence } from '../liveblocks';
import { theme } from '../lib/theme';
import { GuestThought } from './Npc';
import type { HomovRankId } from '../lib/homov';
import type { PlanetDef } from '../lib/planets';
import { planetById } from '../lib/planets';

export type NavGoal = { x: number; z: number; mode: 'walk' | 'jump'; yaw: number } | null;

export type Other = Presence & { id: number | string; level?: number; xp?: number; planet?: string; liveStatus?: 'active' | 'idle' | 'playing' };
type Sim = { x: number; z: number };

type Props = {
  me: Presence;
  setMe: (p: Partial<Presence>) => void;
  others: Other[];
  district: District;
  avatar: AvatarStyle;
  locked: boolean;
  hotId: string | null;
  nav: NavGoal;
  onArrived: () => void;
  memberBadge?: boolean;
  tagColor?: string;
  rank: HomovRankId;
  displayName: string;
  playerLevel?: number;
  onSelectPlayer?: (player: Other) => void;
  quality: QualitySettings;
  autoQuality?: boolean;
  onQualityDecline?: () => void;
  onQualityIncline?: () => void;
  onQualityFallback?: () => void;
  planetId?: string;
};

function useKeys() {
  const keys = useRef<Record<string, boolean>>({});
  useEffect(() => {
    const down = (e: KeyboardEvent) => { keys.current[e.key.toLowerCase()] = true; };
    const up = (e: KeyboardEvent) => { keys.current[e.key.toLowerCase()] = false; };
    const clear = () => { keys.current = {}; };
    const onVis = () => { if (document.visibilityState === 'hidden') clear(); };
    addEventListener('keydown', down);
    addEventListener('keyup', up);
    addEventListener('blur', clear);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      removeEventListener('keydown', down);
      removeEventListener('keyup', up);
      removeEventListener('blur', clear);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);
  return keys;
}

function Mover({ setMe, sim, district, locked, nav, onArrived }: {
  setMe: Props['setMe'];
  sim: React.MutableRefObject<Sim>;
  district: District;
  locked: boolean;
  nav: NavGoal;
  onArrived: () => void;
}) {
  const keys = useKeys();
  const last = useRef(0);
  const vel = useRef({ x: 0, z: 0 });
  const stall = useRef(0);
  const lockedRef = useRef(locked);
  const navKey = nav ? `${nav.mode}:${nav.x}:${nav.z}` : '';
  lockedRef.current = locked;

  useEffect(() => {
    stall.current = 0;
  }, [navKey]);

  useEffect(() => {
    if (blocked(sim.current.x, sim.current.z, AVATAR_RADIUS, district.fountain)) {
      sim.current.x = SPAWN.x;
      sim.current.z = SPAWN.z;
      setMe({ x: SPAWN.x, z: SPAWN.z });
    }
  }, [district.seed, district.fountain, setMe, sim]);

  useFrame((_, dt) => {
    const stepDt = frameStep(dt);
    tickFrameStats(dt);
    frameStats.lastStep = stepDt;
    if (keys.current.q) lookInput.yaw += 1.5 * stepDt;
    if (keys.current.e) lookInput.yaw -= 1.5 * stepDt;

    if (!lockedRef.current && nav) {
      vel.current.x = 0;
      vel.current.z = 0;
      if (nav.mode === 'jump') {
        const landed = tryMove(nav.x, nav.z, 0, 0, district.fountain);
        sim.current.x = landed.x;
        sim.current.z = landed.z;
        lookInput.yaw = nav.yaw;
        setMe({ x: landed.x, z: landed.z, status: 'active' });
        onArrived();
        return;
      }
      const next = autopilotStep(sim.current.x, sim.current.z, nav.x, nav.z, WALK_SPEED * stepDt, district.fountain, stall.current);
      stall.current = next.stall;
      sim.current.x = next.x;
      sim.current.z = next.z;
      lookInput.yaw = next.arrived ? nav.yaw : next.yaw;
      setMe({ x: next.x, z: next.z, status: 'active' });
      if (next.arrived) onArrived();
      return;
    }

    let ax = 0;
    let az = 0;
    if (!lockedRef.current) {
      ax = moveInput.x;
      az = moveInput.z;
      if (ax === 0 && az === 0) {
        const k = keys.current;
        if (k.a || k.arrowleft) ax -= 1;
        if (k.d || k.arrowright) ax += 1;
        if (k.w || k.arrowup) az -= 1;
        if (k.s || k.arrowdown) az += 1;
        const len = Math.hypot(ax, az);
        if (len > 1) { ax /= len; az /= len; }
      }
    }
    if (lockedRef.current) {
      vel.current.x = 0;
      vel.current.z = 0;
    }
    const wish = wishVector(ax, az, lookInput.yaw);
    const speed = WALK_SPEED * (moveInput.sprint ? SPRINT_MULT : 1);
    const ease = 1 - Math.exp(-12 * stepDt);
    vel.current.x += (wish.dx * speed - vel.current.x) * ease;
    vel.current.z += (wish.dz * speed - vel.current.z) * ease;
    if (ax === 0 && az === 0 && Math.hypot(vel.current.x, vel.current.z) < 0.05) {
      vel.current.x = 0;
      vel.current.z = 0;
    }
    const next = tryMove(sim.current.x, sim.current.z, vel.current.x * stepDt, vel.current.z * stepDt, district.fountain);
    const moving = next.x !== sim.current.x || next.z !== sim.current.z;
    sim.current.x = next.x;
    sim.current.z = next.z;
    const now = performance.now();
    if (moving && now - last.current > 50) {
      last.current = now;
      setMe({ x: next.x, z: next.z, status: 'active' });
    }
  });
  return null;
}

const CAM_DIST = 4.6;
const CAM_SHOULDER = 0.42;
const CAM_LOOK_Y = 1.35;
const CAM_EYE_Y = 2.05;
const scratchDir = new Vector3();

function isCamCollider(obj: Object3D): boolean {
  let node: Object3D | null = obj;
  while (node) {
    if (node.userData?.camIgnore) return false;
    if (node.userData?.camCollide) return true;
    node = node.parent;
  }
  return false;
}

function desiredRig(x: number, z: number, yaw: number, pitch: number, target: Vector3, look: Vector3) {
  const backX = Math.sin(yaw);
  const backZ = Math.cos(yaw);
  const rightX = Math.cos(yaw);
  const rightZ = -Math.sin(yaw);
  const horiz = Math.cos(pitch) * CAM_DIST;
  const camY = Math.max(0.65, CAM_EYE_Y + Math.sin(pitch) * CAM_DIST);
  look.set(x - backX * 0.35 + rightX * CAM_SHOULDER * 0.35, CAM_LOOK_Y, z - backZ * 0.35 + rightZ * CAM_SHOULDER * 0.35);
  target.set(x + backX * horiz + rightX * CAM_SHOULDER, camY, z + backZ * horiz + rightZ * CAM_SHOULDER);
}

function FollowCam({ sim }: { sim: React.MutableRefObject<Sim> }) {
  const desired = useRef(new Vector3());
  const lookAt = useRef(new Vector3());
  const smoothLook = useRef(new Vector3());
  const ray = useRef(new Raycaster());
  const aimed = useRef(false);
  useFrame((state, dt) => {
    const { x, z } = sim.current;
    const step = frameStep(dt || 0.016);
    desiredRig(x, z, lookInput.yaw, lookInput.pitch, desired.current, lookAt.current);
    scratchDir.copy(desired.current).sub(lookAt.current);
    const length = scratchDir.length();
    if (length > 0.001) {
      scratchDir.multiplyScalar(1 / length);
      ray.current.near = 0.15;
      ray.current.far = length;
      ray.current.set(lookAt.current, scratchDir);
      const hit = ray.current.intersectObjects(state.scene.children, true).find((entry) => isCamCollider(entry.object) && entry.distance > 0.2);
      if (hit && hit.distance < length) {
        desired.current.copy(lookAt.current).addScaledVector(scratchDir, Math.max(0.4, hit.distance - 0.2));
      }
    }
    const blend = 1 - Math.exp(-6 * step);
    if (!aimed.current) {
      state.camera.position.copy(desired.current);
      smoothLook.current.copy(lookAt.current);
      aimed.current = true;
    } else {
      state.camera.position.lerp(desired.current, blend);
      smoothLook.current.lerp(lookAt.current, blend);
    }
    state.camera.lookAt(smoothLook.current);
  });
  return null;
}

function IdleThought({ sim, locked }: { sim: React.MutableRefObject<Sim>; locked: boolean }) {
  const [show, setShow] = useState(false);
  const lastMove = useRef(0);
  useFrame(() => {
    const moving = Math.hypot(moveInput.x, moveInput.z) > 0.08;
    const now = performance.now();
    if (moving || locked) {
      lastMove.current = now;
      if (show) setShow(false);
      return;
    }
    if (!show && now - lastMove.current > 5000) setShow(true);
  });
  return <GuestThought visible={(typeof window === "undefined" || window.innerWidth > 600) && show && !locked} x={sim.current.x} z={sim.current.z} />;
}

function remoteStyle(color: string) {
  const n = color.length + color.charCodeAt(0);
  return sanitizeAvatar({ skin: n % 5, hair: 'short', hairColor: n % 5, outfit: 'night' });
}


function Lighting({ quality, planet }: { quality: QualitySettings; planet: PlanetDef }) {
  const { gl } = useThree();
  useEffect(() => {
    gl.toneMapping = quality.toneMapping === 'agx' ? AgXToneMapping : ACESFilmicToneMapping;
    gl.toneMappingExposure = quality.exposure;
    gl.shadowMap.enabled = quality.shadows;
    gl.shadowMap.type = PCFSoftShadowMap;
  }, [gl, quality]);
  return (
    <>
      <color attach="background" args={[planet.sky]} />
      <fog attach="fog" args={[planet.fog, quality.env ? 20 : 14, quality.env ? 58 : 40]} />
      <hemisphereLight args={[planet.id === 'emerald-velvet' ? '#b8f0d4' : planet.id === 'solaris-gold' ? '#ffe2a0' : '#f3d3b0', planet.sky, quality.env ? 0.32 : 0.7]} />
      <ambientLight intensity={quality.env ? 0.1 : 0.28} />
      <mesh position={[0, 0.4, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[18, 26, 40]} />
        <meshBasicMaterial color={theme.gold} transparent opacity={0.12} />
      </mesh>
      <directionalLight
        position={[-16, 11, 8]}
        intensity={quality.env ? 0.8 : 1.3}
        color="#ffc396"
        castShadow={quality.shadows}
        shadow-mapSize-width={quality.shadowMap || 1024}
        shadow-mapSize-height={quality.shadowMap || 1024}
        shadow-camera-near={2}
        shadow-camera-far={48}
        shadow-camera-left={-22}
        shadow-camera-right={22}
        shadow-camera-top={22}
        shadow-camera-bottom={-22}
        shadow-bias={-0.0006}
      />
      {quality.env && (
        <Environment files={hdriUrl()} background backgroundBlurriness={0.16} environmentIntensity={0.62} />
      )}
      {quality.softShadows && <SoftShadows size={14} samples={8} focus={0.45} />}
      <SceneEffects quality={quality} />
    </>
  );
}

export function Scene({ me, setMe, others, district, avatar, locked, hotId, nav, onArrived, memberBadge, tagColor, rank, displayName, playerLevel, onSelectPlayer, quality, autoQuality = true, onQualityDecline, onQualityIncline, onQualityFallback, planetId = 'obsidian-prime' }: Props) {
  const planet = planetById(planetId);
  const sim = useRef<Sim>({ x: me.x, z: me.z });
  useEffect(() => {
    lookInput.yaw = 0;
    lookInput.pitch = -0.1;
  }, []);
  const lockedRefScene = useRef(locked);
  useEffect(() => {
    if (lockedRefScene.current !== locked) {
      sim.current.x = me.x;
      sim.current.z = me.z;
    }
    lockedRefScene.current = locked;
  }, [locked, me.x, me.z]);
  return (
    <Canvas
      shadows={quality.shadows}
      dpr={quality.dpr}
      camera={{ position: [CAM_SHOULDER, 2.05, SPAWN.z + CAM_DIST], fov: 50, near: 0.08, far: 80 }}
      style={{ touchAction: 'none', width: '100%', height: '100%' }}
      gl={{ antialias: quality.antialias, powerPreference: 'high-performance', toneMappingExposure: quality.exposure }}
    >
      <Lighting quality={quality} planet={planet} />
      <AdaptiveQuality
        enabled={autoQuality}
        onDecline={() => onQualityDecline?.()}
        onIncline={() => onQualityIncline?.()}
        onFallback={() => onQualityFallback?.()}
      />
      <DistrictView district={district} hotId={hotId} player={{ x: me.x, z: me.z }} rank={rank} quality={quality} planet={planet} />
      <Mover setMe={setMe} sim={sim} district={district} locked={locked} nav={nav} onArrived={onArrived} />
      <FollowCam sim={sim} />
      <IdleThought sim={sim} locked={locked} />
      <Avatar sim={sim} x={me.x} z={me.z} style={avatar} name={displayName || me.name} status={me.status} showLabel level={playerLevel} memberBadge={memberBadge} tagColor={tagColor} rigged physical={quality.physicalMaterials} />
      {others.map((other) => (
        <Avatar
          key={other.id}
          x={other.x}
          z={other.z}
          style={remoteStyle(other.color)}
          name={other.name}
          status={other.liveStatus ?? other.status}
          level={other.level}
          showLabel
          onSelect={onSelectPlayer ? () => onSelectPlayer(other) : undefined}
        />
      ))}
    </Canvas>
  );
}
