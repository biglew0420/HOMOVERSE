import { Text } from '@react-three/drei';
import { PRIDE_STRIPES, useAccent } from '../lib/luxe';
import { theme } from '../lib/theme';
import type { QualitySettings } from '../lib/quality';

/** Gold inlays, boutique plaques and the optional pride band, laid over the black marble plaza. */
export function LuxeLayer({ quality }: { quality: QualitySettings }) {
  const accent = useAccent();
  const segs = quality.circleSegments;
  const rich = quality.id !== 'low';
  return (
    <group>
      {/* Gold inlay rings */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.035, 0]} receiveShadow>
        <ringGeometry args={[7.82, 7.98, segs]} />
        <meshStandardMaterial color={theme.goldTrim} metalness={0.9} roughness={0.22} emissive={theme.gold} emissiveIntensity={0.08} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.035, 0]}>
        <ringGeometry args={[3.3, 3.42, segs]} />
        <meshStandardMaterial color={theme.goldTrim} metalness={0.9} roughness={0.22} />
      </mesh>
      {rich && Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2;
        return (
          <mesh key={i} position={[Math.sin(a) * 5.6, 0.034, Math.cos(a) * 5.6]} rotation={[-Math.PI / 2, 0, -a]}>
            <planeGeometry args={[0.07, 4.4]} />
            <meshStandardMaterial color={theme.gold} metalness={0.85} roughness={0.25} />
          </mesh>
        );
      })}
      {accent === 'pride' && PRIDE_STRIPES.map((c, i) => (
        <mesh key={c} rotation-x={-Math.PI / 2} position={[0, 0.038, 0]}>
          <ringGeometry args={[8.0 + i * 0.09, 8.09 + i * 0.09, segs]} />
          <meshStandardMaterial color={c} emissive={c} emissiveIntensity={rich ? 0.35 : 0.2} roughness={0.5} />
        </mesh>
      ))}
      {accent === 'pride' && rich && (
        <group position={[0, 3.3, -9.2]}>
          {PRIDE_STRIPES.map((c, i) => (
            <mesh key={c} position={[0, 0.5 - i * 0.2, 0]}>
              <planeGeometry args={[3.2, 0.2]} />
              <meshStandardMaterial color={c} emissive={c} emissiveIntensity={0.25} side={2} />
            </mesh>
          ))}
        </group>
      )}
      <Text position={[0, 0.05, -3.9]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.22} color={theme.goldTrim} anchorX="center" letterSpacing={0.3}>
        MAISON HOMOVERSE
      </Text>
    </group>
  );
}
