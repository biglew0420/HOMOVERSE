import Fastify, { type FastifyInstance } from 'fastify';
import websocket from '@fastify/websocket';
import { defaultConfig, SweepError, SweepSession, type GeoSignals, type SessionSnapshot } from '../../sweepstakes-core/src/index.ts';
import { MemorySeedVault, MockGeoIp, MockKyc, MockPayments, MockPayout, MockStakingReader, type PayoutPort } from './adapters.ts';
import { MemoryKv, RedisKv, type Kv } from './kv.ts';

type BuildOptions = {
  kv?: Kv;
  now?: () => number;
  stakingBonusEnabled?: boolean;
  payout?: PayoutPort;
  fill?: (size: number) => Uint8Array;
};

type Listener = (event: unknown) => void;

function browserFill(size: number): Uint8Array {
  const out = new Uint8Array(size);
  crypto.getRandomValues(out);
  return out;
}

export async function buildApp(options: BuildOptions = {}): Promise<FastifyInstance> {
  const config = defaultConfig();
  config.stakingBonusEnabled = options.stakingBonusEnabled ?? process.env.STAKING_BONUS_ENABLED === 'true';
  const now = options.now ?? (() => Date.now());
  const fill = options.fill ?? browserFill;
  const kv = options.kv ?? (process.env.REDIS_URL ? await RedisKv.connect(process.env.REDIS_URL) : new MemoryKv());
  const payout = options.payout ?? new MockPayout();
  const kyc = new MockKyc();
  const payments = new MockPayments();
  const geoip = new MockGeoIp({ ipCountry: 'US', ipRegion: 'CA', vpn: false, browserCountry: 'US', browserRegion: 'CA' });
  const stakingReader = new MockStakingReader();
  const seeds = new MemorySeedVault();
  const listeners = new Set<Listener>();

  const app = Fastify({ logger: false });
  await app.register(websocket);

  const load = async () => {
    const raw = await kv.get('session:demo');
    if (!raw) {
      const created = SweepSession.create('demo', config, fill, now());
      await seeds.put('demo', created.fair.serverSeed);
      await save(created);
      return created;
    }
    return SweepSession.fromJSON(JSON.parse(raw) as SessionSnapshot);
  };

  const save = async (session: SweepSession) => {
    await kv.set('session:demo', JSON.stringify(session.toJSON()), 60 * 60 * 24);
  };

  const publish = (event: unknown) => {
    for (const listener of listeners) listener(event);
  };

  const mutate = async <T>(fn: (session: SweepSession) => T): Promise<T> => {
    const session = await load();
    try {
      const result = fn(session);
      await save(session);
      publish({ type: 'balance', balances: session.balances(), at: now() });
      return result;
    } catch (error) {
      if (error instanceof SweepError) throw error;
      throw error;
    }
  };

  app.setErrorHandler((error, _request, reply) => {
    if (error instanceof SweepError) {
      reply.code(400).send({ error: error.code, message: error.message });
      return;
    }
    reply.send(error);
  });

  app.get('/health', async () => ({
    ok: true,
    mode: 'demo',
    stakingBonusEnabled: config.stakingBonusEnabled,
    payments: 'checkout',
    kyc: 'mock',
    geoip: 'mock',
  }));

  app.get('/v1/balance', async () => {
    const session = await load();
    return { balances: session.balances(), currency: session.profile.currency, fair: { serverSeedHash: session.fair.serverSeedHash, clientSeed: session.fair.clientSeed, nonce: session.fair.nonce } };
  });

  app.post('/v1/age', async (request) => {
    const body = request.body as { dob?: string };
    return mutate((session) => {
      session.setDob(String(body.dob ?? ''));
      return { dob: session.profile.dob };
    });
  });

  app.post('/v1/geo', async (request) => {
    const body = request.body as GeoSignals;
    return mutate((session) => {
      session.setGeo(body);
      return session.profile.geo;
    });
  });

  app.get('/v1/geo/mock', async () => geoip.lookup('203.0.113.10'));

  app.post('/v1/kyc/mock', async () => {
    const review = await kyc.start('demo');
    return mutate((session) => {
      if (review.status === 'approved') session.submitMockKyc(now());
      return { status: session.profile.kyc, vendor: review.vendor };
    });
  });

  app.post('/v1/claims/daily', async () => mutate((session) => {
    session.claimDaily(now());
    return { balances: session.balances() };
  }));

  app.post('/v1/packages/mock-checkout', async () => {
    throw new SweepError('payment', 'Gold Coin stacks credit only after a confirmed checkout.');
  });

  app.post('/v1/packages/confirm', async (request) => {
    const body = request.body as { packageId?: string; paymentId?: string };
    return mutate((session) => {
      session.creditPaidPackage(String(body.packageId), String(body.paymentId ?? ''), now());
      return { balances: session.balances(), purchases: session.purchases };
    });
  });

  app.post('/v1/amoe/request', async (request) => {
    const body = request.body as { packageId?: string };
    return mutate((session) => session.requestAmoe(String(body.packageId), now(), fill));
  });

  app.get('/v1/admin/amoe', async () => {
    const session = await load();
    return { queue: session.amoe };
  });

  app.post('/v1/admin/amoe/:code/intake', async (request) => {
    const { code } = request.params as { code: string };
    const locked = await kv.setNx(`amoe:${code}`, '1', 60);
    if (!locked) throw new SweepError('amoe', 'That code is already being reviewed.');
    return mutate((session) => {
      session.intakeAmoe(code, now());
      return session.amoe.find((item) => item.code === code);
    });
  });

  app.post('/v1/admin/amoe/:code/approve', async (request) => {
    const { code } = request.params as { code: string };
    return mutate((session) => {
      session.approveAmoe(code, now());
      publish({ type: 'amoe', code });
      return session.amoe.find((item) => item.code === code);
    });
  });

  app.post('/v1/bets', async (request) => {
    const hits = await kv.incr('rate:demo:bets', 10);
    if (hits > 30) throw new SweepError('rate', 'Too many demo bets. Wait a moment.');
    const body = request.body as { game?: string; stake?: number; idempotencyKey?: string; params?: Record<string, number> };
    const game = body.game;
    const stake = Number(body.stake);
    const key = String(body.idempotencyKey ?? '');
    const params = body.params ?? {};
    return mutate((session) => {
      let bet;
      if (game === 'dice') bet = session.playDice(stake, { target: Number(params.target ?? 50) }, key, now());
      else if (game === 'plinko') bet = session.playPlinko(stake, { rows: Number(params.rows ?? 8) as 8 | 12 | 16 }, key, now());
      else if (game === 'crash') bet = session.playCrash(stake, { cashoutAt: Number(params.cashoutAt ?? 1.5) }, key, now());
      else throw new SweepError('game', 'Use dice, plinko, or crash. Mines has its own routes.');
      publish({ type: 'bet', game: bet.game, stake: bet.stake, payout: bet.payout, currency: bet.currency });
      return bet;
    });
  });

  app.post('/v1/mines/start', async (request) => {
    const body = request.body as { stake?: number; mineCount?: number; idempotencyKey?: string };
    return mutate((session) => {
      const round = session.startMines(Number(body.stake), { mineCount: Number(body.mineCount ?? 3) }, String(body.idempotencyKey), now());
      return { id: round.id, mineCount: round.mineCount, revealed: round.revealed, busted: round.busted, cashed: round.cashed };
    });
  });

  app.post('/v1/mines/reveal', async (request) => {
    const body = request.body as { tile?: number };
    return mutate((session) => {
      const round = session.revealMine(Number(body.tile));
      return { revealed: round.revealed, busted: round.busted, cashed: round.cashed };
    });
  });

  app.post('/v1/mines/cash', async () => mutate((session) => session.cashMines()));

  app.post('/v1/redemptions', async (request) => {
    const body = request.body as { amount?: number };
    return mutate((session) => session.requestRedemption(Number(body.amount), now()));
  });

  app.get('/v1/admin/redemptions', async () => {
    const session = await load();
    return { queue: session.redemptions };
  });

  app.post('/v1/redemptions/:id/advance', async (request) => {
    const { id } = request.params as { id: string };
    const body = request.body as { to?: 'AML_COMPLIANCE_CHECK' | 'APPROVED' | 'REJECTED' };
    return mutate((session) => session.advanceRedemption(id, body.to ?? 'REJECTED', now()));
  });

  app.post('/v1/redemptions/:id/payout', async (request) => {
    const { id } = request.params as { id: string };
    return mutate((session) => session.attemptPayout(id, payout, now()));
  });

  app.get('/v1/admin/sar', async () => {
    const session = await load();
    return { queue: session.sar };
  });

  app.post('/v1/responsible/cooloff', async (request) => {
    const body = request.body as { hours?: number };
    return mutate((session) => {
      session.coolOff(Number(body.hours), now());
      return { coolOffUntil: session.profile.coolOffUntil };
    });
  });

  app.post('/v1/responsible/exclude', async () => mutate((session) => {
    session.selfExclude(now());
    return { selfExcludeUntil: session.profile.selfExcludeUntil };
  }));

  app.get('/v1/staking', async () => {
    const session = await load();
    const address = session.profile.mockAddress ?? '0x0000000000000000000000000000000000000000';
    const read = await stakingReader.stakedWholeTokens(address);
    return {
      enabled: config.stakingBonusEnabled,
      pending: session.pendingStakingBonus(),
      mockStaked: session.profile.mockStaked,
      reader: read.toString(),
      note: 'Staking bonus is off unless STAKING_BONUS_ENABLED=true. No contract is deployed from this service.',
    };
  });

  app.post('/v1/staking/credit', async () => mutate((session) => session.creditStakingBonus(now())));

  app.get('/v1/events', { websocket: true }, (socket) => {
    const send: Listener = (event) => socket.send(JSON.stringify(event));
    listeners.add(send);
    socket.send(JSON.stringify({ type: 'hello', mode: 'demo' }));
    socket.on('close', () => listeners.delete(send));
  });

  app.get('/v1/events/stream', async (request, reply) => {
    reply.hijack();
    reply.raw.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    });
    const send: Listener = (event) => reply.raw.write(`data: ${JSON.stringify(event)}\n\n`);
    listeners.add(send);
    send({ type: 'hello', mode: 'demo' });
    request.raw.on('close', () => listeners.delete(send));
  });

  return app;
}
