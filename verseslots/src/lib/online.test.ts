import { describe, expect, it } from 'vitest';
import { nearbyPlayers, type LivePlayer } from './online';

const sample = (id: string, x: number, z: number): LivePlayer => ({
  id,
  name: id,
  x,
  z,
  color: '#C9A45B',
  planet: 'obsidian-prime',
  xp: 0,
  level: 1,
  status: 'active',
  updatedAt: 1,
});

describe('walk-up challenge range', () => {
  it('only offers real nearby players and never the local guest', () => {
    const near = nearbyPlayers({ x: 0, z: 0 }, [sample('me', 0, 0), sample('a', 1, 0), sample('far', 9, 9)], 'me');
    expect(near.map((row) => row.player.id)).toEqual(['a']);
  });
});
