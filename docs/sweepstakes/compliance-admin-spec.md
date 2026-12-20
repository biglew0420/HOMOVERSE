# Compliance and admin spec

## Legal note

This repository is a demo and a plan. It is not legal advice, and it is not ready to operate.

A real sweepstakes, with or without a social casino, needs a lawyer and a state-by-state review before any launch. That review has to cover eligibility, age, advertising, the mail-in process, the no-purchase rule, privacy, and money-transmission or gambling law where it might apply. Do not turn on real checkout, real payouts, real identity checks, or the staking bonus until that review is done and the product is changed to match it.

The copy in the product must not promise income, prizes of money, or a return. The demo does not pay anyone.

## What “admin” means in this demo

The desk inside The Vault and the `/v1/admin/*` routes are a local queue. There is no staff login. On the static site, “admin” means the same browser that is playing. On the API, anyone who can call the port can call those routes. Before a real host, put these routes behind a real admin auth and an audit log.

## Queues an operator would work

| Queue | States | What the operator does |
| --- | --- | --- |
| Mail-in codes | `AWAITING_POST` → `QUEUED` → `APPROVED` or `REJECTED` or `EXPIRED` | Match a received code to one request. Approve once. The Sweeps Coin amount equals that stack’s free bonus. |
| Redemptions | `PENDING_REVIEW` → `AML_COMPLIANCE_CHECK` → `APPROVED` → `PROCESSING_PAYOUT` → `COMPLETED` or `REJECTED` | Check identity, location, limits, and the SAR stub. The demo payout step always stops. |
| Identity | `none` → `approved` or `rejected` | The mock marks approved. A real vendor (Sumsub, Persona, Veriff, or whoever counsel picks) would replace `KycPort`. |
| SAR stub | `open` | A note when redemptions are fast or a device id is shared. Nothing is filed. A real process would need a compliance officer. |
| Feature flags | `staking_bonus` defaults to false | Leave it false until counsel writes that it may be enabled. |

Rejecting a redemption that still holds coins returns them to `sc_redeemable_balance`. Completed rows are not edited. The journal table rejects updates and deletes in Postgres.

## Equal free entry

Every mock stack has a Sweeps Coin bonus. The mail-in request for that same stack grants the same number of Sweeps Coins, on the same 24-hour cadence, with a single-use code that expires in 14 days. Game math does not read a “purchased” flag. The odds on Dice, Mines, Plinko, and Crash are the configured RTP for everyone.

Gold Coins are not entries. They are not redeemable. They are not a way to buy Sweeps Coins. Sweeps Coins are not sold as a product. The bonus that rides along with a mock stack is the same bonus the mail-in path can grant.

The footer on every screen is:

`NO PURCHASE NECESSARY to enter or win. A purchase will not increase your chances of winning. Void where prohibited.`

The house banner is: `HOMOVERSE · SOCIAL PLAY`. The footer keeps the no-purchase disclaimer.

## Location and age

Default block list: Washington, Idaho, Michigan, Nevada, and countries outside the allow list (demo default is the United States only). VPN mocks are blocked. Browser location can block even when the IP mock would pass.

Default age is 18. The demo asks for 21 in Alabama, Arizona, Iowa, Louisiana, and Massachusetts. Counsel has to replace both lists. The walking mall outside The Vault is not behind this gate.

The live site cannot see a real IP database. The Vault has dropdowns for a mock IP region, a mock VPN, and it stores a date of birth on the device. The API accepts the same signals and has a `GeoIpPort` so a later vendor can be plugged in without rewriting the games.

## Care tools

- Cool-off: 24 hours, 72 hours, or 7 days. It cannot be shortened from the same control.
- Self-exclusion: 6 months on this device.
- While either is active, Vault play, claims, and staking credits are refused. The promenade still walks.

These timers are local in the demo. A real product would store them on the server and would need a way for support to honor them across devices.

## AML stub

The session records an open SAR note when a user files 3 redemption requests inside 24 hours, or when two user ids share a device id. The note is a queue row. It does not contact a bank, a regulator, or a person. Velocity limits on bets (API: 30 demo bets in 10 seconds) are a traffic brake, not an AML program.

## Staking risk note

Staking is optional and off by default.

Players may have bought HOMO somewhere else. If the product then grants Sweeps Coins because those tokens are staked, a regulator could treat the stake as **consideration** for the sweepstakes. That can break the “no purchase necessary” story even when a mail-in path exists, because the staking path would be a paid-in way to get more Sweeps Coins. It can also raise **securities** questions about the token and about a reward paid for locking it up.

Do not enable `stakingBonusEnabled` or `STAKING_BONUS_ENABLED` for a public audience until counsel has reviewed that risk in writing and the product still treats the free daily and mail-in paths as equal. The cap in code refuses to let a week of staking bonus exceed a week of daily Sweeps Coins plus the largest mail-in bonus. That cap is a safety rail for the demo, not a legal conclusion.

The contract cannot seize stakes. It is not deployed. The UI must not tell people they will gain, earn, or be paid for staking. The header may show a mock staked balance and a pending bonus marked off.

## What is mocked, on purpose

- Checkout never charges a card, a wallet, or a bank.
- Payouts never send money, crypto, or a gift card.
- Identity checks never call a vendor.
- GeoIP, VPN detection, and browser location are values the demo sets.
- Redis and Postgres are optional local services. The live site does not use them.
- The staking reader does not call Ethereum or Base.
- The wallet button does not open OnchainKit, WalletConnect, or a browser wallet. It is a local mock with the same job as a wagmi connector: an address and a number.

## Before any real use

1. Counsel signs off on states, age, copy, mail-in, and whether staking is allowed at all.
2. Replace every mock port with a contracted vendor, or keep the feature off.
3. Put admin routes behind staff auth.
4. Keep the journal append-only and the two currencies apart.
5. Leave the staking flag off until step 1 says otherwise.
