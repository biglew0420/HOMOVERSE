import { lampLight } from '../lib/luxe';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { Object3D, type InstancedMesh } from 'three';
import type { LampSpot, TreeSpot } from '../lib/district';
import type { PlazaMaterials } from '../lib/pbr';
import type { QualitySettings } from '../lib/quality';
import { theme } from '../lib/theme';

const dummy = new Object3D();

const FOLIAGE = [
  { x: 0, y: 2.05, z: 0, r: 0.78, color: '#1e3b2c' },
  { x: 0.55, y: 1.55, z: 0.2, r: 0.5, color: '#2a5340' },
  { x: -0.5, y: 1.62, z: -0.18, r: 0.48, color: '#244636' },
  { x: 0.1, y: 2.45, z: -0.2, r: 0.4, color: '#326048' },
] as const;

function writeTree(mesh: InstancedMesh, trees: TreeSpot[], offset: { x: number; y: number; z: number }, scaleY = 1) {
  trees.forEach((tree, i) => {
    dummy.position.set(tree.x + offset.x * tree.scale, offset.y * tree.scale, tree.z + offset.z * tree.scale);
    dummy.scale.set(tree.scale, tree.scale * scaleY, tree.scale);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  });
  mesh.count = trees.length;
  mesh.instanceMatrix.needsUpdate = true;
}

export function InstancedTrees({ trees, mats, quality }: { trees: TreeSpot[]; mats: PlazaMaterials; quality: QualitySettings }) {
  const trunk = useRef<InstancedMesh>(null);
  const branch = useRef<InstancedMesh>(null);
  const foliage = useRef<Array<InstancedMesh | null>>([]);
  const layers = quality.id === 'low' ? 2 : 4;
  const segs = quality.treeSegments;
  const branchSegs = Math.max(6, segs - 4);
  const foliageSegs = Math.max(8, segs - 2);

  useLayoutEffect(() => {
    if (trunk.current) writeTree(trunk.current, trees, { x: 0, y: 0.75, z: 0 });
    if (branch.current) {
      trees.forEach((tree, i) => {
        dummy.position.set(tree.x + 0.18 * tree.scale, 1.25 * tree.scale, tree.z + 0.04 * tree.scale);
        dummy.scale.set(tree.scale, tree.scale, tree.scale);
        dummy.rotation.set(0.2, 0, -0.7);
        dummy.updateMatrix();
        branch.current!.setMatrixAt(i, dummy.matrix);
      });
      branch.current.count = trees.length;
      branch.current.instanceMatrix.needsUpdate = true;
    }
    FOLIAGE.slice(0, layers).forEach((layer, index) => {
      const mesh = foliage.current[index];
      if (mesh) writeTree(mesh, trees, { x: layer.x, y: layer.y, z: layer.z });
    });
  }, [trees, layers]);

  if (!trees.length) return null;
  return (
    <group userData={{ camCollide: true }}>
      <instancedMesh ref={trunk} args={[undefined, mats.wood, trees.length]} castShadow>
        <cylinderGeometry args={[0.07, 0.16, 1.5, segs]} />
      </instancedMesh>
      <instancedMesh ref={branch} args={[undefined, mats.wood, trees.length]} castShadow>
        <cylinderGeometry args={[0.025, 0.04, 0.55, branchSegs]} />
      </instancedMesh>
      {FOLIAGE.slice(0, layers).map((layer, index) => (
        <instancedMesh
          key={layer.color}
          ref={(node) => { foliage.current[index] = node; }}
          args={[undefined, undefined, trees.length]}
          castShadow
        >
          <sphereGeometry args={[layer.r, segs, foliageSegs]} />
          <meshStandardMaterial color={layer.color} roughness={0.86} />
        </instancedMesh>
      ))}
    </group>
  );
}

export function InstancedLamps({ spots, quality, player }: { spots: LampSpot[]; quality: QualitySettings; player: { x: number; z: number } }) {
  const pole = useRef<InstancedMesh>(null);
  const cap = useRef<InstancedMesh>(null);
  const bulb = useRef<InstancedMesh>(null);
  const glow = useRef<InstancedMesh>(null);
  const segs = quality.treeSegments;
  const poleMat = useMemo(() => ({ color: theme.ink, metalness: 0.65, roughness: 0.32 }), []);
  const capMat = useMemo(() => ({ color: theme.gold, metalness: 0.8, roughness: 0.28 }), []);
  const lit = useMemo(() => {
    const ranked = [...spots].sort((a, b) => (
      Math.hypot(player.x - a.x, player.z - a.z) - Math.hypot(player.x - b.x, player.z - b.z)
    ));
    return ranked.slice(0, quality.lampLights);
  }, [spots, player.x, player.z, quality.lampLights]);

  useLayoutEffect(() => {
    spots.forEach((lamp, i) => {
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.position.set(lamp.x, 1.5, lamp.z);
      dummy.updateMatrix();
      pole.current?.setMatrixAt(i, dummy.matrix);
      dummy.position.set(lamp.x, 3.12, lamp.z);
      dummy.rotation.set(Math.PI, 0, 0);
      dummy.updateMatrix();
      cap.current?.setMatrixAt(i, dummy.matrix);
      dummy.rotation.set(0, 0, 0);
      dummy.position.set(lamp.x, 3.0, lamp.z);
      dummy.updateMatrix();
      bulb.current?.setMatrixAt(i, dummy.matrix);
      dummy.position.set(lamp.x, 3.02, lamp.z);
      dummy.updateMatrix();
      glow.current?.setMatrixAt(i, dummy.matrix);
    });
    for (const mesh of [pole.current, cap.current, bulb.current, glow.current]) {
      if (!mesh) continue;
      mesh.count = spots.length;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }, [spots]);

  if (!spots.length) return null;
  return (
    <group>
      <instancedMesh ref={pole} args={[undefined, undefined, spots.length]} castShadow>
        <cylinderGeometry args={[0.035, 0.05, 3, segs]} />
        <meshStandardMaterial color={poleMat.color} metalness={poleMat.metalness} roughness={poleMat.roughness} />
      </instancedMesh>
      <instancedMesh ref={cap} args={[undefined, undefined, spots.length]} castShadow>
        <coneGeometry args={[0.22, 0.16, 12]} />
        <meshStandardMaterial color={capMat.color} metalness={capMat.metalness} roughness={capMat.roughness} />
      </instancedMesh>
      <instancedMesh ref={bulb} args={[undefined, undefined, spots.length]}>
        <sphereGeometry args={[0.11, 16, 12]} />
        <meshStandardMaterial color="#f0d78c" emissive={theme.gold} emissiveIntensity={0.9} />
      </instancedMesh>
      <instancedMesh ref={glow} args={[undefined, undefined, spots.length]}>
        <sphereGeometry args={[0.16, 12, 10]} />
        <meshStandardMaterial color={theme.coolRose} transparent opacity={0.12} emissive={theme.blush} emissiveIntensity={0.3} />
      </instancedMesh>
      {lit.map((lamp) => (
        <pointLight key={`${lamp.x}:${lamp.z}`} position={[lamp.x, 2.9, lamp.z]} color={lampLight(quality.id).color} intensity={lampLight(quality.id).intensity} distance={7} />
      ))}
    </group>
  );
}

