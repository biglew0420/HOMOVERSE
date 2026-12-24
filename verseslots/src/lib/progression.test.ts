import { describe, expect, it } from 'vitest';
import { canEnterPlanet, PLANETS } from './planets';
import { addXp, defaultProgress, duelXpFor, levelFromXp, loadProgress, xpProgress, XP_DUEL_WIN } from './progression';
import { SHOPS } from './shops';

describe('leveling and planet unlocks', () => {
  it('starts on Obsidian Prime at level 1', () => {
    const start = defaultProgress();
    expect(levelFromXp(start.xp)).toBe(1);
    expect(start.planet).toBe('obsidian-prime');
    expect(canEnterPlanet(1, 'obsidian-prime')).toBe(true);
    expect(canEnterPlanet(1, 'emerald-velvet')).toBe(false);
    expect(canEnterPlanet(1, 'solaris-gold')).toBe(false);
  });

  it('unlocks Emerald Velvet at level 2 and Solaris Gold at level 3', () => {
    expect(levelFromXp(200)).toBe(2);
    expect(canEnterPlanet(2, 'emerald-velvet')).toBe(true);
    expect(canEnterPlanet(2, 'solaris-gold')).toBe(false);
    expect(levelFromXp(500)).toBe(3);
    expect(canEnterPlanet(3, 'solaris-gold')).toBe(true);
    expect(PLANETS.map((planet) => planet.name)).toEqual([
      'Obsidian Prime',
      'Emerald Velvet Dome',
      'Solaris Gold Citadel',
    ]);
  });

  it('tracks XP toward the next planet and refuses a locked dome', () => {
    const mid = xpProgress(80);
    expect(mid.level).toBe(1);
    expect(mid.nextPlanet).toBe('emerald-velvet');
    expect(mid.ratio).toBeGreaterThan(0);
    const loaded = loadProgress(JSON.stringify({ xp: 10, planet: 'solaris-gold' }));
    expect(loaded.planet).toBe('obsidian-prime');
    const leveled = addXp({ ...defaultProgress(), xp: 190 }, 20);
    expect(levelFromXp(leveled.xp)).toBe(2);
  });

  it('awards more XP for a duel win than a loss', () => {
    expect(duelXpFor('me', 'me')).toBe(XP_DUEL_WIN);
    expect(duelXpFor('them', 'me')).toBeLessThan(XP_DUEL_WIN);
  });
});

describe('plaza venues', () => {
  it('keeps homoGAP and The Vault and adds the new luxury pavilions', () => {
    const ids = SHOPS.map((shop) => shop.id);
    expect(ids).toContain('homogap');
    expect(ids).toContain('vault');
    expect(ids).toContain('vip-lounge');
    expect(ids).toContain('planet-portal');
    expect(ids).toContain('luxe-arcade');
    expect(ids).toContain('duel-arena');
    expect(SHOPS.find((shop) => shop.id === 'homogap')?.href).toBe('https://homogap-shop.fourthwall.com');
  });
});
