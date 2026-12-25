import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SLOT_TITLES } from '@sweep';
import { THUMBNAIL_SLUGS, thumbnailSrc } from './thumbnails';

const publicRoot = join(__dirname, '../../public');

describe('custom game thumbnails', () => {
  it('ships a 640-class jpeg for every listed slug and slot title', () => {
    for (const slug of THUMBNAIL_SLUGS) {
      expect(existsSync(join(publicRoot, 'assets/thumbnails', `${slug}.jpg`))).toBe(true);
      expect(thumbnailSrc(slug)).toBe(`./assets/thumbnails/${slug}.jpg`);
    }
    for (const title of SLOT_TITLES) {
      expect(THUMBNAIL_SLUGS).toContain(title.id);
    }
  });

  it('ships scratch ticket faces and prize symbols', () => {
    for (const file of ['ticket-gold-vault.jpg', 'ticket-copper-penny.jpg', 'ticket-obsidian-crown.jpg', 'sym-crown.jpg', 'sym-diamond.jpg', 'sym-homocoin.jpg', 'sym-vault.jpg', 'sym-bar.jpg', 'sym-star.jpg']) {
      expect(existsSync(join(publicRoot, 'assets/scratchers', file))).toBe(true);
    }
  });
});
