/** Shared house lounge state: pools, raffle, chat, and optional auth status. Helpers stay out of /api. */

const memory = globalThis.__HOMOVERSE_HOUSE__ ?? (globalThis.__HOMOVERSE_HOUSE__ = {
  pools: {
    GC: { jackpot: 5000, raffle: 2500, bingo: 1500 },
    SC: { jackpot: 500, raffle: 250, bingo: 150 },
  },
  chat: [],
  raffle: [],
});

const PROFANITY = ['damn', 'hell', 'shit', 'fuck'];

export function houseState() {
  return memory;
}

export function authStatus(env = process.env) {
  return {
    google: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
    apple: Boolean(env.APPLE_CLIENT_ID && env.APPLE_TEAM_ID && env.APPLE_KEY_ID && env.APPLE_PRIVATE_KEY),
    guest: true,
    message: 'Guest play stays open. Google and Apple sign-in stay optional and unused until those keys are configured.',
  };
}

export function tickPools(now = Date.now()) {
  const wobble = Math.floor((now / 1000) % 7);
  memory.pools.GC.jackpot += 1 + (wobble % 3);
  memory.pools.SC.jackpot += wobble % 2;
  return memory.pools;
}

export function postChat({ name, text }) {
  const cleanName = String(name || 'Guest').slice(0, 24);
  let clean = String(text || '').slice(0, 140);
  for (const word of PROFANITY) clean = clean.replace(new RegExp(word, 'ig'), '***');
  if (!clean.trim()) return { ok: false, error: 'Chat needs a short line.' };
  const row = { id: `chat-${Date.now()}-${memory.chat.length}`, name: cleanName, text: clean, at: Date.now() };
  memory.chat.push(row);
  memory.chat = memory.chat.slice(-40);
  return { ok: true, chat: memory.chat };
}

export function joinRaffle({ name, source }) {
  const clean = String(name || '').trim();
  if (!clean || clean.toLowerCase() === 'guest') return { ok: false, error: 'A named player joins the raffle board.' };
  memory.raffle.push({ name: clean, source: source === 'amoe' ? 'amoe' : 'play', at: Date.now() });
  return { ok: true, tickets: memory.raffle.filter((row) => row.name === clean).length, board: memory.raffle.slice(-20) };
}
