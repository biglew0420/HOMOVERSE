/** Custom 640×360 game-card art served from /assets/thumbnails. */

export const THUMBNAIL_SLUGS = [
  'golden-hour',
  'pride-reels',
  'leather-gold',
  'diva-disco',
  'velvet-afterglow',
  'midnight-atelier',
  'fountain-royale',
  'plaza-lanterns',
  'vault-coin-lock',
  'house-mark-hold',
  'gold-respin-gallery',
  'four-tier-crowns',
  'grand-marquee',
  'homo-elves',
  'circuit-after-dark',
  'the-regulars',
  'classic-gold-plinko',
  'twin-split-plinko',
  'elves-plinko',
  'crown-bumper-plinko',
  'velvet-jackpot-plinko',
  'turbo-rain-plinko',
  'multiplier-gates-plinko',
  '100-ball-storm-plinko',
  'comedy-snail',
  'comedy-munchies',
  'comedy-hotbox',
  'penny-slots',
  'penny-plinko',
  'penny-scratch',
  'gold-scratch-off',
  'bingo',
  'blackjack',
  'dice',
  'mines',
  'crash',
  'duel-arena',
  'weekend-race',
] as const;

export type ThumbnailSlug = (typeof THUMBNAIL_SLUGS)[number];

export function thumbnailSrc(slug: string): string {
  return `./assets/thumbnails/${slug}.jpg`;
}

export const SCRATCH_SYMBOL_SRC: Record<string, string> = {
  STAR: './assets/scratchers/sym-star.jpg',
  BAR: './assets/scratchers/sym-bar.jpg',
  VAULT: './assets/scratchers/sym-vault.jpg',
  DIAMOND: './assets/scratchers/sym-diamond.jpg',
  CROWN: './assets/scratchers/sym-crown.jpg',
  HOMOCOIN: './assets/scratchers/sym-homocoin.jpg',
};

export const SCRATCH_TICKETS = {
  'gold-scratch': { slug: 'gold-scratch-off', face: './assets/scratchers/ticket-gold-vault.jpg', name: 'Gold Vault Scratch-Off' },
  'penny-scratch': { slug: 'penny-scratch', face: './assets/scratchers/ticket-copper-penny.jpg', name: 'Penny Scratch-Off' },
  'obsidian-scratch': { slug: 'gold-scratch-off', face: './assets/scratchers/ticket-obsidian-crown.jpg', name: 'Obsidian Crown Scratch-Off' },
} as const;
