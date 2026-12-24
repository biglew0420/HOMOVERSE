# HOMOVERSE

`verseslots/` is the walking luxury mall: an open-air ring of shops around a plaza, enterable interiors, Golden Hour slots, Homo Bingo in the Members' Lounge, and The Vault floor with Gold Coins and Sweeps Coins. The merch door is homoGAP (`https://homogap-shop.fourthwall.com`). Lounge credits, Gold Coins, and Sweeps Coins are not HOMO tokens and are not cash prizes. HOMOV membership, when used, is a read-only Base balance check. Location is optional. Graphics quality is High, Medium, or Low.

Live plaza guests heartbeat through `/api/presence`. Walk-up 1v1 slot challenges use `/api/duels`. The Vault leaderboard uses `/api/leaderboard`. These store JSON on Vercel Blob when `BLOB_READ_WRITE_TOKEN` is set, and fall back locally when it is unset. XP and three planet domes (Obsidian Prime, Emerald Velvet Dome, Solaris Gold Citadel) unlock with level.

The sweepstakes plan, the API, and the local-only staking contract are described in `docs/sweepstakes/ARCHITECTURE.md`. They are not part of the Vercel build.

```bash
cd verseslots && npm install && npm test && npm run dev
```

A world where the House of HOMO has a door you can walk through.

## Project log

- Dec 14, 2026 — Shop: HOMO Boutique — https://homo-boutique-shop.fourthwall.com/
- Dec 17, 2026 — The Vault floor (Gold Coins and Sweeps Coins) layered onto the mall. No real payouts. Staking bonus off. See `docs/sweepstakes/`.
- Dec 24, 2026 — Shop: homoGAP — https://homogap-shop.fourthwall.com
- Dec 24, 2026 — Shared Vault leaderboard backed by Vercel Blob.
- Dec 24, 2026 — Live walk-up slot duels, luxury plaza venues, XP leveling, and three planet domes.
