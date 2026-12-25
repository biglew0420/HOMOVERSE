import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';

export type ComedyCast = 'stoner' | 'icon' | 'superstar';

const LOOK: Record<ComedyCast, { skin: string; shirt: string; pants: string; accent: string; hair: string }> = {
  stoner: { skin: '#c9956c', shirt: '#3d6b3a', pants: '#2a2418', accent: '#d4af37', hair: '#3a2418' },
  icon: { skin: '#8d5a3c', shirt: '#c9a45b', pants: '#1a1020', accent: '#ff6ec7', hair: '#1a120e' },
  superstar: { skin: '#b97858', shirt: '#5bcefa', pants: '#f5a9b8', accent: '#ffffff', hair: '#2a1810' },
};

export function ComedyDancer({ cast, winning }: { cast: ComedyCast; winning: boolean }) {
  const root = useRef<Group>(null);
  const leftArm = useRef<Group>(null);
  const rightArm = useRef<Group>(null);
  const leftLeg = useRef<Group>(null);
  const rightLeg = useRef<Group>(null);
  const look = LOOK[cast];

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const groove = winning ? 1.8 : 0.7;
    if (root.current) {
      root.current.position.y = Math.abs(Math.sin(t * (winning ? 6 : 2.2))) * (winning ? 0.18 : 0.05);
      root.current.rotation.y = Math.sin(t * (winning ? 3.4 : 1.1)) * (winning ? 0.55 : 0.18);
      root.current.rotation.z = Math.sin(t * groove) * (winning ? 0.12 : 0.04);
    }
    if (leftArm.current) leftArm.current.rotation.z = 0.4 + Math.sin(t * (winning ? 8 : 2.4)) * (winning ? 1.1 : 0.35);
    if (rightArm.current) rightArm.current.rotation.z = -0.4 - Math.cos(t * (winning ? 8 : 2.4)) * (winning ? 1.1 : 0.35);
    if (leftLeg.current) leftLeg.current.rotation.x = Math.sin(t * (winning ? 7 : 2)) * (winning ? 0.55 : 0.18);
    if (rightLeg.current) rightLeg.current.rotation.x = Math.cos(t * (winning ? 7 : 2)) * (winning ? 0.55 : 0.18);
  });

  return (
    <group ref={root} position={[0, -0.15, 1.55]} scale={0.92}>
      <mesh position={[0, 1.42, 0]} castShadow>
        <sphereGeometry args={[0.16, 18, 14]} />
        <meshStandardMaterial color={look.skin} roughness={0.45} />
      </mesh>
      <mesh position={[0, 1.56, -0.02]} castShadow>
        <sphereGeometry args={[0.15, 14, 10]} />
        <meshStandardMaterial color={look.hair} roughness={0.7} />
      </mesh>
      {cast === 'stoner' && (
        <mesh position={[0, 1.5, 0.12]} rotation={[0.4, 0, 0]}>
          <torusGeometry args={[0.09, 0.012, 8, 16]} />
          <meshStandardMaterial color="#d4af37" metalness={0.6} roughness={0.3} />
        </mesh>
      )}
      {cast === 'icon' && (
        <mesh position={[0, 1.62, 0]}>
          <coneGeometry args={[0.12, 0.16, 8]} />
          <meshStandardMaterial color={look.accent} metalness={0.4} roughness={0.25} />
        </mesh>
      )}
      {cast === 'superstar' && (
        <mesh position={[0, 1.58, 0.02]} rotation={[0.2, 0, 0]}>
          <torusGeometry args={[0.17, 0.018, 8, 20]} />
          <meshStandardMaterial color="#f5a9b8" emissive="#5bcefa" emissiveIntensity={0.4} />
        </mesh>
      )}
      <mesh position={[0, 1.05, 0]} castShadow>
        <capsuleGeometry args={[0.16, 0.38, 6, 12]} />
        <meshStandardMaterial color={look.shirt} roughness={0.5} />
      </mesh>
      <group ref={leftArm} position={[-0.22, 1.18, 0]}>
        <mesh position={[0, -0.22, 0]} castShadow>
          <capsuleGeometry args={[0.045, 0.32, 4, 8]} />
          <meshStandardMaterial color={look.skin} />
        </mesh>
      </group>
      <group ref={rightArm} position={[0.22, 1.18, 0]}>
        <mesh position={[0, -0.22, 0]} castShadow>
          <capsuleGeometry args={[0.045, 0.32, 4, 8]} />
          <meshStandardMaterial color={look.skin} />
        </mesh>
      </group>
      <mesh position={[0, 0.68, 0]} castShadow>
        <capsuleGeometry args={[0.14, 0.18, 4, 10]} />
        <meshStandardMaterial color={look.pants} />
      </mesh>
      <group ref={leftLeg} position={[-0.08, 0.52, 0]}>
        <mesh position={[0, -0.28, 0]} castShadow>
          <capsuleGeometry args={[0.05, 0.38, 4, 8]} />
          <meshStandardMaterial color={look.pants} />
        </mesh>
      </group>
      <group ref={rightLeg} position={[0.08, 0.52, 0]}>
        <mesh position={[0, -0.28, 0]} castShadow>
          <capsuleGeometry args={[0.05, 0.38, 4, 8]} />
          <meshStandardMaterial color={look.pants} />
        </mesh>
      </group>
      {cast === 'stoner' && <SmokeRings winning={winning} />}
    </group>
  );
}

function SmokeRings({ winning }: { winning: boolean }) {
  const group = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (!group.current) return;
    group.current.children.forEach((child, index) => {
      const t = clock.elapsedTime * (winning ? 1.6 : 0.8) + index;
      child.position.set(Math.sin(t) * 0.12, 1.45 + ((t * 0.25) % 0.8), 0.22 + index * 0.04);
      child.scale.setScalar(0.6 + ((t * 0.3) % 1));
    });
  });
  return (
    <group ref={group}>
      {[0, 1, 2].map((index) => (
        <mesh key={index} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.07, 0.012, 8, 18]} />
          <meshStandardMaterial color="#d8ffe8" transparent opacity={0.45} emissive="#7dcea0" emissiveIntensity={0.6} />
        </mesh>
      ))}
    </group>
  );
}
