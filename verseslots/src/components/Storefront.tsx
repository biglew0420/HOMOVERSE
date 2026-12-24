import { useMemo } from 'react';
import { Text } from '@react-three/drei';
import { DoubleSide, type MeshStandardMaterial } from 'three';
import type { Storefront } from '../lib/district';
import { GOLDEN_HOUR_ID } from '../lib/shops';
import { ensureUv2, type PlazaMaterials } from '../lib/pbr';
import { lodLevel, type QualitySettings } from '../lib/quality';
import { axleCylinder, makeArchSlab } from '../lib/smoothGeo';
import { makeArchGeometry } from '../lib/storefrontGeo';
import { theme } from '../lib/theme';
import { SmoothBox } from './SmoothBox';

function filletFor(quality: QualitySettings) {
  if (quality.id === 'high') return 3;
  if (quality.id === 'medium') return 2;
  return 1;
}

function venueLook(id: string) {
  if (id === 'vault') return { marble: '#121016', glass: '#1c2430', marquee: 'THE VAULT', canopy: 1.15 };
  if (id === 'homogap') return { marble: '#16120f', glass: '#2a2218', marquee: 'homoGAP', canopy: 1.05 };
  if (id === 'vip-lounge') return { marble: '#140e12', glass: '#2a1c14', marquee: 'VIP SALON', canopy: 1.25 };
  if (id === 'planet-portal') return { marble: '#10141c', glass: '#14202c', marquee: 'PORTAL', canopy: 1.1 };
  if (id === 'luxe-arcade') return { marble: '#161018', glass: '#241428', marquee: 'ARCADE', canopy: 1.2 };
  if (id === 'duel-arena') return { marble: '#16100c', glass: '#2a1810', marquee: 'DUEL ARENA', canopy: 1.3 };
  if (id === GOLDEN_HOUR_ID) return { marble: '#161218', glass: '#241820', marquee: 'GOLDEN HOUR', canopy: 1.1 };
  return { marble: '#16141A', glass: '#1c1820', marquee: '', canopy: 1 };
}

function BayAwning({
  width,
  y,
  color,
  material,
  segments,
}: {
  width: number;
  y: number;
  color: string;
  material?: MeshStandardMaterial;
  segments: number;
}) {
  const bays = 3;
  const bay = width / bays;
  const radius = 0.58;
  return (
    <group position={[0, y, 0.06]}>
      {Array.from({ length: bays }, (_, i) => (
        <mesh
          key={i}
          position={[(i - (bays - 1) / 2) * bay, 0, 0]}
          rotation={[0, 0, Math.PI / 2]}
          castShadow
          material={material}
        >
          <cylinderGeometry args={[radius, radius, bay * 0.96, segments, 1, true, Math.PI * 1.5, Math.PI / 2]} />
          {!material && <meshStandardMaterial color={color} roughness={0.55} side={DoubleSide} />}
        </mesh>
      ))}
    </group>
  );
}

export function StorefrontMesh({
  store,
  hot,
  mats,
  quality,
  player,
}: {
  store: Storefront;
  hot: boolean;
  mats: PlazaMaterials;
  quality: QualitySettings;
  player: { x: number; z: number };
}) {
  const dist = Math.hypot(player.x - store.x, player.z - store.z);
  const lod = lodLevel(dist, quality);
  const near = lod === 'near';
  const mid = lod !== 'far';
  const fillet = filletFor(quality);
  const look = venueLook(store.id);
  const windowColor = hot ? theme.icyPink : theme.blush;
  const velvetAwning = store.id === GOLDEN_HOUR_ID || store.id === 'members' || store.id === 'vip-lounge';
  const lowerH = store.h * 0.6;
  const upperH = store.h * 0.32;
  const upperW = store.w * 0.9;
  const upperD = store.d * 0.76;
  const massZ = -store.d / 2;
  const upperZ = massZ - 0.16;
  const top = lowerH + upperH;
  const doorX = store.w * 0.28;
  const colSegs = quality.id === 'low' ? 8 : 12;

  const arch = useMemo(() => {
    if (!mid) return null;
    const geo = makeArchGeometry(store.w * 0.4, 2.15, 0.1);
    ensureUv2(geo);
    return geo;
  }, [mid, store.w]);
  const glow = useMemo(() => makeArchSlab(store.w * 0.3, 1.85, 0.04), [store.w]);
  const door = useMemo(() => makeArchSlab(0.86, 2.2, 0.08), []);
  const roof = useMemo(() => {
    if (!mid) return null;
    const segs = quality.id === 'low' ? 8 : quality.id === 'medium' ? 12 : 16;
    return axleCylinder(upperW * 1.02, Math.min(1.15, upperD * 0.5), segs);
  }, [mid, upperW, upperD, quality.id]);
  useMemo(() => {
    if (velvetAwning) mats.velvet.side = DoubleSide;
    return null;
  }, [velvetAwning, mats.velvet]);

  return (
    <group position={[store.x, 0, store.z]} rotation={[0, store.rotY, 0]} userData={{ camCollide: true }}>
      <SmoothBox size={[store.w + 0.18, lowerH + 0.08, store.d + 0.1]} radius={0.28} segments={fillet} position={[0, lowerH / 2, massZ - 0.04]} color={look.marble} metalness={0.42} roughness={0.28} castShadow receiveShadow />
      <SmoothBox size={[store.w, lowerH, store.d]} radius={0.36} segments={fillet} position={[0, lowerH / 2, massZ]} material={mats.marble} castShadow receiveShadow />
      <SmoothBox size={[upperW, upperH, upperD]} radius={0.24} segments={fillet} position={[0, lowerH + upperH / 2, upperZ]} material={mats.marble} castShadow receiveShadow />
      <SmoothBox size={[store.w + 0.28, 0.16, store.d + 0.2]} radius={0.04} segments={Math.max(1, fillet - 1)} position={[0, lowerH + 0.02, massZ + 0.02]} color={theme.goldTrim} metalness={0.88} roughness={0.22} castShadow />
      <SmoothBox size={[store.w + 0.2, 0.28, store.d + 0.14]} radius={0.06} segments={Math.max(1, fillet - 1)} position={[0, 0.14, massZ + 0.02]} material={mats.stone} castShadow receiveShadow />
      <SmoothBox size={[upperW + 0.18, 0.12, upperD + 0.12]} radius={0.04} segments={1} position={[0, top + 0.02, upperZ]} color={theme.gold} metalness={0.86} roughness={0.2} />

      {roof && (
        <mesh geometry={roof} position={[0, top + 0.2, upperZ]} castShadow>
          <meshStandardMaterial color="#0c0a10" metalness={0.7} roughness={0.24} envMapIntensity={1.1} />
        </mesh>
      )}
      <SmoothBox size={[store.w + 0.22, 0.1, 0.36]} radius={0.04} segments={Math.max(1, fillet - 1)} position={[0, lowerH + 0.02, 0.06]} castShadow color={theme.gold} metalness={0.78} roughness={0.28} />

      {mid && (
        <>
          {[-1, 1].map((side) => (
            <group key={side} position={[side * (store.w / 2 - 0.12), 0, 0.06]}>
              <mesh position={[0, 0.12, 0]} castShadow>
                <cylinderGeometry args={[0.16, 0.18, 0.18, colSegs]} />
                <meshStandardMaterial color={theme.gold} metalness={0.82} roughness={0.24} />
              </mesh>
              <mesh position={[0, lowerH * 0.52, 0]} castShadow>
                <cylinderGeometry args={[0.1, 0.12, lowerH * 0.92, colSegs]} />
                <meshStandardMaterial color="#d8c48a" metalness={0.55} roughness={0.32} />
              </mesh>
              <mesh position={[0, lowerH * 0.98, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.13, 0.035, 8, 14]} />
                <meshStandardMaterial color={theme.goldTrim} metalness={0.88} roughness={0.2} />
              </mesh>
            </group>
          ))}
          <BayAwning
            width={store.w * 0.86}
            y={lowerH * 0.72}
            color={store.awningColor}
            material={velvetAwning ? mats.velvet : undefined}
            segments={quality.id === 'low' ? 8 : 12}
          />
          <SmoothBox size={[store.w * 0.72, 0.08, look.canopy]} radius={0.03} segments={1} position={[0, 2.42, 0.42]} color={theme.gold} metalness={0.8} roughness={0.24} />
          <mesh position={[0, 2.28, 0.42]} rotation={[0.18, 0, 0]}>
            <boxGeometry args={[store.w * 0.7, 0.04, look.canopy * 0.92]} />
            <meshStandardMaterial color="#1a1410" metalness={0.4} roughness={0.35} />
          </mesh>
        </>
      )}

      {arch ? (
        <mesh position={[-store.w * 0.16, 0.42, 0.08]} material={mats.gold} geometry={arch} castShadow />
      ) : (
        <SmoothBox size={[store.w * 0.36, 1.5, 0.08]} radius={0.08} segments={fillet} position={[-store.w * 0.16, 1.25, 0.08]} material={mats.gold} />
      )}
      <mesh geometry={glow} position={[-store.w * 0.16, 0.55, 0.05]}>
        <meshStandardMaterial color="#c8b4ae" emissive={windowColor} emissiveIntensity={hot ? 0.9 : 0.5} metalness={0.35} roughness={0.16} transparent opacity={0.78} />
      </mesh>
      {mid && (
        <mesh position={[store.w * 0.18, 1.35, 0.07]}>
          <planeGeometry args={[store.w * 0.28, 1.35]} />
          <meshPhysicalMaterial color={look.glass} metalness={0.15} roughness={0.08} transmission={quality.id === 'high' ? 0.35 : 0} transparent opacity={0.72} emissive={theme.gold} emissiveIntensity={0.12} />
        </mesh>
      )}
      {near && (
        <>
          <mesh position={[-store.w * 0.16, 1.45, 0.1]} material={mats.glass}>
            <circleGeometry args={[0.22, 16]} />
          </mesh>
          <mesh position={[-store.w * 0.16, 1.35, 0.12]}>
            <cylinderGeometry args={[0.015, 0.015, 1.25, 6]} />
            <meshStandardMaterial color={theme.gold} metalness={0.75} roughness={0.3} />
          </mesh>
          <mesh position={[-store.w * 0.16, 1.35, 0.12]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.015, 0.015, store.w * 0.28, 6]} />
            <meshStandardMaterial color={theme.gold} metalness={0.75} roughness={0.3} />
          </mesh>
          <mesh position={[-store.w * 0.24, 0.95, -0.02]} castShadow>
            <cylinderGeometry args={[0.07, 0.09, 0.28, 10]} />
            <meshStandardMaterial color={theme.gold} metalness={0.65} roughness={0.3} />
          </mesh>
          <mesh position={[-store.w * 0.24, 1.16, -0.02]}>
            <sphereGeometry args={[0.07, 12, 10]} />
            <meshStandardMaterial color={theme.blush} roughness={0.35} metalness={0.15} />
          </mesh>
        </>
      )}

      <mesh geometry={door} position={[doorX, 0.02, 0.12]} material={mats.wood} castShadow />
      <mesh position={[doorX - 0.28, 1.15, 0.18]}>
        <sphereGeometry args={[0.035, 12, 10]} />
        <meshStandardMaterial color={theme.gold} metalness={0.9} roughness={0.2} />
      </mesh>

      <SmoothBox size={[store.w * 0.82, 0.4, 0.1]} radius={0.08} segments={fillet} position={[0, lowerH + 0.2, 0.16]} color="#0a0908" metalness={0.35} roughness={0.4} castShadow />
      <SmoothBox size={[store.w * 0.84, 0.06, 0.12]} radius={0.02} segments={1} position={[0, lowerH + 0.42, 0.16]} color={theme.goldBright} metalness={0.9} roughness={0.18} />
      <Text position={[0, lowerH + 0.2, 0.24]} fontSize={0.17} color={theme.goldBright} anchorX="center" maxWidth={store.w * 0.74}>
        {store.name}
      </Text>
      {look.marquee && (
        <Text position={[0, lowerH * 0.7 - 0.15, 0.42]} fontSize={0.1} color={theme.ivory} anchorX="center">
          {look.marquee}
        </Text>
      )}

      {near && quality.id !== 'low' && (
        <>
          <pointLight position={[0, 0.35, 0.7]} color={theme.gold} intensity={0.55} distance={4.2} />
          <mesh position={[0, 0.04, 0.55]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.55, 16]} />
            <meshStandardMaterial color={theme.gold} emissive={theme.gold} emissiveIntensity={0.35} transparent opacity={0.28} />
          </mesh>
        </>
      )}

      {near && (
        <group position={[store.w * 0.46, lowerH * 0.7, 0.55]}>
          <mesh scale={[0.22, 0.62, 0.08]}>
            <sphereGeometry args={[0.42, 16, 12]} />
            <meshStandardMaterial color={theme.black} metalness={0.35} roughness={0.4} />
          </mesh>
          <Text position={[0.06, 0, 0]} rotation={[0, Math.PI / 2, 0]} fontSize={0.1} color={theme.gold} anchorX="center" maxWidth={0.7}>
            {store.id === GOLDEN_HOUR_ID ? 'GOLDEN HOUR' : store.name}
          </Text>
        </group>
      )}

      {store.id === 'planet-portal' && mid && (
        <mesh position={[0, top + 1.15, upperZ]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.72, 0.06, 8, quality.id === 'low' ? 12 : 24]} />
          <meshStandardMaterial color={theme.goldBright} emissive={theme.gold} emissiveIntensity={0.45} metalness={0.8} roughness={0.2} />
        </mesh>
      )}
      {store.id === 'duel-arena' && mid && (
        <mesh position={[0, top + 0.85, upperZ]}>
          <octahedronGeometry args={[0.38, 0]} />
          <meshStandardMaterial color={theme.gold} metalness={0.85} roughness={0.2} emissive={theme.gold} emissiveIntensity={0.2} />
        </mesh>
      )}

      {near && (store.id === 'cafe' || store.id === GOLDEN_HOUR_ID) && (
        <group position={[-store.w * 0.38, 0, 0.85]}>
          <mesh position={[0, 0.16, 0]} castShadow receiveShadow material={mats.stone}>
            <cylinderGeometry args={[0.2, 0.16, 0.32, 12]} />
          </mesh>
          <mesh position={[0, 0.42, 0]} castShadow>
            <sphereGeometry args={[0.2, 12, 10]} />
            <meshStandardMaterial color="#234232" roughness={0.8} />
          </mesh>
          <mesh position={[0.12, 0.36, 0.08]} castShadow>
            <sphereGeometry args={[0.12, 10, 8]} />
            <meshStandardMaterial color="#2f5a40" roughness={0.82} />
          </mesh>
        </group>
      )}
    </group>
  );
}
