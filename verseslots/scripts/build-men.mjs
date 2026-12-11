#!/usr/bin/env node
/**
 * Build public/models/man.glb from CC0 Quaternius packs (free "Standard" versions):
 *   - Universal Base Characters (Superhero_Male_FullBody, CC0 1.0)
 *   - Universal Animation Library (UAL1_Standard.glb, CC0 1.0)
 * Download both from quaternius.com / quaternius.itch.io (free, no login), unzip, then:
 *   UBC_DIR=".../Universal Base Characters[Standard]" UAL_DIR=".../Universal Animation Library[Standard]" \
 *   node scripts/build-men.mjs
 * Needs (outside the app): @gltf-transform/core, extensions, functions, meshoptimizer, sharp
 *   (set GT_NODE_MODULES to their node_modules dir if they are not installed here).
 * Output: rigged, skinned male with Idle/Walk/Jog/Sprint/Dance/Sit clips, meshopt-compressed, WebP textures.
 */
import { createRequire } from 'node:module';
import { existsSync, copyFileSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const req = createRequire(process.env.GT_NODE_MODULES ? join(process.env.GT_NODE_MODULES, 'x.js') : import.meta.url);
const imp = async (name) => import(req.resolve(name));
const { NodeIO } = await imp('@gltf-transform/core');
const { ALL_EXTENSIONS } = await imp('@gltf-transform/extensions');
const { mergeDocuments, prune, dedup, resample, quantize, meshopt, textureCompress, weld, unpartition } = await imp('@gltf-transform/functions');
const { MeshoptEncoder, MeshoptDecoder } = await imp('meshoptimizer');
const sharp = (await imp('sharp')).default;

const UBC = process.env.UBC_DIR;
const UAL = process.env.UAL_DIR;
if (!UBC || !UAL) { console.error('Set UBC_DIR and UAL_DIR (see header).'); process.exit(2); }
const bodyDir = join(UBC, 'Base Characters', 'Godot - UE');
// The free pack references a few *_png.png names that ship without the suffix.
for (const n of ['T_Hair_1_Normal', 'T_Hair_2_Normal', 'T_Eye_Normal']) {
  const want = join(bodyDir, `${n}_png.png`);
  if (!existsSync(want) && existsSync(join(bodyDir, `${n}.png`))) copyFileSync(join(bodyDir, `${n}.png`), want);
}

await MeshoptEncoder.ready;
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(join(bodyDir, 'Superhero_Male_FullBody.gltf'));
const anims = await io.read(join(UAL, 'Unreal-Godot', 'UAL1_Standard.glb'));

// Lighter base skin so the in-game tone tint can go both ways.
import('node:fs').then(() => {});
const { readFileSync } = await import('node:fs');
const lightTex = join(UBC, 'Base Characters', 'Textures', 'T_Superhero_Male_Ligh.png');
const bodyMat = doc.getRoot().listMaterials().find((m) => m.getName() === 'MI_Superhero_Male');
if (bodyMat?.getBaseColorTexture() && existsSync(lightTex)) bodyMat.getBaseColorTexture().setImage(readFileSync(lightTex));

// Hairstyles rigged to the head bone (CC0, same pack). Rebound onto this skeleton by joint name.
const HAIR = { Hair_SimpleParted: 'hair_short', Hair_Long: 'hair_long', Hair_Buzzed: 'hair_buzz', Hair_Beard: 'hair_beard' };
const hairDir = join(UBC, 'Hairstyles', 'Rigged to Head Bone', 'glTF (Godot -Unreal)');
const hairDocs = [];
for (const [file, label] of Object.entries(HAIR)) {
  const f = join(hairDir, `${file}.gltf`);
  if (existsSync(f)) hairDocs.push([await io.read(f), label]);
}

const KEEP = { Idle_Loop: 'idle', Walk_Loop: 'walk', Jog_Fwd_Loop: 'jog', Sprint_Loop: 'sprint', Dance_Loop: 'dance', Sitting_Idle_Loop: 'sit', Idle_Talking_Loop: 'talk' };
const root = doc.getRoot();
const byName = new Map(root.listNodes().map((n) => [n.getName(), n]));

const map = mergeDocuments(doc, anims);
for (const anim of anims.getRoot().listAnimations()) {
  const copy = map.get(anim);
  if (!copy) continue;
  const short = KEEP[anim.getName()];
  if (!short) { copy.dispose(); continue; }
  copy.setName(short);
  for (const ch of copy.listChannels()) {
    const target = ch.getTargetNode();
    const path = ch.getTargetPath();
    const mine = target && byName.get(target.getName());
    // Different proportions: keep rotations everywhere, translation only on the pelvis, drop scale.
    if (!mine || path === 'scale' || (path === 'translation' && target.getName() !== 'pelvis')) {
      const s = ch.getSampler(); ch.dispose(); if (s && !s.listParents().some((p) => p.propertyType === 'AnimationChannel')) s.dispose();
      continue;
    }
    ch.setTargetNode(mine);
  }
}
const bodyNode = root.listNodes().find((n) => n.getName() === 'SuperHero_Male');
const bodySkin = bodyNode?.getSkin();
for (const [hdoc, label] of hairDocs) {
  const hmap = mergeDocuments(doc, hdoc);
  for (const n of hdoc.getRoot().listNodes()) {
    const mesh = n.getMesh();
    if (!mesh || !n.getSkin()) continue;
    const copy = hmap.get(n);
    copy.setName(label);
    copy.getMesh().setName(label);
    copy.setSkin(bodySkin);
    copy.listParents().forEach((p) => { if (p.removeChild) p.removeChild(copy); });
    root.listScenes()[0].addChild(copy);
  }
}

// Drop the mannequin scene, meshes and skin that came along with the clips.
for (const scene of root.listScenes()) if (scene !== root.getDefaultScene() && scene !== root.listScenes()[0]) scene.dispose();
for (const node of root.listNodes()) if ((!byName.has(node.getName()) || byName.get(node.getName()) !== node) && !node.getName().startsWith('hair_')) {
  if (root.listScenes()[0].listChildren().includes(node)) root.listScenes()[0].removeChild(node);
}
for (const mesh of root.listMeshes()) if (mesh.getName() === 'Mannequin') mesh.dispose();
for (const mat of root.listMaterials()) if (mat.getName() === 'M_Main' || mat.getName() === 'M_Joints') mat.dispose();
root.setDefaultScene(root.listScenes()[0]);

await doc.transform(
  prune({ keepAttributes: false }),
  dedup(),
  resample(),
  weld(),
  textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [768, 768], quality: 78 }),
  quantize(),
  meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
  prune(),
  unpartition(),
);
const out = join(here, '..', 'public', 'models', 'man.glb');
await io.write(out, doc);
const r = doc.getRoot();
console.log('wrote', out, (statSync(out).size / 1024).toFixed(0), 'KB', 'anims:', r.listAnimations().map((a) => a.getName()).join(','), 'meshes:', r.listMeshes().map((m) => m.getName()).join(','), 'skins:', r.listSkins().length);
