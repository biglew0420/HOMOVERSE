import { useSyncExternalStore } from 'react';

/** Luxury theme layer: black marble + gold, with an optional pride accent. Saved on this device only. */
export type LuxeAccent = 'gold' | 'pride';
export const LUXE_STORAGE_KEY = 'homoverse.luxe.v1';
export const PRIDE_STRIPES = ['#e40303', '#ff8c00', '#ffed00', '#008026', '#004dff', '#750787'] as const;

export function parseAccent(raw: string | null | undefined): LuxeAccent {
  return raw === 'pride' ? 'pride' : 'gold';
}

let accent: LuxeAccent = parseAccent(typeof localStorage === 'undefined' ? null : localStorage.getItem(LUXE_STORAGE_KEY));
const listeners = new Set<() => void>();

export function setAccent(next: LuxeAccent) {
  accent = next;
  try { localStorage.setItem(LUXE_STORAGE_KEY, next); } catch { /* private mode */ }
  listeners.forEach((l) => l());
}

export function useAccent(): LuxeAccent {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => accent, () => accent);
}

/** Warm gold lamp light per tier. */
export function lampLight(tier: 'high' | 'medium' | 'low') {
  return { color: '#ffc46b', intensity: tier === 'high' ? 0.85 : tier === 'medium' ? 0.75 : 0.6 };
}
