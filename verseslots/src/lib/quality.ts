/** Render quality tiers for the plaza. High/Medium/Low plus LOD and DPR caps. */

export const QUALITY_IDS = ['high', 'medium', 'low'] as const;
export type QualityId = (typeof QUALITY_IDS)[number];

export const QUALITY_STORAGE_KEY = 'verseslots.quality.v1';

export type QualitySettings = {
  id: QualityId;
  label: string;
  dpr: [number, number];
  shadows: boolean;
  shadowMap: number;
  softShadows: boolean;
  ao: boolean;
  bloom: boolean;
  env: boolean;
  anisotropy: number;
  lampLights: number;
  dust: boolean;
  lodNear: number;
  lodFar: number;
  vignette: boolean;
  colorGrade: boolean;
  smaa: boolean;
  physicalMaterials: boolean;
  toneMapping: 'agx' | 'aces';
  exposure: number;
  antialias: boolean;
  treeSegments: number;
  circleSegments: number;
};

export function isQualityId(value: string): value is QualityId {
  return (QUALITY_IDS as readonly string[]).includes(value);
}

export function isMobileUa(ua: string): boolean {
  return /Mobi|Android|iPhone|iPad|iPod/i.test(ua);
}

export type QualityHints = {
  deviceMemory?: number;
  hardwareConcurrency?: number;
  userAgent?: string;
  devicePixelRatio?: number;
};

export function detectDefaultQuality(hints: QualityHints = {}): QualityId {
  const mobile = isMobileUa(hints.userAgent ?? '');
  const mem = hints.deviceMemory;
  const cores = hints.hardwareConcurrency ?? 4;
  if ((mem != null && mem <= 2) || cores <= 2) return 'low';
  if (mobile || (mem != null && mem <= 4) || cores <= 4) return 'medium';
  return 'high';
}

export function dprRange(id: QualityId, deviceDpr: number, mobile: boolean): [number, number] {
  const cap = id === 'high' ? (mobile ? 1.5 : 2) : id === 'medium' ? (mobile ? 1.25 : 1.5) : 1;
  const max = Math.max(1, Math.min(deviceDpr || 1, cap));
  return [1, max];
}

export function qualitySettings(id: QualityId, hints: QualityHints = {}): QualitySettings {
  const mobile = isMobileUa(hints.userAgent ?? '');
  const dpr = dprRange(id, hints.devicePixelRatio ?? 1, mobile);
  if (id === 'high') {
    return {
      id, label: 'High', dpr, shadows: true, shadowMap: 2048, softShadows: true,
      ao: true, bloom: true, env: true, anisotropy: 8, lampLights: 4, dust: true,
      lodNear: 10, lodFar: 18, toneMapping: 'agx', exposure: 0.92, antialias: true,
      treeSegments: 16, circleSegments: 64, vignette: true, colorGrade: true,
      smaa: !mobile, physicalMaterials: true,
    };
  }
  if (id === 'medium') {
    return {
      id, label: 'Medium', dpr, shadows: true, shadowMap: 1024, softShadows: false,
      ao: false, bloom: true, env: true, anisotropy: 4, lampLights: 2, dust: true,
      lodNear: 7, lodFar: 14, toneMapping: 'aces', exposure: 0.95, antialias: true,
      treeSegments: 12, circleSegments: 48, vignette: true, colorGrade: true,
      smaa: false, physicalMaterials: true,
    };
  }
  return {
    id, label: 'Low', dpr, shadows: false, shadowMap: 0, softShadows: false,
    ao: false, bloom: false, env: false, anisotropy: 1, lampLights: 0, dust: false,
    lodNear: 5, lodFar: 10, toneMapping: 'aces', exposure: 1, antialias: false,
    treeSegments: 8, circleSegments: 32, vignette: false, colorGrade: false,
    smaa: false, physicalMaterials: false,
  };
}

export function lodLevel(distance: number, settings: QualitySettings): 'near' | 'mid' | 'far' {
  if (distance > settings.lodFar) return 'far';
  if (distance > settings.lodNear) return 'mid';
  return 'near';
}

export function loadQualityId(raw: string | null, hints: QualityHints = {}): QualityId {
  if (raw && isQualityId(raw)) return raw;
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as { id?: unknown };
      if (typeof parsed.id === 'string' && isQualityId(parsed.id)) return parsed.id;
    } catch {
      /* ignore */
    }
  }
  return detectDefaultQuality(hints);
}

export function writeQualityId(storage: Pick<Storage, 'setItem'> | null, id: QualityId) {
  if (!storage) return;
  try {
    storage.setItem(QUALITY_STORAGE_KEY, JSON.stringify({ v: 1, id }));
  } catch {
    /* private mode */
  }
}

export function browserHints(): QualityHints {
  if (typeof navigator === 'undefined') return {};
  const nav = navigator as Navigator & { deviceMemory?: number };
  return {
    deviceMemory: nav.deviceMemory,
    hardwareConcurrency: nav.hardwareConcurrency,
    userAgent: nav.userAgent,
    devicePixelRatio: typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1,
  };
}

export type AdaptiveState = {
  preferred: QualityId;
  effective: QualityId;
  dprScale: number;
  autoLowered: boolean;
  locked: boolean;
};

export function initialAdaptive(preferred: QualityId): AdaptiveState {
  return { preferred, effective: preferred, dprScale: 1, autoLowered: false, locked: false };
}

export function preferQuality(state: AdaptiveState, preferred: QualityId): AdaptiveState {
  return { preferred, effective: preferred, dprScale: 1, autoLowered: false, locked: false };
}

export function declineQuality(state: AdaptiveState): AdaptiveState {
  if (state.locked) return state;
  if (state.effective === state.preferred && state.dprScale > 0.76) {
    return { ...state, dprScale: 0.75, autoLowered: true };
  }
  if (state.effective === 'high') return { ...state, effective: 'medium', dprScale: 1, autoLowered: true };
  if (state.effective === 'medium') return { ...state, effective: 'low', dprScale: 1, autoLowered: true };
  return state;
}

export function inclineQuality(state: AdaptiveState): AdaptiveState {
  if (state.locked || !state.autoLowered) return state;
  const rank: Record<QualityId, number> = { low: 0, medium: 1, high: 2 };
  if (state.effective === state.preferred && state.dprScale < 1) {
    return { ...state, dprScale: 1, autoLowered: false };
  }
  if (rank[state.effective] >= rank[state.preferred]) return state;
  if (state.effective === 'low') {
    return { ...state, effective: 'medium', dprScale: 1, autoLowered: state.preferred !== 'medium' };
  }
  if (state.effective === 'medium' && state.preferred === 'high') {
    return { ...state, effective: 'high', dprScale: 1, autoLowered: false };
  }
  return state;
}

export function lockAdaptive(state: AdaptiveState): AdaptiveState {
  return { ...state, locked: true };
}

export function scaledDpr(dpr: [number, number], scale: number): [number, number] {
  const safe = Number.isFinite(scale) && scale > 0 ? scale : 1;
  const max = Math.max(dpr[0], dpr[1] * safe);
  return [dpr[0], max];
}

export function autoQualityEnabled(search = typeof window === 'undefined' ? '' : window.location.search): boolean {
  const raw = search.includes('=') || search.startsWith('?') ? search : '';
  const q = new URLSearchParams(raw.startsWith('?') ? raw : `?${raw}`).get('autoQuality');
  if (q === '0' || q === 'off' || q === 'false') return false;
  return true;
}

export function qualityNotice(state: AdaptiveState): string | null {
  if (!state.autoLowered) return null;
  if (state.effective !== state.preferred) {
    const label = state.effective[0].toUpperCase() + state.effective.slice(1);
    return `Graphics lowered to ${label} to keep this device smooth.`;
  }
  if (state.dprScale < 1) return 'Resolution lowered to keep this device smooth.';
  return null;
}
