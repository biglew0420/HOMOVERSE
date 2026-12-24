import { useMemo } from 'react';
import { DoubleSide } from 'three';
import type { PlanetDef } from '../lib/planets';
import type { QualitySettings } from '../lib/quality';
import { theme } from '../lib/theme';

export function PlanetDome({ planet, quality }: { planet: PlanetDef; quality: QualitySettings }) {
  const segs = quality.id === 'low' ? 16 : quality.id === 'medium' ? 24 : 32;
  const ribs = quality.id === 'low' ? 6 : 10;
  const glass = planet.id === 'emerald-velvet' ? '#1f8a68' : planet.id === 'solaris-gold' ? '#c9a45b' : '#2a2430';
  const ribColor = planet.accent;
  const ring = useMemo(() => ({ inner: 18.5, outer: 22.5 }), []);

  return (
    <group>
      <mesh position={[0, 0.2, 0]}>
        <sphereGeometry args={[22, segs, Math.max(10, segs / 2), 0, Math.PI * 2, 0, Math.PI * 0.5]} />
        <meshPhysicalMaterial
          color={glass}
          transparent
          opacity={planet.id === 'obsidian-prime' ? 0.22 : 0.3}
          roughness={0.12}
          metalness={0.18}
          transmission={quality.id === 'high' ? 0.25 : 0}
          side={DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <mesh position={[0, 8.4, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[13.6, 0.09, 8, segs]} />
        <meshStandardMaterial color={ribColor} metalness={0.86} roughness={0.2} emissive={ribColor} emissiveIntensity={0.28} />
      </mesh>
      {Array.from({ length: ribs }, (_, i) => {
        const a = (i / ribs) * Math.PI * 2;
        return (
          <mesh key={i} position={[Math.sin(a) * 12.4, 7.2, Math.cos(a) * 12.4]} rotation={[0.55, a, 0]}>
            <boxGeometry args={[0.12, 14.5, 0.12]} />
            <meshStandardMaterial color={ribColor} metalness={0.82} roughness={0.22} emissive={ribColor} emissiveIntensity={0.12} />
          </mesh>
        );
      })}
      {planet.id !== 'obsidian-prime' && (
        <mesh position={[0, 16.5, -8]} rotation={[0.4, 0.2, 0.3]}>
          <torusGeometry args={[planet.id === 'solaris-gold' ? 4.2 : 3.4, 0.18, 8, segs]} />
          <meshStandardMaterial color={planet.accent} emissive={planet.accent} emissiveIntensity={0.35} metalness={0.6} roughness={0.3} />
        </mesh>
      )}
      {planet.id === 'solaris-gold' && (
        <mesh position={[8, 15, -14]}>
          <sphereGeometry args={[2.6, 16, 12]} />
          <meshBasicMaterial color="#f0c14a" />
        </mesh>
      )}
      {planet.id === 'emerald-velvet' && (
        <mesh position={[-9, 14.5, -15]}>
          <sphereGeometry args={[2.1, 16, 12]} />
          <meshBasicMaterial color="#7dffc8" />
        </mesh>
      )}
      <mesh position={[0, 0.045, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[ring.inner, ring.outer, segs]} />
        <meshStandardMaterial color={planet.accent} transparent opacity={0.1} />
      </mesh>
      {quality.id !== 'low' && (
        <pointLight position={[0, 9, 0]} color={planet.accent} intensity={planet.id === 'obsidian-prime' ? 0.35 : 0.7} distance={28} />
      )}
      <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[8.95, 9.15, segs]} />
        <meshStandardMaterial color={theme.goldTrim} metalness={0.85} roughness={0.22} />
      </mesh>
    </group>
  );
}
