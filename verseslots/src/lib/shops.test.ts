import { describe, expect, it } from 'vitest';
import { HOMOGAP_SHOP_URL, shopById, searchShops } from './shops';
import { BINGO_NAMES } from './bingo';
import { NPC_LINES } from './npcLines';

describe('homoGAP merch shop', () => {
  it('sends players to the homoGAP Fourthwall store', () => {
    expect(HOMOGAP_SHOP_URL).toBe('https://homogap-shop.fourthwall.com');
    const shop = shopById('homogap');
    expect(shop?.name).toBe('homoGAP');
    expect(shop?.href).toBe(HOMOGAP_SHOP_URL);
    expect(shop?.signColor).toBeTruthy();
    expect(searchShops('homoGAP').some((item) => item.id === 'homogap')).toBe(true);
    expect(searchShops('HOMO Boutique')).toHaveLength(0);
  });

  it('keeps the free dress-up boutique off the online store', () => {
    const dressUp = shopById('ivory-row');
    expect(dressUp?.name).toBe('Maison Mirror');
    expect(dressUp?.href).toBeUndefined();
    expect(dressUp?.searchHint).toMatch(/dress-up/i);
  });

  it('names homoGAP in bingo and Jules’s shop line', () => {
    expect(BINGO_NAMES).toContain('homoGAP');
    expect(BINGO_NAMES).not.toContain('HOMO Boutique');
    expect(NPC_LINES.jules.join(' ')).toContain('homoGAP');
    expect(NPC_LINES.jules.join(' ')).not.toContain('HOMO Boutique');
  });
});
