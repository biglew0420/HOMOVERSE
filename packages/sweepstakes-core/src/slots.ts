/** Sweepstakes slot titles. Original HOMOVERSE games. Play uses Gold Coins or Sweeps Coins. */

export type SlotKind = 'classic' | 'video' | 'hold' | 'jackpot' | 'cascade';
export type JackpotTier = 'mini' | 'minor' | 'major' | 'grand';
export type SlotBonusKind = 'plinko-drop' | 'pick';
export type TumblePay = { min: number; pay: number };

export type SlotSymbol = { id: string; label: string; weight: number };

export type SlotTitle = {
  id: string;
  name: string;
  kind: SlotKind;
  tagline: string;
  reels: 3 | 5 | 6;
  rows: 1 | 3 | 5;
  palette: { bg: string; trim: string; glow: string; text: string };
  symbols: SlotSymbol[];
  wild?: string;
  coin?: string;
  jackpotMark?: string;
  tumble?: boolean;
  minTumble?: number;
  scatter?: string;
  bonusMark?: string;
  bonus?: SlotBonusKind;
  tumblePays?: Record<string, TumblePay[]>;
  /** Line pays as multiples of the line stake. */
  pays: Record<string, { 3?: number; 4?: number; 5?: number }>;
};

export type JackpotMeters = Record<JackpotTier, number>;

export type CoinCell = { value: number; tier?: JackpotTier };

export type SlotGrid = string[][];

export type LineWin = { line: number; symbol: string; count: number; amount: number };

export type SlotSpinResult = {
  grid: SlotGrid;
  lineWins: LineWin[];
  linePayout: number;
  holdTriggered: boolean;
  coins: Array<CoinCell | null>;
  jackpotWon: JackpotTier | null;
  jackpotPayout: number;
  payout: number;
  detail: string;
  tumble?: boolean;
  cascades?: import('./cascade').CascadeStep[];
  finalGrid?: SlotGrid;
  freeSpins?: import('./cascade').FreeSpinRound[];
  freeSpinPayout?: number;
  scatterCount?: number;
  bonusCount?: number;
  bonusTriggered?: boolean;
  bonusKind?: SlotBonusKind | null;
  bonusBalls?: number;
  pickBoard?: number[] | null;
};

export const JACKPOT_TIERS: JackpotTier[] = ['mini', 'minor', 'major', 'grand'];

export const JACKPOT_SEED: Record<'GC' | 'SC', JackpotMeters> = {
  GC: { mini: 500, minor: 2_500, major: 12_000, grand: 50_000 },
  SC: { mini: 50, minor: 250, major: 1_200, grand: 5_000 },
};

export const SLOT_STAKES: Record<'GC' | 'SC', number[]> = {
  GC: [10, 20, 50, 100, 200],
  SC: [10, 20, 50, 100],
};

export const HIGH_ROLLER_STAKES: Record<'GC' | 'SC', number[]> = {
  GC: [100, 200, 500, 1000],
  SC: [100, 200, 500],
};

const LINES_5X3: number[][] = [
  [1, 1, 1, 1, 1],
  [0, 0, 0, 0, 0],
  [2, 2, 2, 2, 2],
  [0, 1, 2, 1, 0],
  [2, 1, 0, 1, 2],
  [0, 0, 1, 0, 0],
  [2, 2, 1, 2, 2],
  [1, 0, 0, 0, 1],
  [1, 2, 2, 2, 1],
  [0, 1, 1, 1, 0],
  [2, 1, 1, 1, 2],
  [1, 0, 1, 0, 1],
  [1, 2, 1, 2, 1],
  [0, 1, 0, 1, 0],
  [2, 1, 2, 1, 2],
  [1, 1, 0, 1, 1],
  [1, 1, 2, 1, 1],
  [0, 0, 1, 2, 2],
  [2, 2, 1, 0, 0],
  [0, 2, 0, 2, 0],
];

const LINES_3X1: number[][] = [[0, 0, 0]];

function title(partial: SlotTitle): SlotTitle {
  return partial;
}

export const SLOT_TITLES: SlotTitle[] = [
  title({
    id: 'golden-hour',
    name: 'Golden Hour',
    kind: 'classic',
    tagline: 'Three reels, gold marks, the lounge original.',
    reels: 3,
    rows: 1,
    palette: { bg: '#070605', trim: '#D4AF37', glow: '#E0C36A', text: '#F6EDD6' },
    symbols: [
      { id: 'champagne', label: 'Champagne', weight: 5 },
      { id: 'diamond', label: 'Diamond', weight: 4 },
      { id: 'crown', label: 'Crown', weight: 3 },
      { id: 'hmark', label: 'Gold H', weight: 2 },
    ],
    pays: { champagne: { 3: 4 }, diamond: { 3: 8 }, crown: { 3: 12 }, hmark: { 3: 20 } },
  }),
  title({
    id: 'pride-reels',
    name: 'Pride Rainbow Reels',
    kind: 'video',
    tagline: 'Five reels of color under a gold rail.',
    reels: 5,
    rows: 3,
    palette: { bg: '#120c18', trim: '#D4AF37', glow: '#ff6ec7', text: '#F4EEE2' },
    symbols: [
      { id: 'star', label: 'Gold Star', weight: 6 },
      { id: 'flag', label: 'Pride Stripes', weight: 5 },
      { id: 'heart', label: 'Rainbow Heart', weight: 3 },
      { id: 'hmark', label: 'HOMO H', weight: 2 },
    ],
    wild: 'hmark',
    tumble: true,
    minTumble: 6,
    scatter: 'heart',
    tumblePays: {
      star: [{ min: 6, pay: 1 }, { min: 8, pay: 2 }, { min: 10, pay: 5 }, { min: 12, pay: 12 }],
      flag: [{ min: 6, pay: 2 }, { min: 8, pay: 4 }, { min: 10, pay: 8 }, { min: 12, pay: 18 }],
      heart: [{ min: 6, pay: 3 }, { min: 8, pay: 6 }, { min: 10, pay: 12 }, { min: 12, pay: 24 }],
      hmark: [{ min: 6, pay: 4 }, { min: 8, pay: 10 }, { min: 10, pay: 20 }, { min: 12, pay: 40 }],
    },
    pays: { star: { 3: 4, 4: 10, 5: 20 }, flag: { 3: 6, 4: 14, 5: 30 }, heart: { 3: 10, 4: 24, 5: 50 }, hmark: { 3: 16, 4: 40, 5: 80 } },
  }),
  title({
    id: 'leather-gold',
    name: 'Leather & Gold',
    kind: 'classic',
    tagline: 'Black hide, gold hardware, three quiet reels.',
    reels: 3,
    rows: 1,
    palette: { bg: '#0a0908', trim: '#C9A45B', glow: '#E0C36A', text: '#F6EDD6' },
    symbols: [
      { id: 'shades', label: 'Aviators', weight: 5 },
      { id: 'boot', label: 'Boot', weight: 4 },
      { id: 'chain', label: 'Gold Chain', weight: 3 },
      { id: 'cap', label: 'Leather Cap', weight: 2 },
    ],
    pays: { shades: { 3: 5 }, boot: { 3: 8 }, chain: { 3: 14 }, cap: { 3: 22 } },
  }),
  title({
    id: 'diva-disco',
    name: 'Drag Diva Disco',
    kind: 'video',
    tagline: 'Heels, lights, and a spinning house ball.',
    reels: 5,
    rows: 3,
    palette: { bg: '#140a1c', trim: '#E8B8C8', glow: '#b48aff', text: '#F4EEE2' },
    symbols: [
      { id: 'fan', label: 'Fan', weight: 6 },
      { id: 'lips', label: 'Lipstick', weight: 5 },
      { id: 'heel', label: 'Stiletto', weight: 4 },
      { id: 'tiara', label: 'Tiara', weight: 3 },
      { id: 'disco', label: 'Disco Ball', weight: 2 },
    ],
    wild: 'disco',
    tumble: true,
    minTumble: 6,
    scatter: 'tiara',
    tumblePays: {
      fan: [{ min: 6, pay: 1 }, { min: 8, pay: 2 }, { min: 10, pay: 4 }, { min: 12, pay: 10 }],
      lips: [{ min: 6, pay: 1 }, { min: 8, pay: 3 }, { min: 10, pay: 6 }, { min: 12, pay: 14 }],
      heel: [{ min: 6, pay: 2 }, { min: 8, pay: 4 }, { min: 10, pay: 8 }, { min: 12, pay: 18 }],
      tiara: [{ min: 6, pay: 3 }, { min: 8, pay: 6 }, { min: 10, pay: 12 }, { min: 12, pay: 24 }],
      disco: [{ min: 6, pay: 5 }, { min: 8, pay: 12 }, { min: 10, pay: 24 }, { min: 12, pay: 48 }],
    },
    pays: { fan: { 3: 3, 4: 8, 5: 16 }, lips: { 3: 5, 4: 12, 5: 24 }, heel: { 3: 8, 4: 18, 5: 36 }, tiara: { 3: 12, 4: 28, 5: 56 }, disco: { 3: 20, 4: 48, 5: 90 } },
  }),
  title({
    id: 'velvet-afterglow',
    name: 'Velvet Afterglow',
    kind: 'video',
    tagline: 'Mauve velvet, late lamps, long line hits.',
    reels: 5,
    rows: 3,
    palette: { bg: '#1a1016', trim: '#C9A45B', glow: '#B48A9E', text: '#F4EEE2' },
    symbols: [
      { id: 'rose', label: 'Night Rose', weight: 6 },
      { id: 'lamp', label: 'Gold Lamp', weight: 5 },
      { id: 'mask', label: 'Velvet Mask', weight: 3 },
      { id: 'hmark', label: 'Gold H', weight: 2 },
    ],
    wild: 'hmark',
    tumble: true,
    minTumble: 6,
    scatter: 'mask',
    tumblePays: {
      rose: [{ min: 6, pay: 1 }, { min: 8, pay: 2 }, { min: 10, pay: 5 }, { min: 12, pay: 12 }],
      lamp: [{ min: 6, pay: 2 }, { min: 8, pay: 4 }, { min: 10, pay: 8 }, { min: 12, pay: 16 }],
      mask: [{ min: 6, pay: 3 }, { min: 8, pay: 6 }, { min: 10, pay: 12 }, { min: 12, pay: 24 }],
      hmark: [{ min: 6, pay: 4 }, { min: 8, pay: 10 }, { min: 10, pay: 20 }, { min: 12, pay: 40 }],
    },
    pays: { rose: { 3: 4, 4: 10, 5: 18 }, lamp: { 3: 6, 4: 14, 5: 28 }, mask: { 3: 10, 4: 22, 5: 48 }, hmark: { 3: 18, 4: 40, 5: 88 } },
  }),
  title({
    id: 'midnight-atelier',
    name: 'Midnight Atelier',
    kind: 'video',
    tagline: 'Shears, silk, and a tailor after hours.',
    reels: 5,
    rows: 3,
    palette: { bg: '#14110c', trim: '#E0C36A', glow: '#C9A45B', text: '#F6EDD6' },
    symbols: [
      { id: 'thread', label: 'Gold Thread', weight: 6 },
      { id: 'shears', label: 'Shears', weight: 5 },
      { id: 'silk', label: 'Silk Bolt', weight: 3 },
      { id: 'mannequin', label: 'House Form', weight: 2 },
    ],
    wild: 'mannequin',
    tumble: true,
    minTumble: 6,
    scatter: 'silk',
    tumblePays: {
      thread: [{ min: 6, pay: 1 }, { min: 8, pay: 2 }, { min: 10, pay: 5 }, { min: 12, pay: 12 }],
      shears: [{ min: 6, pay: 2 }, { min: 8, pay: 4 }, { min: 10, pay: 8 }, { min: 12, pay: 16 }],
      silk: [{ min: 6, pay: 3 }, { min: 8, pay: 6 }, { min: 10, pay: 12 }, { min: 12, pay: 24 }],
      mannequin: [{ min: 6, pay: 4 }, { min: 8, pay: 10 }, { min: 10, pay: 20 }, { min: 12, pay: 40 }],
    },
    pays: { thread: { 3: 4, 4: 9, 5: 18 }, shears: { 3: 6, 4: 14, 5: 26 }, silk: { 3: 10, 4: 24, 5: 50 }, mannequin: { 3: 16, 4: 36, 5: 80 } },
  }),
  title({
    id: 'fountain-royale',
    name: 'Fountain Royale',
    kind: 'classic',
    tagline: 'The plaza fountain, cut down to three reels.',
    reels: 3,
    rows: 1,
    palette: { bg: '#0b0b10', trim: '#D4AF37', glow: '#E0C36A', text: '#F4EEE2' },
    symbols: [
      { id: 'drop', label: 'Water Drop', weight: 5 },
      { id: 'marble', label: 'Black Marble', weight: 4 },
      { id: 'laurel', label: 'Laurel', weight: 3 },
      { id: 'hmark', label: 'Gold H', weight: 2 },
    ],
    pays: { drop: { 3: 4 }, marble: { 3: 8 }, laurel: { 3: 14 }, hmark: { 3: 24 } },
  }),
  title({
    id: 'plaza-lanterns',
    name: 'Plaza Lanterns',
    kind: 'video',
    tagline: 'Dusk lamps along the walking ring.',
    reels: 5,
    rows: 3,
    palette: { bg: '#16120f', trim: '#C9A45B', glow: '#E8B8C8', text: '#F4EEE2' },
    symbols: [
      { id: 'lantern', label: 'Lantern', weight: 6 },
      { id: 'key', label: 'Brass Key', weight: 5 },
      { id: 'dove', label: 'Night Dove', weight: 3 },
      { id: 'hmark', label: 'Gold H', weight: 2 },
    ],
    wild: 'hmark',
    tumble: true,
    minTumble: 6,
    scatter: 'dove',
    tumblePays: {
      lantern: [{ min: 6, pay: 1 }, { min: 8, pay: 2 }, { min: 10, pay: 5 }, { min: 12, pay: 12 }],
      key: [{ min: 6, pay: 2 }, { min: 8, pay: 4 }, { min: 10, pay: 8 }, { min: 12, pay: 16 }],
      dove: [{ min: 6, pay: 3 }, { min: 8, pay: 6 }, { min: 10, pay: 12 }, { min: 12, pay: 24 }],
      hmark: [{ min: 6, pay: 4 }, { min: 8, pay: 10 }, { min: 10, pay: 20 }, { min: 12, pay: 40 }],
    },
    pays: { lantern: { 3: 4, 4: 10, 5: 20 }, key: { 3: 6, 4: 14, 5: 28 }, dove: { 3: 10, 4: 22, 5: 46 }, hmark: { 3: 16, 4: 38, 5: 84 } },
  }),
  title({
    id: 'vault-coin-lock',
    name: 'Vault Coin Lock',
    kind: 'hold',
    tagline: 'Coins lock. Respins reset. Fill the vault.',
    reels: 5,
    rows: 3,
    palette: { bg: '#100e14', trim: '#E0C36A', glow: '#C9A45B', text: '#F6EDD6' },
    symbols: [
      { id: 'bar', label: 'Gold Bar', weight: 6 },
      { id: 'seal', label: 'Vault Seal', weight: 5 },
      { id: 'gem', label: 'House Gem', weight: 3 },
      { id: 'coin', label: 'Lock Coin', weight: 5 },
      { id: 'hmark', label: 'Gold H', weight: 2 },
    ],
    wild: 'hmark',
    coin: 'coin',
    pays: { bar: { 3: 4, 4: 8, 5: 16 }, seal: { 3: 6, 4: 12, 5: 24 }, gem: { 3: 10, 4: 20, 5: 40 }, hmark: { 3: 14, 4: 32, 5: 70 } },
  }),
  title({
    id: 'house-mark-hold',
    name: 'House Mark Hold',
    kind: 'hold',
    tagline: 'The gold H holds the reels while coins lock.',
    reels: 5,
    rows: 3,
    palette: { bg: '#0b0b10', trim: '#D4AF37', glow: '#E0C36A', text: '#F4EEE2' },
    symbols: [
      { id: 'ring', label: 'Signet Ring', weight: 6 },
      { id: 'crest', label: 'House Crest', weight: 5 },
      { id: 'coin', label: 'Mark Coin', weight: 5 },
      { id: 'hmark', label: 'Gold H', weight: 2 },
    ],
    wild: 'hmark',
    coin: 'coin',
    pays: { ring: { 3: 5, 4: 10, 5: 20 }, crest: { 3: 8, 4: 16, 5: 32 }, hmark: { 3: 16, 4: 36, 5: 76 } },
  }),
  title({
    id: 'gold-respin-gallery',
    name: 'Gold Respin Gallery',
    kind: 'hold',
    tagline: 'Portraits wait. Coins stay. The gallery pays the locks.',
    reels: 5,
    rows: 3,
    palette: { bg: '#16141a', trim: '#C9A45B', glow: '#F4D9E4', text: '#F4EEE2' },
    symbols: [
      { id: 'frame', label: 'Gilt Frame', weight: 6 },
      { id: 'bust', label: 'Marble Bust', weight: 5 },
      { id: 'coin', label: 'Gallery Coin', weight: 5 },
      { id: 'hmark', label: 'Gold H', weight: 2 },
    ],
    wild: 'hmark',
    coin: 'coin',
    pays: { frame: { 3: 4, 4: 10, 5: 18 }, bust: { 3: 8, 4: 16, 5: 34 }, hmark: { 3: 14, 4: 30, 5: 68 } },
  }),
  title({
    id: 'four-tier-crowns',
    name: 'Four Tier Crowns',
    kind: 'jackpot',
    tagline: 'Mini, Minor, Major, Grand. Crowns climb the rail.',
    reels: 5,
    rows: 3,
    palette: { bg: '#120e08', trim: '#E0C36A', glow: '#D4AF37', text: '#F6EDD6' },
    symbols: [
      { id: 'laurel', label: 'Laurel', weight: 6 },
      { id: 'scepter', label: 'Scepter', weight: 5 },
      { id: 'crown', label: 'Crown', weight: 3 },
      { id: 'jackpot', label: 'Jackpot Crown', weight: 2 },
      { id: 'hmark', label: 'Gold H', weight: 2 },
    ],
    wild: 'hmark',
    jackpotMark: 'jackpot',
    pays: { laurel: { 3: 4, 4: 8, 5: 16 }, scepter: { 3: 6, 4: 12, 5: 24 }, crown: { 3: 10, 4: 22, 5: 44 }, hmark: { 3: 16, 4: 36, 5: 72 } },
  }),
  title({
    id: 'grand-marquee',
    name: 'Grand Marquee',
    kind: 'jackpot',
    tagline: 'Marquee lights over four jackpot tiers.',
    reels: 5,
    rows: 3,
    palette: { bg: '#0b0b10', trim: '#D4AF37', glow: '#E8B8C8', text: '#F4EEE2' },
    symbols: [
      { id: 'bulb', label: 'Marquee Bulb', weight: 6 },
      { id: 'ticket', label: 'Gold Ticket', weight: 5 },
      { id: 'star', label: 'Star', weight: 3 },
      { id: 'jackpot', label: 'Jackpot Star', weight: 2 },
      { id: 'hmark', label: 'Gold H', weight: 2 },
    ],
    wild: 'hmark',
    jackpotMark: 'jackpot',
    pays: { bulb: { 3: 3, 4: 8, 5: 14 }, ticket: { 3: 6, 4: 12, 5: 22 }, star: { 3: 10, 4: 20, 5: 42 }, hmark: { 3: 16, 4: 34, 5: 74 } },
  }),
  title({
    id: 'homo-elves',
    name: 'Homo Elves',
    kind: 'cascade',
    tagline: 'The workshop is open. Nobody is explaining the mistletoe.',
    reels: 6,
    rows: 5,
    palette: { bg: '#07140c', trim: '#D4AF37', glow: '#7dcea0', text: '#F6EDD6' },
    symbols: [
      { id: 'holly', label: 'Holly', weight: 8 },
      { id: 'bell', label: 'Gold Bell', weight: 7 },
      { id: 'cocoa', label: 'Cocoa', weight: 6 },
      { id: 'hammer', label: 'Toy Hammer', weight: 5 },
      { id: 'elf-gold', label: 'Gold Elf', weight: 4 },
      { id: 'elf-emerald', label: 'Emerald Elf', weight: 4 },
      { id: 'elf-obsidian', label: 'Obsidian Elf', weight: 3 },
      { id: 'sleigh', label: 'Sleigh', weight: 3 },
      { id: 'ornament', label: 'Ornament', weight: 3 },
      { id: 'elf-crown', label: 'Crown Elf', weight: 2 },
    ],
    wild: 'elf-crown',
    tumble: true,
    minTumble: 8,
    scatter: 'sleigh',
    bonusMark: 'ornament',
    bonus: 'plinko-drop',
    tumblePays: {
      holly: [{ min: 8, pay: 1 }, { min: 10, pay: 2 }, { min: 12, pay: 4 }, { min: 15, pay: 8 }],
      bell: [{ min: 8, pay: 1 }, { min: 10, pay: 2 }, { min: 12, pay: 5 }, { min: 15, pay: 10 }],
      cocoa: [{ min: 8, pay: 2 }, { min: 10, pay: 3 }, { min: 12, pay: 6 }, { min: 15, pay: 12 }],
      hammer: [{ min: 8, pay: 2 }, { min: 10, pay: 4 }, { min: 12, pay: 8 }, { min: 15, pay: 16 }],
      'elf-gold': [{ min: 8, pay: 3 }, { min: 10, pay: 6 }, { min: 12, pay: 12 }, { min: 15, pay: 24 }],
      'elf-emerald': [{ min: 8, pay: 3 }, { min: 10, pay: 6 }, { min: 12, pay: 12 }, { min: 15, pay: 24 }],
      'elf-obsidian': [{ min: 8, pay: 4 }, { min: 10, pay: 8 }, { min: 12, pay: 16 }, { min: 15, pay: 30 }],
      'elf-crown': [{ min: 8, pay: 5 }, { min: 10, pay: 12 }, { min: 12, pay: 24 }, { min: 15, pay: 50 }],
    },
    pays: {},
  }),
  title({
    id: 'circuit-after-dark',
    name: 'Circuit After Dark',
    kind: 'cascade',
    tagline: 'Night session. The lighting is doing the most.',
    reels: 6,
    rows: 5,
    palette: { bg: '#0c0a12', trim: '#C9A45B', glow: '#7aa2ff', text: '#F4EEE2' },
    symbols: [
      { id: 'towel', label: 'House Towel', weight: 8 },
      { id: 'shaker', label: 'Shaker', weight: 7 },
      { id: 'locker', label: 'Locker Key', weight: 6 },
      { id: 'chain', label: 'Gold Chain', weight: 5 },
      { id: 'circuit-marc', label: 'Marc', weight: 4 },
      { id: 'circuit-andre', label: 'Andre', weight: 4 },
      { id: 'vipcard', label: 'VIP Card', weight: 3 },
      { id: 'hmark', label: 'Gold H', weight: 2 },
    ],
    wild: 'hmark',
    tumble: true,
    minTumble: 8,
    scatter: 'vipcard',
    tumblePays: {
      towel: [{ min: 8, pay: 1 }, { min: 10, pay: 2 }, { min: 12, pay: 4 }, { min: 15, pay: 8 }],
      shaker: [{ min: 8, pay: 1 }, { min: 10, pay: 2 }, { min: 12, pay: 5 }, { min: 15, pay: 10 }],
      locker: [{ min: 8, pay: 2 }, { min: 10, pay: 4 }, { min: 12, pay: 8 }, { min: 15, pay: 14 }],
      chain: [{ min: 8, pay: 2 }, { min: 10, pay: 5 }, { min: 12, pay: 10 }, { min: 15, pay: 18 }],
      'circuit-marc': [{ min: 8, pay: 3 }, { min: 10, pay: 6 }, { min: 12, pay: 12 }, { min: 15, pay: 24 }],
      'circuit-andre': [{ min: 8, pay: 3 }, { min: 10, pay: 6 }, { min: 12, pay: 12 }, { min: 15, pay: 24 }],
      hmark: [{ min: 8, pay: 5 }, { min: 10, pay: 12 }, { min: 12, pay: 24 }, { min: 15, pay: 48 }],
    },
    pays: {},
  }),
  title({
    id: 'the-regulars',
    name: 'The Regulars',
    kind: 'cascade',
    tagline: 'Your stool is taken. It has been taken since 2014. Sit anyway.',
    reels: 6,
    rows: 5,
    palette: { bg: '#120e0a', trim: '#E0C36A', glow: '#c47a4a', text: '#F6EDD6' },
    symbols: [
      { id: 'stool', label: 'Bar Stool', weight: 8 },
      { id: 'rocks', label: 'Rocks Glass', weight: 7 },
      { id: 'jacket', label: 'Leather Jacket', weight: 6 },
      { id: 'housekeys', label: 'House Keys', weight: 5 },
      { id: 'regular-julian', label: 'Julian', weight: 4 },
      { id: 'regular-nico', label: 'Nico', weight: 4 },
      { id: 'lastcall', label: 'Last Call', weight: 3 },
      { id: 'hmark', label: 'Gold H', weight: 2 },
    ],
    wild: 'housekeys',
    tumble: true,
    minTumble: 8,
    scatter: 'hmark',
    bonusMark: 'lastcall',
    bonus: 'pick',
    tumblePays: {
      stool: [{ min: 8, pay: 1 }, { min: 10, pay: 2 }, { min: 12, pay: 4 }, { min: 15, pay: 8 }],
      rocks: [{ min: 8, pay: 1 }, { min: 10, pay: 2 }, { min: 12, pay: 5 }, { min: 15, pay: 10 }],
      jacket: [{ min: 8, pay: 2 }, { min: 10, pay: 4 }, { min: 12, pay: 8 }, { min: 15, pay: 14 }],
      housekeys: [{ min: 8, pay: 4 }, { min: 10, pay: 8 }, { min: 12, pay: 16 }, { min: 15, pay: 32 }],
      'regular-julian': [{ min: 8, pay: 3 }, { min: 10, pay: 6 }, { min: 12, pay: 12 }, { min: 15, pay: 24 }],
      'regular-nico': [{ min: 8, pay: 3 }, { min: 10, pay: 6 }, { min: 12, pay: 12 }, { min: 15, pay: 24 }],
    },
    pays: {},
  }),
];

export function slotById(id: string): SlotTitle | undefined {
  return SLOT_TITLES.find((item) => item.id === id);
}

export function emptyJackpots(currency: 'GC' | 'SC'): JackpotMeters {
  return { ...JACKPOT_SEED[currency] };
}

export function contributeJackpots(meters: JackpotMeters, stake: number): JackpotMeters {
  const bump = Math.max(1, Math.floor(stake / 20));
  return {
    mini: meters.mini + bump,
    minor: meters.minor + bump,
    major: meters.major + Math.max(1, Math.floor(bump / 2)),
    grand: meters.grand + Math.max(1, Math.floor(bump / 2)),
  };
}

export function pickSymbol(title: SlotTitle, float: number): string {
  const total = title.symbols.reduce((sum, symbol) => sum + symbol.weight, 0);
  let cursor = float * total;
  for (const symbol of title.symbols) {
    cursor -= symbol.weight;
    if (cursor < 0) return symbol.id;
  }
  return title.symbols[title.symbols.length - 1].id;
}

export function drawGrid(title: SlotTitle, floats: readonly number[], offset = 0): SlotGrid {
  const grid: SlotGrid = [];
  let cursor = offset;
  for (let reel = 0; reel < title.reels; reel++) {
    const column: string[] = [];
    for (let row = 0; row < title.rows; row++) {
      column.push(pickSymbol(title, floats[cursor] ?? 0));
      cursor += 1;
    }
    grid.push(column);
  }
  return grid;
}

function lineCount(title: SlotTitle): number {
  return title.reels === 3 ? 1 : 20;
}

function paylines(title: SlotTitle): number[][] {
  return title.reels === 3 ? LINES_3X1 : LINES_5X3;
}

function lineStake(title: SlotTitle, stake: number): number {
  return Math.max(1, Math.floor(stake / lineCount(title)));
}

function matches(title: SlotTitle, cell: string, symbol: string): boolean {
  if (cell === symbol) return true;
  if (title.wild && cell === title.wild && symbol !== title.coin && symbol !== title.jackpotMark) return true;
  return false;
}

export function evaluateLines(title: SlotTitle, grid: SlotGrid, stake: number): { wins: LineWin[]; payout: number } {
  const wins: LineWin[] = [];
  const unit = lineStake(title, stake);
  paylines(title).forEach((rows, line) => {
    const cells = rows.slice(0, title.reels).map((row, reel) => grid[reel][title.rows === 1 ? 0 : row]);
    const first = cells.find((cell) => cell !== title.wild && cell !== title.coin && cell !== title.jackpotMark) ?? cells[0];
    if (!first || first === title.coin || first === title.jackpotMark) return;
    let count = 0;
    for (const cell of cells) {
      if (matches(title, cell, first) || (title.wild != null && cell === title.wild)) count += 1;
      else break;
    }
    const table = title.pays[first];
    const multiple = count >= 5 ? table?.[5] : count === 4 ? table?.[4] : count === 3 ? table?.[3] : 0;
    if (!multiple) return;
    const amount = unit * multiple;
    wins.push({ line: line + 1, symbol: first, count, amount });
  });
  return { wins, payout: wins.reduce((sum, win) => sum + win.amount, 0) };
}

function coinValue(float: number, stake: number): CoinCell {
  if (float > 0.992) return { value: 0, tier: 'grand' };
  if (float > 0.975) return { value: 0, tier: 'major' };
  if (float > 0.94) return { value: 0, tier: 'minor' };
  if (float > 0.88) return { value: 0, tier: 'mini' };
  const steps = [1, 2, 3, 4, 5, 8, 10];
  const value = steps[Math.min(steps.length - 1, Math.floor(float * steps.length))] * stake;
  return { value };
}

export function collectCoins(title: SlotTitle, grid: SlotGrid, floats: readonly number[], stake: number, offset: number): Array<CoinCell | null> {
  const coins: Array<CoinCell | null> = [];
  let cursor = offset;
  for (let reel = 0; reel < title.reels; reel++) {
    for (let row = 0; row < title.rows; row++) {
      if (title.coin && grid[reel][row] === title.coin) {
        coins.push(coinValue(floats[cursor] ?? 0, stake));
        cursor += 1;
      } else coins.push(null);
    }
  }
  return coins;
}

export function countCoins(coins: Array<CoinCell | null>): number {
  return coins.filter(Boolean).length;
}

export function jackpotFromGrid(title: SlotTitle, grid: SlotGrid): JackpotTier | null {
  if (!title.jackpotMark) return null;
  let marks = 0;
  for (const column of grid) for (const cell of column) if (cell === title.jackpotMark) marks += 1;
  if (marks >= 8) return 'grand';
  if (marks >= 6) return 'major';
  if (marks >= 5) return 'minor';
  if (marks >= 4) return 'mini';
  return null;
}

export function resolveSlotSpin(
  title: SlotTitle,
  floats: readonly number[],
  stake: number,
  meters: JackpotMeters,
): SlotSpinResult {
  const cells = title.reels * title.rows;
  const grid = drawGrid(title, floats, 0);
  const lines = evaluateLines(title, grid, stake);
  const coins = title.kind === 'hold' ? collectCoins(title, grid, floats, stake, cells) : Array.from({ length: cells }, () => null);
  const holdTriggered = title.kind === 'hold' && countCoins(coins) >= 6;
  const jackpotWon = title.kind === 'jackpot' ? jackpotFromGrid(title, grid) : null;
  const jackpotPayout = jackpotWon ? meters[jackpotWon] : 0;
  const payout = holdTriggered ? lines.payout : lines.payout + jackpotPayout;
  const bits = [
    lines.payout > 0 ? `Line wins ${lines.payout}` : 'No line win',
    holdTriggered ? `Hold and win with ${countCoins(coins)} coins` : null,
    jackpotWon ? `${jackpotWon.toUpperCase()} jackpot ${jackpotPayout}` : null,
  ].filter(Boolean);
  return {
    grid,
    lineWins: lines.wins,
    linePayout: lines.payout,
    holdTriggered,
    coins,
    jackpotWon,
    jackpotPayout,
    payout,
    detail: bits.join('. ') + '.',
  };
}

export function respinHoldGrid(
  title: SlotTitle,
  locked: Array<CoinCell | null>,
  floats: readonly number[],
  stake: number,
): { grid: SlotGrid; coins: Array<CoinCell | null>; landed: number } {
  const grid: SlotGrid = [];
  const coins = [...locked];
  let cursor = 0;
  let landed = 0;
  let index = 0;
  for (let reel = 0; reel < title.reels; reel++) {
    const column: string[] = [];
    for (let row = 0; row < title.rows; row++) {
      if (coins[index]) {
        column.push(title.coin ?? 'coin');
      } else {
        const symbol = pickSymbol(title, floats[cursor] ?? 0);
        cursor += 1;
        if (title.coin && symbol === title.coin) {
          coins[index] = coinValue(floats[cursor] ?? 0, stake);
          cursor += 1;
          landed += 1;
          column.push(title.coin);
        } else {
          column.push(symbol === title.coin ? title.symbols[0].id : symbol);
        }
      }
      index += 1;
    }
    grid.push(column);
  }
  return { grid, coins, landed };
}

export function settleHold(
  coins: Array<CoinCell | null>,
  meters: JackpotMeters,
): { payout: number; jackpotWon: JackpotTier | null; jackpotPayout: number; detail: string } {
  let payout = 0;
  let jackpotWon: JackpotTier | null = null;
  let jackpotPayout = 0;
  for (const coin of coins) {
    if (!coin) continue;
    if (coin.tier) {
      jackpotPayout += meters[coin.tier];
      jackpotWon = coin.tier;
    } else payout += coin.value;
  }
  const filled = countCoins(coins) === coins.length;
  if (filled) {
    jackpotWon = 'grand';
    jackpotPayout += meters.grand;
  }
  const total = payout + jackpotPayout;
  const detail = filled
    ? `Full grid. Locked coins ${payout} plus GRAND ${jackpotPayout}.`
    : `Hold and win paid ${total} from ${countCoins(coins)} locked coins.`;
  return { payout: total, jackpotWon, jackpotPayout, detail };
}

export function slotFloatCount(title: SlotTitle): number {
  const cells = title.reels * title.rows;
  return title.kind === 'hold' ? cells * 2 : cells;
}

export function holdRespinFloatCount(title: SlotTitle, locked: Array<CoinCell | null>): number {
  return locked.filter((cell) => !cell).length * 2;
}
