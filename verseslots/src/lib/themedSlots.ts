/**
 * Themed demo slot cabinets. Demo credits only: no cash value, no prizes, no cashout.
 * Stake is 1 demo credit. Wins are capped at 20 demo credits, the same cap as Golden Hour.
 * Every machine is three reels, one line, drawn from a weighted bag, so RTP is exact by enumeration.
 */
import { DEMO_STAKE } from './slotMath';

export const MAX_THEMED_PAYOUT = 20;

export type ThemedSymbol = { id: string; label: string };
export type ThemedMachine = {
  id: 'pride' | 'leather' | 'diva';
  name: string;
  tagline: string;
  /** Visual palette for the cabinet. */
  palette: { bg: string; trim: string; glow: string; text: string };
  /** Celebration style used on wins. */
  celebration: 'rainbow' | 'coins' | 'disco';
  symbols: ThemedSymbol[];
  /** Weighted bag: symbol id repeated by weight. Same bag on every reel. */
  bag: string[];
  /** Three of a kind pays. */
  triple: Record<string, number>;
  /** Wild symbol substitutes for any other symbol and doubles the line it completes. */
  wild?: string;
  /** Any two of this symbol (scatter) pays this amount when nothing else pays. */
  pair?: { id: string; pays: number };
};

const bag = (weights: Record<string, number>) => Object.entries(weights).flatMap(([id, n]) => Array<string>(n).fill(id));

export const THEMED_MACHINES: ThemedMachine[] = [
  {
    id: 'pride',
    name: 'Pride Rainbow Reels',
    tagline: 'Six stripes, one heart. Free-play house reels.',
    palette: { bg: '#120c18', trim: '#D4AF37', glow: '#ff6ec7', text: '#F4EEE2' },
    celebration: 'rainbow',
    symbols: [
      { id: 'heart', label: 'Rainbow Heart' },
      { id: 'flag', label: 'Pride Stripes' },
      { id: 'star', label: 'Gold Star' },
      { id: 'hmark', label: 'HOMO H (wild)' },
    ],
    bag: bag({ star: 7, flag: 5, heart: 3, hmark: 1 }),
    triple: { hmark: 20, heart: 9, flag: 5, star: 2 },
    wild: 'hmark',
  },
  {
    id: 'leather',
    name: 'Leather & Gold',
    tagline: 'Black hide, gold hardware, low lights.',
    palette: { bg: '#0a0908', trim: '#C9A45B', glow: '#E0C36A', text: '#F6EDD6' },
    celebration: 'coins',
    symbols: [
      { id: 'cap', label: 'Leather Cap' },
      { id: 'chain', label: 'Gold Chain' },
      { id: 'boot', label: 'Boot' },
      { id: 'shades', label: 'Aviators' },
    ],
    bag: bag({ shades: 5, boot: 4, chain: 3, cap: 2 }),
    triple: { cap: 18, chain: 12, boot: 8, shades: 5 },
    pair: { id: 'chain', pays: 3 },
  },
  {
    id: 'diva',
    name: 'Drag Diva Disco',
    tagline: 'Heels up, ball spinning, the floor is yours.',
    palette: { bg: '#140a1c', trim: '#E8B8C8', glow: '#b48aff', text: '#F4EEE2' },
    celebration: 'disco',
    symbols: [
      { id: 'disco', label: 'Disco Ball (wild)' },
      { id: 'heel', label: 'Stiletto' },
      { id: 'lips', label: 'Lipstick' },
      { id: 'fan', label: 'Fan' },
      { id: 'tiara', label: 'Tiara' },
    ],
    bag: bag({ fan: 5, lips: 4, heel: 3, tiara: 2, disco: 1 }),
    triple: { disco: 20, tiara: 12, heel: 8, lips: 5, fan: 3 },
    wild: 'disco',
  },
];

export function machineById(id: string): ThemedMachine | undefined {
  return THEMED_MACHINES.find((m) => m.id === id);
}

export type ThemedResolution = { amount: number; detail: string; kind: 'none' | 'pair' | 'triple' | 'wild' };

const label = (m: ThemedMachine, id: string) => m.symbols.find((s) => s.id === id)?.label ?? id;
const cap = (n: number) => Math.max(0, Math.min(MAX_THEMED_PAYOUT, Math.round(n)));

/** Resolve three visible symbols for a machine. Amount is demo credits, 0..20. */
export function resolveThemed(m: ThemedMachine, reels: readonly [string, string, string]): ThemedResolution {
  const wilds = m.wild ? reels.filter((r) => r === m.wild).length : 0;
  if (m.wild && wilds === 3) {
    const amount = cap(m.triple[m.wild]);
    return { amount, kind: 'triple', detail: `Three ${label(m, m.wild)}: ${amount} house credits` };
  }
  const others = reels.filter((r) => r !== m.wild);
  if (others.every((r) => r === others[0])) {
    const sym = others[0];
    const base = m.triple[sym] ?? 0;
    if (wilds > 0) {
      const amount = cap(base * 2);
      return { amount, kind: 'wild', detail: `${label(m, sym)} line with wild × 2 = ${amount} house credits` };
    }
    const amount = cap(base);
    return { amount, kind: 'triple', detail: `Three ${label(m, sym)}: ${amount} house credits` };
  }
  if (m.pair && reels.filter((r) => r === m.pair!.id).length === 2) {
    const amount = cap(m.pair.pays);
    return { amount, kind: 'pair', detail: `Two ${label(m, m.pair.id)}: ${amount} house credits` };
  }
  return { amount: 0, kind: 'none', detail: 'No win' };
}

export function drawThemed(m: ThemedMachine, random: () => number = Math.random): string {
  return m.bag[Math.min(m.bag.length - 1, Math.floor(random() * m.bag.length))];
}

/** True when the first two reels already line up (used for the anticipation slow-stop). */
export function nearMiss(m: ThemedMachine, first: string, second: string): boolean {
  return first === second || (m.wild != null && (first === m.wild || second === m.wild));
}

/** Exact return-to-player and hit rate by enumerating every bag combination. */
export function themedRtp(m: ThemedMachine): { rtp: number; hitRate: number } {
  const n = m.bag.length;
  let total = 0;
  let hits = 0;
  for (const a of m.bag) for (const b of m.bag) for (const c of m.bag) {
    const win = resolveThemed(m, [a, b, c]).amount;
    total += win;
    if (win > 0) hits += 1;
  }
  const combos = n ** 3;
  return { rtp: total / combos / DEMO_STAKE, hitRate: hits / combos };
}
