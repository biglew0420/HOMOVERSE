import { useState, type CSSProperties } from 'react';
import { motion } from 'framer-motion';
import {
  DEMO_PAYOUT_STOP,
  HOMO_TOKEN,
  NPP_DISCLAIMER,
  ageAllowed,
  evaluateGeofence,
  formatSc,
  userBalances,
  verifyRoll,
} from '@sweep';
import { theme } from '../../lib/theme';
import { MOCK_CONNECTOR } from '../../lib/sweepstakes/mockWallet';
import { CurrencyBar } from './CurrencyBar';
import { GameCanvas, type GameScene } from './GameCanvas';
import { useSweep } from './SweepProvider';

type Tab = 'dice' | 'mines' | 'plinko' | 'crash' | 'desk';

const button: CSSProperties = {
  minHeight: 44,
  background: theme.charcoal,
  color: theme.ivory,
  border: `1px solid ${theme.gold}`,
  borderRadius: 8,
  padding: '8px 12px',
};

export function CasinoFloor({ onClose }: { onClose: () => void }) {
  const sweep = useSweep();
  const snap = sweep.snap;
  const [tab, setTab] = useState<Tab>('dice');
  const [dob, setDob] = useState('1990-01-01');
  const [stake, setStake] = useState(100);
  const [target, setTarget] = useState(50);
  const [rows, setRows] = useState<8 | 12 | 16>(12);
  const [cashoutAt, setCashoutAt] = useState(1.5);
  const [mines, setMines] = useState(3);
  const [redeemAmount, setRedeemAmount] = useState(100);
  const [stakeWhole, setStakeWhole] = useState('1000000');
  const [clientSeed, setClientSeed] = useState('homoverse');
  const [verifier, setVerifier] = useState<string | null>(null);
  const [amoeOpen, setAmoeOpen] = useState(false);

  if (!snap) return null;
  const now = Date.now();
  const ageOk = ageAllowed(snap.profile.dob, snap.profile.geo.ipRegion, now, snap.config.minAge, snap.config.age21Regions);
  const geo = evaluateGeofence(snap.profile.geo, snap.config);
  const canPlay = ageOk && geo.allowed && (snap.profile.coolOffUntil == null || now >= snap.profile.coolOffUntil) && (snap.profile.selfExcludeUntil == null || now >= snap.profile.selfExcludeUntil);
  const balances = userBalances(snap.entries, snap.userId);
  const last = snap.bets[snap.bets.length - 1];
  const scene = sceneFor(tab, last, snap.openMines);
  const latestAmoe = snap.amoe[snap.amoe.length - 1];
  const redemption = snap.redemptions[snap.redemptions.length - 1];

  return (
    <motion.div
      data-testid="casino-floor"
      className="flex flex-col gap-3"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      style={{ position: 'fixed', inset: 0, zIndex: 55, overflow: 'auto', background: `radial-gradient(80% 50% at 50% 0%, ${theme.dusk}, ${theme.black} 70%)`, color: theme.ivory, padding: '36px 12px 64px' }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 }}>
        <strong style={{ color: theme.gold, letterSpacing: 1 }}>The Vault</strong>
        <button type="button" data-testid="exit-casino" style={button} onClick={onClose}>Back to the promenade</button>
      </div>
      <CurrencyBar />
      <p style={{ margin: 0, fontSize: 13 }}>Black marble, a gold rail, and a demo floor for the house. Gold Coins are for play. Sweeps Coins are a separate promo balance. Neither one buys the other, and neither one becomes HOMO.</p>
      {sweep.notice && <p data-testid="casino-notice" style={{ margin: 0, color: theme.blush }}>{sweep.notice}</p>}
      {sweep.detail && <p data-testid="casino-detail" style={{ margin: 0 }}>{sweep.detail}</p>}
      {!ageOk && (
        <form className="grid gap-2" style={{ display: 'grid', gap: 8 }} onSubmit={(event) => { event.preventDefault(); sweep.setDob(dob); }}>
          <b style={{ color: theme.gold }}>Age check</b>
          <p style={{ margin: 0, fontSize: 13 }}>The floor is for adults. 18+ here, 21+ in the states this demo marks. The date stays on this device.</p>
          <input data-testid="age-dob" aria-label="Date of birth" type="date" value={dob} onChange={(event) => setDob(event.target.value)} style={button} />
          <button type="submit" data-testid="age-confirm" style={button}>Confirm date of birth</button>
        </form>
      )}
      <div className="flex flex-wrap gap-2" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {(['dice', 'mines', 'plinko', 'crash', 'desk'] as const).map((id) => (
          <button key={id} type="button" data-testid={`tab-${id}`} style={{ ...button, outline: tab === id ? `2px solid ${theme.goldBright}` : undefined }} onClick={() => setTab(id)}>{id[0].toUpperCase() + id.slice(1)}</button>
        ))}
      </div>
      {tab !== 'desk' && (
        <>
          <GameCanvas scene={scene} />
          <label style={{ fontSize: 13 }}>Stake ({snap.profile.currency === 'SC' ? 'cents, 10 = 0.10 SC' : 'Gold Coins'})
            <input data-testid="stake-input" style={{ ...button, width: '100%' }} type="number" min={1} step={1} value={stake} onChange={(event) => setStake(Number(event.target.value))} />
          </label>
          {tab === 'dice' && (
            <label style={{ fontSize: 13 }}>Roll under
              <input data-testid="dice-target" style={{ ...button, width: '100%' }} type="number" min={2} max={96} value={target} onChange={(event) => setTarget(Number(event.target.value))} />
            </label>
          )}
          {tab === 'plinko' && (
            <label style={{ fontSize: 13 }}>Rows
              <select data-testid="plinko-rows" style={{ ...button, width: '100%' }} value={rows} onChange={(event) => setRows(Number(event.target.value) as 8 | 12 | 16)}>
                <option value={8}>8</option>
                <option value={12}>12</option>
                <option value={16}>16</option>
              </select>
            </label>
          )}
          {tab === 'crash' && (
            <label style={{ fontSize: 13 }}>Leave at multiplier
              <input data-testid="crash-target" style={{ ...button, width: '100%' }} type="number" min={1.01} step={0.01} value={cashoutAt} onChange={(event) => setCashoutAt(Number(event.target.value))} />
            </label>
          )}
          {tab === 'mines' && (
            <label style={{ fontSize: 13 }}>Mines
              <input data-testid="mine-count" style={{ ...button, width: '100%' }} type="number" min={1} max={24} value={mines} onChange={(event) => setMines(Number(event.target.value))} />
            </label>
          )}
          {tab === 'dice' && <button type="button" data-testid="play-dice" style={button} disabled={!canPlay} onClick={() => sweep.playDice(stake, target)}>Play Dice</button>}
          {tab === 'plinko' && <button type="button" data-testid="play-plinko" style={button} disabled={!canPlay} onClick={() => sweep.playPlinko(stake, rows)}>Drop Plinko</button>}
          {tab === 'crash' && <button type="button" data-testid="play-crash" style={button} disabled={!canPlay} onClick={() => sweep.playCrash(stake, cashoutAt)}>Play Crash</button>}
          {tab === 'mines' && (
            <>
              <button type="button" data-testid="play-mines" style={button} disabled={!canPlay || Boolean(snap.openMines && !snap.openMines.cashed && !snap.openMines.busted)} onClick={() => sweep.startMines(stake, mines)}>Deal Mines</button>
              <div className="grid grid-cols-5 gap-1" style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 4 }}>
                {Array.from({ length: 25 }, (_, tile) => {
                  const round = snap.openMines;
                  const open = round && !round.cashed && !round.busted;
                  const revealed = round?.revealed.includes(tile);
                  const bustTile = round?.busted ? round.revealed[round.revealed.length - 1] : undefined;
                  return (
                    <button key={tile} type="button" data-testid={`mine-${tile}`} style={{ ...button, minWidth: 0, padding: 0, height: 44 }} disabled={!open} onClick={() => sweep.revealMine(tile)}>
                      {revealed ? (bustTile === tile ? 'X' : '·') : tile + 1}
                    </button>
                  );
                })}
              </div>
              <button type="button" data-testid="cash-mines" style={button} disabled={!snap.openMines || snap.openMines.cashed || snap.openMines.busted || snap.openMines.revealed.length < 1} onClick={() => sweep.cashMines()}>Take return</button>
            </>
          )}
          {!canPlay && <p style={{ margin: 0, fontSize: 13 }}>Play is closed until the age check, location, and any cool-off or self-exclusion say it is open. Odds do not change if a mock stack is checked out.</p>}
        </>
      )}
      {tab === 'desk' && (
        <div className="grid gap-3" style={{ display: 'grid', gap: 12 }}>
          <section>
            <b style={{ color: theme.gold }}>Daily reload</b>
            <p style={{ margin: '4px 0', fontSize: 13 }}>Free Gold Coins and free Sweeps Coins. The next claim waits 24 hours. A purchase is not required.</p>
            <button type="button" data-testid="claim-daily" style={button} onClick={sweep.claimDaily}>Claim daily reload</button>
          </section>
          <section className="flex flex-wrap gap-2" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button type="button" style={button} onClick={sweep.claimGiveaway}>Giveaway Gold Coins</button>
            <button type="button" style={button} onClick={sweep.claimLeaderboard}>Leaderboard Gold Coins</button>
            <button type="button" style={button} onClick={sweep.claimContest}>Contest Sweeps Coins</button>
          </section>
          <section>
            <b style={{ color: theme.gold }}>Mock stacks</b>
            <p style={{ margin: '4px 0', fontSize: 13 }}>No charge is made. The Sweeps Coin bonus matches the mail-in request for that same stack. Checking out does not change the odds.</p>
            {snap.config.packages.map((pkg) => (
              <button key={pkg.id} type="button" data-testid={`package-${pkg.id}`} style={{ ...button, marginRight: 8, marginBottom: 8 }} onClick={() => sweep.mockCheckout(pkg.id)}>
                {pkg.label}: {pkg.gc.toLocaleString('en-US')} GC + {formatSc(pkg.bonusSc)} SC bonus
              </button>
            ))}
          </section>
          <section>
            <b style={{ color: theme.gold }}>Mail-in request</b>
            <p style={{ margin: '4px 0', fontSize: 13 }}>Free entry, same Sweeps Coin amount as the matching stack. One code, it expires, and the demo does not send a letter.</p>
            <button type="button" data-testid="amoe-open" style={button} onClick={() => { sweep.requestAmoe('house'); setAmoeOpen(true); }}>Request house mail-in code</button>
            {amoeOpen && latestAmoe && (
              <div data-testid="amoe-modal" role="dialog" style={{ marginTop: 8, border: `1px solid ${theme.gold}`, borderRadius: 12, padding: 10 }}>
                <p style={{ margin: 0 }}>HOMOVERSE Demo AMOE<br />P.O. Box 100<br />Demo City, CA 90001</p>
                <p data-testid="amoe-code" style={{ color: theme.gold }}>Code {latestAmoe.code}</p>
                <p style={{ margin: 0, fontSize: 13 }}>Amount {formatSc(latestAmoe.scAmount)} SC. Status {latestAmoe.status}. Expires {new Date(latestAmoe.expiresAt).toUTCString()}.</p>
                <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                  <button type="button" data-testid="amoe-intake" style={button} onClick={() => sweep.intakeAmoe(latestAmoe.code)}>Admin intake</button>
                  <button type="button" data-testid="amoe-approve" style={button} onClick={() => sweep.approveAmoe(latestAmoe.code)}>Admin approve</button>
                </div>
              </div>
            )}
          </section>
          <section>
            <b style={{ color: theme.gold }}>Playthrough</b>
            <p style={{ margin: '4px 0', fontSize: 13 }}>Oldest Sweeps Coin grant first. {snap.config.playthroughMultiplier}x wager before that grant can move to redeemable. Unplayed {formatSc(balances.scUnplayed)}. Redeemable {formatSc(balances.scRedeemable)}.</p>
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {snap.lots.map((lot) => (
                <li key={lot.id}>{lot.source}: {formatSc(lot.locked)} still unplayed, {formatSc(lot.wagerLeft)} wager left</li>
              ))}
              {snap.lots.length === 0 && <li>No Sweeps Coin grants yet.</li>}
            </ul>
          </section>
          <section>
            <b style={{ color: theme.gold }}>Location mock</b>
            <p style={{ margin: '4px 0', fontSize: 13 }}>IP, VPN, and browser location are mocks. Blocked examples include WA, ID, MI, and NV. {geo.allowed ? 'This demo location is open.' : `Closed: ${geo.reasons.join(', ')}.`}</p>
            <label>Region
              <select data-testid="geo-region" style={{ ...button, width: '100%' }} value={snap.profile.geo.ipRegion} onChange={(event) => sweep.setGeo({ ...snap.profile.geo, ipRegion: event.target.value, browserRegion: event.target.value })}>
                {['CA', 'NY', 'TX', 'WA', 'ID', 'MI', 'NV'].map((region) => <option key={region} value={region}>{region}</option>)}
              </select>
            </label>
            <label style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 8 }}>
              <input data-testid="geo-vpn" type="checkbox" checked={snap.profile.geo.vpn} onChange={(event) => sweep.setGeo({ ...snap.profile.geo, vpn: event.target.checked })} />
              Mock VPN
            </label>
          </section>
          <section>
            <b style={{ color: theme.gold }}>Mock identity check</b>
            <p style={{ margin: '4px 0', fontSize: 13 }}>No identity vendor is contacted. Status: {snap.profile.kyc}. Required before a redemption request.</p>
            <button type="button" data-testid="kyc-mock" style={button} onClick={sweep.submitKyc}>Submit mock check</button>
          </section>
          <section>
            <b style={{ color: theme.gold }}>Redemption</b>
            <p style={{ margin: '4px 0', fontSize: 13 }}>Minimum {formatSc(snap.config.redemptionMinSc)} redeemable Sweeps Coins. The demo stops before any payout.</p>
            <input data-testid="redeem-amount" aria-label="Redemption amount in cents" style={{ ...button, width: '100%' }} type="number" min={1} value={redeemAmount} onChange={(event) => setRedeemAmount(Number(event.target.value))} />
            <button type="button" data-testid="redeem-request" style={{ ...button, marginTop: 8 }} onClick={() => sweep.requestRedemption(redeemAmount)}>Request redemption</button>
            {redemption && (
              <div data-testid="redeem-status" style={{ marginTop: 8 }}>
                <p style={{ margin: 0 }}>Status {redemption.status}. {redemption.payoutNote ?? ''}</p>
                {redemption.status === 'PENDING_REVIEW' && <button type="button" style={button} onClick={() => sweep.advanceRedemption(redemption.id, 'AML_COMPLIANCE_CHECK')}>Send to AML check</button>}
                {redemption.status === 'AML_COMPLIANCE_CHECK' && <button type="button" style={button} onClick={() => sweep.advanceRedemption(redemption.id, 'APPROVED')}>Mark approved</button>}
                {redemption.status === 'APPROVED' && <button type="button" data-testid="redeem-payout" style={button} onClick={() => sweep.attemptPayout(redemption.id)}>Request payout</button>}
                {redemption.payoutNote === DEMO_PAYOUT_STOP && <p data-testid="redeem-demo-stop" style={{ color: theme.gold }}>{DEMO_PAYOUT_STOP}</p>}
                {redemption.status === 'PROCESSING_PAYOUT' && <button type="button" style={button} onClick={() => sweep.advanceRedemption(redemption.id, 'REJECTED')}>Close demo request and return coins</button>}
              </div>
            )}
          </section>
          <section>
            <b style={{ color: theme.gold }}>Responsible social play</b>
            <p style={{ margin: '4px 0', fontSize: 13 }}>Cool-off and self-exclusion close the floor on this device. They do not close the promenade.</p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button type="button" style={button} onClick={() => sweep.coolOff(24)}>Cool off 24 hours</button>
              <button type="button" style={button} onClick={() => sweep.coolOff(72)}>Cool off 72 hours</button>
              <button type="button" style={button} onClick={() => sweep.coolOff(168)}>Cool off 7 days</button>
              <button type="button" data-testid="self-exclude" style={button} onClick={sweep.selfExclude}>Self-exclude 6 months</button>
            </div>
          </section>
          <section data-testid="staking-panel">
            <b style={{ color: theme.gold }}>Optional HOMO staking</b>
            <p style={{ margin: '4px 0', fontSize: 13 }}>Staking is not required. The free daily reload and the mail-in request stay open. HOMO is not for sale in HOMOVERSE. Gold Coins and Sweeps Coins cannot be withdrawn as HOMO. A staking bonus could be treated as consideration and may raise securities questions, so it stays off until counsel says otherwise.</p>
            <p style={{ margin: '4px 0', fontSize: 12 }}>Mock connector: {MOCK_CONNECTOR.name}. Ethereum {HOMO_TOKEN.ethereum}. Base {HOMO_TOKEN.base}. No wallet provider and no transaction.</p>
            <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <input data-testid="staking-preview" type="checkbox" checked={snap.config.stakingBonusEnabled} onChange={(event) => sweep.setStakingPreview(event.target.checked)} />
              Preview the bonus on this device only. Default is off.
            </label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
              <button type="button" data-testid="mock-wallet" style={button} onClick={sweep.connectWallet}>{snap.profile.mockConnected ? `Connected ${snap.profile.mockAddress?.slice(0, 8)}…` : 'Connect mock wallet'}</button>
              <button type="button" style={button} onClick={sweep.disconnectWallet}>Disconnect</button>
            </div>
            <input data-testid="mock-stake-amount" aria-label="Mock HOMO amount" style={{ ...button, width: '100%', marginTop: 8 }} value={stakeWhole} onChange={(event) => setStakeWhole(event.target.value)} />
            <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
              <button type="button" data-testid="mock-stake" style={button} onClick={() => sweep.mockStake(stakeWhole)}>Stake in mock</button>
              <button type="button" style={button} onClick={() => sweep.mockUnstake(stakeWhole)}>Unstake in mock</button>
              <button type="button" data-testid="credit-staking" style={button} onClick={sweep.creditStaking}>Post weekly bonus</button>
            </div>
          </section>
          <section>
            <b style={{ color: theme.gold }}>Provably fair</b>
            <p style={{ margin: '4px 0', fontSize: 13 }}>Server seed hash {snap.fair.serverSeedHash}. Nonce {snap.fair.nonce}. The seed stays hidden until you rotate it.</p>
            <input data-testid="client-seed" aria-label="Client seed" style={{ ...button, width: '100%' }} value={clientSeed} onChange={(event) => setClientSeed(event.target.value)} />
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
              <button type="button" style={button} onClick={() => sweep.setClientSeed(clientSeed)}>Save client seed</button>
              <button type="button" data-testid="rotate-seed" style={button} onClick={sweep.rotateSeed}>Rotate seed</button>
              <button type="button" data-testid="open-verifier" style={button} onClick={() => setVerifier(checkVerifier(snap))}>Open verifier</button>
            </div>
            {verifier && (
              <div data-testid="verifier-modal" role="dialog" style={{ marginTop: 8, border: `1px solid ${theme.gold}`, borderRadius: 12, padding: 10 }}>
                <p style={{ marginTop: 0, whiteSpace: 'pre-wrap' }}>{verifier}</p>
                <button type="button" style={button} onClick={() => setVerifier(null)}>Close verifier</button>
              </div>
            )}
            {snap.revealed.length > 0 && <p style={{ fontSize: 12 }}>Revealed seed {snap.revealed[snap.revealed.length - 1].serverSeed}</p>}
          </section>
          <p style={{ margin: 0, fontSize: 12 }}>{NPP_DISCLAIMER}</p>
        </div>
      )}
    </motion.div>
  );
}

function sceneFor(tab: Tab, last: { game: string; detail: string; public: unknown } | undefined, round: { revealed: number[]; busted: boolean } | null): GameScene {
  if (tab === 'mines') return { kind: 'mines', revealed: round?.revealed ?? [], bustTile: round?.busted ? round.revealed[round.revealed.length - 1] ?? null : null };
  if (tab === 'plinko') return { kind: 'plinko', path: pathOf(last) };
  if (tab === 'crash') return { kind: 'crash', point: numberField(last, 'point') || 1, target: numberField(last, 'cashoutAt') || 1.5 };
  const label = last?.game === 'dice' ? last.detail.slice(0, 18) : 'Ready';
  return { kind: 'dice', label };
}

function pathOf(last: { public: unknown } | undefined): number[] {
  const pub = last?.public;
  if (!pub || typeof pub !== 'object' || !('path' in pub) || !Array.isArray((pub as { path: unknown }).path)) return [];
  return (pub as { path: number[] }).path;
}

function numberField(last: { public: unknown } | undefined, key: string): number {
  const pub = last?.public;
  if (!pub || typeof pub !== 'object' || !(key in pub)) return 0;
  const value = (pub as Record<string, unknown>)[key];
  return typeof value === 'number' ? value : 0;
}

function checkVerifier(snap: NonNullable<ReturnType<typeof useSweep>['snap']>): string {
  const bet = snap.bets[snap.bets.length - 1];
  const revealed = snap.revealed[snap.revealed.length - 1];
  const seed = revealed?.serverSeed;
  if (!bet || !seed || bet.serverSeedHash !== revealed.serverSeedHash) {
    return `Server seed hash\n${snap.fair.serverSeedHash}\n\nClient seed ${snap.fair.clientSeed}\nNext nonce ${snap.fair.nonce}\n\nThe current seed is hidden. Rotate the seed, then open the verifier again to recompute the last round.`;
  }
  const roll = verifyRoll(seed, bet.clientSeed, bet.nonce, 0, bet.serverSeedHash);
  return `Message ${roll.message}\nHMAC ${roll.hmac}\nFloat ${roll.float}\nHash matches ${roll.hashMatches}\nRevealed seed ${seed}`;
}
