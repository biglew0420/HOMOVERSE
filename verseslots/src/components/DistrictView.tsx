import { useEffect, useMemo, useRef, useState } from 'react';
import { Text } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { Color, type Group, type Mesh, type MeshStandardMaterial, type PointLight } from 'three';
import type { District } from '../lib/district';
import { BENCH, FOUNTAIN_RADIUS, hashString } from '../lib/district';
import { disposePlazaMaterials, ensureUv2, initKtx2Loader, loadPlazaMaterials, proceduralPlazaMaterials, type PlazaMaterials } from '../lib/pbr';
import { theme } from '../lib/theme';
import { makeMonogramH } from '../lib/smoothGeo';
import { NpcFigures } from './Npc';
import { StorefrontMesh } from './Storefront';
import { StreetDressing } from './StreetDressing';
import { InstancedLamps, InstancedTrees } from './PlazaInstances';
import { LuxeLayer } from './LuxeLayer';
import { SmoothBox } from './SmoothBox';
import type { HomovRankId } from '../lib/homov';
import type { QualitySettings } from '../lib/quality';
import type { PlanetDef } from '../lib/planets';
import { PlanetDome } from './PlanetDome';

function hashSeed(seed: string): number {
  return hashString(seed);
}

function usePlazaMaterials(seed: number, anisotropy: number, physical: boolean): PlazaMaterials {
  const { gl } = useThree();
  const [mats, setMats] = useState(() => proceduralPlazaMaterials(seed, undefined, physical));
  useEffect(() => {
    let cancelled = false;
    const fallback = proceduralPlazaMaterials(seed, undefined, physical);
    setMats(fallback);
    initKtx2Loader(gl);
    void loadPlazaMaterials(seed, anisotropy, physical).then((next) => {
      if (cancelled) {
        disposePlazaMaterials(next);
        return;
      }
      setMats(next);
      if (next !== fallback) disposePlazaMaterials(fallback);
    });
    return () => {
      cancelled = true;
    };
  }, [gl, seed, anisotropy, physical]);
  return mats;
}

function Fountain({ mats, quality }: { mats: PlazaMaterials; quality: QualitySettings }) {
  const water = useRef<Group>(null);
  const light = useRef<PointLight>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (water.current) {
      water.current.rotation.y = t * 0.45;
      water.current.position.y = 0.58 + Math.sin(t * 1.8) * 0.035;
    }
    if (light.current) {
      light.current.intensity = 1.15 + Math.sin(t * 2.2) * 0.28;
    }
  });
  const segs = quality.circleSegments;
  const monogram = useMemo(() => makeMonogramH(1.2, 1.35, 0.12), []);
  return (
    <group userData={{ camCollide: true }}>
      <mesh position={[0, 0.16, 0]} material={mats.marble} castShadow receiveShadow>
        <cylinderGeometry args={[FOUNTAIN_RADIUS + 0.35, FOUNTAIN_RADIUS + 0.5, 0.32, segs]} onUpdate={(g) => ensureUv2(g)} />
      </mesh>
      <mesh position={[0, 0.38, 0]} material={mats.marble} castShadow receiveShadow>
        <cylinderGeometry args={[FOUNTAIN_RADIUS, FOUNTAIN_RADIUS + 0.12, 0.36, segs]} onUpdate={(g) => ensureUv2(g)} />
      </mesh>
      <mesh position={[0, 0.56, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[FOUNTAIN_RADIUS, 0.055, 10, segs]} />
        <meshStandardMaterial color={theme.gold} metalness={0.86} roughness={0.22} envMapIntensity={1.1} />
      </mesh>
      <mesh position={[0, 0.78, 0]} material={mats.marble} castShadow receiveShadow>
        <cylinderGeometry args={[0.42, 0.5, 0.28, 24]} onUpdate={(g) => ensureUv2(g)} />
      </mesh>
      <mesh geometry={monogram} position={[0, 2.02, 0]} castShadow>
        <meshStandardMaterial color={theme.gold} emissive={theme.gold} emissiveIntensity={0.22} metalness={0.88} roughness={0.2} envMapIntensity={1.2} />
      </mesh>
      <group ref={water}>
        <mesh rotation={[Math.PI / 2, 0, 0]} material={mats.water} userData={{ camIgnore: true }}>
          <circleGeometry args={[0.85, segs]} />
        </mesh>
        {[0.5, 0.7, 0.9].map((r, i) => (
          <mesh key={r} position={[0, 0.06 * i, 0]} rotation={[Math.PI / 2, 0, 0]} userData={{ camIgnore: true }}>
            <torusGeometry args={[r, 0.045, 8, 28]} />
            <meshStandardMaterial color="#8ad4e0" transparent opacity={0.32} roughness={0.08} metalness={0.2} />
          </mesh>
        ))}
      </group>
      <pointLight ref={light} position={[0, 1.45, 0]} color={theme.gold} intensity={1.2} distance={8} />
      <pointLight position={[0, 1.15, 0]} color={theme.coolRose} intensity={0.4} distance={6} />
      <Text position={[0, 1.95, 0]} fontSize={0.12} color={theme.gold} anchorX="center">
        H
      </Text>
    </group>
  );
}

function Dust({ on }: { on: boolean }) {
  const pts = useMemo(() => {
    const count = 90;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const gold = new Color(theme.gold);
    const pink = new Color(theme.icyPink);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * 8.2;
      positions[i * 3] = Math.sin(a) * r;
      positions[i * 3 + 1] = 0.3 + Math.random() * 3.4;
      positions[i * 3 + 2] = Math.cos(a) * r;
      const c = gold.clone().lerp(pink, Math.random());
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    return { positions, colors, count };
  }, []);
  const ref = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (ref.current) ref.current.position.y = Math.sin(clock.elapsedTime * 0.25) * 0.15;
  });
  if (!on) return null;
  return (
    <group ref={ref}>
      <points>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[pts.positions, 3]} />
          <bufferAttribute attach="attributes-color" args={[pts.colors, 3]} />
        </bufferGeometry>
        <pointsMaterial size={0.05} vertexColors transparent opacity={0.7} depthWrite={false} />
      </points>
    </group>
  );
}

function SkyParallax({ on }: { on: boolean }) {
  const group = useRef<Group>(null);
  useFrame(({ clock, camera }) => {
    if (!group.current) return;
    group.current.position.x = camera.position.x * 0.04;
    group.current.position.z = camera.position.z * 0.04;
    group.current.rotation.y = clock.elapsedTime * 0.01;
  });
  if (!on) return null;
  return (
    <group ref={group}>
      <mesh position={[0, 18, -16]}>
        <sphereGeometry args={[2.2, 20, 16]} />
        <meshBasicMaterial color="#f4efe2" />
      </mesh>
      <mesh position={[-10, 14, -20]} rotation={[0.2, 0.4, 0]}>
        <sphereGeometry args={[3.5, 16, 12]} />
        <meshBasicMaterial color={theme.mauve} transparent opacity={0.18} />
      </mesh>
      <mesh position={[12, 13, -18]} rotation={[0.1, -0.3, 0]}>
        <sphereGeometry args={[2.8, 16, 12]} />
        <meshBasicMaterial color={theme.blush} transparent opacity={0.14} />
      </mesh>
    </group>
  );
}

export function DistrictView({
  district,
  hotId,
  player,
  rank,
  quality,
  planet,
}: {
  district: District;
  hotId: string | null;
  player: { x: number; z: number };
  rank: HomovRankId;
  quality: QualitySettings;
  planet: PlanetDef;
}) {
  const mats = usePlazaMaterials(hashSeed(district.seed), quality.anisotropy, quality.physicalMaterials);
  const fillet = quality.id === 'high' ? 3 : quality.id === 'medium' ? 2 : 1;
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} material={mats.park} receiveShadow>
        <circleGeometry args={[22, quality.circleSegments]} onUpdate={(g) => ensureUv2(g)} />
      </mesh>
      <mesh position={[0, 0.02, 0]} rotation-x={-Math.PI / 2} material={mats.marble} receiveShadow>
        <circleGeometry args={[8.05, quality.circleSegments]} onUpdate={(g) => ensureUv2(g)} />
      </mesh>
      <StreetDressing mats={mats} quality={quality} />
      <mesh position={[0, 0.03, 0]} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[7.6, 8.9, quality.circleSegments]} />
        <meshStandardMaterial color={theme.gold} transparent opacity={0.12} />
      </mesh>
      <LuxeLayer quality={quality} />
      <PlanetDome planet={planet} quality={quality} />
      <Fountain mats={mats} quality={quality} />
      <InstancedLamps spots={district.lamps} quality={quality} player={player} />
      <InstancedTrees trees={district.trees} mats={mats} quality={quality} />
      <group position={[BENCH.x, 0, BENCH.z]} rotation={[0, BENCH.rotY, 0]}>
        <SmoothBox size={[1.55, 0.1, 0.48]} radius={0.04} segments={fillet} position={[0, 0.42, 0.02]} material={mats.wood} castShadow receiveShadow />
        <mesh position={[0, 0.86, -0.18]} rotation={[0, Math.PI, Math.PI / 2]} material={mats.wood} castShadow>
          <cylinderGeometry args={[0.38, 0.38, 1.48, 16, 1, true, 0, Math.PI / 2]} />
        </mesh>
        {[-0.64, 0.64].map((x) => (
          <mesh key={x} position={[x, 0.22, 0]} castShadow>
            <cylinderGeometry args={[0.035, 0.045, 0.44, 8]} />
            <meshStandardMaterial color={theme.gold} metalness={0.75} roughness={0.28} />
          </mesh>
        ))}
      </group>
      {district.storefronts.map((store) => (
        <StorefrontMesh key={store.id} store={store} hot={store.id === hotId} mats={mats} quality={quality} player={player} />
      ))}
      {district.storefronts.filter((store) => store.id === 'members').map((store) => {
        const dx = store.interactX - store.x;
        const dz = store.interactZ - store.z;
        const len = Math.hypot(dx, dz) || 1;
        const x = store.interactX + (dx / len) * 0.9;
        const z = store.interactZ + (dz / len) * 0.9;
        return (
          <group key="homo-bingo-sign" position={[x, 0, z]} rotation={[0, store.rotY, 0]}>
            <mesh position={[0, 0.85, 0]} castShadow>
              <cylinderGeometry args={[0.035, 0.045, 1.7, 8]} />
              <meshStandardMaterial color={theme.ink} metalness={0.4} roughness={0.4} />
            </mesh>
            <SmoothBox size={[1.65, 0.52, 0.06]} radius={0.08} segments={fillet} position={[0, 1.72, 0.04]} castShadow color={theme.black} metalness={0.2} roughness={0.5} />
            <Text position={[0, 1.8, 0.08]} fontSize={0.16} color={theme.gold} anchorX="center">
              HOMO BINGO
            </Text>
            <Text position={[0, 1.58, 0.08]} fontSize={0.1} color={theme.blush} anchorX="center">
              Members' Lounge this way
            </Text>
          </group>
        );
      })}
      <Dust on={quality.dust} />
      <SkyParallax on={!quality.env} />
      <NpcFigures district={district} player={player} rank={rank} rigged={quality.id !== 'low'} />
      <Text position={[0, 0.08, 2.4]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.28} color={theme.gold} anchorX="center">
        HOUSE OF HOMO
      </Text>
      <Text position={[0, 0.08, 2.9]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.14} color={theme.ivory} anchorX="center" maxWidth={8}>
        {planet.name}
      </Text>
    </group>
  );
}
