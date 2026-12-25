import { GOLDEN_HOUR_ID, SHOPS, type ShopDef, type ShopMaterial } from './shops';

export const STREET_HALF = 6;
export const WORLD = 16;
export const RING_RADIUS = 11.2;
export const WALK_RADIUS = 8.7;
export const AVATAR_RADIUS = 0.32;
export const WALK_SPEED = 2.6;
export const MAX_FRAME_DT = 0.05;
export const SLOT_REACH = 2.4;
export const FOUNTAIN_RADIUS = 1.32;
export const SPAWN = { x: 0, z: 4.35 };
export const BENCH = { x: 3.15, z: 1.55, rotY: -0.7 };

export const PUBLIC_DISTRICT_LABEL = 'Procedural synthetic open-air district. Not a real mall, map, or directions.';

export type Storefront = {
  id: string;
  name: string;
  signColor: string;
  awningColor: string;
  material: ShopMaterial;
  enterable: boolean;
  playable: boolean;
  href?: string;
  kind: ShopDef['kind'];
  searchHint: string;
  x: number;
  z: number;
  rotY: number;
  w: number;
  h: number;
  d: number;
  interactX: number;
  interactZ: number;
  padIndex: number;
};

export type TreeSpot = { x: number; z: number; scale: number };
export type LampSpot = { x: number; z: number };

export type District = {
  seed: string;
  publicName: string;
  fountain: boolean;
  storefronts: Storefront[];
  trees: TreeSpot[];
  lamps: LampSpot[];
};

export function hashString(value: string): number {
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mulberry32(seed: number) {
  let a = seed || 1;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function frameStep(dt: number): number {
  if (!Number.isFinite(dt) || dt <= 0) return 0;
  return Math.min(dt, MAX_FRAME_DT);
}

/** Camera-relative stick/keys. Yaw 0: forward is -Z, right is +X. */
export function wishVector(ax: number, az: number, yaw: number): { dx: number; dz: number } {
  const forward = -az;
  const strafe = ax;
  return {
    dx: strafe * Math.cos(yaw) + forward * Math.sin(yaw),
    dz: strafe * Math.sin(yaw) - forward * Math.cos(yaw),
  };
}

export function blocked(x: number, z: number, radius: number, fountain: boolean): boolean {
  if (Math.abs(x) > WORLD - radius || Math.abs(z) > WORLD - radius) return true;
  const r = Math.hypot(x, z);
  if (r > WALK_RADIUS - radius) return true;
  if (fountain && r < FOUNTAIN_RADIUS + radius) return true;
  return false;
}

export const ARRIVE_RADIUS = 0.34;
export const FOUNTAIN_CLEARANCE = FOUNTAIN_RADIUS + AVATAR_RADIUS + 0.46;

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function wrapAngle(delta: number) {
  let next = delta;
  while (next > Math.PI) next -= Math.PI * 2;
  while (next < -Math.PI) next += Math.PI * 2;
  return next;
}

export function segmentHitsFountain(ax: number, az: number, bx: number, bz: number, radius = FOUNTAIN_CLEARANCE): boolean {
  const dx = bx - ax;
  const dz = bz - az;
  const len2 = dx * dx + dz * dz;
  const t = len2 > 1e-10 ? clamp(-(ax * dx + az * dz) / len2, 0, 1) : 0;
  return Math.hypot(ax + dx * t, az + dz * t) < radius;
}

/** Next steer point: the goal when the plaza is clear, otherwise a ring waypoint around the fountain. */
export function plazaSteerTarget(x: number, z: number, goalX: number, goalZ: number, fountain: boolean): { x: number; z: number } {
  if (!fountain || !segmentHitsFountain(x, z, goalX, goalZ)) return { x: goalX, z: goalZ };
  const r = Math.hypot(x, z);
  if (r < FOUNTAIN_CLEARANCE + 0.04) {
    const nx = r < 1e-4 ? 0 : x / r;
    const nz = r < 1e-4 ? 1 : z / r;
    return { x: nx * (FOUNTAIN_CLEARANCE + 0.22), z: nz * (FOUNTAIN_CLEARANCE + 0.22) };
  }
  const ang = Math.atan2(z, x);
  const goalAng = Math.atan2(goalZ, goalX);
  const delta = wrapAngle(goalAng - ang);
  const dir = delta === 0 ? 1 : Math.sign(delta);
  const look = ang + dir * Math.min(Math.abs(delta) || 0.55, 0.72);
  const ring = Math.max(FOUNTAIN_CLEARANCE + 0.16, Math.min(Math.max(r, FOUNTAIN_CLEARANCE + 0.16), WALK_RADIUS - AVATAR_RADIUS - 0.28));
  return { x: Math.cos(look) * ring, z: Math.sin(look) * ring };
}

function tangentSlide(x: number, z: number, dx: number, dz: number, fountain: boolean): { x: number; z: number } | null {
  const r = Math.hypot(x, z);
  if (r < 1e-4) return null;
  const step = Math.min(Math.hypot(dx, dz), 0.42);
  if (step < 1e-5) return null;
  const rx = x / r;
  const rz = z / r;
  const t1x = -rz;
  const t1z = rx;
  const prefer = t1x * dx + t1z * dz >= 0 ? 1 : -1;
  const candidates = [
    { x: x + t1x * prefer * step, z: z + t1z * prefer * step },
    { x: x - t1x * prefer * step, z: z - t1z * prefer * step },
    { x: x + rx * step, z: z + rz * step },
    { x: x - rx * step, z: z - rz * step },
  ];
  for (const next of candidates) {
    if (!blocked(next.x, next.z, AVATAR_RADIUS, fountain)) return next;
  }
  return null;
}

/** Walk with axis slides, then tangent slides around the fountain or plaza ring. */
export function slideMove(x: number, z: number, dx: number, dz: number, fountain: boolean): { x: number; z: number } {
  if (!blocked(x + dx, z + dz, AVATAR_RADIUS, fountain)) return { x: x + dx, z: z + dz };
  const xFree = !blocked(x + dx, z, AVATAR_RADIUS, fountain);
  const zFree = !blocked(x, z + dz, AVATAR_RADIUS, fountain);
  if (xFree && zFree) return Math.abs(dx) >= Math.abs(dz) ? { x: x + dx, z } : { x, z: z + dz };
  if (xFree) return { x: x + dx, z };
  if (zFree) return { x, z: z + dz };
  return tangentSlide(x, z, dx, dz, fountain) ?? { x, z };
}

export function tryMove(x: number, z: number, dx: number, dz: number, fountain: boolean): { x: number; z: number } {
  return slideMove(x, z, dx, dz, fountain);
}

export function autopilotStep(
  x: number,
  z: number,
  goalX: number,
  goalZ: number,
  step: number,
  fountain: boolean,
  stall = 0,
): { x: number; z: number; arrived: boolean; stall: number; yaw: number } {
  const dist = Math.hypot(goalX - x, goalZ - z);
  if (dist <= ARRIVE_RADIUS) {
    return { x, z, arrived: true, stall: 0, yaw: Math.atan2(-(goalX - x), -(goalZ - z)) };
  }

  const target = plazaSteerTarget(x, z, goalX, goalZ, fountain);
  let dx = target.x - x;
  let dz = target.z - z;
  let span = Math.hypot(dx, dz);
  if (span < 1e-5) {
    const r = Math.hypot(x, z) || 1;
    dx = -z / r;
    dz = x / r;
    span = 1;
  }
  const stride = Math.min(span, Math.max(step, 0));
  let next = slideMove(x, z, (dx / span) * stride, (dz / span) * stride, fountain);
  let moved = Math.hypot(next.x - x, next.z - z);
  let nextStall = moved < 0.004 ? stall + 1 : 0;

  if (nextStall >= 3) {
    const r = Math.hypot(x, z) || 1;
    const ang = Math.atan2(z, x);
    const dir = Math.sign(wrapAngle(Math.atan2(goalZ, goalX) - ang)) || 1;
    const ring = fountain && r < FOUNTAIN_CLEARANCE + 0.9 ? FOUNTAIN_CLEARANCE + 0.28 : Math.min(r + 0.08, WALK_RADIUS - AVATAR_RADIUS - 0.2);
    const look = ang + dir * 0.4;
    const recover = slideMove(x, z, Math.cos(look) * ring - x, Math.sin(look) * ring - z, fountain);
    if (Math.hypot(recover.x - x, recover.z - z) > 0.004) {
      next = recover;
    } else {
      next = slideMove(x, z, (x / r) * 0.16 + (-z / r) * dir * 0.16, (z / r) * 0.16 + (x / r) * dir * 0.16, fountain);
    }
    nextStall = 0;
    moved = Math.hypot(next.x - x, next.z - z);
    dx = next.x - x;
    dz = next.z - z;
  }

  return {
    x: next.x,
    z: next.z,
    arrived: Math.hypot(goalX - next.x, goalZ - next.z) <= ARRIVE_RADIUS,
    stall: nextStall,
    yaw: Math.atan2(-(dx || goalX - next.x), -(dz || goalZ - next.z)),
  };
}

const PAD_COUNT = SHOPS.length;
const INSET = 2.9;

function padPose(index: number) {
  const angle = (index / PAD_COUNT) * Math.PI * 2;
  // angle 0 is due north (−Z), so spawn (facing −Z) looks at the fountain and Golden Hour beyond it.
  const x = Math.sin(angle) * RING_RADIUS;
  const z = -Math.cos(angle) * RING_RADIUS;
  return {
    angle,
    x,
    z,
    rotY: -angle,
    interactX: Math.sin(angle) * (RING_RADIUS - INSET),
    interactZ: -Math.cos(angle) * (RING_RADIUS - INSET),
  };
}

function toStorefront(shop: ShopDef, index: number, rand: () => number): Storefront {
  const pad = padPose(index);
  return {
    ...pad,
    id: shop.id,
    name: shop.name,
    signColor: shop.signColor,
    awningColor: shop.awningColor,
    material: shop.material,
    enterable: shop.enterable,
    playable: shop.playable,
    href: shop.href,
    kind: shop.kind,
    searchHint: shop.searchHint,
    w: Math.min(4.5 + rand() * 0.45, ((Math.PI * 2 * RING_RADIUS) / PAD_COUNT) * 0.78),
    h: 5.1 + rand() * 1.35,
    d: 3.2,
    padIndex: index,
  };
}

export function buildDistrict(seed: string, publicName: string): District {
  const rand = mulberry32(hashString(seed));
  const golden = SHOPS.find((shop) => shop.id === GOLDEN_HOUR_ID)!;
  const rest = SHOPS.filter((shop) => shop.id !== GOLDEN_HOUR_ID);
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  // Pad 0 is due north (−Z), always Golden Hour, visible beyond the fountain from spawn.
  const storefronts = [toStorefront(golden, 0, rand), ...rest.map((shop, i) => toStorefront(shop, i + 1, rand))];

  const trees: TreeSpot[] = [];
  for (let i = 0; i < PAD_COUNT; i++) {
    const angle = ((i + 0.5) / PAD_COUNT) * Math.PI * 2;
    const radius = 13.4 + rand() * 0.5;
    trees.push({
      x: Math.sin(angle) * radius,
      z: Math.cos(angle) * radius,
      scale: 0.8 + rand() * 0.28,
    });
  }

  const lamps: LampSpot[] = [];
  for (let i = 0; i < PAD_COUNT; i++) {
    const angle = (i / PAD_COUNT) * Math.PI * 2 + Math.PI / PAD_COUNT;
    const radius = 6.35;
    lamps.push({ x: Math.sin(angle) * radius, z: Math.cos(angle) * radius });
  }

  return {
    seed,
    publicName,
    fountain: true,
    storefronts,
    trees,
    lamps,
  };
}

export function nearestStore(x: number, z: number, district: District, reach = SLOT_REACH): Storefront | null {
  let best: Storefront | null = null;
  let bestDist = reach;
  for (const store of district.storefronts) {
    const dist = Math.hypot(x - store.interactX, z - store.interactZ);
    if (dist <= bestDist) {
      best = store;
      bestDist = dist;
    }
  }
  return best;
}

export function nearestEnterable(x: number, z: number, district: District, reach = SLOT_REACH): Storefront | null {
  const near = nearestStore(x, z, district, reach);
  return near && near.enterable ? near : null;
}

/** Playable means the Golden Hour door (the demo slot lives inside). */
export function nearestPlayable(x: number, z: number, district: District, reach = SLOT_REACH): Storefront | null {
  const near = nearestStore(x, z, district, reach);
  return near && near.playable ? near : null;
}

export function storeById(district: District, id: string): Storefront | undefined {
  return district.storefronts.find((store) => store.id === id);
}

export function districtSignature(district: District): string {
  const plays = district.storefronts.map((store) => `${store.id}@${store.padIndex}`);
  const heights = district.storefronts.map((store) => store.h.toFixed(2)).join(',');
  return `${plays.join('|')}|f${district.fountain ? 1 : 0}|${heights}`;
}
