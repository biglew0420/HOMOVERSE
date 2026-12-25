import { theme } from './theme';

export type ShopKind = 'lounge' | 'tailor' | 'cafe' | 'members' | 'merch' | 'facade' | 'casino' | 'vip' | 'portal' | 'arcade' | 'arena';
export type ShopMaterial = 'brick' | 'stone' | 'stucco';

export type ShopDef = {
  id: string;
  name: string;
  kind: ShopKind;
  enterable: boolean;
  playable: boolean;
  material: ShopMaterial;
  signColor: string;
  awningColor: string;
  href?: string;
  searchHint: string;
};

/** Real merch store: the homoGAP Fourthwall shop. */
export const HOMOGAP_SHOP_URL = 'https://homogap-shop.fourthwall.com';

/** Canon shops of the ring. Golden Hour and Rainbow Arcade hold the demo slots. No token shop. */
export const SHOPS: ShopDef[] = [
  {
    id: 'golden',
    name: 'Golden Hour Lounge',
    kind: 'lounge',
    enterable: true,
    playable: true,
    material: 'stone',
    signColor: theme.goldTrim,
    awningColor: theme.blush,
    searchHint: 'Slots floor · Golden Hour reels',
  },
  {
    id: 'tailor',
    name: 'The Tailor',
    kind: 'tailor',
    enterable: true,
    playable: false,
    material: 'brick',
    signColor: theme.gold,
    awningColor: theme.blush,
    searchHint: 'Jackets, mirrors, find your fit',
  },
  {
    id: 'cafe',
    name: 'The Café',
    kind: 'cafe',
    enterable: true,
    playable: false,
    material: 'stucco',
    signColor: theme.ivory,
    awningColor: theme.gold,
    searchHint: 'Coffee at dusk',
  },
  {
    id: 'members',
    name: "Members' Lounge",
    kind: 'members',
    enterable: true,
    playable: false,
    material: 'stone',
    signColor: theme.goldTrim,
    awningColor: theme.mauve,
    searchHint: 'Homo Bingo · a quieter room, a kept seat',
  },
  {
    id: 'homogap',
    name: 'homoGAP',
    kind: 'merch',
    enterable: true,
    playable: false,
    material: 'brick',
    signColor: theme.goldTrim,
    awningColor: theme.icyPink,
    href: HOMOGAP_SHOP_URL,
    searchHint: 'House merch · opens the real shop',
  },
  {
    id: 'ivory-row',
    name: 'Maison Mirror',
    kind: 'tailor',
    enterable: true,
    playable: false,
    material: 'stucco',
    signColor: theme.goldTrim,
    awningColor: theme.blush,
    searchHint: 'Dress-up boutique · try outfits, free',
  },
  {
    id: 'dusk-atelier',
    name: 'Dusk Atelier',
    kind: 'facade',
    enterable: false,
    playable: false,
    material: 'brick',
    signColor: theme.coolRose,
    awningColor: theme.mauve,
    searchHint: 'Window shopping only',
  },
  {
    id: 'lamp-arcade',
    name: 'Rainbow Arcade',
    kind: 'lounge',
    enterable: true,
    playable: true,
    material: 'stone',
    signColor: theme.goldTrim,
    awningColor: theme.coolRose,
    searchHint: 'Slots lobby · hold and win · jackpots · dance floor',
  },
  {
    id: 'vault',
    name: 'The Vault',
    kind: 'casino',
    enterable: true,
    playable: false,
    material: 'stone',
    signColor: theme.goldTrim,
    awningColor: theme.mauve,
    searchHint: 'Slots, Dice, Mines, Plinko, Crash, challenges, leaderboard',
  },
  {
    id: 'penny-lounge',
    name: 'Copper & Gold 1¢ Penny Lounge',
    kind: 'casino',
    enterable: true,
    playable: false,
    material: 'stone',
    signColor: '#c4784a',
    awningColor: '#e0b089',
    searchHint: '1¢ PENNY SLOTS · copper arch · penny plinko · scratch-offs',
  },
  {
    id: 'comedy-corner',
    name: 'Comedy Corner',
    kind: 'lounge',
    enterable: true,
    playable: false,
    material: 'stucco',
    signColor: '#c9a45b',
    awningColor: '#7dcea0',
    searchHint: 'Groovy Cloud Snail · Couch-Lock Showstopper · Hotbox Trans Superstar',
  },
  {
    id: 'bingo-lounge',
    name: 'HOMO Luxury Bingo Lounge',
    kind: 'lounge',
    enterable: true,
    playable: false,
    material: 'stone',
    signColor: '#e0c36a',
    awningColor: '#3a2433',
    searchHint: 'Luxury bingo hall · gold cage · elves call',
  },
  {
    id: 'vip-lounge',
    name: 'VIP High-Roller Lounge',
    kind: 'vip',
    enterable: true,
    playable: true,
    material: 'stone',
    signColor: theme.goldBright,
    awningColor: theme.gold,
    searchHint: 'High-roller lounge · slots floor · gold salon',
  },
  {
    id: 'planet-portal',
    name: 'Planet Travel Portal',
    kind: 'portal',
    enterable: true,
    playable: false,
    material: 'stone',
    signColor: theme.goldTrim,
    awningColor: theme.icyPink,
    searchHint: 'Observatory · switch Obsidian Prime, Emerald Velvet, Solaris Gold',
  },
  {
    id: 'luxe-arcade',
    name: 'Luxury Arcade Pavilion',
    kind: 'arcade',
    enterable: true,
    playable: true,
    material: 'stucco',
    signColor: theme.goldTrim,
    awningColor: theme.coolRose,
    searchHint: 'Arcade pavilion · slots lobby · dance floor',
  },
  {
    id: 'duel-arena',
    name: 'Duel Arena Pavilion',
    kind: 'arena',
    enterable: true,
    playable: false,
    material: 'stone',
    signColor: theme.goldBright,
    awningColor: theme.mauve,
    searchHint: 'Walk-up 1v1 slot challenges · live online players',
  },
];

export const GOLDEN_HOUR_ID = 'golden';

/** Slot-machine identities accepted in multiplayer win events. Demo credits only. */
export const BUILDINGS = SHOPS.filter((shop) => shop.playable).map((shop) => ({
  id: shop.id,
  name: shop.name,
  color: shop.signColor,
  x: 0,
  z: 0,
  lat: 0,
  lng: 0,
}));

export function shopById(id: string): ShopDef | undefined {
  return SHOPS.find((shop) => shop.id === id);
}

export function searchShops(query: string): ShopDef[] {
  const q = query.trim().toLowerCase();
  if (!q) return SHOPS;
  return SHOPS.filter((shop) => {
    const hay = `${shop.name} ${shop.searchHint} ${shop.kind} ${shop.enterable ? 'enter' : ''} ${shop.playable ? 'slot golden hour' : ''}`.toLowerCase();
    return hay.includes(q);
  });
}
