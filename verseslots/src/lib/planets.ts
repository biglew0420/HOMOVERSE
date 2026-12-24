export const PLANET_IDS = ['obsidian-prime', 'emerald-velvet', 'solaris-gold'] as const;
export type PlanetId = (typeof PLANET_IDS)[number];

export type PlanetDef = {
  id: PlanetId;
  name: string;
  unlockLevel: number;
  tagline: string;
  sky: string;
  fog: string;
  dome: string;
  accent: string;
  marble: string;
};

export const PLANETS: PlanetDef[] = [
  {
    id: 'obsidian-prime',
    name: 'Obsidian Prime',
    unlockLevel: 1,
    tagline: 'Black-and-gold luxury mall dome',
    sky: '#2A1630',
    fog: '#3d2830',
    dome: '#1a1218',
    accent: '#C9A45B',
    marble: '#16141A',
  },
  {
    id: 'emerald-velvet',
    name: 'Emerald Velvet Dome',
    unlockLevel: 2,
    tagline: 'Emerald glass canopy for experienced tables',
    sky: '#06241c',
    fog: '#0d3a2c',
    dome: '#0b3d30',
    accent: '#3dcf9a',
    marble: '#0e1c18',
  },
  {
    id: 'solaris-gold',
    name: 'Solaris Gold Citadel',
    unlockLevel: 3,
    tagline: 'VIP citadel under a golden nebula',
    sky: '#2a1a08',
    fog: '#4a3010',
    dome: '#3a280c',
    accent: '#E0C36A',
    marble: '#1c1408',
  },
];

export function isPlanetId(value: string): value is PlanetId {
  return (PLANET_IDS as readonly string[]).includes(value);
}

export function planetById(id: string): PlanetDef {
  return PLANETS.find((planet) => planet.id === id) ?? PLANETS[0];
}

export function canEnterPlanet(level: number, planetId: string): boolean {
  const planet = PLANETS.find((item) => item.id === planetId);
  if (!planet) return false;
  return level >= planet.unlockLevel;
}
