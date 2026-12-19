# Sweepstakes architecture

This is a plan and a demo. It is not a launch.

## In plain words

HOMOVERSE is still the walking mall. You still spawn in the plaza and walk into shops. The new shop is **The Vault**.

The Vault uses two play balances. They never turn into each other.

- **Gold Coins** are for fun. You get some free when the demo starts. You can also get them from a daily visit, a giveaway, a leaderboard, or a pretend coin stack. They cannot be cashed in.
- **Sweeps Coins** are never sold. They show up as a free extra with a pretend coin stack, from the daily visit, from a contest, or from a mail-in request. The mail-in request gives the same Sweeps Coins as the matching stack. Buying is not required, and it does not change the odds.

The site on Vercel is still a static site. It has no database. The demo keeps its books in the browser. A server, a database, and a staking contract are in this repo for a later step. Nothing here is deployed, and nothing pays real money.

Staking HOMO for extra Sweeps Coins is **off**. A lawyer has to review it before anyone turns it on. Staking is optional. The free daily visit and the mail-in request stay open either way.

## Why it is built this way

The live site is `verseslots/`, built by Vite and deployed by the existing Vercel command. That command is unchanged: install and build inside `verseslots/`, and publish `verseslots/dist`.

The rules that must stay true (the books, the random draws, the playthrough, the redemption steps, the location check, the staking cap) live in `packages/sweepstakes-core`. The mall imports that package. The API imports it too. One set of rules, two places that can run them.

```mermaid
flowchart LR
  player[Player in the mall]
  vault[The Vault in the browser]
  core[sweepstakes-core]
  store[localStorage and IndexedDB]
  api[Fastify API later]
  pg[PostgreSQL]
  redis[Redis]
  chain[HOMO staking contract not deployed]

  player --> vault
  vault --> core
  core --> store
  api --> core
  api --> pg
  api --> redis
  chain -. read only, mock for now .-> api
```

## What you can do in the demo

Search for **The Vault**, jump to the door, and enter. The header has a Gold Coin / Sweeps Coin switch, a mock staked HOMO number, and a pending bonus that stays off. Dice, Mines, Plinko, and Crash play inside the shop. A gold banner and the no-purchase footer stay on every screen.

## Services

| Piece | Where | What it does now |
| --- | --- | --- |
| Walking mall | `verseslots/` | The live 3D promenade. The Vault is one more shop. |
| Shared rules | `packages/sweepstakes-core` | Books, draws, games, playthrough, redemption steps, location and age checks, staking cap. |
| Browser demo | `verseslots/src/components/casino/` | Runs those rules on the device and saves them. |
| API | `packages/sweepstakes-api` | Same rules behind HTTP, WebSocket, and SSE. Not part of the Vercel build. |
| Database | `packages/sweepstakes-api/migrations/001_init.sql` | Append-only journal and the other tables. Applied by the seed script when Postgres is running. |
| Redis | `packages/sweepstakes-api/src/kv.ts` | Sessions, rate limits, and one-time locks. Memory stand-in if Redis is not set. |
| Staking contract | `packages/staking` | `stake`, `unstake`, and a balance view. Tests run on a local Foundry chain. No deploy. |
| Compose | `docker-compose.yml` | Local Postgres and Redis only. |

Mock ports, all in `packages/sweepstakes-api/src/adapters.ts`:

- GeoIP
- KYC
- Checkout (always “no charge”)
- Payout (always refuses)
- Staking balance reader
- Seed vault (stand-in for a later KMS or HSM)

## A bet, from click to balance

```mermaid
sequenceDiagram
  participant UI as Vault UI
  participant S as SweepSession
  participant L as Ledger
  participant R as HMAC draw
  UI->>S: Play Dice, stake, currency
  S->>S: Age, location, cool-off, balance
  S->>R: HMAC with server seed, client seed, nonce, cursor
  R-->>S: Float in 0 to 1
  S->>L: Debit stake, credit house
  S->>L: If Sweeps, advance oldest playthrough
  S->>L: If there is a return, credit it
  S->>UI: Result text and new balances
  UI->>UI: Save journal to localStorage and IndexedDB
```

On the API the same session runs, then the snapshot is stored in Redis (or memory) and a balance event goes out on the WebSocket and the SSE stream.

## Currency model

Amounts are whole numbers. Gold Coins are whole coins. Sweeps Coins are cents (100 = 1.00). A journal row is only Gold or only Sweeps. There is no row that moves one into the other, and there is no HOMO column in the journal.

User balances:

| Name | Meaning |
| --- | --- |
| `gc_balance` | Gold Coins on hand |
| `sc_unplayed_balance` | Sweeps Coins still tied to a grant |
| `sc_redeemable_balance` | Sweeps Coins that finished playthrough |

House buckets (`house_gc`, `house_sc`) and `redemption_payable_sc` are the other side of the books. Every row has debits equal to credits. Posting the same idempotency key again does not move coins a second time.

Demo defaults (counsel replaces these):

| Source | Gold Coins | Sweeps Coins |
| --- | --- | --- |
| First open | 2,000 | none |
| Daily reload, once each 24 hours | 500 | 0.30 |
| Giveaway / leaderboard | 1,000 / 2,500 | none |
| Contest | none | 0.50 |
| Salon stack (mock, no charge) | 5,000 | 1.00 bonus |
| House stack (mock, no charge) | 20,000 | 2.00 bonus |
| Mail-in for a stack | none | the same bonus as that stack |

Game odds do not look at whether a stack was checked out. The mail-in path can request that same bonus once each 24 hours, with a single-use code that expires in 14 days.

### Playthrough

New Sweeps Coins land in `sc_unplayed_balance` and open a grant. The grant needs `amount × N` wagered. N defaults to 1. Wagers eat the oldest grant first. Redeemable Sweeps Coins are spent before unplayed ones. When a grant’s wager requirement hits zero, whatever of that grant is still unplayed moves to `sc_redeemable_balance`. A return from a Sweeps bet is credited to redeemable. Gold bets do not touch Sweeps grants.

### Redemption

```mermaid
stateDiagram-v2
  [*] --> PENDING_REVIEW
  PENDING_REVIEW --> AML_COMPLIANCE_CHECK
  PENDING_REVIEW --> REJECTED
  AML_COMPLIANCE_CHECK --> APPROVED
  AML_COMPLIANCE_CHECK --> REJECTED
  APPROVED --> PROCESSING_PAYOUT
  APPROVED --> REJECTED
  PROCESSING_PAYOUT --> COMPLETED
  PROCESSING_PAYOUT --> REJECTED
  COMPLETED --> [*]
  REJECTED --> [*]
```

A request needs a mock identity check, an open location, an adult date of birth, the minimum (demo default 1.00 Sweeps Coin), and room under the per-request and weekly caps. The coins move from redeemable into `redemption_payable_sc`. The demo payout adapter always returns “no”. The screen stops on **This floor does not send a cash payout. Sweeps Coins stay on this device.** Closing the request moves the coins back. A test adapter can mark COMPLETED so the state machine is covered. That adapter still sends nothing.

## Random draws

The server seed is 32 random bytes, shown only as SHA-256 until rotation. The client seed can be edited. The nonce starts at 0 and goes up by one each bet. Cursor starts at 0 and goes up when a bet needs more than one float.

```text
HMAC_SHA256(server_seed, `${client_seed}:${nonce}:${cursor}`)
```

The first 13 hex characters (52 bits) divided by 2^52 are a float in `[0, 1)`.

| Game | How the float is used | Return |
| --- | --- | --- |
| Dice | Roll is `float × 100`. A return happens when the roll is under the chosen target (2–96). | `stake × RTP / chance`, rounded down |
| Mines | Floats shuffle mine positions. Each safe tile raises the multiplier. | Fair mines product × RTP |
| Plinko | Each row is left or right. The bucket multipliers are scaled toward the RTP. | Table value × stake, rounded down |
| Crash | A float under the house edge crashes at 1.00. Otherwise the point is `(RTP) / (1 - float)`, cut to cents. | Stake × chosen multiplier if that multiplier was reached |

RTP defaults to 0.97. It is a demo setting, not certified math, and it does not depend on purchases. The verifier modal recomputes the float from the revealed seed. On this static demo the seed is created on the device. A later server would keep it in the seed vault until rotation.

## Location, age, and care

The block list defaults to Washington, Idaho, Michigan, Nevada, and any country other than the allow list (demo default: US). A mock VPN is blocked. The browser mock can disagree with the IP mock and close play on its own. Age is 18, or 21 in the configured list (demo: AL, AZ, IA, LA, MA). The promenade itself is not age-gated. The Vault floor is.

Cool-off is 24 hours, 72 hours, or 7 days. Self-exclusion is 6 months on this device. Either one refuses Vault play.

Three redemption requests in a day, or the same device id on two users, appends an open row to the SAR stub. Nothing is filed.

## Staking module

```mermaid
flowchart TD
  wallet[Mock wallet connect]
  stake[Local stake number]
  flag{Bonus flag on?}
  gates{Location, age, and KYC ok?}
  cap[Cap at free daily plus mail-in for a week]
  books[Post Sweeps Coins to unplayed with a weekly idempotency key]

  wallet --> stake
  stake --> flag
  flag -->|no, the default| show[Show the pending number and do not post]
  flag -->|yes, preview only| gates
  gates -->|no| show
  gates -->|yes| cap --> books
```

The contract is `packages/staking/src/HomoStaking.sol`. The constructor takes the token address. Use the Ethereum HOMO token `0x98D5C98c4BE04aD321C82Ab2adaA7dcd33E5168b` or the Base token `0xb09c1F3bCDc8383f0b4E347346A2157Acd74d411` if it is ever deployed on that chain. There is no owner and no function that can take someone else’s stake. Tests run with `forge test` on a local chain only.

The bonus rate defaults to **1.00 Sweeps Coin per 1,000,000 staked HOMO per week**, then cut by a hard cap. The cap is the smaller of the configured cap and the free path for a week: `(daily Sweeps Coins + the largest stack bonus) × 7`. Raising the configured cap cannot beat that free path. The weekly idempotency key is `staking:{user}:{week}`. Geofence, age, and the mock identity check apply before a credit. The flag `stakingBonusEnabled` defaults to **false** in code and in `STAKING_BONUS_ENABLED`.

The header can show a staked number from the mock wallet even while the bonus is off. The pending number is labeled off and is not written into the books. A checkbox on the desk can preview a credit on that device only. It is still demo coins.

HOMO is not sold in the app. Gold Coins and Sweeps Coins cannot be turned into HOMO. The mock connector stands in for a later wagmi / OnchainKit button. The live bundle does not ship a wallet provider, a Coinbase key, or a chain broadcast. The existing read-only HOMOV membership check is unchanged.

## Roadmap

1. **This branch.** Playable Vault on the static site. Shared rules, API, SQL, and the staking contract with tests. No production change until this is merged by a person.
2. **Counsel.** State list, age rules, copy, mail-in process, and whether staking may exist at all. See the compliance spec.
3. **Host the API.** Postgres, Redis, and the Fastify service somewhere other than the static Vercel output. Keep the mock ports until a vendor is actually contracted.
4. **Real checks.** Swap the mock GeoIP, KYC, and payout ports. Keep the journal append-only. Still no staking bonus unless counsel turns the flag on.
5. **Only then** talk about a public redemption rail. The demo stop screen stays until that rail exists, and this repo does not build that rail.

## Run it locally

Mall, the thing Vercel builds:

```bash
cd verseslots
npm ci
npm test
npm run dev
```

Open the URL Vite prints. Use Search, type Vault, Jump, then Enter the floor. Confirm a date of birth. Play Dice, Mines, Plinko, or Crash with GC or SC.

API and database, not required for the mall:

```bash
docker compose up -d
cp packages/sweepstakes-api/.env.example packages/sweepstakes-api/.env
cd packages/sweepstakes-api
npm ci
npm test
npm run seed
npm run dev
```

The API listens on `127.0.0.1:8787`. Health is `GET /health`. Staking credit stays off unless `STAKING_BONUS_ENABLED=true`.

Contract, local only:

```bash
cd packages/staking
forge test
```

Do not broadcast, and do not put a key in the environment for this.
