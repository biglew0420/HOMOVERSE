/** Twenty luxury scratch-off tickets across the four bet tiers. */

export type ScratchTicket = {
  id: string;
  name: string;
  tier: 'penny' | 'dime' | 'twenty' | 'dollar';
  foil: string;
  accent: string;
  symbols: string[];
  pays: Record<string, number>;
};

export const SCRATCH_TICKETS: ScratchTicket[] = [
  { id: 'copper-penny-foil', name: 'Copper Penny Foil', tier: 'penny', foil: '#c4784a', accent: '#e0b089', symbols: ['penny', 'crown', 'bag', 'star'], pays: { penny: 8, crown: 5, bag: 3, star: 2 } },
  { id: 'rose-gold-kiss', name: 'Rose Gold Kiss', tier: 'penny', foil: '#d4899a', accent: '#f6d0d8', symbols: ['kiss', 'rose', 'coin', 'heart'], pays: { kiss: 9, rose: 5, coin: 3, heart: 2 } },
  { id: 'pocket-crown', name: 'Pocket Crown', tier: 'penny', foil: '#c9a45b', accent: '#f6edd6', symbols: ['crown', 'hmark', 'gem', 'leaf'], pays: { crown: 10, hmark: 6, gem: 3, leaf: 2 } },
  { id: 'velvet-penny', name: 'Velvet Penny', tier: 'penny', foil: '#6b2d5b', accent: '#e0c36a', symbols: ['velvet', 'gold', 'mask', 'key'], pays: { velvet: 8, gold: 5, mask: 3, key: 2 } },
  { id: 'lucky-horseshoe', name: 'Lucky Horseshoe Copper', tier: 'penny', foil: '#b87333', accent: '#ffe0b8', symbols: ['shoe', 'clover', 'penny', 'bell'], pays: { shoe: 9, clover: 5, penny: 3, bell: 2 } },
  { id: 'midnight-penny', name: 'Midnight Penny', tier: 'penny', foil: '#1c2438', accent: '#9ecbff', symbols: ['moon', 'star', 'coin', 'owl'], pays: { moon: 10, star: 6, coin: 3, owl: 2 } },
  { id: 'classic-gold-scratch', name: 'Classic Gold Scratch', tier: 'dime', foil: '#c9a45b', accent: '#fff1c2', symbols: ['gold', 'crown', 'bag', 'hmark'], pays: { gold: 12, crown: 7, bag: 4, hmark: 2 } },
  { id: 'emerald-rail', name: 'Emerald Rail', tier: 'dime', foil: '#1f7a4d', accent: '#b8f0c8', symbols: ['emerald', 'rail', 'chip', 'dice'], pays: { emerald: 12, rail: 7, chip: 4, dice: 2 } },
  { id: 'comedy-night-foil', name: 'Comedy Night Foil', tier: 'dime', foil: '#7dcea0', accent: '#f6edd6', symbols: ['snail', 'toast', 'mute', 'laugh'], pays: { snail: 11, toast: 6, mute: 4, laugh: 2 } },
  { id: 'bingo-cage-gold', name: 'Bingo Cage Gold', tier: 'dime', foil: '#e0c36a', accent: '#fff6d8', symbols: ['cage', 'ball', 'card', 'daub'], pays: { cage: 12, ball: 7, card: 4, daub: 2 } },
  { id: 'twin-split-foil', name: 'Twin-Split Foil', tier: 'dime', foil: '#2aa8c8', accent: '#d8fbff', symbols: ['twin', 'orb', 'gate', 'spark'], pays: { twin: 13, orb: 7, gate: 4, spark: 2 } },
  { id: 'crown-bumper-ticket', name: 'Crown Bumper Ticket', tier: 'twenty', foil: '#c41e3a', accent: '#ffd0d8', symbols: ['crown', 'ruby', 'bumper', 'gold'], pays: { crown: 14, ruby: 8, bumper: 4, gold: 2 } },
  { id: 'velvet-jackpot-scratch', name: 'Velvet Jackpot Scratch', tier: 'twenty', foil: '#5b2d8a', accent: '#e6d4ff', symbols: ['jackpot', 'diamond', 'velvet', 'mini'], pays: { jackpot: 16, diamond: 8, velvet: 4, mini: 2 } },
  { id: 'turbo-rain-foil', name: 'Turbo Rain Foil', tier: 'twenty', foil: '#1f9d6a', accent: '#d8ffe8', symbols: ['turbo', 'rain', 'bolt', 'coin'], pays: { turbo: 14, rain: 8, bolt: 4, coin: 2 } },
  { id: 'hold-win-foil', name: 'Hold and Win Foil', tier: 'twenty', foil: '#c9a45b', accent: '#fff1c2', symbols: ['lock', 'coin', 'respin', 'grand'], pays: { lock: 13, coin: 7, respin: 4, grand: 3 } },
  { id: 'obsidian-luxe', name: 'Obsidian Luxe', tier: 'twenty', foil: '#2a2a32', accent: '#e0c36a', symbols: ['obsidian', 'gold', 'onyx', 'seal'], pays: { obsidian: 15, gold: 8, onyx: 4, seal: 2 } },
  { id: 'homo-elves-grand', name: 'Homo Elves Grand', tier: 'dollar', foil: '#1f7a4d', accent: '#e0c36a', symbols: ['elf', 'bag', 'ornament', 'crown'], pays: { elf: 20, bag: 10, ornament: 5, crown: 3 } },
  { id: 'solaris-high-roller', name: 'Solaris High Roller', tier: 'dollar', foil: '#d4a017', accent: '#fff4c8', symbols: ['sun', 'citadel', 'ray', 'coin'], pays: { sun: 22, citadel: 11, ray: 5, coin: 3 } },
  { id: 'black-card-vault', name: 'Black Card Vault', tier: 'dollar', foil: '#111114', accent: '#e0c36a', symbols: ['card', 'vault', 'key', 'seal'], pays: { card: 24, vault: 12, key: 6, seal: 3 } },
  { id: 'grand-citadel-jackpot', name: 'Grand Citadel Jackpot', tier: 'dollar', foil: '#7a1f3d', accent: '#ffd6e4', symbols: ['citadel', 'grand', 'major', 'mini'], pays: { citadel: 25, grand: 12, major: 6, mini: 3 } },
];

export function scratchTicketById(id: string): ScratchTicket {
  return SCRATCH_TICKETS.find((ticket) => ticket.id === id) ?? SCRATCH_TICKETS[0];
}

export function ticketsForTier(tier: ScratchTicket['tier']): ScratchTicket[] {
  return SCRATCH_TICKETS.filter((ticket) => ticket.tier === tier);
}

function drawSymbol(ticket: ScratchTicket, float: number): string {
  const index = Math.min(ticket.symbols.length - 1, Math.floor(float * ticket.symbols.length));
  return ticket.symbols[index];
}

function rawScratchReturn(ticket: ScratchTicket): number {
  const n = ticket.symbols.length;
  const total = n ** 9;
  let ev = 0;
  for (let mask = 0; mask < total; mask++) {
    let cursor = mask;
    const counts = new Map<string, number>();
    for (let i = 0; i < 9; i++) {
      const symbol = ticket.symbols[cursor % n];
      cursor = Math.floor(cursor / n);
      counts.set(symbol, (counts.get(symbol) ?? 0) + 1);
    }
    let best = 0;
    for (const [symbol, count] of counts) {
      if (count >= 3) best = Math.max(best, ticket.pays[symbol] ?? 0);
    }
    ev += best;
  }
  return ev / total;
}

export function scratchHouseScale(ticket: ScratchTicket, rtp = 0.945): number {
  const raw = rawScratchReturn(ticket);
  return raw > 0 ? rtp / raw : 0;
}

export function scratchTicketReturn(ticket: ScratchTicket, rtp = 0.945): number {
  return rawScratchReturn(ticket) * scratchHouseScale(ticket, rtp);
}

export function resolveScratchTicket(
  floats: readonly number[],
  stake: number,
  ticketId: string,
  rtp = 0.945,
): { payout: number; detail: string; public: { cells: string[]; match: string | null; ticketId: string; ticketName: string } } {
  const ticket = scratchTicketById(ticketId);
  const cells = Array.from({ length: 9 }, (_, i) => drawSymbol(ticket, floats[i] ?? 0));
  const counts = new Map<string, number>();
  for (const cell of cells) counts.set(cell, (counts.get(cell) ?? 0) + 1);
  let match: string | null = null;
  let multiple = 0;
  for (const [symbol, count] of counts) {
    if (count >= 3 && (ticket.pays[symbol] ?? 0) > multiple) {
      match = symbol;
      multiple = ticket.pays[symbol] ?? 0;
    }
  }
  const payout = Math.floor(stake * multiple * scratchHouseScale(ticket, rtp));
  return {
    payout,
    detail: match ? `${ticket.name} matched ${match}. Returned ${payout}.` : `${ticket.name} had no match.`,
    public: { cells, match, ticketId: ticket.id, ticketName: ticket.name },
  };
}
