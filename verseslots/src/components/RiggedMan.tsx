import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { AnimationMixer, Color, MeshPhysicalMaterial, MeshStandardMaterial, SkinnedMesh, type AnimationAction, type Group, type Object3D } from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { OUTFIT_PARTS, shellGeometry } from '../lib/outfitShells';
import { HAIR_COLORS, type AvatarStyle } from '../lib/avatarStyle';

/** CC0 Quaternius Universal Base Character (male) + Universal Animation Library clips. See ASSETS.md. */
export const MAN_URL = `${(import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? './'}models/man.glb`;

/** Multipliers over the light base skin texture. */
const SKIN_TINT = ['#ffffff', '#f2d3b8', '#cf9a70', '#94603e', '#5c3b2b'];

export type ManMotion = 'idle' | 'walk' | 'jog' | 'dance' | 'sit' | 'talk';

export function RiggedMan({ style, motion, physical = false, castShadow = true, speedRef }: {
  style: AvatarStyle;
  /** Fixed motion; ignored when speedRef is given. */
  motion?: ManMotion;
  physical?: boolean;
  castShadow?: boolean;
  /** Live speed in m/s; picks idle / walk / jog with cross-fades. */
  speedRef?: React.MutableRefObject<number>;
}) {
  const gltf = useGLTF(MAN_URL, false, true);
  const root = useMemo(() => cloneSkinned(gltf.scene) as Group, [gltf.scene]);
  const mixer = useMemo(() => new AnimationMixer(root), [root]);
  const actions = useMemo(() => {
    const map: Record<string, AnimationAction> = {};
    for (const clip of gltf.animations) map[clip.name] = mixer.clipAction(clip);
    return map;
  }, [gltf.animations, mixer]);
  const current = useRef<string | null>(null);

  const body = useMemo(() => {
    let found: SkinnedMesh | null = null;
    root.traverse((o: Object3D) => {
      const m = o as SkinnedMesh;
      if (m.isSkinnedMesh) {
        m.castShadow = castShadow;
        m.frustumCulled = false;
        if (/Retopology|SuperHero/i.test(m.name) || /Retopology/.test(m.geometry.name)) found = m;
      }
    });
    if (!found) root.traverse((o: Object3D) => { const m = o as SkinnedMesh; if (m.isSkinnedMesh && (!found || m.geometry.attributes.position.count > found.geometry.attributes.position.count)) found = m; });
    return found as SkinnedMesh | null;
  }, [root, castShadow]);

  // Skin tone, hair choice and colour.
  useEffect(() => {
    if (body) {
      const mat = (body.material as MeshStandardMaterial).clone();
      mat.color = new Color(SKIN_TINT[style.skin] ?? SKIN_TINT[0]);
      body.material = mat;
    }
    const hairPick = style.hair === 'none' ? 'hair_buzz' : style.hair === 'long' ? 'hair_long' : 'hair_short';
    root.traverse((o: Object3D) => {
      if (!o.name.startsWith('hair_')) return;
      const m = o as SkinnedMesh;
      o.visible = o.name === hairPick || (o.name === 'hair_beard' && style.skin % 2 === 1);
      if (m.isSkinnedMesh) {
        const mat = (m.material as MeshStandardMaterial).clone();
        mat.color = new Color(HAIR_COLORS[style.hairColor] ?? HAIR_COLORS[0]);
        m.material = mat;
      }
    });
  }, [body, root, style.skin, style.hair, style.hairColor]);

  // Outfit: skinned offset shells on the same skeleton.
  useEffect(() => {
    if (!body?.parent) return;
    const made: SkinnedMesh[] = [];
    for (const part of OUTFIT_PARTS[style.outfit] ?? []) {
      const geo = shellGeometry(body, part.regions, part.offset);
      if (!geo) continue;
      const mat = physical
        ? new MeshPhysicalMaterial({ color: part.color, roughness: part.roughness, metalness: part.metalness, clearcoat: part.clearcoat ?? 0, clearcoatRoughness: 0.2, sheen: part.sheen ? 0.6 : 0, sheenColor: new Color(part.color).offsetHSL(0, 0, 0.2) })
        : new MeshStandardMaterial({ color: part.color, roughness: part.roughness, metalness: part.metalness });
      const shell = new SkinnedMesh(geo, mat);
      shell.name = 'outfit';
      shell.castShadow = castShadow;
      shell.frustumCulled = false;
      shell.position.copy(body.position);
      shell.quaternion.copy(body.quaternion);
      shell.scale.copy(body.scale);
      body.parent.add(shell);
      shell.bind(body.skeleton, body.bindMatrix);
      made.push(shell);
    }
    return () => { for (const s of made) { s.parent?.remove(s); (s.material as MeshStandardMaterial).dispose(); } };
  }, [body, style.outfit, physical, castShadow]);

  const play = (name: string) => {
    const next = actions[name] ?? actions.idle;
    if (!next || current.current === name) return;
    const prev = current.current ? actions[current.current] : null;
    next.reset().setEffectiveWeight(1).fadeIn(0.25).play();
    prev?.fadeOut(0.25);
    current.current = name;
  };

  useEffect(() => {
    if (!speedRef) play(motion ?? 'idle');
    // Desync crowds.
    mixer.update(Math.random() * 2);
    return () => { mixer.stopAllAction(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [motion, speedRef, mixer]);

  useFrame((_, dt) => {
    if (speedRef) {
      const s = speedRef.current;
      play(s > 3.2 ? 'jog' : s > 0.25 ? 'walk' : 'idle');
      const a = current.current ? actions[current.current] : null;
      if (a && (current.current === 'walk' || current.current === 'jog')) a.timeScale = Math.min(1.9, Math.max(0.7, s / 1.6));
    }
    mixer.update(Math.min(dt, 0.1));
  });

  return <primitive object={root} />;
}

useGLTF.preload(MAN_URL, false, true);
