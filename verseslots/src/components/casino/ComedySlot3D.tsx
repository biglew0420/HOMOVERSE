import { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import type { Group, Mesh } from 'three';
import { ComedyDancer, type ComedyCast } from './ComedyDancer';

const SYMBOL_COLOR: Record<string, string> = {
  cloud: '#d8ffe8',
  snail: '#7dcea0',
  munchie: '#e0c36a',
  lava: '#ff6ec7',
  groove: '#b48aff',
  couch: '#c47a4a',
  nacho: '#e0c36a',
  vogue: '#ff6ec7',
  disco: '#f4eee2',
  crown: '#d4af37',
  neon: '#5bcefa',
  star: '#e0c36a',
  sash: '#f5a9b8',
  spotlight: '#ffffff',
  superstar: '#5bcefa',
};

export function ComedySlot3D({
  cast,
  symbols,
  spinning,
  winning,
  neon,
}: {
  cast: ComedyCast;
  symbols: string[];
  spinning: boolean;
  winning: boolean;
  neon: string;
}) {
  return (
    <div className="comedy-stage" data-testid="comedy-3d-stage">
      <Canvas camera={{ position: [0, 1.35, 4.4], fov: 42 }} dpr={[1, 1.6]} gl={{ antialias: true }}>
        <color attach="background" args={['#0b0b10']} />
        <fog attach="fog" args={['#0b0b10', 6, 12]} />
        <ambientLight intensity={0.35} />
        <spotLight position={[0, 4.2, 2.4]} intensity={winning ? 3.2 : 1.6} angle={0.5} penumbra={0.6} color={neon} />
        <pointLight position={[-2.2, 1.6, 1.4]} intensity={1.4} color={neon} />
        <pointLight position={[2.2, 1.4, 1.2]} intensity={1.1} color="#e0c36a" />
        <Cabinet neon={neon} />
        {[-0.72, 0, 0.72].map((x, reel) => (
          <CylindricalReel key={reel} x={x} symbols={symbols} spinning={spinning} delay={reel * 0.18} />
        ))}
        <ComedyDancer cast={cast} winning={winning} />
        <Particles winning={winning} neon={neon} />
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.42, 0.6]} receiveShadow>
          <circleGeometry args={[3.4, 32]} />
          <meshStandardMaterial color="#14120e" roughness={0.8} />
        </mesh>
      </Canvas>
    </div>
  );
}

function Cabinet({ neon }: { neon: string }) {
  return (
    <group position={[0, 0.85, 0]}>
      <mesh castShadow>
        <boxGeometry args={[2.5, 2.15, 1.15]} />
        <meshStandardMaterial color="#14120e" metalness={0.45} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0, 0.58]}>
        <boxGeometry args={[2.15, 1.15, 0.08]} />
        <meshStandardMaterial color="#070605" metalness={0.2} roughness={0.4} />
      </mesh>
      <mesh position={[0, 1.18, 0.2]}>
        <boxGeometry args={[2.2, 0.28, 0.9]} />
        <meshStandardMaterial color="#1a1612" emissive={neon} emissiveIntensity={0.55} />
      </mesh>
      <mesh position={[0, -1.18, 0.1]}>
        <boxGeometry args={[2.55, 0.22, 1.2]} />
        <meshStandardMaterial color="#c9a45b" metalness={0.7} roughness={0.25} />
      </mesh>
      {[-1.28, 1.28].map((x) => (
        <mesh key={x} position={[x, 0, 0.2]}>
          <boxGeometry args={[0.08, 2.2, 1.2]} />
          <meshStandardMaterial color={neon} emissive={neon} emissiveIntensity={0.8} />
        </mesh>
      ))}
    </group>
  );
}

function CylindricalReel({ x, symbols, spinning, delay }: { x: number; symbols: string[]; spinning: boolean; delay: number }) {
  const group = useRef<Group>(null);
  const shown = symbols.length ? symbols : ['star', 'crown', 'cloud'];
  useFrame(({ clock }) => {
    if (!group.current) return;
    if (spinning) group.current.rotation.x = clock.elapsedTime * (10 + delay * 8);
    else group.current.rotation.x += (0 - (group.current.rotation.x % (Math.PI * 2))) * 0.12;
  });
  return (
    <group ref={group} position={[x, 0.85, 0.42]}>
      <mesh rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.38, 0.38, 0.52, 24]} />
        <meshStandardMaterial color="#1a1612" metalness={0.3} roughness={0.4} />
      </mesh>
      {shown.slice(0, 6).map((symbol, index) => {
        const angle = (index / 6) * Math.PI * 2;
        return (
          <mesh key={`${symbol}-${index}`} position={[0, Math.sin(angle) * 0.39, Math.cos(angle) * 0.39]} rotation={[angle, 0, 0]}>
            <boxGeometry args={[0.42, 0.22, 0.04]} />
            <meshStandardMaterial color={SYMBOL_COLOR[symbol] ?? '#e0c36a'} emissive={SYMBOL_COLOR[symbol] ?? '#e0c36a'} emissiveIntensity={0.25} />
          </mesh>
        );
      })}
    </group>
  );
}

function Particles({ winning, neon }: { winning: boolean; neon: string }) {
  const seeds = useMemo(() => Array.from({ length: 28 }, (_, i) => ({ x: (i % 7) * 0.45 - 1.4, z: Math.floor(i / 7) * 0.4 - 0.4, speed: 0.3 + (i % 5) * 0.08 })), []);
  return (
    <group>
      {seeds.map((seed, index) => (
        <SmokePuff key={index} seed={seed} winning={winning} color={winning ? '#e0c36a' : neon} />
      ))}
    </group>
  );
}

function SmokePuff({ seed, winning, color }: { seed: { x: number; z: number; speed: number }; winning: boolean; color: string }) {
  const ref = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = clock.elapsedTime * seed.speed;
    ref.current.position.set(seed.x + Math.sin(t) * 0.2, ((t + seed.z) % 2.4) - 0.2, seed.z);
    ref.current.scale.setScalar(winning ? 0.12 : 0.08);
  });
  return (
    <mesh ref={ref}>
      <sphereGeometry args={[1, 8, 8]} />
      <meshStandardMaterial color={color} transparent opacity={winning ? 0.55 : 0.28} />
    </mesh>
  );
}
