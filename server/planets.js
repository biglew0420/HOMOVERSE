export const PLANET_IDS = ['obsidian-prime', 'emerald-velvet', 'solaris-gold'];

export const PLANETS = [
  {
    id: 'obsidian-prime',
    name: 'Obsidian Prime',
    unlockLevel: 1,
    tagline: 'Black-and-gold luxury mall dome',
  },
  {
    id: 'emerald-velvet',
    name: 'Emerald Velvet Dome',
    unlockLevel: 2,
    tagline: 'Emerald glass canopy and higher-tier tables',
  },
  {
    id: 'solaris-gold',
    name: 'Solaris Gold Citadel',
    unlockLevel: 3,
    tagline: 'Elite high-roller dome under a golden nebula',
  },
];

export function isPlanetId(value) {
  return PLANET_IDS.includes(value);
}

export function planetById(id) {
  return PLANETS.find((planet) => planet.id === id) || PLANETS[0];
}

export function canEnterPlanet(level, planetId) {
  const planet = PLANETS.find((item) => item.id === planetId);
  if (!planet) return false;
  return Number(level) >= planet.unlockLevel;
}
