import { BufferAttribute, BufferGeometry, type SkinnedMesh } from 'three';
import type { OutfitId } from './avatarStyle';

/** Body regions by dominant joint name. Garments are offset shells of the CC0 body, skinned to the same skeleton. */
export type Region = 'torso' | 'upperArm' | 'lowerArm' | 'hips' | 'thigh' | 'calf' | 'foot';
export function regionOf(bone: string): Region | null {
  if (/^spine_0[123]$|^clavicle_/.test(bone)) return 'torso';
  if (/^upperarm_/.test(bone)) return 'upperArm';
  if (/^lowerarm_/.test(bone)) return 'lowerArm';
  if (bone === 'pelvis') return 'hips';
  if (/^thigh_/.test(bone)) return 'thigh';
  if (/^calf_/.test(bone)) return 'calf';
  if (/^(foot|ball)_/.test(bone)) return 'foot';
  return null;
}

export type GarmentPart = { regions: Region[]; color: string; roughness: number; metalness: number; offset: number; clearcoat?: number; sheen?: boolean };

/** Every outfit is a few parts on one skeleton. Offsets are in metres along the normal. */
export const OUTFIT_PARTS: Record<OutfitId, GarmentPart[]> = {
  'black-gold': [
    { regions: ['torso', 'upperArm', 'lowerArm', 'hips'], color: '#141210', roughness: 0.48, metalness: 0.12, offset: 0.012, sheen: true },
    { regions: ['thigh', 'calf'], color: '#0e0e0e', roughness: 0.7, metalness: 0.02, offset: 0.01 },
    { regions: ['foot'], color: '#1a1a1a', roughness: 0.35, metalness: 0.1, offset: 0.012 },
  ],
  'gold-trim': [
    { regions: ['torso', 'upperArm', 'lowerArm', 'hips'], color: '#2a2418', roughness: 0.5, metalness: 0.2, offset: 0.012 },
    { regions: ['thigh', 'calf'], color: '#12100e', roughness: 0.7, metalness: 0.02, offset: 0.01 },
    { regions: ['foot'], color: '#c9a45b', roughness: 0.3, metalness: 0.8, offset: 0.012 },
  ],
  night: [
    { regions: ['torso', 'upperArm', 'lowerArm', 'hips'], color: '#1b2430', roughness: 0.6, metalness: 0.05, offset: 0.012 },
    { regions: ['thigh', 'calf'], color: '#12141a', roughness: 0.7, metalness: 0.02, offset: 0.01 },
    { regions: ['foot'], color: '#0e1014', roughness: 0.4, metalness: 0.1, offset: 0.012 },
  ],
  ivory: [
    { regions: ['torso', 'upperArm', 'lowerArm', 'hips'], color: '#e7d8c4', roughness: 0.66, metalness: 0.02, offset: 0.012 },
    { regions: ['thigh', 'calf'], color: '#2a2622', roughness: 0.7, metalness: 0.02, offset: 0.01 },
    { regions: ['foot'], color: '#1a1612', roughness: 0.4, metalness: 0.1, offset: 0.012 },
  ],
  knight: [
    { regions: ['torso', 'upperArm', 'lowerArm', 'hips', 'thigh', 'calf', 'foot'], color: '#a9adb3', roughness: 0.25, metalness: 0.92, offset: 0.02, clearcoat: 0.4 },
  ],
  suit: [
    { regions: ['torso', 'upperArm', 'lowerArm', 'hips'], color: '#17171c', roughness: 0.55, metalness: 0.04, offset: 0.013, sheen: true },
    { regions: ['thigh', 'calf'], color: '#17171c', roughness: 0.6, metalness: 0.03, offset: 0.01, sheen: true },
    { regions: ['foot'], color: '#0a0a0a', roughness: 0.2, metalness: 0.2, offset: 0.012, clearcoat: 1 },
  ],
  tank: [
    { regions: ['torso'], color: '#f4eee2', roughness: 0.8, metalness: 0, offset: 0.006 },
    { regions: ['hips', 'thigh'], color: '#c98ba5', roughness: 0.75, metalness: 0, offset: 0.008 },
    { regions: ['foot'], color: '#f4eee2', roughness: 0.6, metalness: 0, offset: 0.012 },
  ],
  leather: [
    { regions: ['torso', 'upperArm', 'lowerArm'], color: '#0c0b0b', roughness: 0.32, metalness: 0.1, offset: 0.014, clearcoat: 0.8 },
    { regions: ['hips', 'thigh', 'calf'], color: '#0c0b0b', roughness: 0.3, metalness: 0.1, offset: 0.01, clearcoat: 0.8 },
    { regions: ['foot'], color: '#050505', roughness: 0.25, metalness: 0.2, offset: 0.014, clearcoat: 1 },
  ],
  robe: [
    { regions: ['torso', 'upperArm', 'hips', 'thigh', 'calf'], color: '#c9a45b', roughness: 0.35, metalness: 0.55, offset: 0.03, sheen: true },
    { regions: ['foot'], color: '#2a2418', roughness: 0.5, metalness: 0.1, offset: 0.012 },
  ],
};

const cache = new WeakMap<BufferGeometry, Map<string, BufferGeometry>>();

/** Build (and cache) a skinned shell geometry covering the given regions, pushed out along the normal. */
export function shellGeometry(body: SkinnedMesh, regions: Region[], offsetMetres: number): BufferGeometry | null {
  const src = body.geometry;
  const key = `${regions.join('+')}@${offsetMetres}`;
  let byKey = cache.get(src);
  if (!byKey) { byKey = new Map(); cache.set(src, byKey); }
  const hit = byKey.get(key);
  if (hit) return hit;
  const pos = src.getAttribute('position');
  const nor = src.getAttribute('normal');
  const si = src.getAttribute('skinIndex');
  const sw = src.getAttribute('skinWeight');
  const index = src.getIndex();
  if (!pos || !nor || !si || !sw || !index) return null;
  const bones = body.skeleton.bones.map((b) => b.name);
  const want = new Set(regions);
  const vOk = new Uint8Array(pos.count);
  for (let v = 0; v < pos.count; v += 1) {
    let best = 0; let bestW = -1;
    for (let k = 0; k < 4; k += 1) {
      const w = sw.getComponent(v, k);
      if (w > bestW) { bestW = w; best = si.getComponent(v, k); }
    }
    const r = regionOf(bones[best] ?? '');
    vOk[v] = r && want.has(r) ? 1 : 0;
  }
  // Offset in local units: the body's world height is ~1.8 m.
  src.computeBoundingBox();
  const bb = src.boundingBox!;
  const span = Math.max(bb.max.x - bb.min.x, bb.max.y - bb.min.y, bb.max.z - bb.min.z) || 1;
  const off = offsetMetres * (span / 1.8);
  const out = new Float32Array(pos.count * 3);
  for (let v = 0; v < pos.count; v += 1) {
    out[v * 3] = pos.getX(v) + nor.getX(v) * off;
    out[v * 3 + 1] = pos.getY(v) + nor.getY(v) * off;
    out[v * 3 + 2] = pos.getZ(v) + nor.getZ(v) * off;
  }
  const tri: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i); const b = index.getX(i + 1); const c = index.getX(i + 2);
    if (vOk[a] || vOk[b] || vOk[c]) tri.push(a, b, c);
  }
  if (!tri.length) return null;
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(out, 3));
  g.setAttribute('normal', nor);
  g.setAttribute('skinIndex', si);
  g.setAttribute('skinWeight', sw);
  g.setIndex(tri);
  g.computeBoundingSphere();
  byKey.set(key, g);
  return g;
}
