import { useState, type CSSProperties } from 'react';
import { motion } from 'framer-motion';
import {
  HOMO_TOKEN,
  NPP_DISCLAIMER,
  PAYOUT_HOLD_NOTE,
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
  borderRadius: 10,
  padding: '8px 14px',
  letterSpacing: 0.3,
};

const TAB_LABEL: Record<Tab, string> = {
  dice: 'Dice',
  mines: 'Mines',
  plinko: 'Plinko',
  crash: 'Crash',
  desk: 'Desk',
};

function amoeLabel(status: string) {
  if (status === 'AWAITING_POST') return 'Waiting for mail-in';
  if (status === 'QUEUED') return 'Queued';
  if (status === 'APPROVED') return 'Credited';
  if (status === 'REJECTED') return 'Closed';
  if (status === 'EXPIRED') return 'Expired';
  return status;
}

function kycLabel(status: 'none' | 'pending' | 'approved' | 'rejected') {
  if (status === 'pending') return 'In review on this device';
  if (status === 'approved') return 'Cleared on this device';
  if (status === 'rejected') return 'Not accepted';
  return 'Not started';
}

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
      className="vault-floor"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
    >
      <div className="vault-inner">
        <header className="vault-header">
          <div>
            <p className="vault-kicker">HOMOVERSE</p>
            <h1 className="vault-title">The Vault</h1>
          </div>
          <button type="button" data-testid="exit-casino" style={button} onClick={onClose}>Back to the promenade</button>
        </header>
        <CurrencyBar />
        <p className="vault-lead">Black marble, a gold rail, and the house floor. Gold Coins are for entertainment. Sweeps Coins arrive through free entry, the daily reload, and mail-in requests. Neither balance buys the other, and neither becomes HOMO.</p>
        {sweep.notice && <p data-testid="casino-notice" className="vault-note">{sweep.notice}</p>}
        {sweep.detail && <p data-testid="casino-detail" className="vault-detail">{sweep.detail}</p>}
        {!ageOk && (
          <form className="vault-card" style={{ display: 'grid', gap: 10 }} onSubmit={(event) => { event.preventDefault(); sweep.setDob(dob); }}>
            <b className="vault-section-title">Age check</b>
            <p>The floor is for adults. 18+ in most places, 21+ where the house list requires it. The date stays on this device.</p>
            <input data-testid="age-dob" aria-label="Date of birth" type="date" value={dob} onChange={(event) => setDob(event.target.value)} style={button} />
            <button type="submit" data-testid="age-confirm" style={button}>Confirm date of birth</button>
          </form>
        )}
        <div className="vault-tabs">
          {(['dice', 'mines', 'plinko', 'crash', 'desk'] as const).map((id) => (
            <button key={id} type="button" data-testid={`tab-${id}`} aria-pressed={tab === id} style={button} onClick={() => setTab(id)}>{TAB_LABEL[id]}</button>
          ))}
        </div>
        {tab !== 'desk' && (
          <div className="vault-play">
            <GameCanvas scene={scene} />
            <div className="vault-card vault-controls">
              <b className="vault-section-title">{TAB_LABEL[tab]}</b>
              <label>Stake ({snap.profile.currency === 'SC' ? 'Sweeps Coins, cents · 10 = 0.10' : 'Gold Coins'})
                <input data-testid="stake-input" style={{ ...button, width: '100%' }} type="number" min={1} step={1} value={stake} onChange={(event) => setStake(Number(event.target.value))} />
              </label>
              {tab === 'dice' && (
                <label>Roll under
                  <input data-testid="dice-target" style={{ ...button, width: '100%' }} type="number" min={2} max={96} value={target} onChange={(event) => setTarget(Number(event.target.value))} />
                </label>
              )}
              {tab === 'plinko' && (
                <label>Rows
                  <select data-testid="plinko-rows" style={{ ...button, width: '100%' }} value={rows} onChange={(event) => setRows(Number(event.target.value) as 8 | 12 | 16)}>
                    <option value={8}>8</option>
                    <option value={12}>12</option>
                    <option value={16}>16</option>
                  </select>
                </label>
              )}
              {tab === 'crash' && (
                <label>Leave at multiplier
                  <input data-testid="crash-target" style={{ ...button, width: '100%' }} type="number" min={1.01} step={0.01} value={cashoutAt} onChange={(event) => setCashoutAt(Number(event.target.value))} />
                </label>
              )}
              {tab === 'mines' && (
                <label>Mines
                  <input data-testid="mine-count" style={{ ...button, width: '100%' }} type="number" min={1} max={24} value={mines} onChange={(event) => setMines(Number(event.target.value))} />
                </label>
              )}
              <div className="vault-actions">
                {tab === 'dice' && <button type="button" data-testid="play-dice" style={button} disabled={!canPlay} onClick={() => sweep.playDice(stake, target)}>Play Dice</button>}
                {tab === 'plinko' && <button type="button" data-testid="play-plinko" style={button} disabled={!canPlay} onClick={() => sweep.playPlinko(stake, rows)}>Drop Plinko</button>}
                {tab === 'crash' && <button type="button" data-testid="play-crash" style={button} disabled={!canPlay} onClick={() => sweep.playCrash(stake, cashoutAt)}>Play Crash</button>}
                {tab === 'mines' && <button type="button" data-testid="play-mines" style={button} disabled={!canPlay || Boolean(snap.openMines && !snap.openMines.cashed && !snap.openMines.busted)} onClick={() => sweep.startMines(stake, mines)}>Deal Mines</button>}
              </div>
              {tab === 'mines' && (
                <>
                  <div className="vault-mines">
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
              {!canPlay && <p>Play stays closed until the age check, location, and any cool-off or self-exclusion allow it. Checking out a house stack does not change the odds.</p>}
            </div>
          </div>
        )}
        {tab === 'desk' && (
          <div className="vault-desk">
            <section className="vault-card">
              <b className="vault-section-title">Daily reload</b>
              <p>Free Gold Coins and free Sweeps Coins. The next claim waits 24 hours. A purchase is not required.</p>
              <button type="button" data-testid="claim-daily" style={button} onClick={sweep.claimDaily}>Claim daily reload</button>
            </section>
            <section className="vault-card">
              <b className="vault-section-title">House grants</b>
              <p>Optional Gold Coin and Sweeps Coin grants. Each waits for its own window.</p>
              <div className="vault-actions">
                <button type="button" style={button} onClick={sweep.claimGiveaway}>Giveaway Gold Coins</button>
                <button type="button" style={button} onClick={sweep.claimLeaderboard}>Leaderboard Gold Coins</button>
                <button type="button" style={button} onClick={sweep.claimContest}>Contest Sweeps Coins</button>
              </div>
            </section>
            <section className="vault-card vault-span">
              <b className="vault-section-title">House stacks</b>
              <p>No charge is made. The Sweeps Coin bonus matches the mail-in request for that same stack. Checking out does not change the odds.</p>
              {snap.config.packages.map((pkg) => (
                <button key={pkg.id} type="button" data-testid={`package-${pkg.id}`} style={{ ...button, marginRight: 8, marginBottom: 8 }} onClick={() => sweep.mockCheckout(pkg.id)}>
                  {pkg.label}: {pkg.gc.toLocaleString('en-US')} GC + {formatSc(pkg.bonusSc)} SC bonus
                </button>
              ))}
            </section>
            <section className="vault-card vault-span">
              <b className="vault-section-title">Mail-in request</b>
              <p>Free entry, same Sweeps Coin amount as the matching stack. One code, it expires, and this floor does not post a letter.</p>
              <button type="button" data-testid="amoe-open" style={button} onClick={() => { sweep.requestAmoe('house'); setAmoeOpen(true); }}>Request house mail-in code</button>
              {amoeOpen && latestAmoe && (
                <div data-testid="amoe-modal" role="dialog" style={{ marginTop: 10, border: `1px solid ${theme.gold}`, borderRadius: 12, padding: 12 }}>
                  <p style={{ margin: 0 }}>HOMOVERSE Free Entry<br />P.O. Box 100<br />Los Angeles, CA 90001</p>
                  <p data-testid="amoe-code" style={{ color: theme.gold }}>Code {latestAmoe.code}</p>
                  <p style={{ margin: 0, fontSize: 13 }}>Amount {formatSc(latestAmoe.scAmount)} SC. Status {amoeLabel(latestAmoe.status)}. Expires {new Date(latestAmoe.expiresAt).toUTCString()}.</p>
                  <div className="vault-actions" style={{ marginTop: 8 }}>
                    <button type="button" data-testid="amoe-intake" style={button} onClick={() => sweep.intakeAmoe(latestAmoe.code)}>Record intake</button>
                    <button type="button" data-testid="amoe-approve" style={button} onClick={() => sweep.approveAmoe(latestAmoe.code)}>Credit mail-in</button>
                  </div>
                </div>
              )}
            </section>
            <section className="vault-card">
              <b className="vault-section-title">Playthrough</b>
              <p>Oldest Sweeps Coin grant first. {snap.config.playthroughMultiplier}x wager before that grant can move to redeemable. Unplayed {formatSc(balances.scUnplayed)}. Redeemable {formatSc(balances.scRedeemable)}.</p>
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                {snap.lots.map((lot) => (
                  <li key={lot.id}>{lot.source}: {formatSc(lot.locked)} still unplayed, {formatSc(lot.wagerLeft)} wager left</li>
                ))}
                {snap.lots.length === 0 && <li>No Sweeps Coin grants yet.</li>}
              </ul>
            </section>
            <section className="vault-card">
              <b className="vault-section-title">Play region</b>
              <p>Choose the region used for this device. Blocked examples include WA, ID, MI, and NV. {geo.allowed ? 'This location is open.' : `Closed: ${geo.reasons.join(', ')}.`}</p>
              <label>Region
                <select data-testid="geo-region" style={{ ...button, width: '100%' }} value={snap.profile.geo.ipRegion} onChange={(event) => sweep.setGeo({ ...snap.profile.geo, ipRegion: event.target.value, browserRegion: event.target.value })}>
                  {['CA', 'NY', 'TX', 'WA', 'ID', 'MI', 'NV'].map((region) => <option key={region} value={region}>{region}</option>)}
                </select>
              </label>
              <label style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 8 }}>
                <input data-testid="geo-vpn" type="checkbox" checked={snap.profile.geo.vpn} onChange={(event) => sweep.setGeo({ ...snap.profile.geo, vpn: event.target.checked })} />
                Treat this session as VPN
              </label>
            </section>
            <section className="vault-card">
              <b className="vault-section-title">Identity review</b>
              <p>No identity vendor is contacted. Status: {kycLabel(snap.profile.kyc)}. A completed review is required before a redemption request. This floor does not mark a vendor approval.</p>
              <button type="button" data-testid="kyc-mock" style={button} onClick={sweep.submitKyc}>Request identity review</button>
            </section>
            <section className="vault-card">
              <b className="vault-section-title">Redemption</b>
              <p>Minimum {formatSc(snap.config.redemptionMinSc)} redeemable Sweeps Coins. This floor records the request and stops before any cash payout.</p>
              <input data-testid="redeem-amount" aria-label="Redemption amount in cents" style={{ ...button, width: '100%' }} type="number" min={1} value={redeemAmount} onChange={(event) => setRedeemAmount(Number(event.target.value))} />
              <button type="button" data-testid="redeem-request" style={{ ...button, marginTop: 8 }} onClick={() => sweep.requestRedemption(redeemAmount)}>Request redemption</button>
              {redemption && (
                <div data-testid="redeem-status" style={{ marginTop: 8 }}>
                  <p style={{ margin: 0 }}>Status {redemption.status}. {redemption.payoutNote ?? ''}</p>
                  {redemption.status === 'PENDING_REVIEW' && <button type="button" style={button} onClick={() => sweep.advanceRedemption(redemption.id, 'AML_COMPLIANCE_CHECK')}>Send to compliance check</button>}
                  {redemption.status === 'AML_COMPLIANCE_CHECK' && <button type="button" style={button} onClick={() => sweep.advanceRedemption(redemption.id, 'APPROVED')}>Mark request cleared</button>}
                  {redemption.status === 'APPROVED' && <button type="button" data-testid="redeem-payout" style={button} onClick={() => sweep.attemptPayout(redemption.id)}>Request payout</button>}
                  {redemption.payoutNote === PAYOUT_HOLD_NOTE && <p data-testid="redeem-hold-note" style={{ color: theme.gold }}>{PAYOUT_HOLD_NOTE}</p>}
                  {redemption.status === 'PROCESSING_PAYOUT' && <button type="button" style={button} onClick={() => sweep.advanceRedemption(redemption.id, 'REJECTED')}>Close request and return coins</button>}
                </div>
              )}
            </section>
            <section className="vault-card vault-span">
              <b className="vault-section-title">Responsible social play</b>
              <p>Cool-off and self-exclusion close the floor on this device. They do not close the promenade.</p>
              <div className="vault-actions">
                <button type="button" style={button} onClick={() => sweep.coolOff(24)}>Cool off 24 hours</button>
                <button type="button" style={button} onClick={() => sweep.coolOff(72)}>Cool off 72 hours</button>
                <button type="button" style={button} onClick={() => sweep.coolOff(168)}>Cool off 7 days</button>
                <button type="button" data-testid="self-exclude" style={button} onClick={sweep.selfExclude}>Self-exclude 6 months</button>
              </div>
            </section>
            <section className="vault-card vault-span" data-testid="staking-panel">
              <b className="vault-section-title">Optional HOMO staking</b>
              <p>Staking is not required. The free daily reload and the mail-in request stay open. HOMO is not for sale in HOMOVERSE. Gold Coins and Sweeps Coins cannot be withdrawn as HOMO. A staking bonus could be treated as consideration and may raise securities questions, so it stays off until counsel says otherwise.</p>
              <p style={{ fontSize: 12 }}>Local connector: {MOCK_CONNECTOR.name}. Ethereum {HOMO_TOKEN.ethereum}. Base {HOMO_TOKEN.base}. No wallet provider and no transaction.</p>
              <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <input data-testid="staking-preview" type="checkbox" checked={snap.config.stakingBonusEnabled} onChange={(event) => sweep.setStakingPreview(event.target.checked)} />
                Show the bonus on this device only. Default is off.
              </label>
              <div className="vault-actions" style={{ marginTop: 8 }}>
                <button type="button" data-testid="mock-wallet" style={button} onClick={sweep.connectWallet}>{snap.profile.mockConnected ? `Connected ${snap.profile.mockAddress?.slice(0, 8)}…` : 'Connect local wallet'}</button>
                <button type="button" style={button} onClick={sweep.disconnectWallet}>Disconnect</button>
              </div>
              <input data-testid="mock-stake-amount" aria-label="Local HOMO amount" style={{ ...button, width: '100%', marginTop: 8 }} value={stakeWhole} onChange={(event) => setStakeWhole(event.target.value)} />
              <div className="vault-actions" style={{ marginTop: 8 }}>
                <button type="button" data-testid="mock-stake" style={button} onClick={() => sweep.mockStake(stakeWhole)}>Stake locally</button>
                <button type="button" style={button} onClick={() => sweep.mockUnstake(stakeWhole)}>Unstake locally</button>
                <button type="button" data-testid="credit-staking" style={button} onClick={sweep.creditStaking}>Post weekly bonus</button>
              </div>
            </section>
            <section className="vault-card vault-span">
              <b className="vault-section-title">Provably fair</b>
              <p>Server seed hash {snap.fair.serverSeedHash}. Nonce {snap.fair.nonce}. The seed stays hidden until you rotate it.</p>
              <input data-testid="client-seed" aria-label="Client seed" style={{ ...button, width: '100%' }} value={clientSeed} onChange={(event) => setClientSeed(event.target.value)} />
              <div className="vault-actions" style={{ marginTop: 8 }}>
                <button type="button" style={button} onClick={() => sweep.setClientSeed(clientSeed)}>Save client seed</button>
                <button type="button" data-testid="rotate-seed" style={button} onClick={sweep.rotateSeed}>Rotate seed</button>
                <button type="button" data-testid="open-verifier" style={button} onClick={() => setVerifier(checkVerifier(snap))}>Open verifier</button>
              </div>
              {verifier && (
                <div data-testid="verifier-modal" role="dialog" style={{ marginTop: 8, border: `1px solid ${theme.gold}`, borderRadius: 12, padding: 12 }}>
                  <p style={{ marginTop: 0, whiteSpace: 'pre-wrap' }}>{verifier}</p>
                  <button type="button" style={button} onClick={() => setVerifier(null)}>Close verifier</button>
                </div>
              )}
              {snap.revealed.length > 0 && <p style={{ fontSize: 12 }}>Revealed seed {snap.revealed[snap.revealed.length - 1].serverSeed}</p>}
            </section>
            <p className="vault-span" style={{ margin: 0, fontSize: 12 }}>{NPP_DISCLAIMER}</p>
          </div>
        )}
      </div>
    </motion.div>
  );
}

function sceneFor(tab: Tab, last: { game: string; detail: string; public: unknown } | undefined, round: { revealed: number[]; busted: boolean } | null): GameScene {
  if (tab === 'mines') return { kind: 'mines', revealed: round?.revealed ?? [], bustTile: round?.busted ? round.revealed[round.revealed.length - 1] ?? null : null };
  if (tab === 'plinko') return { kind: 'plinko', path: pathOf(last) };
  if (tab === 'crash') return { kind: 'crash', point: numberField(last, 'point') || 1, target: numberField(last, 'cashoutAt') || 1.5 };
  if (last?.game === 'dice' && hasNumberField(last, 'roll')) {
    return { kind: 'dice', label: numberField(last, 'roll').toFixed(2) };
  }
  return { kind: 'dice', label: 'Ready' };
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

function hasNumberField(last: { public: unknown } | undefined, key: string): boolean {
  const pub = last?.public;
  if (!pub || typeof pub !== 'object' || !(key in pub)) return false;
  return typeof (pub as Record<string, unknown>)[key] === 'number';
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
